import { prisma } from "@/lib/prisma";
import { currentSession } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const auth = await currentSession(req);
  if (!auth) return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  if (auth.user.role === "USER") return NextResponse.json({ error: "Ürün yönetimi yetkiniz yok." }, { status: 403 });
  const body = await req.json();
  if (!body.code?.trim() || !body.name?.trim() || !body.category?.trim()) return NextResponse.json({ error: "Ürün kodu, adı ve kategorisi gerekli." }, { status: 400 });
  if (!Number.isFinite(Number(body.price)) || Number(body.price) < 0 || !Number.isInteger(Number(body.stock)) || Number(body.stock) < 0) return NextResponse.json({ error: "Fiyat ve stok geçerli, sıfır veya daha büyük olmalı." }, { status: 400 });
  try {
    const product = await prisma.product.create({ data: { code: body.code.trim().toLocaleUpperCase("tr-TR"), name: body.name.trim(), category: body.category.trim(), price: Number(body.price), stock: Number(body.stock) } });
    return NextResponse.json(product, { status: 201 });
  } catch { return NextResponse.json({ error: "Bu ürün kodu zaten kullanılıyor." }, { status: 409 }); }
}

export async function PATCH(req: NextRequest) {
  const auth = await currentSession(req);
  if (!auth) return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  if (auth.user.role === "USER") return NextResponse.json({ error: "Stok yönetimi yetkiniz yok." }, { status: 403 });
  const body = await req.json();
  try {
    const product = await prisma.product.update({ where: { id: body.id }, data: { ...(body.name !== undefined && { name: body.name }), ...(body.code !== undefined && { code: body.code }), ...(body.category !== undefined && { category: body.category }), ...(body.price !== undefined && { price: Number(body.price) }), ...(body.stock !== undefined && { stock: Number(body.stock) }) } });
    return NextResponse.json(product);
  } catch { return NextResponse.json({ error: "Ürün güncellenemedi." }, { status: 400 }); }
}

export async function DELETE(req: NextRequest) {
  const auth = await currentSession(req);
  if (!auth) return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  if (auth.user.role === "USER") return NextResponse.json({ error: "Ürün yönetimi yetkiniz yok." }, { status: 403 });
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Ürün bulunamadı." }, { status: 400 });
  try {
    await prisma.product.update({ where: { id }, data: { isActive: false } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Ürün bulunamadı." }, { status: 404 });
  }
}
