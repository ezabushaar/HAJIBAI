import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PERSONAS, SPEEDS } from "../apps/dashboard/lib/core/personas.js";
import { VOICES } from "../apps/dashboard/lib/core/voices.js";
import { ar, AR_ERRORS, AR_SAVED, dateLocale, dirOf, en, format, isLocale, ltr, translator } from "../apps/dashboard/lib/i18n/messages.js";

const EM_DASH = String.fromCharCode(0x2014);
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

// The codes a form can send back, read from the English maps in components/notice.tsx.
function codesIn(mapName: string) {
  const src = readFileSync("apps/dashboard/components/notice.tsx", "utf8");
  const block = src.split(`const ${mapName}: Record<string, string> = {`)[1]!.split("\n};")[0]!;
  return [...block.matchAll(/^\s+([a-z_]+):/gm)].map((m) => m[1]).sort();
}

describe("dashboard dictionary", () => {
  it("every English key has an Arabic entry and every Arabic key an English one", () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
  });

  it("has no empty strings in either language", () => {
    for (const dict of [en, ar, AR_ERRORS, AR_SAVED] as Array<Record<string, string>>) {
      for (const [key, text] of Object.entries(dict)) expect(text.trim(), key).not.toBe("");
    }
  });

  it("has no em dashes in either language", () => {
    for (const dict of [en, ar, AR_ERRORS, AR_SAVED] as Array<Record<string, string>>) {
      for (const [key, text] of Object.entries(dict)) expect(text.includes(EM_DASH), key).toBe(false);
    }
  });

  it("uses the same placeholders in English and Arabic", () => {
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      expect(placeholders(ar[key]), key).toEqual(placeholders(en[key]));
    }
  });

  it("has no English left in the Arabic, except the switch back to English", () => {
    for (const [key, text] of Object.entries(ar)) {
      if (key === "nav.otherLanguage") continue;
      expect(/[A-Za-z]/.test(text.replace(/\{\w+\}/g, "")), key).toBe(false);
    }
  });

  it("describes every voice, personality and talking speed the owner can pick", () => {
    const keys = new Set(Object.keys(en));
    for (const v of VOICES) expect(keys.has(`voice.${v.key}`), v.key).toBe(true);
    for (const p of PERSONAS) for (const part of ["name", "note", "sample"]) expect(keys.has(`persona.${p.key}.${part}`), p.key).toBe(true);
    for (const s of SPEEDS) expect(keys.has(`speed.${s.key}`), s.key).toBe(true);
  });

  it("has Arabic for every form error and saved note the dashboard can show", () => {
    expect(Object.keys(AR_ERRORS).sort()).toEqual(codesIn("ERRORS"));
    expect(Object.keys(AR_SAVED).sort()).toEqual(codesIn("SAVED"));
  });
});

describe("translator", () => {
  it("fills placeholders and leaves unknown ones visible", () => {
    expect(format("{a} of {b}", { a: 1, b: 5 })).toBe("1 of 5");
    expect(format("{a} of {b}", { a: 1 })).toBe("1 of {b}");
  });

  it("speaks the chosen language", () => {
    expect(translator("en")("nav.messages")).toBe("Messages");
    expect(translator("ar")("nav.messages")).toBe("الرسائل");
    expect(translator("ar")("trial.of", { value: 3, total: 10 })).toBe("3 من 10");
  });

  it("maybe() returns undefined for keys built at run time that do not exist", () => {
    const t = translator("ar");
    expect(t.maybe("billing.status.active")).toBe("فعّال");
    expect(t.maybe("billing.status.something_new")).toBeUndefined();
  });

  it("knows its locales, directions and date formats", () => {
    expect(isLocale("ar")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
    expect(dirOf("ar")).toBe("rtl");
    expect(dirOf("en")).toBe("ltr");
    // Gregorian calendar and Western digits, so dates read the same as the rest of the app.
    const d = new Date("2026-12-09T12:00:00Z").toLocaleDateString(dateLocale("ar"), { year: "numeric", timeZone: "UTC" });
    expect(d).toBe("2026");
  });

  it("keeps phone numbers in order inside Arabic text", () => {
    expect(ltr("(317) 555-0100")).toBe("\u2066(317) 555-0100\u2069");
  });
});
