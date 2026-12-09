import "server-only";
import { lookup } from "node:dns/promises";
import { isPublicAddress } from "@/lib/core/net-safety";
import { decode, requestOnce } from "@/lib/core/http-get";
import { crawlSite, ROBOT_NAME, type FetchOne, type ReadResult } from "@/lib/core/site-crawl";
import { config } from "./env";

// The network half of reading a website: one request at a time, to public addresses only, with a
// size cap and a time limit. Which requests to make is decided in lib/core/site-crawl.ts.

// Every address a name points to must be public, or we do not connect at all. That closes the
// trick of a name that answers with one public and one private address.
async function resolvePublic(host: string): Promise<{ address: string; family: 4 | 6 } | null> {
  try {
    const found = await lookup(host, { all: true, verbatim: true });
    if (!found.length || !found.every((a) => isPublicAddress(a.address))) return null;
    const pick = found.find((a) => a.family === 4) ?? found[0]!;
    return { address: pick.address, family: pick.family === 6 ? 6 : 4 };
  } catch {
    return null;
  }
}

// One request. The name is looked up and checked first, and the connection goes to exactly the
// address that passed the check.
const fetchOne: FetchOne = async (url, timeoutMs) => {
  const pin = await resolvePublic(url.hostname);
  if (!pin) return null;
  const agent = `Mozilla/5.0 (compatible; ${ROBOT_NAME}/1.0; +${config().siteUrl}/legal/privacy)`;
  const raw = await requestOnce(url, pin, timeoutMs, agent);
  if (!raw) return null;
  const location = raw.headers.location;
  return {
    status: raw.status,
    contentType: String(raw.headers["content-type"] ?? ""),
    location: typeof location === "string" ? location : null,
    text: decode(raw),
  };
};

export function readWebsite(input: string): Promise<ReadResult> {
  return crawlSite(input, fetchOne);
}
