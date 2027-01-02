import { ContactPage } from "@/components/site/pages";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("ar", "/contact", 'التواصل والدعم', 'راسل فريق حاجب على support@hajib.ai.');
export default function Page() { return <ContactPage locale="ar" />; }
