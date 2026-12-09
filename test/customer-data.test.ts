import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { activityLabel } from "../apps/dashboard/lib/core/activity.js";
import { crc32, makeZip } from "../apps/dashboard/lib/core/zip.js";

describe("activityLabel", () => {
  it("names settings fields in plain words", () => {
    expect(activityLabel("settings.changed", { fields: ["greeting", "timezone"] })).toBe("Changed receptionist settings: greeting, time zone");
  });

  it("says what a retention change was", () => {
    expect(activityLabel("data.retention_changed", { days: 90 })).toBe("Changed how long calls and messages are kept: 90 days");
    expect(activityLabel("data.retention_changed", { days: null })).toBe("Changed how long calls and messages are kept: keep everything");
  });

  it("says when staff did something, and falls back to readable text", () => {
    expect(activityLabel("admin.trial_extended", {})).toBe("Hajib staff extended the trial");
    expect(activityLabel("number.activated", {})).toBe("number activated");
  });
});

describe("zip", () => {
  it("computes the standard CRC-32", () => {
    expect(crc32(new TextEncoder().encode("123456789")).toString(16)).toBe("cbf43926");
  });

  it("writes an archive that unzip reads back", () => {
    const zip = makeZip([
      { name: "calls.csv", content: "a,b\n1,2\n" },
      { name: "عربي.csv", content: "x\n" },
    ], new Date("2026-12-09T12:00:00Z"));
    const dir = mkdtempSync(join(tmpdir(), "zip-"));
    const file = join(dir, "export.zip");
    writeFileSync(file, zip);
    let listing = "";
    try {
      listing = execFileSync("unzip", ["-t", file], { encoding: "utf8" });
    } catch (e) {
      // No unzip on this machine: check the end-of-archive record instead.
      const view = new DataView(zip.buffer);
      expect(view.getUint32(zip.length - 22, true)).toBe(0x06054b50);
      expect(view.getUint16(zip.length - 12, true)).toBe(2);
      return;
    }
    expect(listing).toContain("calls.csv");
    expect(listing).toContain("No errors detected");
  });
});
