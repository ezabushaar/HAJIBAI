import { Landing } from "@/components/landing";
import { planPrice } from "@/lib/server/stripe";

// Rebuilt at most every ten minutes, so a price change in Stripe shows up without a deploy.
export const revalidate = 600;

export default async function Home() {
  return <Landing locale="en" price={await planPrice()} />;
}
