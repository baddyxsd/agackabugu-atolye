import { NextRequest, NextResponse } from "next/server";
import { currentSession, sessionCookieName, tokenHash } from "@/lib/auth";
export async function POST(request: NextRequest) {
  const auth = await currentSession(request);
  if (auth) await (await import("@/lib/prisma")).prisma.session.deleteMany({ where: { tokenHash: tokenHash(auth.token) } });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(sessionCookieName, "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 0 });
  return response;
}
