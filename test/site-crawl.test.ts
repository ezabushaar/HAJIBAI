import { describe, expect, it } from "vitest";
import { crawlSite, MAX_PAGES, type FetchOne, type Got } from "../apps/dashboard/lib/core/site-crawl.js";

const TEXT = "We are a family restaurant that has served the neighbourhood since 1998, with a wood grill and a daily soup.";
const html = (title: string, body: string, links: string[] = []) =>
  `<html><head><title>${title}</title></head><body><main><h1>${title}</h1><p>${body}</p>${links.map((l) => `<a href="${l}">link</a>`).join("")}</main></body></html>`;
const page = (title: string, body: string, links: string[] = []): Got => ({ status: 200, contentType: "text/html; charset=utf-8", location: null, text: html(title, body, links) });
const robots = (text: string): Got => ({ status: 200, contentType: "text/plain", location: null, text });
const status = (code: number): Got => ({ status: code, contentType: "text/html", location: null, text: "" });
const redirect = (to: string, code = 301): Got => ({ status: code, contentType: "text/html", location: to, text: "" });

// A pretend internet: addresses and what they answer. Records every address that was asked for.
function web(pages: Record<string, Got | null>) {
  const asked: string[] = [];
  const fetchOne: FetchOne = async (url) => {
    asked.push(url.toString());
    return pages[url.toString()] ?? status(404);
  };
  return { fetchOne, asked };
}

const HOME = "https://cedar.example/";
const basic = () => ({
  "https://cedar.example/robots.txt": status(404),
  [HOME]: page("Cedar Grill", TEXT, ["/about", "/contact", "/cart", "https://other.example/partner", "/files/menu.pdf"]),
  "https://cedar.example/about": page("About", `${TEXT} Our story began on Cedar Street with one grill and four tables.`),
  "https://cedar.example/contact": page("Contact", "Call 317 555 0100 or visit us at 12 Cedar Street, Indianapolis, any day of the week."),
});

describe("reading a website, step by step", () => {
  it("reads the home page and the pages worth reading, and nothing else", async () => {
    const { fetchOne, asked } = web(basic());
    const result = await crawlSite("cedar.example", fetchOne);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.title).toBe("Cedar Grill");
    expect(result.url).toBe(HOME);
    expect(result.pages).toBe(3);
    expect(result.pieces.map((p) => p.page_url).sort()).toEqual([HOME, "https://cedar.example/about", "https://cedar.example/contact"].sort());
    expect(asked.sort()).toEqual(["https://cedar.example/robots.txt", HOME, "https://cedar.example/about", "https://cedar.example/contact"].sort());
  });

  it("asks for the rules before anything else", async () => {
    const { fetchOne, asked } = web(basic());
    await crawlSite("cedar.example", fetchOne);
    expect(asked[0]).toBe("https://cedar.example/robots.txt");
  });

  it.each(["", "localhost", "http://127.0.0.1/", "http://169.254.169.254/latest/meta-data/", "https://example.com:8443/", "file:///etc/passwd"])(
    "refuses %j without making a single request",
    async (input) => {
      const { fetchOne, asked } = web({});
      expect(await crawlSite(input, fetchOne)).toEqual({ ok: false, problem: "address" });
      expect(asked).toEqual([]);
    },
  );
});

describe("the site's own rules", () => {
  it("a site closed to robots is not read at all", async () => {
    const { fetchOne, asked } = web({ ...basic(), "https://cedar.example/robots.txt": robots("User-agent: *\nDisallow: /") });
    expect(await crawlSite("cedar.example", fetchOne)).toEqual({ ok: false, problem: "robots" });
    expect(asked).toEqual(["https://cedar.example/robots.txt"]);
  });

  it("when the rules cannot be fetched because the server is failing, the site is treated as closed", async () => {
    const { fetchOne, asked } = web({ ...basic(), "https://cedar.example/robots.txt": status(503) });
    expect(await crawlSite("cedar.example", fetchOne)).toEqual({ ok: false, problem: "unreachable" });
    expect(asked).toEqual(["https://cedar.example/robots.txt"]);
  });

  it("when nothing answers at all, the site is treated as closed", async () => {
    const { fetchOne, asked } = web({ ...basic(), "https://cedar.example/robots.txt": null });
    const silent: FetchOne = async (url, ms) => (url.pathname === "/robots.txt" ? null : fetchOne(url, ms));
    expect(await crawlSite("cedar.example", silent)).toEqual({ ok: false, problem: "unreachable" });
    expect(asked).toEqual([]);
  });

  it("a closed part of the site is skipped, the rest is read", async () => {
    const { fetchOne, asked } = web({ ...basic(), "https://cedar.example/robots.txt": robots("User-agent: *\nDisallow: /about") });
    const result = await crawlSite("cedar.example", fetchOne);
    expect(result.ok).toBe(true);
    expect(asked).not.toContain("https://cedar.example/about");
    expect(asked).toContain("https://cedar.example/contact");
  });

  it("rules written for us by name are the ones obeyed", async () => {
    const rules = "User-agent: *\nDisallow:\n\nUser-agent: HajibBot\nDisallow: /contact\n";
    const { fetchOne, asked } = web({ ...basic(), "https://cedar.example/robots.txt": robots(rules) });
    await crawlSite("cedar.example", fetchOne);
    expect(asked).not.toContain("https://cedar.example/contact");
    expect(asked).toContain("https://cedar.example/about");
  });

  it("a page inside the site that redirects into a closed part is dropped", async () => {
    const { fetchOne } = web({
      ...basic(),
      "https://cedar.example/robots.txt": robots("User-agent: *\nDisallow: /members/"),
      "https://cedar.example/about": redirect("/members/about"),
      "https://cedar.example/members/about": page("Members", `${TEXT} Members only text that must not be stored.`),
    });
    const result = await crawlSite("cedar.example", fetchOne);
    expect(result.ok && result.pieces.some((p) => p.body.includes("Members only"))).toBe(false);
  });
});

describe("redirects", () => {
  it("follows the usual move to https and www, and reports where it ended", async () => {
    const { fetchOne } = web({
      "http://cedar.example/robots.txt": status(404),
      "http://cedar.example/": redirect("https://www.cedar.example/"),
      "https://www.cedar.example/": page("Cedar Grill", `${TEXT} ${TEXT.toUpperCase()}`),
    });
    const result = await crawlSite("http://cedar.example", fetchOne);
    expect(result.ok && result.url).toBe("https://www.cedar.example/");
  });

  it("when the address moves to another name, that name's rules are fetched and obeyed", async () => {
    const pages = {
      "https://cedar.example/robots.txt": status(404),
      [HOME]: redirect("https://cedargrill.example/"),
      "https://cedargrill.example/robots.txt": robots("User-agent: *\nDisallow: /"),
      "https://cedargrill.example/": page("Cedar Grill", `${TEXT} ${TEXT.toUpperCase()}`),
    };
    const { fetchOne, asked } = web(pages);
    expect(await crawlSite("cedar.example", fetchOne)).toEqual({ ok: false, problem: "robots" });
    expect(asked).toContain("https://cedargrill.example/robots.txt");

    const open = web({ ...pages, "https://cedargrill.example/robots.txt": status(404) });
    const result = await crawlSite("cedar.example", open.fetchOne);
    expect(result.ok && result.url).toBe("https://cedargrill.example/");
  });

  it.each([
    "http://127.0.0.1/admin",
    "http://169.254.169.254/latest/meta-data/",
    "http://localhost:3000/",
    "http://[::1]/",
    "https://cedar.example:8443/",
    "file:///etc/passwd",
    "http://10.0.0.5/",
    "gopher://cedar.example/",
  ])("never follows a redirect to %s", async (target) => {
    const { fetchOne, asked } = web({ "https://cedar.example/robots.txt": status(404), [HOME]: redirect(target) });
    expect(await crawlSite("cedar.example", fetchOne)).toEqual({ ok: false, problem: "unreachable" });
    expect(asked).toEqual(["https://cedar.example/robots.txt", HOME]);
  });

  it("gives up on a redirect loop", async () => {
    const { fetchOne, asked } = web({
      "https://cedar.example/robots.txt": status(404),
      [HOME]: redirect("/a"),
      "https://cedar.example/a": redirect("/b"),
      "https://cedar.example/b": redirect("/a"),
    });
    expect(await crawlSite("cedar.example", fetchOne)).toEqual({ ok: false, problem: "unreachable" });
    expect(asked.length).toBeLessThanOrEqual(7);
  });

  it("a page inside the site that redirects to another site is skipped, and the other site is never asked", async () => {
    const { fetchOne, asked } = web({ ...basic(), "https://cedar.example/about": redirect("https://tracker.example/landing") });
    const result = await crawlSite("cedar.example", fetchOne);
    expect(result.ok).toBe(true);
    expect(asked.some((a) => a.includes("tracker.example"))).toBe(false);
  });

  it("two addresses that redirect to the same page are stored once", async () => {
    const { fetchOne } = web({
      ...basic(),
      [HOME]: page("Cedar Grill", TEXT, ["/about", "/about-us", "/contact"]),
      "https://cedar.example/about-us": redirect("/about"),
    });
    const result = await crawlSite("cedar.example", fetchOne);
    expect(result.ok && result.pages).toBe(3);
  });
});

describe("things that are not a readable site", () => {
  it.each([
    [403, "refused"],
    [401, "refused"],
    [429, "refused"],
    [404, "unreachable"],
    [500, "unreachable"],
  ])("a home page answering %i is reported as %s", async (code, problem) => {
    const { fetchOne } = web({ "https://cedar.example/robots.txt": status(404), [HOME]: status(code) });
    expect(await crawlSite("cedar.example", fetchOne)).toEqual({ ok: false, problem });
  });

  it("a file is not a page", async () => {
    const { fetchOne } = web({ "https://cedar.example/robots.txt": status(404), [HOME]: { status: 200, contentType: "application/pdf", location: null, text: "%PDF" } });
    expect(await crawlSite("cedar.example", fetchOne)).toEqual({ ok: false, problem: "not_a_page" });
  });

  it("a page with almost no text is reported as empty", async () => {
    const { fetchOne } = web({ "https://cedar.example/robots.txt": status(404), [HOME]: page("App", "Loading") });
    expect(await crawlSite("cedar.example", fetchOne)).toEqual({ ok: false, problem: "empty" });
  });

  it("inner pages that fail or are files are skipped without failing the read", async () => {
    const { fetchOne } = web({
      ...basic(),
      [HOME]: page("Cedar Grill", `${TEXT} We open every day at eleven and the kitchen closes at ten. Parking is free behind the building.`, ["/about", "/contact"]),
      "https://cedar.example/about": status(500),
      "https://cedar.example/contact": { status: 200, contentType: "image/png", location: null, text: "" },
    });
    const result = await crawlSite("cedar.example", fetchOne);
    expect(result.ok && result.pages).toBe(1);
  });
});

describe("limits", () => {
  const big = () => {
    const links = Array.from({ length: 30 }, (_, n) => `/services/item-${n}`);
    const pages: Record<string, Got> = { "https://cedar.example/robots.txt": status(404), [HOME]: page("Cedar Grill", TEXT, links) };
    for (const [n, link] of links.entries()) pages[`https://cedar.example${link}`] = page(`Service ${n}`, `${TEXT} This is service number ${n} and it has its own details.`);
    return pages;
  };

  it("never reads more than the page limit", async () => {
    const { fetchOne, asked } = web(big());
    const result = await crawlSite("cedar.example", fetchOne);
    expect(result.ok && result.pages).toBe(MAX_PAGES);
    // The rules file, the home page, and at most a couple of requests in flight when the limit was reached.
    expect(asked.length).toBeLessThanOrEqual(1 + MAX_PAGES + 2);
  });

  it("stops when time runs out and keeps what it has", async () => {
    let clock = 0;
    const { fetchOne, asked } = web(big());
    const slow: FetchOne = async (url, ms) => {
      clock += 7_000;
      return fetchOne(url, ms);
    };
    const result = await crawlSite("cedar.example", slow, () => clock);
    expect(result.ok).toBe(true);
    expect(asked.length).toBeLessThan(8);
  });

  it("passes each request a time limit that never exceeds what is left", async () => {
    let clock = 0;
    const limits: number[] = [];
    const { fetchOne } = web(basic());
    const timed: FetchOne = async (url, ms) => {
      limits.push(ms);
      clock += 3_000;
      return fetchOne(url, ms);
    };
    await crawlSite("cedar.example", timed, () => clock);
    expect(Math.max(...limits)).toBeLessThanOrEqual(8_000);
    expect(limits[0]).toBeLessThanOrEqual(5_000);
    for (const limit of limits) expect(limit).toBeGreaterThan(0);
  });
});
