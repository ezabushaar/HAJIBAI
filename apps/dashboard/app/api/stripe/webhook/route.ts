import { handleStripeEvent, type StripeEventLike } from "@/lib/core/billing";
import { adminDb } from "@/lib/server/admin-db";
import { config } from "@/lib/server/env";
import { billingStore } from "@/lib/server/stores";
import { stripe } from "@/lib/server/stripe";
import { errorText, logError } from "@/lib/server/log";
import { beat } from "@/lib/server/heartbeat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Stripe calls this when a subscription starts, changes or ends. Requests are only trusted after
// their signature is verified against the webhook secret. A failure returns 500 so Stripe retries.
export async function POST(request: Request) {
  const s = stripe();
  const { stripeWebhookSecret, serviceKey } = config();
  if (!s || !stripeWebhookSecret || !serviceKey) return new Response("billing is not configured", { status: 503 });
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("missing signature", { status: 400 });
  const payload = await request.text();
  let event;
  try {
    event = s.webhooks.constructEvent(payload, signature, stripeWebhookSecret);
  } catch {
    return new Response("invalid signature", { status: 400 });
  }
  try {
    const outcome = await handleStripeEvent(event as unknown as StripeEventLike, {
      store: billingStore(adminDb()),
      stripe: { getSubscription: (id) => s.subscriptions.retrieve(id) },
    });
    await beat("stripe_webhook", true);
    return Response.json({ received: true, outcome });
  } catch (e) {
    await logError("stripe webhook failed", { event_id: event.id, event_type: event.type, error: errorText(e) });
    await beat("stripe_webhook", false, `processing failed for ${event.type}`.slice(0, 200));
    return new Response("processing failed", { status: 500 });
  }
}
