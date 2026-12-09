// Which addresses the website reader may connect to.
//
// The reader fetches an address a customer typed. Without these checks that is a way to make our
// server talk to things only our server can reach: its own machine, a private network, a cloud
// metadata service. So: public web addresses only, by name, on the standard ports.
import { BlockList, isIP } from "node:net";

const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], // "this network"
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local, including cloud metadata
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // protocol assignments
  ["192.0.2.0", 24], // documentation
  ["192.88.99.0", 24], // 6to4 relay
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // documentation
  ["203.0.113.0", 24], // documentation
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved, including broadcast
] as const) {
  blocked.addSubnet(net, bits, "ipv4");
}
for (const [net, bits] of [
  ["::", 128], // unspecified
  ["::1", 128], // loopback
  ["64:ff9b::", 96], // NAT64: wraps an IPv4 address
  ["64:ff9b:1::", 48], // local NAT64
  ["100::", 64], // discard
  ["2001::", 23], // protocol assignments, including Teredo
  ["2001:db8::", 32], // documentation
  ["2002::", 16], // 6to4: wraps an IPv4 address
  ["fc00::", 7], // unique local
  ["fe80::", 10], // link-local
  ["ff00::", 8], // multicast
] as const) {
  blocked.addSubnet(net, bits, "ipv6");
}

// True only for an address on the public internet.
export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, "ipv4");
  if (family !== 6) return false;
  // An IPv4 address written inside an IPv6 one ("::ffff:10.0.0.1") is judged as the IPv4 address.
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address) ?? /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(address);
  if (mapped) {
    if (mapped[2] === undefined) return isPublicAddress(mapped[1]!);
    const hi = Number.parseInt(mapped[1]!, 16);
    const lo = Number.parseInt(mapped[2], 16);
    return isPublicAddress(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
  }
  return !blocked.check(address, "ipv6");
}

const BAD_SUFFIXES = [".local", ".localhost", ".internal", ".intranet", ".lan", ".home", ".corp", ".test", ".invalid", ".onion", ".arpa"];

// Turns what a person typed ("example.com", "https://example.com/about") into a web address we are
// willing to read, or null. Names only: an address made of numbers is refused, so are odd ports,
// sign-in details in the address, and names that only mean something inside a private network.
export function normalizeSiteUrl(input: string): URL | null {
  const text = input.trim();
  if (!text || text.length > 500 || /\s/.test(text)) return null;
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password) return null;
  if (url.port) return null; // the standard port is already removed by the parser, anything left is non-standard
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!host.includes(".") || host.length > 253) return null;
  if (isIP(host) || host.startsWith("[") || /^[0-9.]+$/.test(host) || /^0x/i.test(host)) return null;
  if (host === "localhost" || BAD_SUFFIXES.some((suffix) => host.endsWith(suffix))) return null;
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host)) return null; // punycode names pass, raw symbols do not
  url.hostname = host;
  url.hash = "";
  return url;
}

// "www.example.com" and "example.com" are the same site for our purposes.
export const siteKey = (host: string) => host.toLowerCase().replace(/^www\./, "");
export const sameSite = (a: URL, b: URL) => siteKey(a.hostname) === siteKey(b.hostname);
