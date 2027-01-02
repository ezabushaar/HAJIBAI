import { HomePage } from "@/components/site/home";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("en", "/", "HAJIB.AI, the AI receptionist for your business phone", "Hajib answers your business calls in English and Arabic, handles routine questions and appointments, and sends your team the messages that need attention. Try it free for 14 days.", { absoluteTitle: true });

export default function Home() {
  return <HomePage locale="en" />;
}
