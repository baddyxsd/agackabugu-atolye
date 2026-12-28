import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { prisma } from "./prisma";

export const googleDriveRedirectUri = process.env.GOOGLE_REDIRECT_URI || "http://localhost:3000/api/drive/callback";
export const backupFolderName = "Ağaçkabuğu Yedekleri";
const refreshTokenKey = "drive-refresh-token";

function encryptionKey() {
  const encoded = process.env.DRIVE_TOKEN_ENCRYPTION_KEY || "";
  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32) throw new Error("DRIVE_TOKEN_ENCRYPTION_KEY 32 baytlık Base64 anahtarı olmalı.");
  return key;
}

export function encryptDriveToken(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map(part => part.toString("base64url")).join(".");
}

export function decryptDriveToken(value: string) {
  const [ivPart, tagPart, bodyPart] = value.split(".");
  if (!ivPart || !tagPart || !bodyPart) throw new Error("Google Drive bağlantı anahtarı okunamadı.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivPart, "base64url"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(bodyPart, "base64url")), decipher.final()]).toString("utf8");
}

export async function getSetting(key: string) {
  const row = await prisma.setting.findUnique({ where: { key } });
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string) {
  await prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

export async function getDriveAccessToken() {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) throw new Error("Google OAuth bilgileri .env dosyasında eksik.");
  const encrypted = await getSetting(refreshTokenKey);
  if (!encrypted) throw new Error("Google Drive henüz bağlanmadı.");
  const refreshToken = decryptDriveToken(encrypted);
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, refresh_token: refreshToken, grant_type: "refresh_token" }),
    cache: "no-store",
  });
  const body = await response.json();
  if (!response.ok || !body.access_token) throw new Error(body.error_description || "Google Drive erişim anahtarı yenilenemedi.");
  if (body.refresh_token) await setSetting(refreshTokenKey, encryptDriveToken(body.refresh_token));
  return String(body.access_token);
}
