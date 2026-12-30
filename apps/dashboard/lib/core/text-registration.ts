// Texting registration (10DLC) for one business, filed under its own name. Pure: no network, no
// environment, so every rule here is tested without a carrier.
import { textBody, type TextLink } from "./caller-text";

export const ENTITY_TYPES = ["PRIVATE_PROFIT", "PUBLIC_PROFIT", "NON_PROFIT", "GOVERNMENT"] as const;
export type EntityType = (typeof ENTITY_TYPES)[number];

// The Campaign Registry verticals that fit the businesses HAJIB serves (NGO covers nonprofits and
// religious organizations). PROFESSIONAL is the safe default.
export const VERTICALS = ["PROFESSIONAL", "RETAIL", "HEALTHCARE", "REAL_ESTATE", "NGO", "HOSPITALITY", "CONSTRUCTION", "EDUCATION", "TECHNOLOGY"] as const;

export const US_STATES = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA",
  "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX",
  "UT", "VT", "VA", "WA", "WV", "WI", "WY",
] as const;

export type RegistrationStatus = "draft" | "requested" | "filing" | "carrier_review" | "approved" | "rejected" | "failed";

export type RegistrationForm = {
  entity_type: EntityType;
  legal_name: string;
  display_name: string;
  ein: string;
  street: string;
  city: string;
  state: string;
  postal: string;
  website: string;
  contact_email: string;
  contact_phone: string;
  vertical: string;
};

export type FieldProblem = keyof RegistrationForm;

const clip = (v: unknown, n: number) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, n);

// Reads a submitted form into clean values. EIN and phone keep digits only.
export function readForm(get: (k: string) => unknown): RegistrationForm {
  const entity = String(get("entity_type") ?? "");
  const vertical = String(get("vertical") ?? "");
  const phoneDigits = String(get("contact_phone") ?? "").replace(/\D/g, "");
  return {
    entity_type: (ENTITY_TYPES as readonly string[]).includes(entity) ? (entity as EntityType) : "PRIVATE_PROFIT",
    legal_name: clip(get("legal_name"), 120),
    display_name: clip(get("display_name"), 60),
    ein: String(get("ein") ?? "").replace(/\D/g, "").slice(0, 9),
    street: clip(get("street"), 120),
    city: clip(get("city"), 60),
    state: clip(get("state"), 2).toUpperCase(),
    postal: String(get("postal") ?? "").replace(/\D/g, "").slice(0, 5),
    website: clip(get("website"), 200),
    contact_email: clip(get("contact_email"), 254).toLowerCase(),
    contact_phone: phoneDigits.length === 10 ? `+1${phoneDigits}` : phoneDigits.length === 11 && phoneDigits.startsWith("1") ? `+${phoneDigits}` : "",
    vertical: (VERTICALS as readonly string[]).includes(vertical) ? vertical : "PROFESSIONAL",
  };
}

// Everything the carrier will reject, found before anything is filed.
export function formProblems(f: RegistrationForm): FieldProblem[] {
  const out: FieldProblem[] = [];
  if (f.legal_name.length < 2) out.push("legal_name");
  if (f.display_name.length < 2) out.push("display_name");
  if (!/^\d{9}$/.test(f.ein) || /^0{9}$/.test(f.ein)) out.push("ein");
  if (f.street.length < 3) out.push("street");
  if (f.city.length < 2) out.push("city");
  if (!(US_STATES as readonly string[]).includes(f.state)) out.push("state");
  if (!/^\d{5}$/.test(f.postal)) out.push("postal");
  if (f.website && !/^https:\/\/[^\s.]+\.[^\s]+$/i.test(f.website)) out.push("website");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.contact_email)) out.push("contact_email");
  if (!/^\+1\d{10}$/.test(f.contact_phone)) out.push("contact_phone");
  return out;
}

export const formatEin = (ein: string) => (/^\d{9}$/.test(ein) ? `${ein.slice(0, 2)}-${ein.slice(2)}` : ein);

// The brand, as Telnyx's POST /10dlc/brand expects it.
export function brandBody(f: RegistrationForm) {
  return {
    entityType: f.entity_type,
    displayName: f.display_name,
    companyName: f.legal_name,
    ein: formatEin(f.ein),
    phone: f.contact_phone,
    street: f.street,
    city: f.city,
    state: f.state,
    postalCode: f.postal,
    country: "US",
    email: f.contact_email,
    ...(f.website ? { website: f.website } : {}),
    vertical: f.vertical,
  };
}

// The campaign: what HAJIB texts for this business, in the words carriers look for. The samples
// are made with the same function that writes the real texts, so they match what is sent.
export function campaignBody(input: { brandId: string; business: string; address: string; links: TextLink[] }) {
  const business = input.business.slice(0, 60) || "The business";
  const link = input.links[0];
  const sample1 = textBody(business, "address", { address: input.address }, true)!;
  const sample2 = link
    ? textBody(business, "link", { link }, true)!
    : textBody(business, "booking", { when: "Tuesday at 3:00 PM", service: "appointment" }, true)!;
  return {
    brandId: input.brandId,
    usecase: "CUSTOMER_CARE",
    description:
      `${business} uses an AI phone receptionist. During a call, a caller can ask for the business address, a link the business lists ` +
      "(website, menu, booking or donation page) or a confirmation of a booking they just made, and receives it by text. " +
      "Texts go only to the phone number on the call, only after the caller says yes. No marketing.",
    messageFlow:
      "Opt-in is verbal, on a phone call the caller started: the receptionist offers to text the address, link or booking details " +
      "and sends one only after the caller says yes. The first text to a number says how to opt out. Texts are limited to 3 a call.",
    sample1,
    sample2,
    helpMessage: `${business}: for help, call us back at this number. Reply STOP to opt out.`,
    optinKeywords: "START",
    optoutKeywords: "STOP,UNSUBSCRIBE,CANCEL,END,QUIT",
    helpKeywords: "HELP",
    subscriberOptin: true,
    subscriberOptout: true,
    subscriberHelp: true,
    embeddedLink: !!link,
    embeddedPhone: false,
    numberPool: false,
    ageGated: false,
    directLending: false,
    affiliateMarketing: false,
    termsAndConditions: true,
  };
}

// Telnyx campaignStatus, as HAJIB shows it. Only MNO_PROVISIONED means carriers will deliver.
export function campaignOutcome(status: string): "approved" | "rejected" | "waiting" {
  if (status === "MNO_PROVISIONED") return "approved";
  if (["TCR_FAILED", "TELNYX_FAILED", "MNO_REJECTED", "MNO_PROVISIONING_FAILED", "TCR_SUSPENDED", "TCR_EXPIRED"].includes(status)) return "rejected";
  return "waiting";
}

// Telnyx brand identityStatus: a campaign can be filed once the brand is verified.
export function brandOutcome(identityStatus: string): "verified" | "unverified" | "waiting" {
  if (identityStatus === "VERIFIED" || identityStatus === "VETTED_VERIFIED") return "verified";
  if (identityStatus === "UNVERIFIED") return "unverified";
  return "waiting";
}

// May the business edit and resend? Not while HAJIB or the carrier is handling it.
export const canEdit = (s: RegistrationStatus | null | undefined) => !s || s === "draft" || s === "rejected" || s === "failed";

// May this business text callers? Its own approved registration, or the old platform-wide switch.
export const textingLive = (platformSwitch: boolean, status: RegistrationStatus | null | undefined) => platformSwitch || status === "approved";
