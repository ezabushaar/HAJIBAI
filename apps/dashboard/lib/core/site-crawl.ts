// The order of work when reading a website: rules first, then the page, then a few more pages.
// The one thing this file cannot do is touch the network. It is handed a function that makes a
// single request, which keeps every decision here testable: what may be requested, which
// redirects are followed, when to stop.
import { normalizeSiteUrl, sameSite } from "./net-safety";
import { extractPage, pageKey, parseRobots, pickLinks, toPieces, type Page, type Piece } from "./site-reader";

export const ROBOT_NAME = "HajibBot";
export const MAX_PAGES = 8;
const MAX_HOPS = 4;
const PAGE_TIMEOUT_MS = 8_000;
const ROBOTS_TIMEOUT_MS = 5_000;
const TOTAL_MS = 24_000;

// One answer from one address. No redirect was followed to produce it.
export type Got = { status: number; contentType: string; location: string | null; text: string };
// Makes exactly one request. Returns null when the address could not be reached or was not safe to reach.
export type FetchOne = (url: URL, timeoutMs: number) => Promise<Got | null>;

export type ReadProblem = "address" | "unreachable" | "refused" | "robots" | "not_a_page" | "empty";
export type ReadResult =
  | { ok: true; title: string; url: string; pieces: Piece[]; pages: number }
  | { ok: false; problem: ReadProblem };

const isPage = (got: Got) => /text\/html|application\/xhtml\+xml/i.test(got.contentType);
const pathOf = (url: URL) => `${url.pathname}${url.search}`;

export async function crawlSite(input: string, fetchOne: FetchOne, now: () => number = Date.now): Promise<ReadResult> {
  const typed = normalizeSiteUrl(input);
  if (!typed) return { ok: false, problem: "address" };
  const deadline = now() + TOTAL_MS;

  // Follows redirects by hand so every hop gets the same checks as the first address. Inside a
  // site only redirects that stay on it are followed. The first address may move to another
  // name ("example.com" to "example.shop"), and then that name is the site.
  const get = async (start: URL, site: URL | null, limitMs: number): Promise<{ got: Got; url: URL } | null> => {
    let url = start;
    for (let hop = 0; hop <= MAX_HOPS; hop++) {
      const left = Math.min(deadline - now(), limitMs);
      if (left < 500) return null;
      const got = await fetchOne(url, left);
      if (!got) return null;
      if (got.status >= 300 && got.status < 400 && got.location) {
        let next: URL | null = null;
        try {
          next = normalizeSiteUrl(new URL(got.location, url).toString());
        } catch {
          next = null;
        }
        if (!next || (site && !sameSite(next, site))) return null;
        url = next;
        continue;
      }
      return { got, url };
    }
    return null;
  };

  const robotsFor = async (site: URL): Promise<((path: string) => boolean) | null> => {
    const res = await get(new URL("/robots.txt", site), site, ROBOTS_TIMEOUT_MS);
    // No answer or a server error: we cannot know the rules, so we treat the site as closed.
    if (!res || res.got.status >= 500) return null;
    // No robots file, or one we may not see: the convention is that nothing is closed.
    if (res.got.status !== 200) return () => true;
    return parseRobots(res.got.text.slice(0, 200_000), ROBOT_NAME);
  };

  let may = await robotsFor(typed);
  if (!may) return { ok: false, problem: "unreachable" };
  if (!may(pathOf(typed))) return { ok: false, problem: "robots" };

  const first = await get(typed, null, PAGE_TIMEOUT_MS);
  if (!first) return { ok: false, problem: "unreachable" };
  if ([401, 403, 429].includes(first.got.status)) return { ok: false, problem: "refused" };
  if (first.got.status !== 200) return { ok: false, problem: "unreachable" };
  if (!isPage(first.got)) return { ok: false, problem: "not_a_page" };

  const site = first.url;
  if (!sameSite(site, typed)) {
    // The address moved to another name. That name has its own rules.
    may = await robotsFor(site);
    if (!may) return { ok: false, problem: "unreachable" };
  }
  if (!may(pathOf(site))) return { ok: false, problem: "robots" };
  const allowed = may;

  const home = extractPage(first.got.text, site);
  const pages: Array<{ url: string; page: Page }> = [{ url: site.toString(), page: home }];
  const seen = new Set([pageKey(site)]);
  const queue = pickLinks(home.links, site, MAX_PAGES * 2).filter((link) => allowed(pathOf(new URL(link))));

  const worker = async () => {
    while (queue.length && pages.length < MAX_PAGES && now() < deadline - 1_000) {
      const target = normalizeSiteUrl(queue.shift()!);
      if (!target || !sameSite(target, site)) continue;
      const res = await get(target, site, PAGE_TIMEOUT_MS);
      if (!res || res.got.status !== 200 || !isPage(res.got)) continue;
      const key = pageKey(res.url);
      // A redirect inside the site can land on a page the rules close, or one we already have.
      if (seen.has(key) || !allowed(pathOf(res.url)) || pages.length >= MAX_PAGES) continue;
      seen.add(key);
      pages.push({ url: res.url.toString(), page: extractPage(res.got.text, res.url) });
    }
  };
  await Promise.all([worker(), worker(), worker()]);

  const pieces = toPieces(pages);
  if (pieces.reduce((sum, p) => sum + p.body.length, 0) < 200) return { ok: false, problem: "empty" };
  return { ok: true, title: home.title, url: site.toString(), pieces, pages: new Set(pieces.map((p) => p.page_url)).size };
}
