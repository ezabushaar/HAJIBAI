import type { Metadata } from "next";
import { Landing } from "@/components/landing";
import { planPrice } from "@/lib/server/stripe";

export const revalidate = 600;

export const metadata: Metadata = {
  title: "حاجب، موظف استقبال بالذكاء الاصطناعي",
  description: "موظف استقبال يرد على هاتفكم بالعربية والإنجليزية، ويعطي المتصلين الإجابات التي اعتمدتموها، ويدوّن كل رسالة.",
};

export default async function HomeArabic() {
  return <Landing locale="ar" price={await planPrice()} />;
}
