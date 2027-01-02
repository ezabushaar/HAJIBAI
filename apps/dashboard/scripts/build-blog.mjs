// Builds the blog from content/blog/*.md into static pages in the site's own design:
//   public/blog/index.html, public/blog/<slug>.html, lib/blog-posts.ts (for the sitemap)
//   and public/llms-full.txt (llms.txt plus every article as plain text).
// Run from apps/dashboard: node scripts/build-blog.mjs        (writes the files)
//                          node scripts/build-blog.mjs --check (fails if any file is out of date)
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://hajib.ai";
const SRC = join(ROOT, "content/blog");

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function parsePost(file, text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${file}: missing frontmatter`);
  const meta = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  for (const key of ["title", "description", "date"]) if (!meta[key]) throw new Error(`${file}: no ${key}`);
  const slug = file.replace(/\.md$/, "");
  const tags = (meta.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean);
  const body = m[2].trim();
  const words = body.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  // order: optional, lower first among posts of the same date (the general guides lead the list).
  const order = meta.order ? Number(meta.order) : 100;
  return { slug, title: meta.title, description: meta.description, date: meta.date, updated: meta.updated ?? meta.date, tags, body, words, order };
}

// Inline marks: links, bold, italic. Text is escaped first; only these marks become HTML.
function inline(text) {
  let s = esc(text);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
    const safe = /^(\/|https:\/\/)/.test(href) ? href : "#";
    const ext = safe.startsWith("https://") && !safe.startsWith(SITE);
    return `<a href="${safe}"${ext ? ' rel="noopener"' : ""}>${label}</a>`;
  });
  // A bare hajib.ai address in the text becomes a link too (not one already inside a link).
  s = s.replace(/(^|[\s(])(https:\/\/hajib\.ai(\/[a-z0-9/-]*)?)(?=[\s).,;!?]|$)/g, (_, pre, url) => `${pre}<a href="${url.replace(/[.]$/, "")}">${url.replace(/^https:\/\//, "")}</a>`);
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, "$1<em>$2</em>");
  return s;
}

const idFor = (heading) => heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// The small Markdown the brief allows: ## and ### headings, paragraphs, - and 1. lists, > quotes.
export function render(body) {
  const out = [];
  const toc = [];
  const blocks = body.split(/\n\s*\n/);
  for (const raw of blocks) {
    const lines = raw.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    const first = lines[0];
    if (first.startsWith("### ")) {
      out.push(`<h3>${inline(first.slice(4))}</h3>`);
      if (lines.length > 1) out.push(`<p>${inline(lines.slice(1).join(" "))}</p>`);
    } else if (first.startsWith("## ")) {
      const text = first.slice(3);
      const id = idFor(text);
      toc.push({ id, text });
      out.push(`<h2 id="${id}">${inline(text)}</h2>`);
      if (lines.length > 1) out.push(`<p>${inline(lines.slice(1).join(" "))}</p>`);
    } else if (lines.every((l) => /^[-*] /.test(l))) {
      out.push(`<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join("")}</ul>`);
    } else if (lines.every((l) => /^\d+\. /.test(l))) {
      out.push(`<ol>${lines.map((l) => `<li>${inline(l.replace(/^\d+\. /, ""))}</li>`).join("")}</ol>`);
    } else if (lines.every((l) => l.startsWith(">"))) {
      out.push(`<blockquote>${lines.map((l) => `<p>${inline(l.replace(/^>\s?/, ""))}</p>`).join("")}</blockquote>`);
    } else {
      out.push(`<p>${inline(lines.join(" "))}</p>`);
    }
  }
  return { html: out.join("\n"), toc };
}

export function plain(body) {
  return body
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/(^|[^*])\*([^*\s][^*]*?)\*/g, "$1$2");
}

const longDate = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
const minutes = (words) => Math.max(1, Math.round(words / 230));

const HEAD = (title, description, canonical, extra = "") => `<!doctype html>
<html lang="en" data-type="software" data-radius="soft" data-ground="sky" data-buttons="pill">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="${extra ? "article" : "website"}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${SITE}/share.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<meta name="theme-color" content="#f5f6f2">
<link rel="canonical" href="${canonical}">
<link rel="alternate" type="text/plain" href="${SITE}/llms.txt" title="llms.txt">
<link rel="preload" href="/assets/fonts/geist-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<style>
@font-face { font-family: "Geist"; src: url("/assets/fonts/geist-latin-wght-normal.woff2") format("woff2"); font-weight: 100 900; font-display: swap; }
@font-face { font-family: "IBM Plex Sans Arabic"; src: url("/assets/fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2") format("woff2"); font-weight: 400; font-display: swap; }
</style>
<link rel="stylesheet" href="/assets/system.css">
<link rel="stylesheet" href="/assets/layout/layout.css">
<link rel="stylesheet" href="/assets/ui/base.css">
<style>
:root {
  --p-bg: #f5f6f2; --p-surface: #f7f2e8; --p-ink: #0a1a1f; --p-muted: #4c5e63;
  --p-accent: #00b89c; --p-accent-ink: #04201b; --p-action: #00b89c; --p-action-ink: #04201b;
  --p-inv-bg: #0a1a1f; --p-inv-surface: #12262c; --p-inv-ink: #f2f7f5; --p-inv-muted: #a9bdb8;
  --p-inv-accent: #00b89c; --p-inv-accent-ink: #04201b; --p-inv-action: #00b89c; --p-inv-action-ink: #04201b;
  --font-display: "Geist", system-ui, sans-serif;
  --font-text: "Geist", "IBM Plex Sans Arabic", system-ui, sans-serif;
  --display-weight: 600; --display-tracking: -0.035em;
}
.blog { padding: clamp(40px, 7vw, 96px) 0; }
.blog__crumbs { font-size: 14px; color: var(--p-muted); margin-bottom: 20px; }
.blog__crumbs a { color: inherit; }
.blog__title { font-family: var(--font-display); font-weight: var(--display-weight); letter-spacing: var(--display-tracking); font-size: clamp(34px, 5vw, 56px); line-height: 1.05; max-width: 20ch; margin: 0; }
.blog__lead { color: var(--p-muted); font-size: clamp(18px, 2vw, 21px); line-height: 1.5; max-width: 60ch; margin-top: 18px; }
.blog__meta { color: var(--p-muted); font-size: 14px; margin-top: 18px; }
.blog__grid { display: grid; gap: 48px; grid-template-columns: minmax(0, 1fr); margin-top: 48px; }
@media (min-width: 1000px) { .blog__grid { grid-template-columns: minmax(0, 68ch) 260px; justify-content: space-between; } }
.prose { font-size: 18px; line-height: 1.7; color: var(--p-ink); }
.prose h2 { font-size: 28px; line-height: 1.2; letter-spacing: -0.02em; font-weight: 600; margin: 48px 0 12px; scroll-margin-top: 96px; }
.prose h3 { font-size: 21px; line-height: 1.3; font-weight: 600; margin: 32px 0 8px; }
.prose p, .prose ul, .prose ol { margin: 0 0 18px; }
.prose ul, .prose ol { padding-left: 1.3em; }
.prose li { margin: 6px 0; }
.prose a { color: inherit; text-decoration-color: var(--p-accent); text-decoration-thickness: 2px; text-underline-offset: 3px; }
.prose blockquote { margin: 24px 0; padding: 16px 20px; background: var(--p-surface); border-inline-start: 3px solid var(--p-accent); border-radius: 12px; }
.prose blockquote p { margin: 0; }
.toc { position: sticky; top: 96px; font-size: 14px; }
.toc h2 { font-size: 14px; font-weight: 600; color: var(--p-muted); margin: 0 0 12px; }
.toc ol { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }
.toc a { color: var(--p-muted); text-decoration: none; }
.toc a:hover { color: var(--p-ink); }
.cta { margin-top: 56px; padding: 28px; border-radius: 24px; background: var(--p-inv-bg); color: var(--p-inv-ink); }
.btn--primary, .cta .btn--primary { color: #04201b; }
.cta h2 { margin: 0 0 8px; font-size: 24px; font-weight: 600; }
.cta p { color: var(--p-inv-muted); margin: 0 0 18px; }
.posts { display: grid; gap: 20px; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); margin-top: 48px; }
.post-card { display: flex; flex-direction: column; gap: 10px; padding: 24px; border-radius: 18px; background: var(--p-surface); color: inherit; text-decoration: none; }
.post-card:hover { outline: 2px solid var(--p-accent); }
.post-card h2 { font-size: 21px; line-height: 1.25; font-weight: 600; margin: 0; }
.post-card p { color: var(--p-muted); margin: 0; font-size: 15px; line-height: 1.5; }
.post-card span { color: var(--p-muted); font-size: 13px; margin-top: auto; }
.related { margin-top: 56px; }
.related h2 { font-size: 22px; font-weight: 600; }
</style>
<link rel="stylesheet" href="/assets/hajib-page.css">
${extra}</head>
<body>
<header class="nav nav--centre">
  <div class="wrap nav__bar">
    <a class="skip-link" href="#top">Skip to content</a>
    <a class="nav__logo" href="/"><span>HAJIB<b>.</b>AI</span></a>
    <nav class="nav__links" aria-label="Main">
      <div class="nav__item"><a class="nav__link" href="/#inbox">Messages</a></div>
      <div class="nav__item"><a class="nav__link" href="/for/restaurants">Industries</a></div>
      <div class="nav__item"><a class="nav__link" href="/#pricing">Pricing</a></div>
      <div class="nav__item"><a class="nav__link" href="/blog">Blog</a></div>
      <div class="nav__item"><a class="nav__link" href="/ar" lang="ar">العربية</a></div>
    </nav>
    <div class="nav__actions">
      <a class="nav__link" href="/login">Sign in</a>
      <a class="btn btn--primary" href="/signup">Start your receptionist</a>
    </div>
  </div>
</header>
`;

const FOOT = `
<footer class="footer closing" aria-label="Site">
  <div class="wrap">
    <div class="closing__links">
      <div class="grid">
        <div class="span-4 stack-4"><p class="footer__lede">Phone answering for local businesses, in English and Arabic.</p></div>
        <div class="span-2 footer__col"><h3>Product</h3><ul><li><a href="/#inbox">Messages</a></li><li><a href="/#answers">Answers</a></li><li><a href="/#talk">Talk to Hajib now</a></li><li><a href="/#pricing">Pricing</a></li></ul></div>
        <div class="span-2 footer__col"><h3>Industries</h3><ul><li><a href="/for/restaurants">Restaurants</a></li><li><a href="/for/clinics">Clinics</a></li><li><a href="/for/home-services">Home services</a></li><li><a href="/for/salons">Salons</a></li></ul></div>
        <div class="span-2 footer__col"><h3>Learn</h3><ul><li><a href="/blog">Blog</a></li><li><a href="/llms.txt">For AI assistants</a></li></ul></div>
        <div class="span-2 footer__col"><h3>Start</h3><ul><li><a href="/signup">Sign up</a></li><li><a href="/login">Sign in</a></li></ul></div>
      </div>
      <div class="footer__legal">
        <span style="display:flex;flex-wrap:wrap;gap:0 24px"><span>&copy; 2026 HAJIB.AI</span><a href="/legal/privacy">Privacy</a><a href="/legal/terms">Terms</a></span>
      </div>
    </div>
  </div>
</footer>
<script type="module" src="/assets/layout/layout.js"></script>
</body>
</html>
`;

const CTA = `<aside class="cta"><h2>A receptionist for every call</h2><p>HAJIB.AI answers your business phone in English and Arabic, 24 hours a day. Start a free trial, no card needed.</p><a class="btn btn--primary" href="/signup">Start your receptionist</a></aside>`;

const card = (p) => `<a class="post-card" href="/blog/${p.slug}"><h2>${esc(p.title)}</h2><p>${esc(p.description)}</p><span>${minutes(p.words)} min read</span></a>`;

function postPage(p, all) {
  const url = `${SITE}/blog/${p.slug}`;
  const { html, toc } = render(p.body);
  const ld = [
    { "@context": "https://schema.org", "@type": "BlogPosting", headline: p.title, description: p.description, datePublished: p.date, dateModified: p.updated, mainEntityOfPage: url, url, image: `${SITE}/share.jpg`, wordCount: p.words, keywords: p.tags.join(", "), inLanguage: "en", author: { "@type": "Organization", name: "HAJIB.AI", url: SITE }, publisher: { "@type": "Organization", name: "HAJIB.AI", url: SITE } },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: SITE }, { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE}/blog` }, { "@type": "ListItem", position: 3, name: p.title, item: url }] },
  ];
  const extra = ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`).join("\n") + "\n";
  const shared = (q) => q.slug !== p.slug && q.tags.some((t) => p.tags.includes(t));
  const related = [...all.filter(shared), ...all.filter((q) => q.slug !== p.slug && !shared(q))].slice(0, 3);
  return `${HEAD(`${p.title} | HAJIB.AI`, p.description, url, extra)}
<main id="top" class="blog">
  <div class="wrap">
    <p class="blog__crumbs"><a href="/">Home</a> / <a href="/blog">Blog</a></p>
    <h1 class="blog__title">${esc(p.title)}</h1>
    <p class="blog__lead">${esc(p.description)}</p>
    <p class="blog__meta">HAJIB.AI · <time datetime="${p.date}">${longDate(p.date)}</time> · ${minutes(p.words)} min read</p>
    <div class="blog__grid">
      <article class="prose">
${html}
${CTA}
      </article>
      <nav class="toc" aria-label="On this page"><h2>On this page</h2><ol>${toc.map((t) => `<li><a href="#${t.id}">${inline(t.text)}</a></li>`).join("")}</ol></nav>
    </div>
    <section class="related" aria-label="More articles"><h2>Keep reading</h2><div class="posts">${related.map(card).join("")}</div></section>
  </div>
</main>
${FOOT}`;
}

function indexPage(all) {
  const url = `${SITE}/blog`;
  const ld = { "@context": "https://schema.org", "@type": "Blog", name: "HAJIB.AI blog", url, description: "Guides on answering the business phone for local businesses.", blogPost: all.map((p) => ({ "@type": "BlogPosting", headline: p.title, url: `${SITE}/blog/${p.slug}`, datePublished: p.date })) };
  const extra = `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>\n`;
  return `${HEAD("Blog: answering the phone for local businesses | HAJIB.AI", "Practical guides for local businesses on answering every call: greetings, messages, after-hours calls, bilingual service, holidays and AI receptionists.", url, extra)}
<main id="top" class="blog">
  <div class="wrap">
    <p class="blog__crumbs"><a href="/">Home</a> / Blog</p>
    <h1 class="blog__title">Answer every call</h1>
    <p class="blog__lead">Practical guides for local businesses on the phone: greetings, messages, after-hours calls, serving callers in English and Arabic, and how an AI receptionist fits in.</p>
    <div class="posts">${all.map(card).join("")}</div>
    ${CTA}
  </div>
</main>
${FOOT}`;
}

export function loadPosts() {
  if (!existsSync(SRC)) return [];
  return readdirSync(SRC)
    .filter((f) => f.endsWith(".md"))
    .map((f) => parsePost(f, readFileSync(join(SRC, f), "utf8")))
    .sort((a, b) => (a.date !== b.date ? b.date.localeCompare(a.date) : a.order !== b.order ? a.order - b.order : a.title.localeCompare(b.title)));
}

export function buildAll() {
  const all = loadPosts();
  const files = new Map();
  // The blog pages are React pages (app/(main)/blog) with the shared site header and footer; this
  // script writes their content, rendered from the small Markdown below, into lib/blog-content.ts.
  const content = all.map((p) => { const { html, toc } = render(p.body); return { slug: p.slug, title: p.title, description: p.description, date: p.date, updated: p.updated, tags: p.tags, words: p.words, minutes: minutes(p.words), html, toc }; });
  files.set("lib/blog-content.ts", `// Written by scripts/build-blog.mjs from content/blog. Do not edit by hand.\nexport type BlogPost = { slug: string; title: string; description: string; date: string; updated: string; tags: string[]; words: number; minutes: number; html: string; toc: { id: string; text: string }[] };\nexport const BLOG: BlogPost[] = ${JSON.stringify(content, null, 1)};\n`);
  files.set(
    "lib/blog-posts.ts",
    `// Written by scripts/build-blog.mjs from content/blog. Do not edit by hand.\nexport const BLOG_POSTS: { slug: string; title: string; date: string }[] = ${JSON.stringify(all.map(({ slug, title, date }) => ({ slug, title, date })), null, 2)};\n`,
  );
  const llms = readFileSync(join(ROOT, "public/llms.txt"), "utf8").trim();
  const articles = all.map((p) => `## ${p.title}\n\nURL: ${SITE}/blog/${p.slug}\n\n${plain(p.body)}`).join("\n\n---\n\n");
  files.set("public/llms-full.txt", `${llms}\n\n# Blog articles\n\n${articles}\n`);
  return { all, files };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { all, files } = buildAll();
  const check = process.argv.includes("--check");
  const stale = [];
  for (const [rel, text] of files) {
    const path = join(ROOT, rel);
    const now = existsSync(path) ? readFileSync(path, "utf8") : null;
    if (now === text) continue;
    if (check) stale.push(rel);
    else {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, text);
    }
  }
  if (check && stale.length) {
    console.error(`Out of date, run node scripts/build-blog.mjs: ${stale.join(", ")}`);
    process.exit(1);
  }
  console.log(`${all.length} posts, ${files.size} files ${check ? "checked" : "written"}`);
}
