// One web request, made the careful way. Node only: no browser can run this.
//
// The caller has already looked the name up and checked that the address is public. This file
// connects to exactly that address, never follows a redirect by itself, stops reading at a size
// cap, and gives up at a time limit.
import http from "node:http";
import https from "node:https";
import type { LookupFunction } from "node:net";
import zlib from "node:zlib";

export const MAX_BYTES = 1_500_000;

export type Pin = { address: string; family: 4 | 6 };
export type Raw = { status: number; headers: http.IncomingHttpHeaders; body: Buffer };

// One request, to the exact address we just checked. Pinning the address means the name cannot be
// pointed somewhere else between our check and our connection.
export function requestOnce(url: URL, pin: Pin, timeoutMs: number, userAgent: string): Promise<Raw | null> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (value: Raw | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    const pinned: LookupFunction = (_host, options, callback) => {
      if (typeof options === "object" && options.all) callback(null, [{ address: pin.address, family: pin.family }]);
      else callback(null, pin.address, pin.family);
    };
    const secure = url.protocol === "https:";
    const req = (secure ? https : http).request(
      {
        host: url.hostname,
        servername: secure ? url.hostname : undefined,
        port: secure ? 443 : 80,
        path: `${url.pathname}${url.search}`,
        method: "GET",
        agent: false,
        lookup: pinned,
        headers: {
          "user-agent": userAgent,
          accept: "text/html,application/xhtml+xml,text/plain;q=0.8",
          "accept-language": "en,ar;q=0.8",
          "accept-encoding": "gzip, deflate, br",
        },
      },
      (res) => {
        const encoding = String(res.headers["content-encoding"] ?? "").toLowerCase();
        const stream =
          encoding === "gzip" || encoding === "x-gzip"
            ? res.pipe(zlib.createGunzip())
            : encoding === "br"
              ? res.pipe(zlib.createBrotliDecompress())
              : encoding === "deflate"
                ? res.pipe(zlib.createInflate())
                : res;
        const chunks: Buffer[] = [];
        let size = 0;
        const finish = () => done({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks) });
        stream.on("data", (chunk: Buffer) => {
          const room = MAX_BYTES - size;
          if (room <= 0) return;
          chunks.push(chunk.length > room ? chunk.subarray(0, room) : chunk);
          size += Math.min(chunk.length, room);
          if (size >= MAX_BYTES) {
            // Enough to work with. Stop downloading, and stop a compressed bomb from unpacking further.
            finish();
            req.destroy();
          }
        });
        stream.on("end", finish);
        stream.on("error", () => (chunks.length ? finish() : done(null)));
        res.on("error", () => (chunks.length ? finish() : done(null)));
      },
    );
    const timer = setTimeout(() => {
      req.destroy();
      done(null);
    }, timeoutMs);
    req.on("error", () => done(null));
    req.end();
  });
}

export function decode(raw: Raw): string {
  const type = String(raw.headers["content-type"] ?? "");
  const named = /charset=["']?([\w-]+)/i.exec(type)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(raw.body.subarray(0, 2048).toString("latin1"))?.[1];
  try {
    return new TextDecoder(named ?? "utf-8").decode(raw.body);
  } catch {
    return new TextDecoder("utf-8").decode(raw.body);
  }
}
