import type { Metadata } from "next";
import { LegalPage } from "@/components/legal";

export const metadata: Metadata = { title: "Privacy", alternates: { canonical: "/legal/privacy" } };

export default function Privacy() {
  return (
    <LegalPage title="Privacy">
      <section>
        <h2>What we store</h2>
        <p>For each organization: its settings, hours and approved answers, the email addresses of the people who sign in, a log of calls (time, length, which line was called) and the messages callers leave (name, callback number or email, and a short summary).</p>
        <p>When an organization asks us to read its website, we store the text of the pages we read so the organization can review and approve it. Our reader identifies itself as HajibBot, reads a few pages at a time, and follows the rules a site sets for robots.</p>
        <p>When a caller asks something that has no approved answer, we store the question as one short sentence, with no caller name or number, so the organization can write an answer.</p>
      </section>
      <section>
        <h2>What we do not store</h2>
        <p>Calls are not recorded. We do not ask callers for card numbers, government IDs or medical records.</p>
      </section>
      <section>
        <h2>How calls are processed</h2>
        <p>To hold a conversation, the caller's speech is turned into text, an AI model writes the reply, and the reply is turned back into speech. This happens through our voice platform provider and its model providers while the call is in progress.</p>
      </section>
      <section>
        <h2>Who can see an organization's data</h2>
        <p>Only people signed in to that organization's account, and our own staff when needed to run and support the service. Each organization's data is kept separate from every other organization's.</p>
      </section>
      <section>
        <h2>Companies we rely on</h2>
        <p>Supabase (database and sign-in), Vercel (website hosting), Twilio (phone numbers), LiveKit (voice calls and AI models) and Stripe (payments). Stripe handles card details. We never see or store them.</p>
      </section>
    </LegalPage>
  );
}
