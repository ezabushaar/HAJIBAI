import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  {
    key: "Content-Security-Policy",
    value: [
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "object-src 'none'",
      "form-action 'self' https://checkout.stripe.com https://billing.stripe.com",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The homepage and the industry pages are static pages built with the taste-skill kit (public/assets):
  // public/home.html, home-ar.html, for/<industry>.html and ar/for/<industry>.html. The live demo stays
  // a React page at /try/<industry>.
  async rewrites() {
    return { beforeFiles: [
        { source: "/", destination: "/home.html" },
        { source: "/ar", destination: "/home-ar.html" },
        { source: "/for/:slug([a-z-]+)", destination: "/for/:slug.html" },
        { source: "/ar/for/:slug([a-z-]+)", destination: "/ar/for/:slug.html" },
        // The blog: static pages built from content/blog by scripts/build-blog.mjs.
        { source: "/blog", destination: "/blog/index.html" },
        { source: "/blog/:slug([a-z0-9-]+)", destination: "/blog/:slug.html" },
      ], afterFiles: [], fallback: [] };
  },
  async headers() {
    // The website chat window is put inside customers' own sites, so it alone may be framed.
    const chatHeaders = securityHeaders
      .filter((h) => h.key !== "X-Frame-Options")
      .map((h) => (h.key === "Content-Security-Policy" ? { ...h, value: h.value.replace("frame-ancestors 'none'", "frame-ancestors *") } : h));
    return [
      { source: "/((?!chat/).*)", headers: securityHeaders },
      { source: "/chat/:path*", headers: chatHeaders },
    ];
  },
};
export default nextConfig;
