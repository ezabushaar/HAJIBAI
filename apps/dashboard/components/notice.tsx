import { AR_ERRORS, AR_SAVED, type Locale } from "@/lib/i18n/messages";

const TONES = {
  ok: "border-success/30 bg-success-subtle text-success-text",
  warn: "border-warning/30 bg-warning-subtle text-warning-text",
  bad: "border-danger/30 bg-danger-subtle text-danger-text",
  info: "border-neutral-200 bg-white text-carbon",
} as const;

export function Notice({ tone = "info", children }: { tone?: keyof typeof TONES; children: React.ReactNode }) {
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={`rounded-md border p-3 text-sm ${TONES[tone]}`}>
      {children}
    </div>
  );
}

// One place for every message a form can send back through the address bar.
const ERRORS: Record<string, string> = {
  reg_locked: "Texting registration is being handled, so it cannot be changed right now.",
  reg_not_ready: "Texting registration is not switched on yet. Nothing was saved.",
  role: "Only an owner or admin of the organization can do that.",
  rate: "Too many attempts. Wait a few minutes, then try again.",
  needs_main: "Get the business's main number first, then add direct numbers for your team.",
  org_limit: "Your business has reached its number limit. Contact us to add more.",
  trial_limit: "The free trial includes one phone number. Choose a plan under Plan and billing to add more.",
  address: "Check the business address: street, city, a 2-letter state and a 5-digit ZIP code. Nothing was bought.",
  call_hours: "Pick a start that is before the end. Hajib's own calls must stay between 8 am and 9 pm.",
  legal_name: "Add your legal business name.",
  ein: "An EIN has 9 digits, for example 12-3456789.",
  owner: "Add the owner or account holder's name.",
  contact_phone: "Add a US contact phone number.",
  biz_address: "Finish the address: street, city, state and a 5 digit ZIP code.",
  numbers: "Enter a dollar amount up to 100,000 and a close rate from 0 to 100.",
  webhook: "Use a full https address, like the one Zapier or Make gives you.",
  limits: "Silence must be 10 to 300 seconds and the call length 2 to 60 minutes.",
  number: "That does not look like a phone number. Type it with the area code, or starting with +.",
  email: "That does not look like an email address.",
  recipient_exists: "That person is already on the list.",
  recipients_full: "You have the most people allowed (10). Remove one first.",
  reason: "Give the call reason a name and say what to ask.",
  contact: "Give the person a name of up to 80 characters.",
  reason_full: "You have the most call reasons allowed (20). Remove one first.",
  input: "Check the name and time zone, then try again.",
  exists: "This account already belongs to an organization.",
  failed: "That did not save. Try again.",
  feature_off: "This feature is turned off for your account. Contact us to turn it on.",
  signups_closed: "New signups are paused right now. Please check back soon.",
  greeting: "The greeting must be a full sentence and tell callers they are speaking with an AI assistant.",
  hours: "Check the day and times. Opening must be before closing.",
  date: "Check the date. For special hours, opening must be before closing.",
  timezone: "Pick a time zone from the list.",
  site_mine: "Tick the box to confirm this is your organization's website.",
  site_address: "That does not look like a website address. Try something like example.com.",
  site_unreachable: "We could not reach that website. Check the address and try again.",
  site_refused: "That website did not let us read it. You can paste the text as a note instead.",
  site_robots: "That website asks robots not to read it, so we did not. You can paste the text as a note instead.",
  site_not_a_page: "That address is a file, not a web page. Try the home page.",
  site_empty: "We found almost no readable text there. Some sites only show text after loading. You can paste the text as a note instead.",
  knowledge_full: "This organization has reached its knowledge limit. Remove a source or some pieces first.",
  note: "A note needs a title and some text.",
  answer: "Write the answer before saving.",
  voice: "Pick a voice from the list.",
  languages: "Pick at least one language.",
  calendar: "The calendar was not connected. Try again.",
  calendar_denied: "Calendar access was not allowed, so nothing was connected.",
  calendar_app: "Connecting this calendar is not available yet.",
  service: "Type a name for what callers can book.",
  port: "Fill in every required field and agree to the authorization.",
  location: "The location could not be created. Check the name and time zone.",
  billing_closed: "Billing is not open yet. You have not been charged.",
  billing_failed: "The payment page could not open. You have not been charged. Try again in a few minutes.",
  disabled: "Number setup is not open yet. Please check back soon.",
  invalid_number: "That is not a US local number we can set up.",
  billing: "An active subscription is needed before choosing a number.",
  has_number: "This organization already has a phone number.",
  platform_limit: "We cannot add more numbers right now. Our team has been told.",
  carrier_failed: "That number could not be reserved. Nothing was charged for it. Please pick another.",
  wiring_pending: "Your number is reserved and we are finishing the connection. Try again in a minute.",
  unexpected: "Something went wrong on our side. If a number was reserved it will show here. Try again in a minute.",
};

// In Arabic, a code with no Arabic yet falls back to its English text.
export function FormError({ code, locale = "en" }: { code?: string; locale?: Locale }) {
  if (!code) return null;
  const ar = locale === "ar";
  return <Notice tone="bad">{(ar && AR_ERRORS[code]) || ERRORS[code] || (ar ? AR_ERRORS.failed : ERRORS.failed)}</Notice>;
}

// One place for every "it worked" note a form can send back through the address bar.
const SAVED: Record<string, string> = {
  reg_saved: "Texting details saved. Send them when they are complete.",
  reg_sent: "Sent to HAJIB. You will see the status here once it is filed.",
  password: "Password saved. Use it next time you sign in.",
  contact: "Contact saved.",
  merged: "Merged. Calls and messages from both numbers now show here.",
  unmerged: "Split out. That number is its own contact again.",
  live: "Saved and approved. Callers hear this greeting.",
  draft: "Saved as a draft. Callers do not hear it until you approve it.",
  voice: "Voice saved. The next call uses it.",
  languages: "Languages saved. The next call uses them.",
  calendar: "Calendar connected.",
  booking: "Booking rules saved.",
  texts: "Text settings saved.",
  recording: "Recording settings saved.",
  chat: "Chat settings saved.",
  privacy: "Privacy settings saved.",
  pack: "Industry pack added. Review your call reasons and appointments.",
  branding: "Brand saved.",
  port: "Request received. We will contact you if anything else is needed.",
  service: "Added.",
  persona: "Personality saved. The next call uses it.",
  webhook: "Saved. Each call from now on is sent to this address.",
  about: "Description saved.",
  timezone: "Time zone saved.",
  hours: "Hours saved. The next call uses them.",
  address: "Address saved. Your numbers are being registered for 911 at it.",
  handling: "Call handling saved.",
  recipient: "Notification settings saved.",
  smart: "Saved. The next call uses it.",
  emails_on: "Saved. You get an email after each call.",
  emails_off: "Saved. Call emails are off.",
  emails: "Saved. Your email updates are set.",
};

export function SavedNote({ code, locale = "en" }: { code?: string; locale?: Locale }) {
  if (!code || !SAVED[code]) return null;
  // v6: a toast that pops up above the phone tab bar, says what was saved, and fades by itself.
  // role="status" so screen readers announce it once.
  return (
    <div role="status" className="hj-toast pointer-events-none fixed inset-x-0 bottom-28 z-[70] flex justify-center px-4 lg:bottom-8">
      <span className="pointer-events-auto inline-flex max-w-md items-center gap-2.5 rounded-2xl bg-ink px-4 py-3 text-[15px] font-medium text-white shadow-[0_24px_60px_-12px_rgba(10,26,31,.28),0_2px_8px_rgba(10,26,31,.06)]">
        <span aria-hidden className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-500 text-[#04201B]">
          <svg viewBox="0 0 24 24" className="hj-check h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </span>
        {(locale === "ar" && AR_SAVED[code]) || SAVED[code]}
      </span>
    </div>
  );
}
