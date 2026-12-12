// The one look every HAJIB.AI email shares, copied from the landing page (public/home.html and
// its assets): Geist, medium weight headings with tight tracking, the HAJIB.AI wordmark with its
// teal dot, the hairline under the header, the hero pill, 48px pill buttons and the big wordmark
// that closes the page. Pure: no network, no secrets. Email clients ignore most CSS, so everything is inline,
// laid out with tables, and the wordmark is text so it shows even when images are blocked.

export const BRAND = {
  ink: "#0b1015",
  muted: "#475467",
  faint: "#667085",
  ground: "#f4f7f7",
  surface: "#e8efee",
  line: "#dadede", // ink at 11% over the ground, the landing page hairline
  lineStrong: "#c3c8ca",
  teal: "#00b89c",
  tealInk: "#007a69",
  tealSoft: "#e6f8f4",
  red: "#c4320a",
  redSoft: "#fef3f2",
  amber: "#b54708",
  amberSoft: "#fffaeb",
  // Single quotes only: this sits inside style="..." attributes.
  font: "Geist, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, 'IBM Plex Sans Arabic', sans-serif",
} as const;

// The landing page's own font file. Clients that load web fonts (Apple Mail, iOS) get Geist;
// the rest fall back to the system sans in the stack above.
const FONT_URL = "https://hajib.ai/assets/fonts/geist-latin-wght-normal.woff2";

export type Tone = "normal" | "urgent" | "check";

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const toneColor = (tone: Tone) => (tone === "urgent" ? BRAND.red : tone === "check" ? BRAND.amber : BRAND.teal);

// A soft box for the main thing the email says: a call summary, a caller's message.
export function panel(html: string, tone: Tone = "normal") {
  const bg = tone === "urgent" ? BRAND.redSoft : tone === "check" ? BRAND.amberSoft : BRAND.ground;
  return `<div class="hb-panel-${tone}" style="background:${bg};border-radius:16px;padding:16px 18px;font-size:15px;line-height:1.6;color:${BRAND.ink}" dir="auto">${html}</div>`;
}

// Small rounded labels, like the tags on a call.
export function chips(labels: string[], urgent: string[] = []) {
  return labels
    .map((t) => {
      const hot = urgent.includes(t);
      return `<span class="${hot ? "hb-chip-hot" : "hb-chip"}" style="display:inline-block;margin:0 6px 6px 0;padding:3px 10px;border-radius:999px;background:${hot ? BRAND.redSoft : BRAND.surface};color:${hot ? BRAND.red : BRAND.ink};font-size:12px;font-weight:600">${esc(t)}</span>`;
    })
    .join("");
}

// Label and value pairs, one per line: who called, when, the number to call back.
export function facts(rows: Array<[string, string]>) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.5">${rows
    .map(
      ([k, v]) =>
        `<tr><td class="hb-faint" style="padding:4px 12px 4px 0;color:${BRAND.faint};white-space:nowrap;vertical-align:top;width:1%">${esc(k)}</td><td class="hb-ink" style="padding:4px 0;color:${BRAND.ink};font-weight:500" dir="auto">${esc(v)}</td></tr>`,
    )
    .join("")}</table>`;
}

export function button(href: string, label: string, tone: Tone = "normal") {
  const bg = tone === "urgent" ? BRAND.red : BRAND.teal;
  const fg = tone === "urgent" ? "#ffffff" : BRAND.ink;
  // The landing page button: a 48px pill, medium weight, with its small chevron.
  return `<a href="${esc(href)}" style="display:inline-block;margin:0 8px 8px 0;background:${bg};color:${fg};text-decoration:none;padding:16px 24px;border-radius:999px;font-size:15px;font-weight:500;line-height:16px;white-space:nowrap;mso-padding-alt:0">${esc(label)}&nbsp;&nbsp;&#8250;</a>`;
}

// The landing page's second button: the same pill on a quiet grey.
export function textLink(href: string, label: string) {
  return `<a class="hb-btn2" href="${esc(href)}" style="display:inline-block;margin:0 8px 8px 0;background:${BRAND.surface};color:${BRAND.ink};text-decoration:none;padding:16px 24px;border-radius:999px;font-size:15px;font-weight:500;line-height:16px;white-space:nowrap">${esc(label)}</a>`;
}

export type Layout = {
  preheader: string; // the grey line inboxes show after the subject
  eyebrow: string; // small line above the title: the business name and what this is
  title: string;
  tone?: Tone;
  meta?: string; // one muted line under the title
  body: string; // already-escaped HTML blocks, each wrapped by section()
  actions?: string; // buttons and links
  footnote: string; // why they get this email
  settings?: { href: string; label: string }; // where to switch it off or change who gets it
  siteUrl?: string;
};

export const section = (html: string, top = 16) => `<tr><td class="hb-s" style="padding:${top}px 32px 0">${html}</td></tr>`;

// Dark mode for the clients that honour it (Apple Mail, iOS, Outlook for Mac, some Gmail apps).
// Inline styles stay the light look; these rules only repaint by class. A phone gets tighter edges.
const DARK = { ground: "#0b1015", card: "#151a20", line: "#2c343c", ink: "#f4f7f7", muted: "#b4b9bd", faint: "#919598", link: "#3fd6bb" };
const STYLE = `<style>
@font-face{font-family:'Geist';src:url('${FONT_URL}') format('woff2');font-weight:100 900;font-style:normal}
:root{color-scheme:light dark;supported-color-schemes:light dark}
@media (max-width:600px){.hb-s{padding-left:20px!important;padding-right:20px!important}.hb-title{font-size:26px!important}.hb-outer{padding:0 8px 28px!important}.hb-mark{font-size:44px!important}}
@media (prefers-color-scheme:dark){
body,.hb-ground{background:${DARK.ground}!important}
.hb-card{background:${DARK.card}!important;border-color:${DARK.line}!important}
.hb-ink,.hb-title{color:${DARK.ink}!important}
.hb-muted{color:${DARK.muted}!important}
.hb-faint{color:${DARK.faint}!important}
.hb-link{color:${DARK.link}!important}
.hb-panel-normal{background:#1c2228!important;color:${DARK.ink}!important}
.hb-panel-urgent{background:#33160f!important;color:${DARK.ink}!important}
.hb-panel-check{background:#33240c!important;color:${DARK.ink}!important}
.hb-chip,.hb-tile{background:#232a31!important;color:${DARK.ink}!important}
.hb-chip-hot,.hb-tile-hot{background:#33160f!important}
.hb-rule{border-color:${DARK.line}!important}
.hb-red{color:#ff8a66!important}
.hb-btn2{background:#232a31!important;color:${DARK.ink}!important}
.hb-pill{border-color:#3a434c!important}
.hb-head{border-color:${DARK.line}!important}
.hb-dot{color:${DARK.link}!important}
.hb-badge-urgent{background:#33160f!important;color:#ff8a66!important}
.hb-badge-check{background:#33240c!important;color:#f5b84d!important}
}
</style>`;

export function emailLayout(o: Layout) {
  const tone = o.tone ?? "normal";
  const site = (o.siteUrl || "https://hajib.ai").replace(/\/+$/, "");
  const label = tone === "urgent" ? "Urgent" : tone === "check" ? "Needs a look" : "";
  // The eyebrow is the landing page's hero pill: the first part in ink, the rest muted.
  const [lead, ...rest] = o.eyebrow.split(" · ");
  const wordmark = (size: number, cls = "") =>
    `<span class="hb-ink ${cls}" style="font-size:${size}px;font-weight:500;letter-spacing:${size > 30 ? "-0.045em" : "-0.02em"};line-height:1;color:${BRAND.ink}">HAJIB<span class="hb-dot" style="color:${BRAND.tealInk}">.</span>AI</span>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(o.title)}</title>${STYLE}</head>
<body class="hb-ground" style="margin:0;padding:0;background:${BRAND.ground};font-family:${BRAND.font};color:${BRAND.ink};-webkit-font-smoothing:antialiased">
<div class="preheader" style="display:none;max-height:0;overflow:hidden;opacity:0;color:${BRAND.ground}">${esc(o.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table class="hb-ground" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.ground}"><tr><td class="hb-outer" align="center" style="padding:0 12px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
<tr><td class="hb-head" style="padding:22px 8px;border-bottom:1px solid ${BRAND.line}"><a href="${esc(site)}" aria-label="HAJIB.AI" style="text-decoration:none">${wordmark(22)}</a></td></tr>
<tr><td style="height:28px;line-height:28px;font-size:0">&nbsp;</td></tr>
<tr><td class="hb-card" style="background:#ffffff;border:1px solid ${BRAND.line};border-radius:24px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td class="hb-s" style="padding:32px 32px 0;font-size:13px;line-height:1">${
    label ? `<span class="hb-badge-${tone}" style="display:inline-block;margin:0 6px 6px 0;padding:6px 12px;border-radius:999px;background:${tone === "urgent" ? BRAND.redSoft : BRAND.amberSoft};color:${toneColor(tone)};font-weight:500">${label}</span>` : ""
  }<span class="hb-pill" style="display:inline-block;margin:0 0 6px;padding:5px 12px;border:1px solid ${BRAND.lineStrong};border-radius:999px;white-space:nowrap"><span class="hb-ink" style="color:${BRAND.ink}">${esc(lead)}</span>${
    rest.length ? `<span class="hb-muted" style="color:${BRAND.muted}">&nbsp;&nbsp;${esc(rest.join(" · "))}</span>` : ""
  }</span></td></tr>
<tr><td class="hb-s hb-title" style="padding:14px 32px 0;font-size:32px;line-height:1.1;font-weight:500;letter-spacing:-0.035em;color:${BRAND.ink}" dir="auto">${esc(o.title)}</td></tr>
${o.meta ? `<tr><td class="hb-s hb-muted" style="padding:12px 32px 0;font-size:16px;line-height:1.5;color:${BRAND.muted}">${esc(o.meta)}</td></tr>` : ""}
${o.body}
${o.actions ? `<tr><td class="hb-s" style="padding:28px 32px 0">${o.actions}</td></tr>` : ""}
<tr><td style="height:24px;line-height:24px;font-size:0">&nbsp;</td></tr>
</table></td></tr>
<tr><td style="padding:44px 8px 0"><a href="${esc(site)}" aria-label="HAJIB.AI" style="text-decoration:none">${wordmark(56, "hb-mark")}</a></td></tr>
<tr><td class="hb-faint" style="padding:20px 8px 0;font-size:13px;line-height:1.6;color:${BRAND.faint}">${esc(o.footnote)}${
    o.settings ? ` <a class="hb-faint" href="${esc(o.settings.href)}" style="color:${BRAND.faint};text-decoration:underline">${esc(o.settings.label)}</a>` : ""
  }<br>Sent by <a class="hb-faint" href="${esc(site)}" style="color:${BRAND.faint};text-decoration:underline">HAJIB.AI</a>.</td></tr>
</table></td></tr></table></body></html>`;
}
