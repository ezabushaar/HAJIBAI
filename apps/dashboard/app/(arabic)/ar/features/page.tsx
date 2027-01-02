import { FeaturesIndex } from "@/components/site/features";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("ar", "/features", "الميزات", "الرد على المكالمات والإجابات المعتمدة والتحويل والمواعيد والرسائل والربط. كل الميزات في كل الخطط.");
export default function Page() { return <FeaturesIndex locale="ar" />; }
