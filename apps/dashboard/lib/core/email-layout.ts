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
  // A table cell with bgcolor as well as the CSS background: strict mail cleaners drop CSS backgrounds but keep bgcolor.
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="hb-panel-${tone}" bgcolor="${bg}" style="background:${bg};border-radius:16px;padding:16px 18px;font-size:15px;line-height:1.6;color:${BRAND.ink}" dir="auto">${html}</td></tr></table>`;
}

// Small rounded labels, like the tags on a call.
export function chips(labels: string[], urgent: string[] = []) {
  return labels
    .map((t) => {
      const hot = urgent.includes(t);
      return `<span class="${hot ? "hb-chip-hot" : "hb-chip"}" style="display:inline-block;margin:0 6px 6px 0;padding:2px 9px;border-radius:999px;border:1px solid ${hot ? "#f6c9bb" : BRAND.line};background:${hot ? BRAND.redSoft : BRAND.surface};color:${hot ? BRAND.red : BRAND.ink};font-size:12px;font-weight:600">${esc(t)}</span>`;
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
  // The landing page button: a 48px pill, medium weight, with its small chevron. Built as a
  // coloured table cell around the link (a bulletproof button), so the colour survives mail cleaners.
  return `<table class="hb-lift" role="presentation" cellpadding="0" cellspacing="0" style="display:inline-table;margin:0 8px 8px 0"><tr><td class="hb-btn-cell" bgcolor="${bg}" style="background:${bg};border-radius:999px"><a class="hb-btn" href="${esc(href)}" style="display:inline-block;background:${bg};color:${fg};text-decoration:none;padding:16px 24px;border-radius:999px;font-size:15px;font-weight:500;line-height:16px;white-space:nowrap;mso-padding-alt:0">${esc(label)}&nbsp;&nbsp;<span class="hb-chev" style="display:inline-block">&#8250;</span></a></td></tr></table>`;
}

// The landing page's second button: the same pill on a quiet grey.
export function textLink(href: string, label: string) {
  return `<table class="hb-lift" role="presentation" cellpadding="0" cellspacing="0" style="display:inline-table;margin:0 8px 8px 0"><tr><td class="hb-btn2" bgcolor="${BRAND.surface}" style="background:${BRAND.surface};border-radius:999px"><a class="hb-btn2" href="${esc(href)}" style="display:inline-block;background:${BRAND.surface};color:${BRAND.ink};text-decoration:none;padding:16px 24px;border-radius:999px;font-size:15px;font-weight:500;line-height:16px;white-space:nowrap">${esc(label)}</a></td></tr></table>`;
}

export type Layout = {
  preheader: string; // the grey line inboxes show after the subject
  eyebrow: string; // small line above the title: the business name and what this is
  title: string;
  tone?: Tone;
  meta?: string; // one muted line under the title
  live?: boolean; // an alert about a call or message: a pulsing dot in the label at the top
  wave?: boolean; // a call: the landing page's voice bars before the meta line
  body: string; // already-escaped HTML blocks, each wrapped by section()
  actions?: string; // buttons and links
  footnote: string; // why they get this email
  settings?: { href: string; label: string }; // where to switch it off or change who gets it
  siteUrl?: string;
};

export const section = (html: string, top = 16) => `<tr><td class="hb-s hb-rise" style="padding:${top}px 32px 0">${html}</td></tr>`;

// Dark mode for the clients that honour it (Apple Mail, iOS, Outlook for Mac, some Gmail apps).
// Inline styles stay the light look; these rules only repaint by class. A phone gets tighter edges.
const DARK = { ground: "#0b1015", card: "#151a20", line: "#2c343c", ink: "#f4f7f7", muted: "#b4b9bd", faint: "#919598", link: "#3fd6bb" };
const STYLE = `<style>
@font-face{font-family:'Geist';src:url('${FONT_URL}') format('woff2');font-weight:100 900;font-style:normal}
:root{color-scheme:light dark;supported-color-schemes:light dark}
@media (max-width:600px){.hb-s{padding-left:20px!important;padding-right:20px!important}.hb-title{font-size:26px!important}.hb-outer{padding:0 8px 28px!important}.hb-mark{font-size:44px!important}}
.hb-lift{transition:transform 180ms cubic-bezier(.2,.8,.2,1),filter 180ms}
.hb-lift:hover{filter:brightness(.94);transform:translateY(-1px)}
.hb-chev{transition:transform 180ms cubic-bezier(.2,.8,.2,1)}
.hb-lift:hover .hb-chev{transform:translateX(3px)}
.hb-row .hb-link:hover{text-decoration:underline!important}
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
.hb-chip,.hb-tile{background:#232a31!important;color:${DARK.ink}!important;border-color:#2c343c!important}
.hb-chip-hot,.hb-tile-hot{background:#33160f!important;border-color:#5a2516!important}
.hb-rule{border-color:${DARK.line}!important}
.hb-red{color:#ff8a66!important}
.hb-btn2{background:#232a31!important;color:${DARK.ink}!important}
.hb-pill{border-color:#3a434c!important}
.hb-head{border-color:${DARK.line}!important}
.hb-dot{color:${DARK.link}!important}
.hb-badge-urgent{background:#33160f!important;color:#ff8a66!important;border-color:#5a2516!important}
.hb-badge-check{background:#33240c!important;color:#f5b84d!important;border-color:#5a4214!important}
}
</style>`;

// Motion, from the landing page: things rise in on open, the live dot pulses, the voice bars
// move. Apple Mail and iOS Mail play it; Gmail and Outlook show the same email standing still.
// Its own block, so a client that throws it away keeps the one above. Off for reduce motion.
const MOTION = `<style>
@media (prefers-reduced-motion:no-preference){
@keyframes hb-rise{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes hb-fade{from{opacity:0}to{opacity:1}}
@keyframes hb-ring{0%{box-shadow:0 0 0 0 rgba(0,184,156,.5)}70%,100%{box-shadow:0 0 0 7px rgba(0,184,156,0)}}
@keyframes hb-ring-red{0%{box-shadow:0 0 0 0 rgba(196,50,10,.5)}70%,100%{box-shadow:0 0 0 7px rgba(196,50,10,0)}}
@keyframes hb-voice{0%,100%{transform:scaleY(.45)}50%{transform:scaleY(1)}}
.hb-card{animation:hb-rise 700ms cubic-bezier(.2,.8,.2,1) both}
.hb-rise{animation:hb-rise 600ms cubic-bezier(.2,.8,.2,1) both}
.hb-card tr:nth-child(1) .hb-rise{animation-delay:120ms}
.hb-card tr:nth-child(2) .hb-rise{animation-delay:200ms}
.hb-card tr:nth-child(3) .hb-rise{animation-delay:280ms}
.hb-card tr:nth-child(4) .hb-rise{animation-delay:360ms}
.hb-card tr:nth-child(5) .hb-rise{animation-delay:440ms}
.hb-card tr:nth-child(6) .hb-rise{animation-delay:520ms}
.hb-card tr:nth-child(7) .hb-rise{animation-delay:600ms}
.hb-card tr:nth-child(n+8) .hb-rise{animation-delay:680ms}
.hb-tile,.hb-tile-hot{animation:hb-fade 500ms ease-out both}
.hb-t1{animation-delay:420ms}.hb-t2{animation-delay:500ms}.hb-t3{animation-delay:580ms}.hb-t4{animation-delay:660ms}
.hb-pulse{animation:hb-ring 2.4s cubic-bezier(.2,0,0,1) infinite}
.hb-pulse-urgent{animation:hb-ring-red 1.6s cubic-bezier(.2,0,0,1) infinite}
.hb-bar{transform-origin:center;animation:hb-voice 1.6s cubic-bezier(.2,0,0,1) infinite}
.hb-bar:nth-child(2){animation-delay:-.2s}.hb-bar:nth-child(3){animation-delay:-.5s}.hb-bar:nth-child(4){animation-delay:-.8s}.hb-bar:nth-child(5){animation-delay:-1.1s}
.hb-mark{display:inline-block;animation:hb-fade 900ms ease-out 700ms both}
}
</style>`;

// The landing page's voice bars. Standing still they read as a small waveform.
const waveBars = () =>
  `<span aria-hidden="true" style="display:inline-block;vertical-align:-2px;margin-right:10px;height:18px;line-height:18px">${[8, 14, 18, 12, 7]
    .map((h) => `<span class="hb-bar" style="display:inline-block;vertical-align:middle;width:0;height:${h}px;border-left:3px solid ${BRAND.teal};margin-right:2px;border-radius:2px"></span>`)
    .join("")}</span>`;

export function emailLayout(o: Layout) {
  const tone = o.tone ?? "normal";
  const site = (o.siteUrl || "https://hajib.ai").replace(/\/+$/, "");
  const label = tone === "urgent" ? "Urgent" : tone === "check" ? "Needs a look" : "";
  // The eyebrow is the landing page's hero pill: the first part in ink, the rest muted.
  const [lead, ...rest] = o.eyebrow.split(" · ");
  const wordmark = (size: number, cls = "") =>
    `<span class="hb-ink ${cls}" style="font-size:${size}px;font-weight:500;letter-spacing:${size > 30 ? "-0.045em" : "-0.02em"};line-height:1;color:${BRAND.ink}">HAJIB<span class="hb-dot" style="color:${BRAND.tealInk}">.</span>AI</span>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(o.title)}</title>${STYLE}${MOTION}</head>
<body class="hb-ground" bgcolor="${BRAND.ground}" style="margin:0;padding:0;background:${BRAND.ground};font-family:${BRAND.font};color:${BRAND.ink};-webkit-font-smoothing:antialiased">
<div class="preheader" style="display:none;max-height:0;overflow:hidden;opacity:0;color:${BRAND.ground}">${esc(o.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table class="hb-ground" role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${BRAND.ground}" style="background:${BRAND.ground}"><tr><td class="hb-outer" align="center" style="padding:0 12px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
<tr><td class="hb-head" style="padding:22px 8px;border-bottom:1px solid ${BRAND.line}"><a href="${esc(site)}" aria-label="HAJIB.AI" style="text-decoration:none">${wordmark(22)}</a></td></tr>
<tr><td style="height:28px;line-height:28px;font-size:0">&nbsp;</td></tr>
<tr><td class="hb-card" bgcolor="#ffffff" style="background:#ffffff;border:1px solid ${BRAND.line};border-radius:24px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td class="hb-s hb-rise" style="padding:32px 32px 0;font-size:13px;line-height:1">${
    label ? `<span class="hb-badge-${tone}" style="display:inline-block;margin:0 6px 6px 0;padding:5px 11px;border-radius:999px;border:1px solid ${tone === "urgent" ? "#f6c9bb" : "#f7dc9c"};background:${tone === "urgent" ? BRAND.redSoft : BRAND.amberSoft};color:${toneColor(tone)};font-weight:500">${label}</span>` : ""
  }<span class="hb-pill" style="display:inline-block;margin:0 0 6px;padding:5px 12px;border:1px solid ${BRAND.lineStrong};border-radius:999px;white-space:nowrap">${
    o.live ? `<span class="${tone === "urgent" ? "hb-pulse-urgent" : "hb-pulse"}" style="display:inline-block;width:0;height:0;border:3.5px solid ${tone === "urgent" ? BRAND.red : BRAND.teal};margin-right:8px;vertical-align:1px;border-radius:999px"></span>` : ""
  }<span class="hb-ink" style="color:${BRAND.ink}">${esc(lead)}</span>${
    rest.length ? `<span class="hb-muted" style="color:${BRAND.muted}">&nbsp;&nbsp;${esc(rest.join(" · "))}</span>` : ""
  }</span></td></tr>
<tr><td class="hb-s hb-title hb-rise" style="padding:14px 32px 0;font-size:32px;line-height:1.1;font-weight:500;letter-spacing:-0.035em;color:${BRAND.ink}" dir="auto">${esc(o.title)}</td></tr>
${o.meta ? `<tr><td class="hb-s hb-muted hb-rise" style="padding:12px 32px 0;font-size:16px;line-height:1.5;color:${BRAND.muted}">${o.wave ? waveBars() : ""}${esc(o.meta)}</td></tr>` : ""}
${o.body}
${o.actions ? `<tr><td class="hb-s hb-rise" style="padding:28px 32px 0">${o.actions}</td></tr>` : ""}
<tr><td style="height:24px;line-height:24px;font-size:0">&nbsp;</td></tr>
</table></td></tr>
<tr><td style="padding:44px 8px 0"><a href="${esc(site)}" aria-label="HAJIB.AI" style="text-decoration:none">${wordmark(56, "hb-mark")}</a></td></tr>
<tr><td class="hb-faint" style="padding:20px 8px 0;font-size:13px;line-height:1.6;color:${BRAND.faint}">${esc(o.footnote)}${
    o.settings ? ` <a class="hb-faint" href="${esc(o.settings.href)}" style="color:${BRAND.faint};text-decoration:underline">${esc(o.settings.label)}</a>` : ""
  }<br>Sent by <a class="hb-faint" href="${esc(site)}" style="color:${BRAND.faint};text-decoration:underline">HAJIB.AI</a>.</td></tr>
</table></td></tr></table></body></html>`;
}
