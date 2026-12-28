import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { currentSession } from "@/lib/auth";
import { googleDriveRedirectUri } from "@/lib/drive";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await currentSession(request);
  if (!auth) return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  if (auth.user.role !== "OWNER" || auth.user.email !== "agackabugu0@gmail.com") return NextResponse.json({ error: "Drive bağlantısını yalnızca ana hesap kurabilir." }, { status: 403 });
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET || !process.env.DRIVE_TOKEN_ENCRYPTION_KEY) return NextResponse.json({ error: "Google OAuth ve şifreleme anahtarı .env dosyasında eksik." }, { status: 503 });

  const state = randomBytes(32).toString("base64url");
  const authorization = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorization.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: googleDriveRedirectUri,
    response_type: "code",
    scope: "openid email https://www.googleapis.com/auth/drive.file",
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  }).toString();
  const response = NextResponse.redirect(authorization);
  response.cookies.set("agackabugu_drive_state", state, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/api/drive/callback", maxAge: 600 });
  return response;
}
