// Turning a web page into small pieces of plain text a business owner can read and approve.
// No network here: this file only works on text it is given, so every rule can be tested.
import { parse, type HTMLElement, type Node } from "node-html-parser";
import { sameSite } from "./net-safety";

export type Piece = { title: string; body: string; page_url: string };
export type Page = { title: string; sections: Array<{ heading: string; text: string }>; links: string[] };

export const MAX_PIECE = 900; // characters. Short enough to read aloud from, long enough to hold a paragraph.
export const MAX_PIECES_PER_PAGE = 14;
export const MAX_PIECES = 90;

const clean = (text: string) => text.replace(/[​-‏‪-‮﻿]/g, "").replace(/[ \t ]+/g, " ").trim();

// -- robots.txt -----------------------------------------------------------------------------
// Returns a function that says whether a path may be read. Follows the usual rules: the group
// that names us wins over "*", and within a group the longest matching rule wins, allow on a tie.
export function parseRobots(text: string, agent: string): (path: string) => boolean {
  type Rule = { allow: boolean; pattern: string };
  const groups: Array<{ agents: string[]; rules: Rule[] }> = [];
  let current: { agents: string[]; rules: Rule[] } | null = null;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/).slice(0, 2000)) {
    const line = raw.replace(/#.*$/, "").trim();
    const at = line.indexOf(":");
    if (at < 1) continue;
    const field = line.slice(0, at).trim().toLowerCase();
    const value = line.slice(at + 1).trim();
    if (field === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else if ((field === "allow" || field === "disallow") && current) {
      lastWasAgent = false;
      if (value) current.rules.push({ allow: field === "allow", pattern: value });
    } else {
      lastWasAgent = false;
    }
  }
  const me = agent.toLowerCase();
  const mine = groups.filter((g) => g.agents.some((a) => a !== "*" && me.includes(a)));
  const rules = (mine.length ? mine : groups.filter((g) => g.agents.includes("*"))).flatMap((g) => g.rules);
  const compiled = rules.map((rule) => {
    const anchored = rule.pattern.endsWith("$");
    const body = (anchored ? rule.pattern.slice(0, -1) : rule.pattern)
      .split("*")
      .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
      .join(".*");
    return { allow: rule.allow, length: rule.pattern.length, test: new RegExp(`^${body}${anchored ? "$" : ""}`) };
  });
  return (path: string) => {
    let best: { allow: boolean; length: number } | null = null;
    for (const rule of compiled) {
      if (!rule.test.test(path)) continue;
      if (!best || rule.length > best.length || (rule.length === best.length && rule.allow)) best = rule;
    }
    return best ? best.allow : true;
  };
}

// -- page to text ---------------------------------------------------------------------------
const DROP = new Set(["script", "style", "noscript", "svg", "canvas", "iframe", "template", "nav", "form", "button", "select", "option", "input", "textarea", "label", "video", "audio", "picture", "figure", "dialog", "menu", "object", "embed", "map", "head"]);
const BLOCK = new Set(["p", "div", "section", "article", "main", "header", "footer", "aside", "li", "ul", "ol", "dl", "dt", "dd", "table", "tr", "td", "th", "thead", "tbody", "br", "hr", "address", "blockquote", "pre", "h5", "h6", "details", "summary"]);
const HEADING = new Set(["h1", "h2", "h3", "h4"]);
// Class or id names that mark page furniture rather than content. Matched per name, from its start,
// and never on the page's main containers: a body tagged "modal-open" is still the whole page.
const NOISE = /^(cookie|consent|gdpr|popup|modal|newsletter|subscribe|breadcrumb|social|share|sharing|skip-link|skip-to|screen-reader|sr-only|visually-hidden|offcanvas|drawer|toast|banner-ad|advert)/i;
const NEVER_NOISE = new Set(["html", "body", "main", "article", "section"]);
const isNoise = (el: HTMLElement) =>
  `${el.getAttribute("class") ?? ""} ${el.id ?? ""}`.split(/\s+/).some((name) => NOISE.test(name));

const WEEKDAY: Record<string, string> = { mo: "Monday", tu: "Tuesday", we: "Wednesday", th: "Thursday", fr: "Friday", sa: "Saturday", su: "Sunday" };
const day = (value: unknown) => {
  const name = String(value ?? "").replace(/^https?:\/\/schema\.org\//i, "");
  return WEEKDAY[name.slice(0, 2).toLowerCase()] ?? name;
};
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]);
const str = (value: unknown) => (typeof value === "string" || typeof value === "number" ? clean(String(value)) : "");

// Business details many sites publish for search engines: name, phone, address, hours, questions.
function structuredFacts(root: HTMLElement): Array<{ heading: string; text: string }> {
  const out: Array<{ heading: string; text: string }> = [];
  const visit = (node: unknown, depth: number) => {
    if (!node || typeof node !== "object" || depth > 4) return;
    if (Array.isArray(node)) return node.slice(0, 40).forEach((item) => visit(item, depth + 1));
    const item = node as Record<string, unknown>;
    visit(item["@graph"], depth + 1);
    const types = list(item["@type"]).map((t) => String(t));
    if (types.includes("FAQPage")) {
      for (const entry of list(item.mainEntity).slice(0, 40)) {
        const qa = entry as Record<string, unknown>;
        const answer = (qa.acceptedAnswer ?? {}) as Record<string, unknown>;
        const question = str(qa.name);
        const text = clean(parse(str(answer.text)).text);
        if (question && text) out.push({ heading: question, text });
      }
    }
    const lines: string[] = [];
    if (item.telephone) lines.push(`Phone: ${str(item.telephone)}`);
    const address = item.address as Record<string, unknown> | string | undefined;
    if (typeof address === "string") lines.push(`Address: ${clean(address)}`);
    else if (address && typeof address === "object") {
      const parts = [address.streetAddress, address.addressLocality, address.addressRegion, address.postalCode, address.addressCountry].map(str).filter(Boolean);
      if (parts.length) lines.push(`Address: ${parts.join(", ")}`);
    }
    for (const spec of list(item.openingHoursSpecification).slice(0, 14)) {
      const s = spec as Record<string, unknown>;
      const days = list(s.dayOfWeek).map(day).filter(Boolean).join(", ");
      if (days && s.opens && s.closes) lines.push(`Open ${days}: ${str(s.opens).slice(0, 5)} to ${str(s.closes).slice(0, 5)}`);
    }
    const hours = list(item.openingHours).map(str).filter(Boolean);
    if (hours.length) lines.push(`Opening hours: ${hours.join("; ")}`);
    if (item.priceRange) lines.push(`Price range: ${str(item.priceRange)}`);
    const cuisine = list(item.servesCuisine).map(str).filter(Boolean);
    if (cuisine.length) lines.push(`Cuisine: ${cuisine.join(", ")}`);
    if (lines.length) out.push({ heading: str(item.name) ? `${str(item.name)}, business details` : "Business details", text: lines.join("\n") });
  };
  for (const script of root.querySelectorAll('script[type="application/ld+json"]').slice(0, 10)) {
    try {
      visit(JSON.parse(script.rawText), 0);
    } catch {
      // Broken markup on someone's site is their business, not an error for us.
    }
  }
  return out;
}

export function extractPage(html: string, url: URL): Page {
  const root = parse(html.slice(0, 1_500_000), { blockTextElements: { script: true, style: false, noscript: false, pre: true } });
  const facts = structuredFacts(root);
  const title = clean(root.querySelector("title")?.text ?? "") || clean(root.querySelector("h1")?.text ?? "") || url.hostname;
  const description = clean(root.querySelector('meta[name="description"]')?.getAttribute("content") ?? "");

  const links: string[] = [];
  for (const a of root.querySelectorAll("a[href]").slice(0, 600)) {
    const href = a.getAttribute("href") ?? "";
    if (!href || /^(#|mailto:|tel:|javascript:|data:|sms:|whatsapp:)/i.test(href)) continue;
    try {
      const target = new URL(href, url);
      target.hash = "";
      if ((target.protocol === "https:" || target.protocol === "http:") && sameSite(target, url)) links.push(target.toString());
    } catch {
      // Not an address we can use.
    }
  }

  const sections: Array<{ heading: string; text: string }> = [];
  let heading = "";
  let buffer = "";
  const flush = () => {
    const text = buffer
      .split("\n")
      .map(clean)
      .filter(Boolean)
      .join("\n");
    if (text) sections.push({ heading, text });
    buffer = "";
  };
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      buffer += node.text;
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as HTMLElement;
    const tag = (el.rawTagName ?? "").toLowerCase();
    if (DROP.has(tag)) return;
    if (el.getAttribute("hidden") !== undefined || el.getAttribute("aria-hidden") === "true") return;
    if (!NEVER_NOISE.has(tag) && isNoise(el)) return;
    if (HEADING.has(tag)) {
      flush();
      heading = clean(el.text).slice(0, 140);
      return;
    }
    const block = BLOCK.has(tag);
    if (block) buffer += "\n";
    if (tag === "footer") {
      flush();
      heading = "Contact and footer";
    }
    for (const child of el.childNodes) walk(child);
    if (block) buffer += "\n";
  };
  const body = root.querySelector("body") ?? root;
  walk(body);
  flush();

  const all = [...facts, ...(description ? [{ heading: "", text: description }] : []), ...sections];
  return { title: title.slice(0, 160), sections: all, links: [...new Set(links)] };
}

// -- which other pages are worth reading ----------------------------------------------------
const WANT = /about|contact|hour|location|direction|visit|find-us|faq|question|help|service|menu|pric|rate|fee|polic|return|refund|shipping|deliver|order|product|catalog|wholesale|appointment|book|insurance|team|staff|program|class|event|schedule|donat|membership|من-نحن|اتصل|خدمات|أسئلة|الأسعار/i;
const SKIP = /cart|checkout|basket|account|login|log-in|signin|sign-in|signup|sign-up|register|password|admin|wp-admin|wp-login|wp-json|feed|\/tag\/|\/author\/|search|privacy|terms|cookie|legal|sitemap|print|share|\?replytocom|\/page\/\d|\/20\d\d\/\d\d\//i;
const FILE = /\.(pdf|jpe?g|png|gif|webp|svg|ico|zip|rar|gz|mp[34]|mov|avi|wav|docx?|xlsx?|pptx?|css|js|json|xml|txt|ics|apk|exe|dmg)(\?|$)/i;

const readable = (path: string) => {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
};

export function pickLinks(links: string[], start: URL, max: number): string[] {
  const seen = new Set<string>([pageKey(start)]);
  const scored: Array<{ url: string; score: number }> = [];
  for (const link of links) {
    let url: URL;
    try {
      url = new URL(link);
    } catch {
      continue;
    }
    if (!sameSite(url, start) || FILE.test(url.pathname) || SKIP.test(url.pathname + url.search) || link.length > 300) continue;
    const key = pageKey(url);
    if (seen.has(key)) continue;
    seen.add(key);
    const depth = url.pathname.split("/").filter(Boolean).length;
    scored.push({ url: url.toString(), score: (WANT.test(readable(url.pathname)) ? 10 : 0) - depth * 2 - (url.search ? 3 : 0) });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, max).map((s) => s.url);
}

// Two addresses that show the same page: with or without "www", a trailing slash, or "index.html".
export function pageKey(url: URL): string {
  const path = url.pathname.replace(/\/(index\.(html?|php))?$/i, "") || "/";
  return `${url.hostname.toLowerCase().replace(/^www\./, "")}${path.toLowerCase()}${url.search}`;
}

// -- pages to pieces ------------------------------------------------------------------------
function splitLong(text: string): string[] {
  if (text.length <= MAX_PIECE) return [text];
  const parts: string[] = [];
  let current = "";
  // Break at lines first, then at sentence ends, and only cut mid-sentence when there is no other way.
  const units = text.split("\n").flatMap((line) => (line.length > MAX_PIECE ? (line.match(/[^.!?؟。]+[.!?؟。]*\s*/g) ?? [line]) : [`${line}\n`]));
  for (const unit of units) {
    for (let rest = unit; rest.length; ) {
      const room = MAX_PIECE - current.length;
      if (rest.length <= room) {
        current += rest;
        break;
      }
      if (current.trim()) {
        parts.push(current.trim());
        current = "";
        continue;
      }
      parts.push(rest.slice(0, MAX_PIECE).trim());
      rest = rest.slice(MAX_PIECE);
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

// Menus, footers and banners repeat on every page. Each distinct text is kept once, from the
// first page it appears on.
export function toPieces(pages: Array<{ url: string; page: Page }>): Piece[] {
  const seen = new Set<string>();
  const out: Piece[] = [];
  for (const { url, page } of pages) {
    let fromThisPage = 0;
    for (const section of page.sections) {
      for (const body of splitLong(section.text)) {
        const key = body.toLowerCase().replace(/\s+/g, " ");
        // Very short scraps ("Home", "Read more") are noise unless they carry a fact with a number in it.
        const useful = body.length >= 60 || (body.length >= 12 && /\d/.test(body));
        if (!useful || seen.has(key)) continue;
        seen.add(key);
        const title = section.heading && section.heading !== page.title ? `${page.title}: ${section.heading}` : page.title;
        out.push({ title: title.slice(0, 300), body, page_url: url });
        if (++fromThisPage >= MAX_PIECES_PER_PAGE || out.length >= MAX_PIECES) break;
      }
      if (fromThisPage >= MAX_PIECES_PER_PAGE || out.length >= MAX_PIECES) break;
    }
    if (out.length >= MAX_PIECES) break;
  }
  return out;
}

// A note the owner pasted: split on blank lines into pieces of a readable size.
export function noteToPieces(title: string, text: string): Piece[] {
  const paragraphs = text
    .replace(/\r/g, "")
    .split(/\n{2,}/)
    .map((p) => p.split("\n").map(clean).filter(Boolean).join("\n"))
    .filter(Boolean);
  const merged: string[] = [];
  for (const paragraph of paragraphs) {
    const last = merged[merged.length - 1];
    if (last !== undefined && last.length + paragraph.length + 2 <= MAX_PIECE) merged[merged.length - 1] = `${last}\n\n${paragraph}`;
    else merged.push(paragraph);
  }
  return merged
    .flatMap(splitLong)
    .slice(0, MAX_PIECES)
    .map((body) => ({ title: title.slice(0, 300), body, page_url: "" }));
}
