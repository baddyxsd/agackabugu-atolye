import { NextRequest, NextResponse } from "next/server";
import { currentSession, publicUser } from "@/lib/auth";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const auth = await currentSession(request);
  if (!auth) return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  return NextResponse.json({ user: publicUser(auth.user) });
}
