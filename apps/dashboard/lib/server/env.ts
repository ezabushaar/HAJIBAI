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
  const smtpHost = v("SMTP_HOST");
  const smtpUser = v("SMTP_USER");
  const smtpPass = v("SMTP_PASS");
  const smtpPort = Number(v("SMTP_PORT") ?? "465");
  const smsFrom = v("TWILIO_SMS_FROM");
  return {
    siteUrl: (v("NEXT_PUBLIC_SITE_URL") ?? "http://localhost:3000").replace(/\/$/, ""),
    supabaseUrl: v("NEXT_PUBLIC_SUPABASE_URL"),
    serviceKey: v("SUPABASE_SERVICE_ROLE_KEY") ?? v("SUPABASE_SECRET_KEY"),
    stripeSecret: v("STRIPE_SECRET_KEY"),
    stripeWebhookSecret: v("STRIPE_WEBHOOK_SECRET"),
    stripePrice: v("STRIPE_PRICE_ID"),
    twilio:
      twilioAccount && twilioUser && twilioSecret && twilioTrunk
        ? { accountSid: twilioAccount, user: twilioUser, secret: twilioSecret, trunkSid: twilioTrunk }
        : null,
    livekit:
      lkUrl && lkKey && lkSecret && lkTrunk
        ? { url: lkUrl.replace(/^ws/, "http"), key: lkKey, secret: lkSecret, inboundTrunkId: lkTrunk }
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
    // Shared secret for the notification sender route. Vercel Cron sends it as a bearer token.
    cronSecret: v("CRON_SECRET"),
    // The mailbox that already sends sign-in links (set in Supabase SMTP settings), reused here.
    smtp:
      smtpHost && smtpUser && smtpPass
        ? {
            host: smtpHost,
            port: Number.isFinite(smtpPort) && smtpPort > 0 ? smtpPort : 465,
            user: smtpUser,
            pass: smtpPass,
            from: v("NOTIFY_EMAIL_FROM") ?? smtpUser,
          }
        : null,
    // Text messages go through the same Twilio account. Needs a number or messaging service.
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
    voicePlatform: !!c.livekit,
    voiceServiceLive: c.voiceServiceLive,
    transferLive: c.transferLive,
    provisioningSwitch: c.provisioningEnabled,
    notifyEmail: !!c.smtp,
    notifySms: !!c.sms,
    notifySchedule: !!c.cronSecret,
    realOutbound: c.allowRealOutbound,
    maxPlatformNumbers: c.maxPlatformNumbers,
    billingReady: !!(c.stripeSecret && c.stripePrice && c.stripeWebhookSecret && c.serviceKey),
    numberSetupReady: !!(c.provisioningEnabled && c.twilio && c.livekit && c.serviceKey),
  };
}

export function isPlatformAdmin(email: string | null | undefined): boolean {
  return !!email && config().adminEmails.includes(email.toLowerCase());
}
