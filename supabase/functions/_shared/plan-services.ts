/**
 * Convierte los planes de la landing en servicios reservables (con su pack).
 * Lo usan los guardados de la landing para mantener Reservas en espejo.
 */

type Obj = Record<string, unknown>;

export interface PlanServiceFeature {
  icon: string;
  text: string;
  price?: string;
}

export interface PlanServicePack {
  features: PlanServiceFeature[];
  bg_color?: string;
  text_color?: string;
}

export interface PlanServiceValue {
  index: number;
  name: string;
  description: string;
  price: number;
  image_url: string | null;
  pack: PlanServicePack | null;
  sort_order: number;
}

function isObj(value: unknown): value is Obj {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function safeColor(value: unknown): string {
  const v = cleanText(value);
  if (!v || v.length > 80) return "";
  if (/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v)) return v;
  if (/^(?:rgb|rgba|hsl|hsla)\(\s*[-+0-9.%\s,/]+\s*\)$/i.test(v)) return v;
  if (/^[a-z]{3,20}$/i.test(v)) return v;
  return "";
}

export function parsePlanPrice(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw > 0 ? Math.round(raw * 100) / 100 : 0;
  }
  if (typeof raw !== "string") return 0;

  let numeric = raw.trim().replace(/[^\d.,]/g, "");
  if (!numeric) return 0;

  const lastComma = numeric.lastIndexOf(",");
  const lastDot = numeric.lastIndexOf(".");

  if (lastComma !== -1 && lastDot !== -1) {
    if (lastComma > lastDot) {
      numeric = numeric.replace(/\./g, "").replace(/,/g, ".");
    } else {
      numeric = numeric.replace(/,/g, "");
    }
  } else if (lastComma !== -1) {
    const parts = numeric.split(",");
    if (parts.length === 2 && parts[1].length > 0 && parts[1].length <= 2) {
      numeric = `${parts[0]}.${parts[1]}`;
    } else {
      numeric = numeric.replace(/,/g, "");
    }
  } else if (lastDot !== -1) {
    const parts = numeric.split(".");
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      numeric = numeric.replace(/\./g, "");
    }
  }

  const value = Number(numeric);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.round(value * 100) / 100;
}

export function buildPlanServices(sections: unknown): PlanServiceValue[] {
  const root = isObj(sections) ? sections : {};
  const plans = isObj(root.plans) ? root.plans : {};
  const items = Array.isArray(plans.items) ? plans.items : [];

  const result: PlanServiceValue[] = [];

  items.forEach((item, index) => {
    if (!isObj(item)) return;
    const name = cleanText(item.name);
    if (!name) return;

    const rawFeatures = Array.isArray(item.features) ? item.features : [];
    const features: PlanServiceFeature[] = [];
    for (const feature of rawFeatures) {
      if (!isObj(feature)) continue;
      const text = cleanText(feature.text);
      const price = cleanText(feature.price);
      if (!text && !price) continue;
      const icon = cleanText(feature.icon) || "CheckCircle";
      features.push(price ? { icon, text, price } : { icon, text });
    }

    const bgColor = safeColor(item.bg_color);
    const textColor = safeColor(item.text_color);
    const pack: PlanServicePack | null = (features.length > 0 || bgColor || textColor)
      ? {
          features,
          ...(bgColor ? { bg_color: bgColor } : {}),
          ...(textColor ? { text_color: textColor } : {}),
        }
      : null;

    const imageUrl = cleanText(item.image_url);

    result.push({
      index,
      name,
      description: cleanText(item.detail),
      price: parsePlanPrice(item.total),
      image_url: imageUrl || null,
      pack,
      sort_order: 1000 + index,
    });
  });

  return result;
}
