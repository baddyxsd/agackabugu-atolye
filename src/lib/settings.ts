import { prisma } from "./prisma";

export type ProductionStep = { id: string; label: string };
export type WorkshopSettings = { stages: ProductionStep[]; categories: string[] };
export const defaultSettings: WorkshopSettings = {
  stages: [
    { id: "BEKLIYOR", label: "Bekliyor" },
    { id: "KESIM", label: "Kesim" },
    { id: "MONTAJ", label: "Montaj" },
    { id: "ZIMPARA", label: "Zımpara" },
    { id: "CILA", label: "Cila" },
    { id: "TAMAMLANDI", label: "Tamamlandı" },
  ],
  categories: ["Masa", "Sandalye", "Konsol", "Kitaplık", "Dolap", "Diğer"],
};

export async function getWorkshopSettings(): Promise<WorkshopSettings> {
  const rows = await prisma.setting.findMany({ where: { key: { in: ["production-stages", "product-categories"] } } });
  const values = new Map(rows.map(row => [row.key, row.value]));
  try {
    return {
      stages: values.has("production-stages") ? JSON.parse(values.get("production-stages")!) : defaultSettings.stages,
      categories: values.has("product-categories") ? JSON.parse(values.get("product-categories")!) : defaultSettings.categories,
    };
  } catch {
    return defaultSettings;
  }
}
