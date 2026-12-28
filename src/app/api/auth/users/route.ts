import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { currentSession, generateTemporaryPassword, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await currentSession(request);
  if (!auth) return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  if (auth.user.role !== "OWNER" || auth.user.email !== "agackabugu0@gmail.com") return NextResponse.json({ error: "Kullanıcı yönetimi yalnızca ana hesapta kullanılabilir." }, { status: 403 });
  const users = await prisma.user.findMany({ where: { role: { not: "OWNER" } }, select: { id: true, name: true, email: true, role: true, createdAt: true }, orderBy: { createdAt: "desc" } });
  return NextResponse.json({ users });
}

export async function POST(request: NextRequest) {
  const auth = await currentSession(request);
  if (!auth) return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  if (auth.user.role !== "OWNER" || auth.user.email !== "agackabugu0@gmail.com") return NextResponse.json({ error: "Kullanıcı yönetimi yalnızca ana hesapta kullanılabilir." }, { status: 403 });

  const body = await request.json().catch(() => ({}));
  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const role = body.role === "ADMIN" ? "ADMIN" : "USER";
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Geçerli bir ad ve e-posta adresi girin." }, { status: 400 });
  if (email === "agackabugu0@gmail.com") return NextResponse.json({ error: "Yönetici adresi başka bir kullanıcıya verilemez." }, { status: 400 });
  if (await prisma.user.findUnique({ where: { email } })) return NextResponse.json({ error: "Bu e-posta adresi zaten kayıtlı." }, { status: 409 });

  const host = process.env.SMTP_HOST;
  const from = process.env.SMTP_FROM;
  if (!host || !from || !process.env.SMTP_USER || !process.env.SMTP_PASS) return NextResponse.json({ error: "E-posta gönderimi ayarlanmamış. SMTP_HOST, SMTP_USER, SMTP_PASS ve SMTP_FROM değerlerini .env dosyasına ekleyin." }, { status: 503 });

  const temporaryPassword = generateTemporaryPassword();
  const transport = nodemailer.createTransport({ host, port: Number(process.env.SMTP_PORT || 587), secure: process.env.SMTP_SECURE === "true", auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
  try {
    await transport.sendMail({
      from,
      to: email,
      subject: "Ağaçkabuğu Atölye hesabınız hazır",
      text: `Merhaba ${name},\n\nAğaçkabuğu Atölye Yönetimi hesabınız oluşturuldu.\nHesap rolü: ${role === "ADMIN" ? "Yönetici" : "Kullanıcı"}\n\nE-posta: ${email}\nGeçici parola: ${temporaryPassword}\n\nİlk girişinizde parolanızı değiştirmeniz istenecek.\n\nAğaçkabuğu Atölyesi`,
    });
  } catch (error) {
    console.error("Kullanıcı davet e-postası gönderilemedi:", error);
    return NextResponse.json({ error: "E-posta gönderilemedi. SMTP ayarlarını ve uygulama parolasını kontrol edin." }, { status: 502 });
  }
  try {
    await prisma.user.create({ data: { name, email, passwordHash: await hashPassword(temporaryPassword), role, mustChangePassword: true } });
    return NextResponse.json({ ok: true, name, email }, { status: 201 });
  } catch (error) {
    console.error("Kullanıcı kaydı başarısız:", error);
    return NextResponse.json({ error: "E-posta gönderildi ancak kullanıcı veritabanına kaydedilemedi. Aynı adresi kontrol edin." }, { status: 500 });
  } finally {
    transport.close();
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await currentSession(request);
  if (!auth) return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  if (auth.user.role !== "OWNER" || auth.user.email !== "agackabugu0@gmail.com") return NextResponse.json({ error: "Kullanıcı yönetimi yalnızca ana hesapta kullanılabilir." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  if (!body.id || !["ADMIN", "USER"].includes(body.role)) return NextResponse.json({ error: "Geçersiz kullanıcı rolü." }, { status: 400 });
  try {
    const user = await prisma.user.update({ where: { id: String(body.id), role: { not: "OWNER" } }, data: { role: body.role } });
    return NextResponse.json({ id: user.id, name: user.name, email: user.email, role: user.role });
  } catch { return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 }); }
}

export async function DELETE(request: NextRequest) {
  const auth = await currentSession(request);
  if (!auth) return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  if (auth.user.role !== "OWNER" || auth.user.email !== "agackabugu0@gmail.com") return NextResponse.json({ error: "Kullanıcı yönetimi yalnızca ana hesapta kullanılabilir." }, { status: 403 });
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 400 });
  try {
    await prisma.user.delete({ where: { id, role: { not: "OWNER" } } });
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 }); }
}
