import { NextRequest, NextResponse } from "next/server";
import { currentSession, hashPassword, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export async function POST(request: NextRequest) {
  const auth = await currentSession(request);
  if (!auth) return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const oldPassword = String(body.oldPassword || "");
  const newPassword = String(body.newPassword || "");
  if (newPassword.length < 10) return NextResponse.json({ error: "Yeni parola en az 10 karakter olmalı." }, { status: 400 });
  if (!await verifyPassword(oldPassword, auth.user.passwordHash)) return NextResponse.json({ error: "Mevcut parola hatalı." }, { status: 400 });
  await prisma.user.update({ where: { id: auth.user.id }, data: { passwordHash: await hashPassword(newPassword), mustChangePassword: false } });
  await prisma.session.deleteMany({ where: { userId: auth.user.id, NOT: { tokenHash: auth.session.tokenHash } } });
  return NextResponse.json({ ok: true });
}
