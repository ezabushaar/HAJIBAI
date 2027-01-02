// The public site's menus, in English and Arabic. One list, read by the header, the footer and
// the sitemap, so a route is named in one place. Arabic routes are the English route under /ar,
// except pages that exist in English only (the blog and the technical MCP docs).
export type Locale = "en" | "ar";

export const EN_ONLY = ["/blog", "/docs/mcp", "/legal/terms", "/legal/privacy", "/signup", "/login"];

// The same page in the given locale. "/pricing" -> "/ar/pricing"; English-only pages stay English.
export function localePath(locale: Locale, path: string): string {
  const clean = path.startsWith("/ar/") ? path.slice(3) : path === "/ar" ? "/" : path;
  if (locale === "en") return clean;
  if (EN_ONLY.some((p) => clean === p || clean.startsWith(`${p}/`))) return clean;
  return clean === "/" ? "/ar" : `/ar${clean}`;
}

// The other language's version of this page, for the language switch.
export function otherPath(locale: Locale, path: string): string {
  return localePath(locale === "en" ? "ar" : "en", path);
}

export type NavLink = { href: string; label: string; note?: string; icon?: string };
export type NavGroup = { key: string; label: string; columns: Array<{ title: string; links: NavLink[] }>; all?: NavLink };

export const INDUSTRY_NAMES: Record<Locale, Record<string, string>> = {
  en: {
    restaurants: "Restaurants", "home-services": "Home services", salons: "Salons and barbers", wholesale: "Wholesale",
    masjids: "Masjids and centers", retail: "Shops and retail", clinics: "Clinics and dental", "auto-repair": "Auto repair",
    "real-estate": "Real estate", "law-firms": "Law firms",
  },
  ar: {
    restaurants: "المطاعم", "home-services": "خدمات المنازل", salons: "الصالونات والحلاقة", wholesale: "الجملة والتوزيع",
    masjids: "المساجد والمراكز", retail: "المتاجر", clinics: "العيادات وأطباء الأسنان", "auto-repair": "ورش السيارات",
    "real-estate": "العقارات", "law-firms": "مكاتب المحاماة",
  },
};
export const INDUSTRY_ORDER = ["restaurants", "home-services", "salons", "wholesale", "masjids", "retail", "clinics", "auto-repair", "real-estate", "law-firms"];

const T = {
  en: {
    product: "Product", industries: "Industries", pricing: "Pricing", resources: "Resources",
    handle: "Handle calls", work: "Work done during a call", after: "After the call",
    allInd: "All industries", allFeat: "All features",
    f: {
      answering: ["Call answering", "Answers from your approved information"],
      knowledge: ["Approved answers", "Your business facts, in your words"],
      voices: ["Voices and languages", "18 voices, English and Arabic"],
      routing: ["Call routing", "Transfers to your team, message if no one answers"],
      appointments: ["Appointments", "Books into Google or Outlook calendar"],
      messages: ["Messages and summaries", "A clear summary after each call"],
      integrations: ["Integrations", "Calendar, CRM, Zapier, Make, AI assistants"],
      demo: ["Live demo", "Talk to a demo business in your browser"],
    },
    r: {
      blog: ["Guides", "Practical help for answering business calls"],
      mcp: ["Claude integration", "Review calls and update answers with Claude"],
      docs: ["Developer docs", "MCP and REST API setup"],
      changelog: ["What's new", "Dated product updates"],
      about: ["About", "Who builds Hajib"],
      contact: ["Contact and support", "Email the team"],
    },
  },
  ar: {
    product: "المنتج", industries: "القطاعات", pricing: "الأسعار", resources: "المصادر",
    handle: "الرد على المكالمات", work: "ما ينجزه أثناء المكالمة", after: "بعد المكالمة",
    allInd: "كل القطاعات", allFeat: "كل الميزات",
    f: {
      answering: ["الرد على المكالمات", "يجيب من معلوماتك المعتمدة"],
      knowledge: ["الإجابات المعتمدة", "معلومات نشاطك التي تراجعها"],
      voices: ["الأصوات واللغات", "18 صوتًا بالعربية والإنجليزية"],
      routing: ["تحويل المكالمات", "يحوّل إلى فريقك، ويسجّل رسالة إن لم يرد أحد"],
      appointments: ["المواعيد", "يحجز في تقويم جوجل أو أوتلوك"],
      messages: ["الرسائل والملخصات", "ملخص واضح لكل مكالمة"],
      integrations: ["الربط مع أدواتك", "التقويم وأنظمة إدارة العملاء وZapier وMake وClaude"],
      demo: ["جرّب مكالمة مباشرة", "تحدّث مع نشاط تجريبي من متصفحك"],
    },
    r: {
      blog: ["أدلة عملية", "بالإنجليزية"],
      mcp: ["الربط مع Claude", "راجع المكالمات وحدّث الإجابات عبر Claude"],
      docs: ["وثائق المطورين", "بالإنجليزية"],
      changelog: ["ما الجديد", "تحديثات المنتج بالتاريخ"],
      about: ["من نحن", "من يبني حاجب"],
      contact: ["التواصل والدعم", "راسل الفريق"],
    },
  },
} as const;

export function navGroups(locale: Locale): NavGroup[] {
  const t = T[locale];
  const l = (path: string, [label, note]: readonly [string, string], icon?: string): NavLink => ({ href: localePath(locale, path), label, note, icon });
  return [
    {
      key: "product",
      label: t.product,
      columns: [
        { title: t.handle, links: [l("/features/call-answering", t.f.answering, "phone"), l("/features/knowledge", t.f.knowledge, "book"), l("/voices", t.f.voices, "globe")] },
        { title: t.work, links: [l("/features/call-routing", t.f.routing, "transfer"), l("/features/appointments", t.f.appointments, "cal")] },
        { title: t.after, links: [l("/features/messages", t.f.messages, "note"), l("/integrations", t.f.integrations, "plug"), l("/demo", t.f.demo, "mic")] },
      ],
      all: { href: localePath(locale, "/features"), label: t.allFeat },
    },
    {
      key: "industries",
      label: t.industries,
      columns: [
        { title: "", links: INDUSTRY_ORDER.slice(0, 5).map((s) => ({ href: localePath(locale, `/for/${s}`), label: INDUSTRY_NAMES[locale][s] })) },
        { title: "", links: INDUSTRY_ORDER.slice(5).map((s) => ({ href: localePath(locale, `/for/${s}`), label: INDUSTRY_NAMES[locale][s] })) },
      ],
      all: { href: localePath(locale, "/industries"), label: t.allInd },
    },
    {
      key: "resources",
      label: t.resources,
      columns: [
        { title: "", links: [l("/blog", t.r.blog, "book"), l("/integrations/mcp", t.r.mcp, "spark"), l("/docs/mcp", t.r.docs, "code")] },
        { title: "", links: [l("/changelog", t.r.changelog, "clock"), l("/about", t.r.about, "users"), l("/contact", t.r.contact, "mail")] },
      ],
    },
  ];
}

export function pricingLink(locale: Locale): NavLink {
  return { href: localePath(locale, "/pricing"), label: T[locale].pricing };
}

// Footer columns. Only real pages.
export function footerColumns(locale: Locale): Array<{ title: string; links: NavLink[] }> {
  const t = T[locale];
  const l = (path: string, label: string): NavLink => ({ href: localePath(locale, path), label });
  const legal = locale === "en" ? ["Terms", "Privacy"] : ["الشروط (بالإنجليزية)", "الخصوصية (بالإنجليزية)"];
  return [
    { title: t.product, links: [l("/features", t.allFeat), l("/features/call-answering", t.f.answering[0]), l("/features/knowledge", t.f.knowledge[0]), l("/features/call-routing", t.f.routing[0]), l("/features/appointments", t.f.appointments[0]), l("/features/messages", t.f.messages[0]), l("/voices", t.f.voices[0]), l("/pricing", t.pricing), l("/demo", t.f.demo[0])] },
    { title: t.industries, links: [...INDUSTRY_ORDER.slice(0, 6).map((s) => l(`/for/${s}`, INDUSTRY_NAMES[locale][s])), l("/industries", t.allInd)] },
    { title: t.resources, links: [l("/blog", t.r.blog[0]), l("/integrations", t.f.integrations[0]), l("/integrations/mcp", t.r.mcp[0]), l("/docs/mcp", t.r.docs[0]), l("/changelog", t.r.changelog[0])] },
    { title: locale === "en" ? "Company" : "الشركة", links: [l("/about", t.r.about[0]), l("/contact", t.r.contact[0]), l("/legal/terms", legal[0]), l("/legal/privacy", legal[1])] },
  ];
}
