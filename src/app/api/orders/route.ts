import { prisma } from "@/lib/prisma";
import { currentSession } from "@/lib/auth";
import { getWorkshopSettings } from "@/lib/settings";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const auth = await currentSession(req);
  if (!auth) return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  if (auth.user.role === "USER") return NextResponse.json({ error: "Sipariş oluşturma yetkiniz yok." }, { status: 403 });
  const body = await req.json();
  const quantity = Number(body.quantity);
  if (!body.customer?.trim() || !body.productId || !Number.isInteger(quantity) || quantity < 1) return NextResponse.json({ error: "Müşteri, ürün ve geçerli adet gerekli." }, { status: 400 });
  const product = await prisma.product.findFirst({ where: { id: body.productId, isActive: true } });
  if (!product) return NextResponse.json({ error: "Ürün bulunamadı." }, { status: 404 });
  const last = await prisma.order.aggregate({ _max: { number: true } });
  const order = await prisma.order.create({ data: { number: (last._max.number ?? 1044) + 1, customer: body.customer.trim(), productId: product.id, quantity, total: product.price * quantity, stage: "BEKLIYOR" }, include: { product: true } });
  return NextResponse.json(order, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await currentSession(req);
  if (!auth) return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  const body = await req.json();
  const settings = await getWorkshopSettings();
  if (!settings.stages.some(stage => stage.id === body.stage)) return NextResponse.json({ error: "Geçersiz üretim aşaması." }, { status: 400 });
  if (auth.user.role === "USER") {
    const current = await prisma.order.findUnique({ where: { id: Number(body.id) } });
    const currentIndex = current ? settings.stages.findIndex(stage => stage.id === current.stage) : -1;
    if (!current || settings.stages[currentIndex + 1]?.id !== body.stage) return NextResponse.json({ error: "Sadece sıradaki üretim aşamasına ilerletebilirsiniz." }, { status: 403 });
  }
  const order = await prisma.order.update({ where: { id: body.id }, data: { stage: body.stage }, include: { product: true } });
  return NextResponse.json(order);
}

export async function DELETE(req: NextRequest) {
  const auth = await currentSession(req);
  if (!auth) return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  if (auth.user.role === "USER") return NextResponse.json({ error: "Sipariş silme yetkiniz yok." }, { status: 403 });
  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!Number.isInteger(id) || id < 1) return NextResponse.json({ error: "Geçersiz sipariş numarası." }, { status: 400 });
  try {
    await prisma.order.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Sipariş silinemedi." }, { status: 404 });
  }
}
