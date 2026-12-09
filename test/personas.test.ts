import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isPersona, isSpeed, PERSONAS } from "../apps/dashboard/lib/core/personas.js";

describe("personas", () => {
  it("the dashboard offers exactly the personas the voice agent knows", () => {
    const py = readFileSync("services/agent/hajib_agent/personas.py", "utf8");
    const keys = [...py.matchAll(/^    "([a-z_]+)": Persona\(/gm)].map((m) => m[1]);
    expect(PERSONAS.map((p) => p.key)).toEqual(keys);
    const sql = readFileSync("supabase/migrations/0008_personas.sql", "utf8");
    for (const k of keys) expect(sql).toContain(`'${k}'`);
  });

  it("checks values from forms", () => {
    expect(isPersona("sales")).toBe(true);
    expect(isPersona("pirate")).toBe(false);
    expect(isSpeed("fast")).toBe(true);
    expect(isSpeed("warp")).toBe(false);
  });
});
