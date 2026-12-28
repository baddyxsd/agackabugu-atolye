import { PrismaClient } from "@prisma/client";
import { randomInt, randomBytes, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";
const prisma = new PrismaClient();
const scrypt = promisify(scryptCallback);
const adminEmail = "agackabugu0@gmail.com";

function readablePassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  return Array.from({ length: 13 }, () => alphabet[randomInt(alphabet.length)]).join("");
}

async function main() {
  if (!(await prisma.product.count())) {
    const products = await Promise.all([
      prisma.product.create({ data: { code: "MAS-001", name: "Meşe Yemek Masası", category: "Masa", price: 24500, stock: 4 } }),
      prisma.product.create({ data: { code: "SAN-002", name: "Ceviz Sandalye", category: "Sandalye", price: 6800, stock: 12 } }),
      prisma.product.create({ data: { code: "KON-003", name: "Ahşap Konsol", category: "Konsol", price: 18750, stock: 2 } }),
      prisma.product.create({ data: { code: "KIT-004", name: "Meşe Kitaplık", category: "Kitaplık", price: 16200, stock: 6 } }),
    ]);
    await prisma.order.createMany({ data: [
      { number: 1048, customer: "Deniz Kaya", productId: products[0].id, quantity: 1, total: 24500, stage: "MONTAJ", soldAt: new Date() },
      { number: 1047, customer: "Ece Aydın", productId: products[1].id, quantity: 2, total: 13600, stage: "KESIM", soldAt: new Date() },
      { number: 1046, customer: "Mert Demir", productId: products[2].id, quantity: 1, total: 18750, stage: "ZIMPARA", soldAt: new Date(Date.now() - 86400000) },
      { number: 1045, customer: "Selin Arslan", productId: products[3].id, quantity: 1, total: 16200, stage: "BEKLIYOR", soldAt: new Date(Date.now() - 86400000 * 3) },
    ] });
  }

  const admin = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!admin) {
    const initialPassword = readablePassword();
    const salt = randomBytes(16).toString("hex");
    const passwordHash = `scrypt$${salt}$${(await scrypt(initialPassword, salt, 64) as Buffer).toString("hex")}`;
    await prisma.user.create({ data: { name: "Ahmet Yılmaz", email: adminEmail, passwordHash, role: "OWNER", mustChangePassword: true } });
    console.log(`\nYönetici hesabı oluşturuldu: ${adminEmail}\nİlk giriş parolası: ${initialPassword}\nGirişte bu parolayı değiştirmeniz istenecek.\n`);
  } else if (admin.role !== "OWNER") {
    await prisma.user.update({ where: { id: admin.id }, data: { role: "OWNER" } });
  }
}
main().finally(() => prisma.$disconnect());
