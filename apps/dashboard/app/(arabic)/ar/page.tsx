import { HomePage } from "@/components/site/home";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("ar", "/", "حاجب، موظف الاستقبال الذكي لهاتف عملك", "حاجب يرد على مكالمات عملك بالعربية والإنجليزية، ويجيب عن الأسئلة المعتادة، ويساعد في حجز المواعيد، ويوصل لفريقك ما يحتاج متابعة. جرّبه مجانًا ١٤ يومًا.", { absoluteTitle: true });

export default function HomeArabic() {
  return <HomePage locale="ar" />;
}
