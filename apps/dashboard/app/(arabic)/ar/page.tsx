import { HomePage } from "@/components/site/home";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("ar", "/", "حاجب | موظف استقبال بالذكاء الاصطناعي لعملك", "يرد حاجب على مكالمات عملك بالعربية والإنجليزية، ويتلقى الطلبات، ويحجز المواعيد عند ربط التقويم، ويرسل ملخصات المكالمات لفريقك. جرّب حاجب مجانًا.", { absoluteTitle: true });

export default function HomeArabic() {
  return <HomePage locale="ar" />;
}
