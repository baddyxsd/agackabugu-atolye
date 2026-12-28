import { NextRequest, NextResponse } from "next/server";
import { currentSession } from "@/lib/auth";
import { getWorkshopSettings, type ProductionStep } from "@/lib/settings";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await currentSession(request);
  if (!auth) return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  return NextResponse.json(await getWorkshopSettings());
}

export async function PUT(request: NextRequest) {
  const auth = await currentSession(request);
  if (!auth) return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  if (auth.user.role === "USER") return NextResponse.json({ error: "Bu ayarı değiştirme yetkiniz yok." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const stages: ProductionStep[] = Array.isArray(body.stages) ? body.stages : [];
  const categories: string[] = Array.isArray(body.categories) ? body.categories.map((value: unknown) => String(value).trim()).filter(Boolean) : [];
  const ids = stages.map(stage => stage?.id);
  const labels = stages.map(stage => String(stage?.label || "").trim());
  if (stages.length < 3 || stages[0]?.id !== "BEKLIYOR" || stages.at(-1)?.id !== "TAMAMLANDI" || new Set(ids).size !== stages.length || labels.some(label => !label)) {
    return NextResponse.json({ error: "Üretim akışında bekleme ve tamamlandı adımlarıyla birlikte en az bir üretim aşaması olmalı." }, { status: 400 });
  }
  if (!categories.length || new Set(categories.map(c => c.toLocaleLowerCase("tr-TR"))).size !== categories.length) return NextResponse.json({ error: "En az bir benzersiz kategori gerekli." }, { status: 400 });

  const previous = await getWorkshopSettings();
  const removed = previous.stages.filter(stage => !ids.includes(stage.id));
  for (const stage of removed) {
    const oldIndex = previous.stages.findIndex(candidate => candidate.id === stage.id);
    const fallback = previous.stages.slice(0, oldIndex).reverse().find(candidate => ids.includes(candidate.id)) ?? stages[1];
    await prisma.order.updateMany({ where: { stage: stage.id }, data: { stage: fallback.id } });
  }
  await prisma.$transaction([
    prisma.setting.upsert({ where: { key: "production-stages" }, create: { key: "production-stages", value: JSON.stringify(stages) }, update: { value: JSON.stringify(stages) } }),
    prisma.setting.upsert({ where: { key: "product-categories" }, create: { key: "product-categories", value: JSON.stringify(categories) }, update: { value: JSON.stringify(categories) } }),
  ]);
  return NextResponse.json({ stages, categories });
}
