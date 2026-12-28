import { prisma } from "@/lib/prisma";
import { currentSession } from "@/lib/auth";
import { getWorkshopSettings } from "@/lib/settings";
import { NextRequest } from "next/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await currentSession(request);
  if (!auth) return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  const [products, orders, settings] = await Promise.all([
    auth.user.role === "USER" ? Promise.resolve([]) : prisma.product.findMany({ where: { isActive: true }, orderBy: { createdAt: "desc" } }),
    auth.user.role === "USER"
      ? prisma.order.findMany({ include: { product: { select: { id: true, code: true, name: true, category: true } } }, orderBy: { soldAt: "asc" } })
      : prisma.order.findMany({ include: { product: true }, orderBy: { soldAt: "desc" } }),
    getWorkshopSettings(),
  ]);
  return NextResponse.json({ products, orders, settings });
}
