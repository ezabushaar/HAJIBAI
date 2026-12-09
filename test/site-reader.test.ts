import { describe, expect, it } from "vitest";
import { isPublicAddress, normalizeSiteUrl, sameSite } from "../apps/dashboard/lib/core/net-safety.js";
import { extractPage, MAX_PIECE, MAX_PIECES, MAX_PIECES_PER_PAGE, noteToPieces, pageKey, parseRobots, pickLinks, toPieces } from "../apps/dashboard/lib/core/site-reader.js";

describe("which addresses may be read", () => {
  it.each([
    ["example.com", "https://example.com/"],
    ["  Example.COM/about  ", "https://example.com/about"],
    ["http://shop.example.co.uk/menu?lang=ar#top", "http://shop.example.co.uk/menu?lang=ar"],
    ["https://example.com:443/", "https://example.com/"],
    ["xn--mgbh0fb.example", "https://xn--mgbh0fb.example/"],
  ])("accepts %j", (input, expected) => {
    expect(normalizeSiteUrl(input)?.toString()).toBe(expected);
  });

  it.each([
    "", " ", "localhost", "http://localhost/", "intranet", "printer.local", "db.internal", "site.test", "abc.onion",
    "127.0.0.1", "http://127.0.0.1/", "http://10.0.0.5/admin", "http://169.254.169.254/latest/meta-data/", "http://[::1]/",
    "http://2130706433/", "http://0x7f000001/", "http://0177.0.0.1/", "http://127.1/",
    "https://example.com:8080/", "https://example.com:22/", "https://user:pass@example.com/",
    "ftp://example.com/", "file:///etc/passwd", "javascript:alert(1)", "data:text/html,hi", "gopher://example.com/",
    "https://exa mple.com/", "https://example.com/\npath", "https://-/", "x".repeat(501) + ".com",
  ])("refuses %j", (input) => {
    expect(normalizeSiteUrl(input)).toBeNull();
  });

  it.each([
    "8.8.8.8", "1.1.1.1", "93.184.216.34", "2606:4700:4700::1111", "2a00:1450:4001:81b::200e",
  ])("%s is a public address", (address) => {
    expect(isPublicAddress(address)).toBe(true);
  });

  it.each([
    "127.0.0.1", "127.255.255.254", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1",
    "0.0.0.0", "224.0.0.1", "255.255.255.255", "192.0.2.10", "198.18.0.1", "203.0.113.9",
    "::1", "::", "fe80::1", "fc00::1", "fd12:3456::1", "ff02::1", "2001:db8::1", "64:ff9b::7f00:1", "2002:7f00:1::",
    "::ffff:127.0.0.1", "::ffff:10.0.0.1", "::ffff:7f00:1", "::ffff:a9fe:a9fe",
    "not an address", "", "example.com", "1.2.3", "999.1.1.1",
  ])("%j is not a public address", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it("a public address written inside an IPv6 one is still public", () => {
    expect(isPublicAddress("::ffff:8.8.8.8")).toBe(true);
  });

  it("treats www and the bare name as one site, and nothing else", () => {
    const at = (s: string) => new URL(s);
    expect(sameSite(at("https://www.example.com/a"), at("http://example.com/b"))).toBe(true);
    expect(sameSite(at("https://example.com/"), at("https://shop.example.com/"))).toBe(false);
    expect(sameSite(at("https://example.com/"), at("https://example.com.evil.net/"))).toBe(false);
    expect(sameSite(at("https://example.com/"), at("https://notexample.com/"))).toBe(false);
  });
});

describe("robots.txt", () => {
  const AGENT = "HajibBot";

  it("allows everything when the file is empty or has no rule for us", () => {
    expect(parseRobots("", AGENT)("/anything")).toBe(true);
    expect(parseRobots("User-agent: OtherBot\nDisallow: /", AGENT)("/anything")).toBe(true);
  });

  it("obeys a disallow for every robot", () => {
    const may = parseRobots("User-agent: *\nDisallow: /private/\nDisallow: /tmp", AGENT);
    expect(may("/private/page")).toBe(false);
    expect(may("/tmp")).toBe(false);
    expect(may("/menu")).toBe(true);
  });

  it("a site closed to all robots is closed to us", () => {
    expect(parseRobots("User-agent: *\nDisallow: /", AGENT)("/")).toBe(false);
  });

  it("the group that names us wins over the general one", () => {
    const text = "User-agent: *\nDisallow: /\n\nUser-agent: hajibbot\nDisallow: /staff/\n";
    const may = parseRobots(text, AGENT);
    expect(may("/menu")).toBe(true);
    expect(may("/staff/rota")).toBe(false);
  });

  it("the longest matching rule wins, and allow wins a tie", () => {
    const may = parseRobots("User-agent: *\nDisallow: /shop/\nAllow: /shop/hours\nDisallow: /a\nAllow: /a", AGENT);
    expect(may("/shop/cart")).toBe(false);
    expect(may("/shop/hours")).toBe(true);
    expect(may("/a")).toBe(true);
  });

  it("understands the star and the end-of-address mark", () => {
    const may = parseRobots("User-agent: *\nDisallow: /*.pdf$\nDisallow: /search*sort=", AGENT);
    expect(may("/files/menu.pdf")).toBe(false);
    expect(may("/files/menu.pdf.html")).toBe(true);
    expect(may("/search?q=x&sort=price")).toBe(false);
  });

  it("several user-agent lines in a row share one set of rules, and comments are ignored", () => {
    const may = parseRobots("# hello\nUser-agent: a\nUser-agent: *\nDisallow: /x # not this\n", AGENT);
    expect(may("/x")).toBe(false);
  });

  it("an empty disallow means nothing is closed", () => {
    expect(parseRobots("User-agent: *\nDisallow:", AGENT)("/anything")).toBe(true);
  });

  it("treats text that is not a robots file as no rules", () => {
    expect(parseRobots("<html><body>Not found</body></html>", AGENT)("/menu")).toBe(true);
  });
});

const PAGE = `<!doctype html><html><head>
<title>Cedar Street Grill &amp; Bar</title>
<meta name="description" content="Family restaurant on Cedar Street, open every day for lunch and dinner.">
<style>.x{color:red}</style>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Restaurant","name":"Cedar Street Grill","telephone":"+1 317 555 0100",
 "address":{"@type":"PostalAddress","streetAddress":"12 Cedar St","addressLocality":"Indianapolis","addressRegion":"IN","postalCode":"46204"},
 "openingHoursSpecification":[{"dayOfWeek":["Monday","https://schema.org/Tuesday"],"opens":"11:00","closes":"22:00"}],"servesCuisine":["Grill","Mediterranean"]}</script>
<script type="application/ld+json">{"@type":"FAQPage","mainEntity":[{"@type":"Question","name":"Do you take reservations?","acceptedAnswer":{"@type":"Answer","text":"<p>Yes, for groups of six or more.</p>"}}]}</script>
<script type="application/ld+json">{ this is broken </script>
</head><body class="home modal-open cookie-notice-visible">
<nav><a href="/menu">Menu</a><a href="/about-us">About</a><a href="https://other.example/x">Partner</a><a href="mailto:hi@cedar.example">Mail</a><a href="/files/menu.pdf">PDF</a><a href="#top">Top</a></nav>
<div class="cookie-banner">We use cookies to improve your experience on this site.</div>
<main>
<h1>Welcome to Cedar Street Grill</h1>
<p>We are a family restaurant that has served the neighbourhood since 1998, with a wood grill and a daily soup.</p>
<h2>Parking</h2>
<p>Free parking is behind the building.&nbsp;Enter from Oak Avenue after 5&nbsp;pm.</p>
<div aria-hidden="true">This text is hidden from readers and should never be read out to a caller on the phone.</div>
<script>window.tracking = "should never appear in the text";</script>
<form><label>Email</label><input name="email"><button>Subscribe to our newsletter today</button></form>
</main>
<footer><p>12 Cedar St, Indianapolis. Call 317 555 0100.</p><a href="/contact">Contact</a></footer>
</body></html>`;

describe("reading a page", () => {
  const page = extractPage(PAGE, new URL("https://cedar.example/"));
  const text = page.sections.map((s) => `${s.heading}: ${s.text}`).join("\n");

  it("takes the title and decodes it", () => {
    expect(page.title).toBe("Cedar Street Grill & Bar");
  });

  it("keeps the readable text under its headings", () => {
    expect(page.sections).toContainEqual({ heading: "Welcome to Cedar Street Grill", text: expect.stringContaining("served the neighbourhood since 1998") });
    expect(page.sections).toContainEqual({ heading: "Parking", text: "Free parking is behind the building. Enter from Oak Avenue after 5 pm." });
  });

  it("drops menus, scripts, styles, forms, hidden text and cookie banners", () => {
    for (const junk of ["tracking", "color:red", "Subscribe", "hidden from readers", "We use cookies", "Partner"]) expect(text).not.toContain(junk);
  });

  it("a body marked with furniture class names is still read", () => {
    expect(text).toContain("Free parking");
  });

  it("reads the business details the site publishes for search engines", () => {
    const facts = page.sections.find((s) => s.heading === "Cedar Street Grill, business details");
    expect(facts?.text.split("\n")).toEqual([
      "Phone: +1 317 555 0100",
      "Address: 12 Cedar St, Indianapolis, IN, 46204",
      "Open Monday, Tuesday: 11:00 to 22:00",
      "Cuisine: Grill, Mediterranean",
    ]);
  });

  it("reads published questions and answers as plain text", () => {
    expect(page.sections).toContainEqual({ heading: "Do you take reservations?", text: "Yes, for groups of six or more." });
  });

  it("keeps the footer, where the address and phone usually are", () => {
    expect(page.sections).toContainEqual({ heading: "Contact and footer", text: expect.stringContaining("317 555 0100") });
  });

  it("includes the page description", () => {
    expect(text).toContain("open every day for lunch and dinner");
  });

  it("collects only links to the same site that are real pages", () => {
    expect(page.links.sort()).toEqual(["https://cedar.example/about-us", "https://cedar.example/contact", "https://cedar.example/files/menu.pdf", "https://cedar.example/menu"]);
  });

  it("survives a page that is not really a page", () => {
    expect(extractPage("", new URL("https://cedar.example/")).sections).toEqual([]);
    expect(extractPage("<<<>>> not html", new URL("https://cedar.example/")).title).toBe("cedar.example");
    expect(() => extractPage("<div>".repeat(5000), new URL("https://cedar.example/"))).not.toThrow();
  });
});

describe("choosing which other pages to read", () => {
  const start = new URL("https://www.cedar.example/");
  const links = [
    "https://cedar.example/", "https://www.cedar.example/index.html", "https://cedar.example/blog/2026/11/soup-news", "https://cedar.example/contact",
    "https://cedar.example/about-us/", "https://cedar.example/cart", "https://cedar.example/wp-login.php", "https://cedar.example/files/menu.pdf",
    "https://cedar.example/menu", "https://cedar.example/menu/", "https://other.example/hours", "https://cedar.example/privacy-policy",
    "https://cedar.example/gallery", "https://cedar.example/locations/downtown/hours", "not a link", "https://cedar.example/search?q=hours",
  ];

  it("prefers the pages that answer callers, and never repeats or leaves the site", () => {
    const picked = pickLinks(links, start, 4);
    expect(picked).toEqual(["https://cedar.example/contact", "https://cedar.example/about-us/", "https://cedar.example/menu", "https://cedar.example/locations/downtown/hours"]);
  });

  it("skips the start page itself, carts, sign-in pages, files and legal pages", () => {
    const picked = pickLinks(links, start, 50);
    for (const bad of ["cart", "wp-login", ".pdf", "privacy", "other.example", "search", "index.html", "/2026/"]) expect(picked.join(" ")).not.toContain(bad);
    expect(picked).not.toContain("https://cedar.example/");
    expect(picked).toContain("https://cedar.example/gallery");
  });

  it("knows when two addresses are the same page", () => {
    const key = (s: string) => pageKey(new URL(s));
    expect(key("https://www.cedar.example/Menu/")).toBe(key("http://cedar.example/menu"));
    expect(key("https://cedar.example/index.html")).toBe(key("https://cedar.example/"));
    expect(key("https://cedar.example/menu?lang=ar")).not.toBe(key("https://cedar.example/menu"));
  });
});

describe("pages into pieces", () => {
  const page = (title: string, ...sections: Array<[string, string]>) => ({ title, sections: sections.map(([heading, text]) => ({ heading, text })), links: [] });
  const long = "We roast our own coffee every morning and serve breakfast until eleven. ";

  it("names each piece after its page and heading", () => {
    const pieces = toPieces([{ url: "https://c.example/", page: page("Cedar Grill", ["Parking", long], ["", long + "More."]) }]);
    expect(pieces.map((p) => p.title)).toEqual(["Cedar Grill: Parking", "Cedar Grill"]);
    expect(pieces[0]?.page_url).toBe("https://c.example/");
  });

  it("keeps text that repeats on every page only once", () => {
    const footer = "Cedar Street Grill, 12 Cedar St, Indianapolis. Open every day from eleven.";
    const pieces = toPieces([
      { url: "https://c.example/", page: page("Home", ["", long], ["Contact and footer", footer]) },
      { url: "https://c.example/menu", page: page("Menu", ["", long + "Soup of the day."], ["Contact and footer", footer.toUpperCase()]) },
    ]);
    expect(pieces.filter((p) => p.body.toLowerCase() === footer.toLowerCase())).toHaveLength(1);
    expect(pieces).toHaveLength(3);
  });

  it("drops scraps, but keeps a short line that carries a number", () => {
    const pieces = toPieces([{ url: "https://c.example/", page: page("Home", ["", "Read more"], ["", "Home"], ["Phone", "Call 317 555 0100"]) }]);
    expect(pieces.map((p) => p.body)).toEqual(["Call 317 555 0100"]);
  });

  it("splits long text at sentence ends, never above the size limit, and loses nothing", () => {
    const sentences = Array.from({ length: 40 }, (_, i) => `Sentence number ${i} says that we roast our own coffee every single morning.`);
    const pieces = toPieces([{ url: "https://c.example/", page: page("Home", ["About", sentences.join(" ")]) }]);
    expect(pieces.length).toBeGreaterThan(2);
    for (const piece of pieces) {
      expect(piece.body.length).toBeLessThanOrEqual(MAX_PIECE);
      expect(piece.body.endsWith(".")).toBe(true);
    }
    expect(pieces.map((p) => p.body).join(" ")).toBe(sentences.join(" "));
  });

  it("cuts a single endless line rather than failing", () => {
    const pieces = toPieces([{ url: "https://c.example/", page: page("Home", ["", "x1".repeat(1500)]) }]);
    expect(pieces.length).toBeGreaterThan(1);
    for (const piece of pieces) expect(piece.body.length).toBeLessThanOrEqual(MAX_PIECE);
  });

  it("stops at the per-page and overall ceilings", () => {
    const many = Array.from({ length: 40 }, (_, i): [string, string] => [`H${i}`, `${long} Item number ${i}.`]);
    const onePage = toPieces([{ url: "https://c.example/", page: page("Home", ...many) }]);
    expect(onePage).toHaveLength(MAX_PIECES_PER_PAGE);
    const pages = Array.from({ length: 12 }, (_, n) => ({ url: `https://c.example/p${n}`, page: page(`P${n}`, ...many.map(([h, t]): [string, string] => [h, `${t} Page ${n}.`])) }));
    expect(toPieces(pages)).toHaveLength(MAX_PIECES);
  });
});

describe("a pasted note into pieces", () => {
  it("keeps a short note whole", () => {
    expect(noteToPieces("Returns", "Returns within 30 days.\nBring the receipt.")).toEqual([{ title: "Returns", body: "Returns within 30 days.\nBring the receipt.", page_url: "" }]);
  });

  it("splits a long note on blank lines and keeps every piece within the limit", () => {
    const paragraph = "Our wholesale price list changes on the first of each month and is sent to every account by email. ";
    const pieces = noteToPieces("Prices", Array.from({ length: 12 }, () => paragraph.repeat(3).trim()).join("\n\n"));
    expect(pieces.length).toBeGreaterThan(2);
    for (const piece of pieces) expect(piece.body.length).toBeLessThanOrEqual(MAX_PIECE);
  });

  it("returns nothing for an empty note", () => {
    expect(noteToPieces("Empty", " \n\n \r\n ")).toEqual([]);
  });

  it("keeps Arabic text intact", () => {
    const [piece] = noteToPieces("الدوام", "نفتح يوميًا من الساعة 9 صباحًا حتى 10 مساءً.");
    expect(piece?.body).toBe("نفتح يوميًا من الساعة 9 صباحًا حتى 10 مساءً.");
  });
});
