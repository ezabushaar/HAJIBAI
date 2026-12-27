import "server-only";

import { adminDb } from "./admin-db";

export type Brand = { brand_name: string | null; brand_color: string | null; root: string };

// The white-label brand for a location: set on the first location of its group. Never throws.
export async function loadBrand(orgId: string): Promise<Brand | null> {
  try {
    const db = adminDb();
    const { data: o } = await db.from("organizations").select("location_group").eq("id", orgId).maybeSingle();
    const root = String(o?.location_group ?? orgId);
    const { data } = await db.from("organizations").select("brand_name, brand_color").eq("id", root).maybeSingle();
    if (!data) return null;
    return { brand_name: (data.brand_name as string | null) ?? null, brand_color: (data.brand_color as string | null) ?? null, root };
  } catch {
    return null;
  }
}
