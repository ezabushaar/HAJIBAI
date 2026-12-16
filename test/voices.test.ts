import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_VOICE, isVoice, VOICES } from "../apps/dashboard/lib/core/voices.js";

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

  it("offers eighteen voices: the original eight plus ten ElevenLabs (five English, five Arabic)", () => {
    expect(VOICES).toHaveLength(18);
    const eleven = VOICES.filter((v) => /ElevenLabs/.test(v.note));
    expect(eleven).toHaveLength(10);
    expect(eleven.filter((v) => /Arabic/.test(v.note))).toHaveLength(5);
    const arabic = VOICES.filter((v) => /Arabic/.test(v.note) && !/ElevenLabs/.test(v.note));
    expect(arabic).toHaveLength(4);
  });

  it("keeps a recorded sample of each voice and nothing for voices no longer offered", () => {
    const manifest = JSON.parse(readFileSync("apps/dashboard/public/voices/manifest.json", "utf8")) as Record<string, unknown>;
    const expected = VOICES.flatMap((v) => [`${v.key}-en`, `${v.key}-ar`]).sort();
    expect(Object.keys(manifest).sort()).toEqual(expected);
    for (const key of expected) expect(existsSync(`apps/dashboard/public/voices/${key}.mp3`)).toBe(true);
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
});
