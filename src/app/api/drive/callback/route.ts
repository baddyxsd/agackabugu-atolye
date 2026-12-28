import { NextRequest, NextResponse } from "next/server";
import { currentSession } from "@/lib/auth";
import { encryptDriveToken, googleDriveRedirectUri, getSetting, setSetting } from "@/lib/drive";

export const dynamic = "force-dynamic";

function finish(request: NextRequest, destination: string) {
  const response = NextResponse.redirect(new URL(destination, request.url));
  response.cookies.set("agackabugu_drive_state", "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/api/drive/callback", maxAge: 0 });
  return response;
}

export async function GET(request: NextRequest) {
  const auth = await currentSession(request);
  if (!auth || auth.user.role !== "OWNER" || auth.user.email !== "agackabugu0@gmail.com") return finish(request, "/?drive=owner-required");
  const query = request.nextUrl.searchParams;
  const expectedState = request.cookies.get("agackabugu_drive_state")?.value;
  if (!expectedState || query.get("state") !== expectedState) return finish(request, "/?drive=state-error");
  const code = query.get("code");
  if (!code) return finish(request, "/?drive=authorization-cancelled");
  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID || "", client_secret: process.env.GOOGLE_CLIENT_SECRET || "", code, grant_type: "authorization_code", redirect_uri: googleDriveRedirectUri }),
      cache: "no-store",
    });
    const tokens = await tokenResponse.json();
    if (!tokenResponse.ok || !tokens.access_token) throw new Error(tokens.error_description || "Google yetkilendirmesi tamamlanamadı.");
    const previousToken = await getSetting("drive-refresh-token");
    const refreshToken = tokens.refresh_token || (previousToken ? (await import("@/lib/drive")).decryptDriveToken(previousToken) : null);
    if (!refreshToken) throw new Error("Google yenileme anahtarı vermedi. Bağlantıyı yeniden kurarken izin ekranını onaylayın.");
    await setSetting("drive-refresh-token", encryptDriveToken(refreshToken));
    const profileResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", { headers: { Authorization: `Bearer ${tokens.access_token}` }, cache: "no-store" });
    const profile = await profileResponse.json();
    if (profile.email) await setSetting("drive-account-email", String(profile.email));
    return finish(request, "/?drive=connected");
  } catch (error) {
    console.error("Google Drive bağlantısı başarısız:", error);
    return finish(request, "/?drive=connection-error");
  }
}
