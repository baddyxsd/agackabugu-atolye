import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { publicUser, sessionCookieName, tokenHash, verifyPassword } from "@/lib/auth";
import { randomBytes } from "node:crypto";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Geçerli bir JSON gövdesi gerekli." }, { status: 400 });
    }

    const input = body as Record<string, unknown>;
    const email = String(input.email || "").trim().toLowerCase();
    const password = String(input.password || "");
    if (!email || !password) return NextResponse.json({ error: "E-posta ve parola gerekli." }, { status: 400 });
    if (!process.env.DATABASE_URL?.trim()) {
      return NextResponse.json({ error: "Veritabanı bağlantısı yapılandırılmamış." }, { status: 503 });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    const valid = user ? await verifyPassword(password, user.passwordHash) : false;
    if (!user || !valid) return NextResponse.json({ error: "E-posta veya parola hatalı." }, { status: 401 });

    const token = randomBytes(32).toString("base64url");
    await prisma.session.create({ data: { tokenHash: tokenHash(token), userId: user.id, expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) } });
    const response = NextResponse.json({ user: publicUser(user) });
    response.cookies.set(sessionCookieName, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 30 * 24 * 60 * 60 });
    return response;
  } catch (error) {
    const errorName = error instanceof Error ? error.name : "UnknownError";
    const errorCode = error && typeof error === "object" && "code" in error ? String(error.code) : undefined;
    console.error("Authentication request failed.", { errorName, errorCode });
    const databaseUnavailable = errorName.startsWith("PrismaClient");
    return NextResponse.json(
      { error: databaseUnavailable ? "Veritabanına şu anda bağlanılamıyor. Lütfen daha sonra tekrar deneyin." : "Giriş işlemi şu anda tamamlanamadı." },
      { status: databaseUnavailable ? 503 : 500 },
    );
  }
}
