import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error: a plain .mjs build script without type declarations.
import { buildAll, loadPosts, render } from "../apps/dashboard/scripts/build-blog.mjs";

type Post = { slug: string; title: string; description: string; date: string; tags: string[]; body: string; words: number };
const posts = loadPosts() as Post[];
const ALLOWED = /^(\/|\/for\/(restaurants|clinics|home-services|salons|auto-repair|real-estate|law-firms|masjids|retail|wholesale)|\/features(\/(call-answering|call-routing|appointments|messages|knowledge))?|\/voices|\/pricing|\/demo|\/legal\/privacy|\/signup|\/blog(\/[a-z0-9-]+)?|https:\/\/hajib\.ai\/signup)(#[a-z0-9-]+)?$/;

describe("blog", () => {
  it("has articles, each built and current", () => {
    expect(posts.length).toBeGreaterThan(0);
    const { files } = buildAll() as { files: Map<string, string> };
    for (const [rel, text] of files) {
      expect(readFileSync(`apps/dashboard/${rel}`, "utf8"), `${rel} is out of date: run node scripts/build-blog.mjs`).toBe(text);
    }
  });

  it.each(posts.map((p) => [p.slug, p] as const))("%s follows the writing rules", (_slug, p) => {
    expect(p.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(p.title.length).toBeLessThanOrEqual(70);
    expect(p.description.length).toBeGreaterThanOrEqual(100);
    expect(p.description.length).toBeLessThanOrEqual(170);
    expect(p.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(p.words).toBeGreaterThanOrEqual(1400);
    const all = `${p.title}\n${p.description}\n${p.body}`;
    expect(all).not.toMatch(/[–—]/); // no en or em dashes
    expect(all).not.toMatch(/\d\s?%|\bpercent\b|studies show|according to (a|the) (study|survey|report)/i); // no invented statistics
    expect(p.body).not.toMatch(/^# /m);
    expect(p.body).not.toMatch(/<[a-z]/i);
    for (const [, href] of p.body.matchAll(/\]\(([^)]+)\)/g)) expect(href, `${p.slug} links to ${href}`).toMatch(ALLOWED);
  });

  it("renders only the small Markdown it allows, with text escaped", () => {
    const { html, toc } = render("## Hours & holidays\n\nSay <b>hi</b> and **bold** with [a link](/for/salons).\n\n- one\n- two\n\n1. first\n2. second\n\n> A tip");
    expect(toc).toEqual([{ id: "hours-holidays", text: "Hours & holidays" }]);
    expect(html).toContain('<h2 id="hours-holidays">Hours &amp; holidays</h2>');
    expect(html).toContain("&lt;b&gt;hi&lt;/b&gt;");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain('<a href="/for/salons">a link</a>');
    expect(html).toContain("<ul><li>one</li><li>two</li></ul>");
    expect(html).toContain("<ol><li>first</li><li>second</li></ol>");
    expect(html).toContain("<blockquote><p>A tip</p></blockquote>");
    expect(render("[x](javascript:alert(1))").html).toContain('href="#"');
  });
});

describe("AI discovery", () => {
  const llms = readFileSync("apps/dashboard/public/llms.txt", "utf8");
  it("llms.txt starts with the name and a summary, and states only the site's plan prices", () => {
    expect(llms.startsWith("# HAJIB.AI\n\n> ")).toBe(true);
    expect(llms).toContain("Starter: $49 a month, 150 calls.");
    expect(llms).toContain("Growth: $99 a month, 350 calls.");
    expect(llms).toContain("Pro: $199 a month, 800 calls.");
    expect(llms).not.toMatch(/[–—]/);
  });

  it("llms-full.txt carries every article", () => {
    const full = readFileSync("apps/dashboard/public/llms-full.txt", "utf8");
    for (const p of posts) expect(full).toContain(`URL: https://hajib.ai/blog/${p.slug}`);
  });

  it("robots names the AI crawlers and keeps private pages closed", () => {
    const robots = readFileSync("apps/dashboard/app/robots.ts", "utf8");
    for (const bot of ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot"]) expect(robots).toContain(`"${bot}"`);
    expect(robots).toContain('"/dashboard"');
    expect(robots).toContain('"/admin"');
  });
});
