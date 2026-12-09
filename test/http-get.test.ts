import http from "node:http";
import type { AddressInfo } from "node:net";
import zlib from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { decode, MAX_BYTES, requestOnce, type Raw } from "../apps/dashboard/lib/core/http-get.js";

// A real server on this machine, reached the way production reaches a website: by a name that is
// never looked up, connected to the one address we pinned. The production code only ever pins
// public addresses. Pinning this machine here is what lets the wire-level behaviour be tested.
const PIN = { address: "127.0.0.1", family: 4 } as const;
const AGENT = "HajibBot-test/1.0";
const seen: Array<{ url: string; host: string; agent: string }> = [];
let server: http.Server;
let canBind = true;

const arabic1256 = Buffer.from([0xe3, 0xd1, 0xcd, 0xc8, 0xc7]); // "مرحبا" in windows-1256

beforeAll(async () => {
  server = http.createServer((req, res) => {
    seen.push({ url: req.url ?? "", host: req.headers.host ?? "", agent: String(req.headers["user-agent"] ?? "") });
    const path = (req.url ?? "").split("?")[0];
    if (path === "/plain") return void res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end("<p>hello</p>");
    if (path === "/gzip") return void res.writeHead(200, { "content-type": "text/html", "content-encoding": "gzip" }).end(zlib.gzipSync("<p>zipped</p>"));
    if (path === "/br") return void res.writeHead(200, { "content-type": "text/html", "content-encoding": "br" }).end(zlib.brotliCompressSync("<p>brotli</p>"));
    if (path === "/deflate") return void res.writeHead(200, { "content-type": "text/html", "content-encoding": "deflate" }).end(zlib.deflateSync("<p>deflated</p>"));
    if (path === "/broken-gzip") return void res.writeHead(200, { "content-type": "text/html", "content-encoding": "gzip" }).end("this is not gzip");
    if (path === "/moved") return void res.writeHead(301, { location: "/target" }).end();
    if (path === "/target") return void res.writeHead(200, { "content-type": "text/html" }).end("target");
    if (path === "/huge") {
      res.writeHead(200, { "content-type": "text/html" });
      const block = Buffer.alloc(256 * 1024, "a");
      let sent = 0;
      const push = () => {
        while (sent < 40 && res.write(block)) sent++;
        if (sent < 40 && !res.destroyed) res.once("drain", push);
        else res.end();
      };
      return void push();
    }
    if (path === "/bomb") return void res.writeHead(200, { "content-type": "text/html", "content-encoding": "gzip" }).end(zlib.gzipSync(Buffer.alloc(60 * 1024 * 1024)));
    if (path === "/silent") return; // never answers
    if (path === "/arabic-header") return void res.writeHead(200, { "content-type": "text/html; charset=windows-1256" }).end(arabic1256);
    if (path === "/arabic-meta") return void res.writeHead(200, { "content-type": "text/html" }).end(Buffer.concat([Buffer.from('<meta charset="windows-1256">'), arabic1256]));
    if (path === "/odd-charset") return void res.writeHead(200, { "content-type": "text/html; charset=klingon-9" }).end("plain text");
    res.writeHead(404).end();
  });
  await new Promise<void>((resolve) => {
    server.once("error", () => {
      canBind = false;
      resolve();
    });
    server.listen(80, "127.0.0.1", () => resolve());
  });
});

afterAll(async () => {
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
});

const get = (path: string, timeoutMs = 4_000) => requestOnce(new URL(`http://a-name-that-is-never-looked-up.example${path}`), PIN, timeoutMs, AGENT);
const text = (raw: Raw | null) => (raw ? decode(raw) : null);

describe("one careful web request", () => {
  it("can open the test port", () => {
    // If this fails the environment does not allow a local server on the standard web port, and
    // the tests below cannot say anything.
    expect(canBind && (server.address() as AddressInfo).port).toBe(80);
  });

  it("connects to the pinned address without looking the name up, and sends the name and our identity", async () => {
    seen.length = 0;
    const raw = await get("/plain?lang=ar");
    expect(raw?.status).toBe(200);
    expect(text(raw)).toBe("<p>hello</p>");
    expect(seen).toEqual([{ url: "/plain?lang=ar", host: "a-name-that-is-never-looked-up.example", agent: AGENT }]);
  });

  it.each([
    ["/gzip", "<p>zipped</p>"],
    ["/br", "<p>brotli</p>"],
    ["/deflate", "<p>deflated</p>"],
  ])("unpacks %s", async (path, expected) => {
    expect(text(await get(path))).toBe(expected);
  });

  it("gives up quietly on a body that claims to be compressed and is not", async () => {
    expect(await get("/broken-gzip")).toBeNull();
  });

  it("reports a redirect and does not follow it", async () => {
    seen.length = 0;
    const raw = await get("/moved");
    expect(raw?.status).toBe(301);
    expect(raw?.headers.location).toBe("/target");
    expect(seen.map((s) => s.url)).toEqual(["/moved"]);
  });

  it("stops reading a very large page at the size cap", async () => {
    const started = Date.now();
    const raw = await get("/huge");
    expect(raw?.body.length).toBe(MAX_BYTES);
    expect(Date.now() - started).toBeLessThan(3_000);
  });

  it("stops unpacking a compression bomb at the size cap", async () => {
    const raw = await get("/bomb");
    expect(raw?.body.length).toBe(MAX_BYTES);
  });

  it("gives up at the time limit when a server never answers", async () => {
    const started = Date.now();
    expect(await get("/silent", 400)).toBeNull();
    const took = Date.now() - started;
    expect(took).toBeGreaterThanOrEqual(350);
    expect(took).toBeLessThan(2_000);
  });

  it("returns nothing when the connection is refused", async () => {
    // Nothing listens on the secure port of this machine.
    expect(await requestOnce(new URL("https://a-name-that-is-never-looked-up.example/"), PIN, 2_000, AGENT)).toBeNull();
  });

  it("returns other statuses as they are", async () => {
    expect((await get("/missing"))?.status).toBe(404);
  });
});

describe("turning bytes into text", () => {
  it("uses the character set the server names", async () => {
    expect(text(await get("/arabic-header"))).toBe("مرحبا");
  });

  it("uses the character set the page names when the server names none", async () => {
    expect(text(await get("/arabic-meta"))).toContain("مرحبا");
  });

  it("falls back to UTF-8 for a character set it does not know", async () => {
    expect(text(await get("/odd-charset"))).toBe("plain text");
  });
});
