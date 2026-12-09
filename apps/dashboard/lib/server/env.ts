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
  const smtpPass = v("SMTP_PASSWORD");
  const smtpPort = Number(v("SMTP_PORT") ?? "465");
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
    // Reading the bill needs only the account and a key, not the phone trunk.
    twilioBilling: twilioAccount && twilioUser && twilioSecret ? { accountSid: twilioAccount, user: twilioUser, secret: twilioSecret } : null,
    livekit:
      lkUrl && lkKey && lkSecret && lkTrunk
        ? { url: lkUrl.replace(/^ws/, "http"), key: lkKey, secret: lkSecret, inboundTrunkId: lkTrunk }
        : null,
    // Browser test calls need only the LiveKit address and a key, not the phone trunk.
    livekitWeb: lkUrl && lkKey && lkSecret ? { wsUrl: lkUrl.replace(/^http/, "ws"), httpUrl: lkUrl.replace(/^ws/, "http"), key: lkKey, secret: lkSecret } : null,
    // Outgoing email (the note to the owner after each call). Host, user and sender have defaults
    // for the hajib.ai mailbox; only the password is a secret.
    smtp: smtpPass
      ? {
          host: v("SMTP_HOST") ?? "smtp.hostinger.com",
          port: Number.isFinite(smtpPort) ? smtpPort : 465,
          user: v("SMTP_USER") ?? "ez@hajib.ai",
          pass: smtpPass,
          from: v("SMTP_FROM") ?? "HAJIB.AI <ez@hajib.ai>",
        }
      : null,
    // Is the phone service really answering? The owner sets this to 1 after the voice agent is
    // deployed and a real test call was answered. Until then the dashboard says plainly that calls
    // are not answered yet, instead of calling an approved receptionist "live".
    voiceServiceLive: v("VOICE_SERVICE_LIVE") === "1",
    // Buying numbers spends the platform owner's money. It stays off until the owner sets this to 1.
    provisioningEnabled: v("PROVISIONING_ENABLED") === "1",
    maxPlatformNumbers: Number.isFinite(max) && max >= 0 ? Math.floor(max) : 5,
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
    webTestCalls: !!(c.livekitWeb && c.serviceKey),
    callEmails: !!(c.smtp && c.serviceKey),
    voiceServiceLive: c.voiceServiceLive,
    provisioningSwitch: c.provisioningEnabled,
    maxPlatformNumbers: c.maxPlatformNumbers,
    billingReady: !!(c.stripeSecret && c.stripePrice && c.stripeWebhookSecret && c.serviceKey),
    numberSetupReady: !!(c.provisioningEnabled && c.twilio && c.livekit && c.serviceKey),
  };
}

export function isPlatformAdmin(email: string | null | undefined): boolean {
  return !!email && config().adminEmails.includes(email.toLowerCase());
}
