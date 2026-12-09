import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Project rule 1: no keys in the repository. Every tracked text file is scanned for the shapes of
// real keys. A test that needs a key-like value builds it at run time instead of writing it out.
const KEY_SHAPES: Array<[string, RegExp]> = [
  ["Stripe secret or restricted key", /\b(sk|rk)_(live|test)_[A-Za-z0-9]{16,}/],
  ["Stripe webhook secret", /\bwhsec_[A-Za-z0-9]{16,}/],
  ["JSON web token (Supabase keys are these)", /\beyJ[A-Za-z0-9_-]{20,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/],
  ["AWS access key", /\b(AKIA|ASIA)[A-Z0-9]{16}\b/],
  ["Slack token", /\bxox[abpr]-[A-Za-z0-9-]{20,}/],
  ["Private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["Twilio auth token assignment", /TWILIO_AUTH_TOKEN\s*=\s*['"]?[a-f0-9]{32}\b/],
  ["OpenAI or Anthropic key", /\bsk-(ant-|proj-)?[A-Za-z0-9_-]{32,}/],
];

const files = execFileSync("git", ["ls-files"], { encoding: "utf8" })
  .split("\n")
  .filter((f) => f && !/\.(png|jpe?g|gif|ico|webp|woff2?|ttf|otf|mp3|wav|pdf|zip)$/i.test(f) && !/package-lock\.json$/.test(f));

describe("no secrets in the repository", () => {
  it("finds no key-shaped text in any tracked file", () => {
    const found: string[] = [];
    for (const f of files) {
      let text: string;
      try {
        if (statSync(f).size > 2_000_000) continue;
        text = readFileSync(f, "utf8");
      } catch {
        continue;
      }
      for (const [name, re] of KEY_SHAPES) if (re.test(text)) found.push(`${f}: ${name}`);
    }
    expect(found).toEqual([]);
  });

  it("keeps .env files out of git", () => {
    expect(files.filter((f) => /(^|\/)\.env(\.|$)/.test(f) && !/\.env\.example$/.test(f))).toEqual([]);
  });
});
