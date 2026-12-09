import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_VOICE, groupOf, isVoice, VOICE_GROUPS, VOICES } from "../apps/dashboard/lib/core/voices.js";

// The dashboard offers voices by short name and the voice agent turns the name into a real voice.
// The two lists live in different languages, so this test is what keeps them the same.
const agentSource = readFileSync("services/agent/hajib_agent/voices.py", "utf8");
const agentVoices = [...agentSource.matchAll(/^\s+"([a-z0-9_]+)": \("([^"]+)", "([^"]+)"\),$/gm)].map((m) => ({ key: m[1]!, model: m[2]!, voice: m[3]! }));
const agentDefault = /^DEFAULT_VOICE = "([a-z0-9_]+)"$/m.exec(agentSource)?.[1];

describe("voices", () => {
  it("the dashboard and the voice agent offer exactly the same voices", () => {
    expect(agentVoices.length).toBeGreaterThan(0);
    expect(agentVoices.map((v) => v.key).sort()).toEqual(VOICES.map((v) => v.key).sort());
  });

  it("both sides agree on the default", () => {
    expect(agentDefault).toBe(DEFAULT_VOICE);
    expect(isVoice(DEFAULT_VOICE)).toBe(true);
  });

  it("every name fits the rule the database enforces", () => {
    for (const voice of VOICES) expect(voice.key).toMatch(/^[a-z0-9_]{2,30}$/);
  });

  it("only names from the list are accepted", () => {
    for (const bad of ["", "Jacqueline", "cartesia/sonic-3:x", "unknown", " blake"]) expect(isVoice(bad)).toBe(false);
  });

  it("every voice has a name and a description to show", () => {
    for (const voice of VOICES) {
      expect(voice.name.length).toBeGreaterThan(1);
      expect(voice.note.length).toBeGreaterThan(5);
    }
  });

  it("every voice sits in one tab, and no tab is empty", () => {
    const tabs = VOICE_GROUPS.map((g) => g.key as string);
    for (const voice of VOICES) expect(tabs).toContain(voice.group);
    for (const tab of tabs) expect(VOICES.filter((v) => v.group === tab).length).toBeGreaterThan(0);
  });

  it("the Arabic tab holds the voices made for or set to Arabic", () => {
    const arabic = VOICES.filter((v) => v.group === "arabic").map((v) => v.key).sort();
    expect(arabic).toEqual(["ara", "hamza", "rex", "sumayya"]);
    for (const voice of VOICES) if (/Arabic/.test(voice.note)) expect(voice.group).toBe("arabic");
  });

  it("the page opens on the tab that holds the saved voice", () => {
    expect(groupOf("sumayya")).toBe("arabic");
    expect(groupOf("ashley")).toBe("english");
    expect(groupOf(null)).toBe(groupOf(DEFAULT_VOICE));
    expect(groupOf("not-a-voice")).toBe(groupOf(DEFAULT_VOICE));
  });
});
