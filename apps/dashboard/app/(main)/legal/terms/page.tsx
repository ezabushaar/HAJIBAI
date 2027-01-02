import type { Metadata } from "next";
import { LegalPage } from "@/components/legal";

export const metadata: Metadata = { title: "Terms", alternates: { canonical: "/legal/terms" } };

export default function Terms() {
  return (
    <LegalPage title="Terms of service">
      <section>
        <h2>What HAJIB.AI is</h2>
        <p>HAJIB.AI is an AI receptionist. It answers calls to the phone number assigned to your organization, speaks from the greeting, hours and answers you entered and approved, and takes messages for your staff.</p>
      </section>
      <section>
        <h2>What you are responsible for</h2>
        <p>You decide what the receptionist says. Check that your greeting, hours and answers are correct before you approve them, and keep them up to date. The greeting must tell callers they are speaking with an AI assistant.</p>
      </section>
      <section>
        <h2>What HAJIB.AI is not</h2>
        <p>HAJIB.AI is not an emergency service and cannot send help. It does not give religious rulings, medical advice or legal advice. It can make mistakes, mishear a caller or miss a call, so do not rely on it as the only way to receive urgent or safety-critical calls.</p>
      </section>
      <section>
        <h2>Payment</h2>
        <p>Paid plans are billed in advance through Stripe at the price shown before you pay. You can cancel from your billing page. When a subscription ends, calls to your number stop being answered.</p>
      </section>
      <section>
        <h2>Your phone number</h2>
        <p>The phone number we assign is provided by a carrier on our account. It stays assigned to your organization while your subscription is active.</p>
      </section>
      <section>
        <h2>Acceptable use</h2>
        <p>Do not use HAJIB.AI to deceive callers, to collect card numbers, government IDs or medical records over the phone, or for anything unlawful. We may suspend an account that does.</p>
      </section>
    </LegalPage>
  );
}
