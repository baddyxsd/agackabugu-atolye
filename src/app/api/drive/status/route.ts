import { NextRequest, NextResponse } from "next/server";
import { currentSession } from "@/lib/auth";
import { backupFolderName, getSetting } from "@/lib/drive";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const auth = await currentSession(request);
  if (!auth) return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  if (auth.user.role !== "OWNER") return NextResponse.json({ error: "Yetkiniz yok." }, { status: 403 });
  const lastBackupValue = await getSetting("drive-last-backup");
  let lastBackup = null;
  try { lastBackup = lastBackupValue ? JSON.parse(lastBackupValue) : null; } catch { lastBackup = null; }
  return NextResponse.json({ configured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.DRIVE_TOKEN_ENCRYPTION_KEY), connected: Boolean(await getSetting("drive-refresh-token")), email: await getSetting("drive-account-email"), folderName: backupFolderName, lastBackup });
}
