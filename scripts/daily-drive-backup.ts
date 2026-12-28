import "dotenv/config";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import { backupFolderName, getDriveAccessToken, getSetting, setSetting } from "../src/lib/drive";
import { getWorkshopSettings } from "../src/lib/settings";

const prisma = new PrismaClient();
const root = process.cwd();
const xlsxWriter = join(root, "scripts", "write_xlsx.py");
const mimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function escapeDriveQuery(value: string) { return value.replaceAll("\\", "\\\\").replaceAll("'", "\\'"); }

async function driveRequest(url: string, token: string, init: RequestInit = {}) {
  const response = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init.headers || {}) }, cache: "no-store" });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error?.message || `Google Drive isteği başarısız (${response.status}).`);
  return body;
}

async function getOrCreateFolder(token: string) {
  let id = await getSetting("drive-folder-id");
  if (id) return id;
  const query = new URLSearchParams({ q: `name = '${escapeDriveQuery(backupFolderName)}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`, fields: "files(id,name)", pageSize: "10" });
  const result = await driveRequest(`https://www.googleapis.com/drive/v3/files?${query}`, token);
  id = result.files?.[0]?.id;
  if (!id) {
    const folder = await driveRequest("https://www.googleapis.com/drive/v3/files?fields=id,name", token, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: backupFolderName, mimeType: "application/vnd.google-apps.folder" }) });
    id = folder.id;
  }
  if (!id) throw new Error("Google Drive yedek klasörü oluşturulamadı.");
  await setSetting("drive-folder-id", String(id));
  return String(id);
}

function localDate() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

async function makeWorkbook(path: string, sheets: Array<{ name: string; rows: Array<Array<string | number | null>> }>) {
  const child = spawn("python", [xlsxWriter, path], { cwd: root, stdio: ["pipe", "pipe", "pipe"] });
  let errorOutput = "";
  child.stderr.setEncoding("utf8"); child.stderr.on("data", chunk => errorOutput += chunk);
  const finished = new Promise<void>((resolve, reject) => child.on("close", code => code === 0 ? resolve() : reject(new Error(errorOutput || `Excel dosyası oluşturulamadı (${code}).`))));
  child.stdin.end(JSON.stringify({ sheets }));
  await finished;
}

async function uploadBackup() {
  const [settings, products, orders, users, token] = await Promise.all([
    getWorkshopSettings(),
    prisma.product.findMany({ orderBy: { code: "asc" } }),
    prisma.order.findMany({ include: { product: true }, orderBy: { soldAt: "asc" } }),
    prisma.user.findMany({ select: { name: true, email: true, role: true, createdAt: true }, orderBy: { createdAt: "asc" } }),
    getDriveAccessToken(),
  ]);
  const labels = new Map(settings.stages.map(stage => [stage.id, stage.label]));
  const sheets = [
    { name: "Ürünler", rows: [["Kod", "Ürün", "Kategori", "Birim fiyat (₺)", "Stok", "Durum", "Güncelleme"], ...products.map(product => [product.code, product.name, product.category, product.price, product.stock, product.isActive ? "Aktif" : "Arşivde", product.updatedAt.toISOString()])] },
    { name: "Siparişler", rows: [["Sipariş", "Müşteri", "Ürün kodu", "Ürün", "Adet", "Toplam (₺)", "Üretim aşaması", "Tarih"], ...orders.map(order => [order.number, order.customer, order.product.code, order.product.name, order.quantity, order.total, labels.get(order.stage) || order.stage, order.soldAt.toISOString()])] },
    { name: "Kullanıcılar", rows: [["Ad soyad", "E-posta", "Rol", "Kayıt tarihi"], ...users.map(user => [user.name, user.email, user.role === "OWNER" ? "Ana yönetici" : user.role === "ADMIN" ? "Yönetici" : "Kullanıcı", user.createdAt.toISOString()])] },
    { name: "Atölye ayarları", rows: [["Aşama sırası", "Üretim aşaması"], ...settings.stages.map((stage, index) => [index + 1, stage.label]), [], ["Ürün kategorileri"], ...settings.categories.map(category => [category])] },
  ];
  const date = localDate();
  const fileName = `Agackabugu-Atolye-Yedegi-${date}.xlsx`;
  const filePath = join(tmpdir(), `agackabugu-${randomUUID()}.xlsx`);
  try {
    await makeWorkbook(filePath, sheets);
    const file = await readFile(filePath);
    const folderId = await getOrCreateFolder(token);
    const query = new URLSearchParams({ q: `name = '${escapeDriveQuery(fileName)}' and '${escapeDriveQuery(folderId)}' in parents and trashed = false`, fields: "files(id,name)", pageSize: "10" });
    const existing = await driveRequest(`https://www.googleapis.com/drive/v3/files?${query}`, token);
    const fileId = existing.files?.[0]?.id;
    let uploaded;
    if (fileId) {
      uploaded = await driveRequest(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media&fields=id,name,webViewLink`, token, { method: "PATCH", headers: { "Content-Type": mimeType }, body: file });
    } else {
      const form = new FormData();
      form.append("metadata", new Blob([JSON.stringify({ name: fileName, parents: [folderId], mimeType })], { type: "application/json" }));
      form.append("file", new Blob([file], { type: mimeType }), fileName);
      uploaded = await driveRequest("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink", token, { method: "POST", body: form });
    }
    await setSetting("drive-last-backup", JSON.stringify({ date, fileId: uploaded.id, name: uploaded.name, webViewLink: uploaded.webViewLink || null, uploadedAt: new Date().toISOString() }));
    console.log(`Drive yedeği yüklendi: ${uploaded.name} (${uploaded.id})`);
  } finally {
    await rm(filePath, { force: true });
  }
}

uploadBackup().catch(error => { console.error("Drive yedeği oluşturulamadı:", error); process.exitCode = 1; }).finally(async () => { await prisma.$disconnect(); });
