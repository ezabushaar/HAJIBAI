import "server-only";

// All configuration comes from environment variables. Secrets are read here and nowhere else,
// and nothing in this file is ever sent to the browser.
const v = (name: string): string | null => {
  const value = process.env[name]?.trim();
  return value ? value : null;
};

export function config() {
  const twilioAccount = v("TWILIO_ACCOUNT_SID");
  const twilioUser = v("TWILIO_API_KEY_SID") ?? twilioAccount;
  const twilioSecret = v("TWILIO_API_KEY_SECRET") ?? v("TWILIO_AUTH_TOKEN");
  const twilioTrunk = v("TWILIO_TRUNK_SID");
  const lkUrl = v("LIVEKIT_URL");
  const lkKey = v("LIVEKIT_API_KEY");
  const lkSecret = v("LIVEKIT_API_SECRET");
  const lkTrunk = v("LIVEKIT_INBOUND_TRUNK_ID");
  const max = Number(v("MAX_PLATFORM_NUMBERS") ?? "5");
  // SMTP_PASSWORD is the name on the live site. SMTP_PASS, the name staff notifications first used,
  // is still read so either works.
  const smtpPass = v("SMTP_PASSWORD") ?? v("SMTP_PASS");
  const smtpPort = Number(v("SMTP_PORT") ?? "465");
  const smsFrom = v("TWILIO_SMS_FROM");
  return {
    // Appointment booking: OAuth apps registered by the owner at Google Cloud and Microsoft Entra.
    // Only the client secrets are secret. Missing means that calendar cannot be connected.
    googleCalendar: v("GOOGLE_CALENDAR_CLIENT_ID") && v("GOOGLE_CALENDAR_CLIENT_SECRET")
      ? { clientId: v("GOOGLE_CALENDAR_CLIENT_ID") as string, clientSecret: v("GOOGLE_CALENDAR_CLIENT_SECRET") as string }
      : null,
    microsoftCalendar: v("MICROSOFT_CALENDAR_CLIENT_ID") && v("MICROSOFT_CALENDAR_CLIENT_SECRET")
      ? { clientId: v("MICROSOFT_CALENDAR_CLIENT_ID") as string, clientSecret: v("MICROSOFT_CALENDAR_CLIENT_SECRET") as string }
      : null,
    siteUrl: (v("NEXT_PUBLIC_SITE_URL") ?? "http://localhost:3000").replace(/\/$/, ""),
    supabaseUrl: v("NEXT_PUBLIC_SUPABASE_URL"),
    serviceKey: v("SUPABASE_SERVICE_ROLE_KEY") ?? v("SUPABASE_SECRET_KEY"),
    // HAJIB_STRIPE_SECRET_KEY is put here by the Vercel Stripe integration (nobody copies it by hand).
    // STRIPE_LIVE_SECRET_KEY: the live key for Hajib LLC, pasted into Vercel by the owner. It wins
    // over the test sandbox key the Vercel Stripe integration provides (HAJIB_STRIPE_SECRET_KEY).
    stripeSecret: v("STRIPE_LIVE_SECRET_KEY") ?? v("HAJIB_STRIPE_SECRET_KEY") ?? v("STRIPE_SECRET_KEY"),
    stripeWebhookSecret: v("STRIPE_WEBHOOK_SECRET"),
    stripePrice: v("STRIPE_PRICE_ID"),
    // One Stripe price per plan (lib/core/plans.ts). Price ids, not secrets.
    stripePrices: {
      starter: v("STRIPE_PRICE_STARTER"),
      growth: v("STRIPE_PRICE_GROWTH"),
      pro: v("STRIPE_PRICE_PRO"),
    },
    twilio:
      twilioAccount && twilioUser && twilioSecret && twilioTrunk
        ? { accountSid: twilioAccount, user: twilioUser, secret: twilioSecret, trunkSid: twilioTrunk }
        : null,
    // Telnyx: a second number carrier, searched first for new numbers (Twilio stays the back-up).
    // The key is a secret, pasted into Vercel by the owner.
    telnyx: v("TELNYX_API_KEY") ? { apiKey: v("TELNYX_API_KEY") as string } : null,
    // LiveKit's SIP address, for example abc123.sip.livekit.cloud. Optional: when missing it is read
    // from the Twilio trunk, which already sends its calls there.
    livekitSipHost: v("LIVEKIT_SIP_HOST"),
    livekit:
      lkUrl && lkKey && lkSecret && lkTrunk
        ? { url: lkUrl.replace(/^ws/, "http"), key: lkKey, secret: lkSecret, inboundTrunkId: lkTrunk }
        : null,
    // Browser test calls need only the LiveKit address and a key, not the phone trunk.
    livekitWeb: lkUrl && lkKey && lkSecret ? { wsUrl: lkUrl.replace(/^http/, "ws"), httpUrl: lkUrl.replace(/^ws/, "http"), key: lkKey, secret: lkSecret } : null,
    // Outgoing email: the note to the owner after each call and staff notifications. Host, user and
    // sender have defaults for the hajib.ai mailbox (the one that already sends sign-in links); only
    // the password is a secret.
    smtp: smtpPass
      ? {
          host: v("SMTP_HOST") ?? "smtp.hostinger.com",
          port: Number.isFinite(smtpPort) && smtpPort > 0 ? smtpPort : 465,
          user: v("SMTP_USER") ?? "ez@hajib.ai",
          pass: smtpPass,
          from: v("SMTP_FROM") ?? v("NOTIFY_EMAIL_FROM") ?? "HAJIB.AI <ez@hajib.ai>",
        }
      : null,
    // Is the phone service really answering? The owner sets this to 1 after the voice agent is
    // deployed and a real test call was answered. Until then the dashboard says plainly that calls
    // are not answered yet, instead of calling an approved receptionist "live".
    voiceServiceLive: v("VOICE_SERVICE_LIVE") === "1",
    // Live transfer to a person. The voice agent dials only with its own ALLOW_REAL_OUTBOUND switch
    // and an outbound trunk. The owner sets this to 1 after a real test transfer worked; until then
    // the dashboard says transfer is switched off.
    transferLive: v("TRANSFER_LIVE") === "1",
    // Buying numbers spends the platform owner's money. It stays off until the owner sets this to 1.
    provisioningEnabled: v("PROVISIONING_ENABLED") === "1",
    maxPlatformNumbers: Number.isFinite(max) && max >= 0 ? Math.floor(max) : 5,
    // Messages to real people (staff notifications, staff invitation emails) only leave when the
    // owner sets this to true. Until then the outbox records what would have been sent and nothing
    // goes out, and an invitation gives the owner a link to pass on by hand.
    allowRealOutbound: ["true", "1"].includes((v("ALLOW_REAL_OUTBOUND") ?? "").toLowerCase()),
    // Outbound calls (team dialer and "Have Hajib call") go out through this LiveKit SIP outbound
    // trunk. Real calls need it AND ALLOW_REAL_OUTBOUND; without both nothing is dialed.
    outboundTrunkId: v("LIVEKIT_SIP_OUTBOUND_TRUNK_ID"),
    // Shared secret for the notification sender route. Vercel Cron sends it as a bearer token.
    cronSecret: v("CRON_SECRET"),
    // Text messages go through the same Twilio account. Needs a number or messaging service.
    // Texts to callers from each business's own number. Off until A2P 10DLC registration is approved.
    callerSms: v("CALLER_SMS") === "1",
    // Texting is on hold (owner's call, Dec 29 2026): every texting screen is hidden and nothing is
    // sent or filed until HAJIB_TEXTING=1 is set in Vercel.
    textingFeature: v("HAJIB_TEXTING") === "1",
    // Call recordings are written by the voice agent (RECORDING_S3_* on the agent). This switch only
    // tells the dashboard they are set up there.
    recordingReady: v("RECORDING_READY") === "1",
    sms:
      twilioAccount && twilioUser && twilioSecret && smsFrom
        ? { accountSid: twilioAccount, user: twilioUser, secret: twilioSecret, from: smsFrom }
        : null,
    adminEmails: (v("PLATFORM_ADMIN_EMAILS") ?? "")
      .toLowerCase()
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  };
}

// Yes or no per integration, for the status page. Never returns a value of any setting.
export function integrationStatus() {
  const c = config();
  const stripeMode = c.stripeSecret
    ? c.stripeSecret.includes("_test_")
      ? "test"
      : c.stripeSecret.includes("_live_")
        ? "live"
        : "unknown"
    : null;
  return {
    serverDatabase: !!(c.supabaseUrl && c.serviceKey),
    stripeKey: !!c.stripeSecret,
    stripePrice: !!c.stripePrice,
    stripeWebhook: !!c.stripeWebhookSecret,
    stripeMode,
    carrier: !!c.twilio,
    telnyxKey: !!c.telnyx,
    voicePlatform: !!c.livekit,
    webTestCalls: !!(c.livekitWeb && c.serviceKey),
    callEmails: !!(c.smtp && c.serviceKey),
    voiceServiceLive: c.voiceServiceLive,
    transferLive: c.transferLive,
    provisioningSwitch: c.provisioningEnabled,
    notifyEmail: !!c.smtp,
    notifySms: !!c.sms,
    notifySchedule: !!c.cronSecret,
    realOutbound: c.allowRealOutbound,
    outboundCalls: !!(c.allowRealOutbound && c.outboundTrunkId && c.livekitWeb && c.serviceKey),
    maxPlatformNumbers: c.maxPlatformNumbers,
    // Plan prices and the webhook are set up in Stripe by the site itself (lib/server/stripe-setup.ts).
    billingReady: !!(c.stripeSecret && c.serviceKey),
    numberSetupReady: !!(c.provisioningEnabled && c.twilio && c.livekit && c.serviceKey),
  };
}

export function isPlatformAdmin(email: string | null | undefined): boolean {
  return !!email && config().adminEmails.includes(email.toLowerCase());
}
