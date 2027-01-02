import { HomePage } from "@/components/site/home";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("en", "/", "HAJIB.AI | AI Receptionist for Your Business", "Answer business calls in English and Arabic, capture requests, book appointments with a connected calendar and get call summaries. Try Hajib free.", { absoluteTitle: true });

export default function Home() {
  return <HomePage locale="en" />;
}
