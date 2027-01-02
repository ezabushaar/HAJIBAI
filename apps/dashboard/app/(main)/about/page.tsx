import { AboutPage } from "@/components/site/pages";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("en", "/about", 'About', "Hajib is made by Hajib LLC in Indianapolis, for businesses that can't stop working to answer every call.");
export default function Page() { return <AboutPage locale="en" />; }
