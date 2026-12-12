// The one look every HAJIB.AI email shares, built from the site's own identity: the ink and
// teal of the logo, the soft sky ground, the pill button and the HAJIB.AI wordmark with its teal
// dot. Pure: no network, no secrets. Email clients ignore most CSS, so everything is inline,
// laid out with tables, and the wordmark is text so it shows even when images are blocked.

export const BRAND = {
  ink: "#0b1015",
  muted: "#475467",
  faint: "#667085",
  ground: "#f4f7f7",
  surface: "#e8efee",
  line: "#dde5e4",
  teal: "#00b89c",
  tealInk: "#007a69",
  tealSoft: "#e6f8f4",
  red: "#c4320a",
  redSoft: "#fef3f2",
  amber: "#b54708",
  amberSoft: "#fffaeb",
  // Single quotes only: this sits inside style="..." attributes.
  font: "Geist, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, 'IBM Plex Sans Arabic', sans-serif",
} as const;

// The app icon, served from the live site. A blocked image leaves the text wordmark on its own.
const ICON = "https://hajib.ai/app-icon-192.png";

export type Tone = "normal" | "urgent" | "check";

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const toneColor = (tone: Tone) => (tone === "urgent" ? BRAND.red : tone === "check" ? BRAND.amber : BRAND.teal);

// A soft box for the main thing the email says: a call summary, a caller's message.
export function panel(html: string, tone: Tone = "normal") {
  const bg = tone === "urgent" ? BRAND.redSoft : tone === "check" ? BRAND.amberSoft : BRAND.tealSoft;
  return `<div style="background:${bg};border-left:3px solid ${toneColor(tone)};border-radius:12px;padding:14px 16px;font-size:15px;line-height:1.6;color:${BRAND.ink}" dir="auto">${html}</div>`;
}

// Small rounded labels, like the tags on a call.
export function chips(labels: string[], urgent: string[] = []) {
  return labels
    .map((t) => {
      const hot = urgent.includes(t);
      return `<span style="display:inline-block;margin:0 6px 6px 0;padding:3px 10px;border-radius:999px;background:${hot ? BRAND.redSoft : BRAND.surface};color:${hot ? BRAND.red : BRAND.ink};font-size:12px;font-weight:600">${esc(t)}</span>`;
    })
    .join("");
}

// Label and value pairs, one per line: who called, when, the number to call back.
export function facts(rows: Array<[string, string]>) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.5">${rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:4px 12px 4px 0;color:${BRAND.faint};white-space:nowrap;vertical-align:top;width:1%">${esc(k)}</td><td style="padding:4px 0;color:${BRAND.ink};font-weight:500" dir="auto">${esc(v)}</td></tr>`,
    )
    .join("")}</table>`;
}

export function button(href: string, label: string, tone: Tone = "normal") {
  const bg = tone === "urgent" ? BRAND.red : BRAND.teal;
  const fg = tone === "urgent" ? "#ffffff" : BRAND.ink;
  return `<a href="${esc(href)}" style="display:inline-block;background:${bg};color:${fg};text-decoration:none;padding:12px 22px;border-radius:999px;font-size:15px;font-weight:600;line-height:1">${esc(label)}</a>`;
}

export function textLink(href: string, label: string) {
  return `<a href="${esc(href)}" style="color:${BRAND.tealInk};font-size:14px;font-weight:600;text-decoration:none;white-space:nowrap;display:inline-block;padding:8px 0">${esc(label)}</a>`;
}

export type Layout = {
  preheader: string; // the grey line inboxes show after the subject
  eyebrow: string; // small line above the title: the business name and what this is
  title: string;
  tone?: Tone;
  meta?: string; // one muted line under the title
  body: string; // already-escaped HTML blocks, each wrapped by section()
  actions?: string; // buttons and links
  footnote: string; // why they get this email and how to switch it off
  siteUrl?: string;
};

export const section = (html: string, top = 16) => `<tr><td style="padding:${top}px 28px 0">${html}</td></tr>`;

export function emailLayout(o: Layout) {
  const tone = o.tone ?? "normal";
  const site = (o.siteUrl || "https://hajib.ai").replace(/\/+$/, "");
  const label = tone === "urgent" ? "Urgent" : tone === "check" ? "Needs a look" : "";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(o.title)}</title></head>
<body style="margin:0;padding:0;background:${BRAND.ground};font-family:${BRAND.font};color:${BRAND.ink};-webkit-font-smoothing:antialiased">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${BRAND.ground}">${esc(o.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.ground}"><tr><td align="center" style="padding:28px 12px 36px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 4px 16px"><a href="${esc(site)}" style="text-decoration:none;color:${BRAND.ink}"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="padding-right:10px;vertical-align:middle"><img src="${ICON}" width="30" height="30" alt="" style="display:block;border:0;border-radius:8px"></td><td style="vertical-align:middle;font-size:19px;font-weight:700;letter-spacing:-0.02em;color:${BRAND.ink}">HAJIB<span style="color:${BRAND.teal}">.</span>AI</td></tr></table></a></td></tr>
<tr><td style="background:#ffffff;border:1px solid ${BRAND.line};border-radius:18px;overflow:hidden">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="height:4px;line-height:4px;font-size:0;background:${toneColor(tone)}">&nbsp;</td></tr>
<tr><td style="padding:24px 28px 0;font-size:13px;color:${BRAND.faint}">${
    label ? `<span style="display:inline-block;margin-right:8px;padding:2px 9px;border-radius:999px;background:${tone === "urgent" ? BRAND.redSoft : BRAND.amberSoft};color:${toneColor(tone)};font-weight:600">${label}</span>` : ""
  }${esc(o.eyebrow)}</td></tr>
<tr><td style="padding:8px 28px 0;font-size:24px;line-height:1.25;font-weight:600;letter-spacing:-0.02em;color:${BRAND.ink}" dir="auto">${esc(o.title)}</td></tr>
${o.meta ? `<tr><td style="padding:8px 28px 0;font-size:14px;color:${BRAND.muted}">${esc(o.meta)}</td></tr>` : ""}
${o.body}
${o.actions ? `<tr><td style="padding:24px 28px 0">${o.actions}</td></tr>` : ""}
<tr><td style="height:28px;line-height:28px;font-size:0">&nbsp;</td></tr>
</table></td></tr>
<tr><td style="padding:20px 6px 0;font-size:12px;line-height:1.6;color:${BRAND.faint}">${esc(o.footnote)}<br>Sent by <a href="${esc(site)}" style="color:${BRAND.faint};text-decoration:underline">HAJIB.AI</a>.</td></tr>
</table></td></tr></table></body></html>`;
}
