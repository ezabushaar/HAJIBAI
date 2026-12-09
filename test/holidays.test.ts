import { describe, expect, it } from "vitest";
import { holidayByKey, islamicHolidays, upcomingHolidays, usFederalHolidays } from "../apps/dashboard/lib/core/holidays.js";

const dates = (list: { key: string; date: string }[]) => Object.fromEntries(list.map((h) => [h.key.split(":")[1], h.date]));

describe("holiday presets", () => {
  it("US federal holidays follow their rules", () => {
    expect(dates(usFederalHolidays(2026))).toEqual({
      new_year: "2026-01-01",
      mlk: "2026-01-19",
      presidents: "2026-02-16",
      memorial: "2026-05-25",
      juneteenth: "2026-06-19",
      independence: "2026-07-04",
      labor: "2026-09-07",
      columbus: "2026-10-12",
      veterans: "2026-11-11",
      thanksgiving: "2026-11-26",
      christmas: "2026-12-25",
    });
    expect(dates(usFederalHolidays(2027)).thanksgiving).toBe("2027-11-25");
    expect(dates(usFederalHolidays(2027)).memorial).toBe("2027-05-31");
  });

  it("Islamic holidays come from the Umm al-Qura calendar and are marked as estimates", () => {
    const list = islamicHolidays(2026);
    expect(dates(list)).toEqual({ eid_fitr: "2026-03-20", arafah: "2026-05-26", eid_adha: "2026-05-27", hijri_new_year: "2026-06-16" });
    expect(list.every((h) => h.estimated)).toBe(true);
  });

  it("upcoming holidays start today and run into next year", () => {
    const list = upcomingHolidays("2026-12-09");
    expect(list[0]).toMatchObject({ name: "Christmas Day", date: "2026-12-25" });
    expect(list.every((h) => h.date >= "2026-12-09")).toBe(true);
    expect(list.some((h) => h.key === "islamic:eid_fitr:2027")).toBe(true);
  });

  it("the server works dates out again from the key", () => {
    expect(holidayByKey("us:christmas:2027")?.date).toBe("2027-12-25");
    expect(holidayByKey("us:made_up:2027")).toBeNull();
    expect(holidayByKey("us:christmas:1800")).toBeNull();
    expect(holidayByKey("2027-12-25")).toBeNull();
  });
});
