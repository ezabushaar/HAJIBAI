import type { Metadata } from "next";
import { Landing } from "@/components/landing";
import { planPrice } from "@/lib/server/stripe";

export const revalidate = 600;

export const metadata: Metadata = {
  title: "حاجب، موظف استقبال صوتي لعملك",
  description: "حاجب موظف استقبال صوتي يرد على مكالماتك، ويفهم ما يحتاجه المتصل، ثم يجيبه أو يأخذ رسالة لفريقك.",
};

export default async function HomeArabic() {
  return <Landing locale="ar" price={await planPrice()} />;
}
