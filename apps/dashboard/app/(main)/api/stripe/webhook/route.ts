import { handleStripeEvent, type StripeEventLike } from "@/lib/core/billing";
import { adminDb } from "@/lib/server/admin-db";
import { config } from "@/lib/server/env";
import { billingStore } from "@/lib/server/stores";
import { stripe } from "@/lib/server/stripe";
import { webhookSecret } from "@/lib/server/stripe-setup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Stripe calls this when a subscription starts, changes or ends. Requests are only trusted after
// their signature is verified against the webhook secret. A failure returns 500 so Stripe retries.
export async function POST(request: Request) {
  const s = stripe();
  const { serviceKey } = config();
  const secret = s && serviceKey ? await webhookSecret().catch(() => null) : null;
  if (!s || !secret || !serviceKey) return new Response("billing is not configured", { status: 503 });
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("missing signature", { status: 400 });
  const payload = await request.text();
  let event;
  try {
    event = s.webhooks.constructEvent(payload, signature, secret);
  } catch {
    return new Response("invalid signature", { status: 400 });
  }
  try {
    const outcome = await handleStripeEvent(event as unknown as StripeEventLike, {
      store: billingStore(adminDb()),
      stripe: { getSubscription: (id) => s.subscriptions.retrieve(id) },
    });
    return Response.json({ received: true, outcome });
  } catch (e) {
    console.error("stripe webhook failed", event.id, event.type, e instanceof Error ? e.message : "unknown error");
    return new Response("processing failed", { status: 500 });
  }
}
