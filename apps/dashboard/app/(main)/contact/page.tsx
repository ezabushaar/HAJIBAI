import { ContactPage } from "@/components/site/pages";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("en", "/contact", 'Contact and support', 'Email the Hajib team at support@hajib.ai.');
export default function Page() { return <ContactPage locale="en" />; }
