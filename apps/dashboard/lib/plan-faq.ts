// Questions about plans and billing, the same on the home page and every industry page.
// Numbers come from lib/core/plans.ts so a price is written in one place only.
import { PLANS } from "@/lib/core/plans";

const usd = (c: number) => `$${c / 100}`;
const en = PLANS.map((x, i) => `${["Lite", "Starter", "Growth", "Pro"][i]} ${usd(x.priceCents)}${i === 0 ? " a month" : ""} for ${x.calls} calls`).join(", ");
const arNames = ["البداية", "الأساسية", "النمو", "الاحترافية"];
const ar = PLANS.map((x, i) => `${arNames[i]} ${x.priceCents / 100} دولارًا${i === 0 ? " شهريًا" : ""} لـ ${x.calls} مكالمة`).join("، ");

export const PLAN_FAQ: Record<"en" | "ar", Array<[string, string]>> = {
  en: [
    ["What does it cost?", `${en}. A local number is included and the free trial needs no card.`],
    ["What counts as a call?", "Calls in and out count together. Calls under 10 seconds, like hang-ups and wrong numbers, are free. Plans allow up to 3 minutes a call on average."],
    ["What happens if I run out of calls?", "No surprise bill. Hajib still answers every call and takes a message until your next month, or move up a plan anytime."],
    ["Is there a contract?", "No. Pay monthly, change plans or cancel anytime."],
    ["Can Hajib transfer calls to me?", "Yes, on every plan. It tells your team who is calling and why before it connects them."],
  ],
  ar: [
    ["كم التكلفة؟", `${ar}. رقمك المحلي مشمول والتجربة المجانية بدون بطاقة.`],
    ["ما الذي يُحسب مكالمة؟", "المكالمات الواردة والصادرة تُحسب معًا. المكالمات الأقصر من 10 ثوانٍ، مثل الأرقام الخاطئة، مجانية. الخطط تسمح بمعدل حتى 3 دقائق للمكالمة."],
    ["ماذا يحدث إذا خلصت المكالمات؟", "بدون فواتير مفاجئة. يستمر حاجب في الرد على كل مكالمة ويأخذ رسالة حتى الشهر التالي، أو انتقل لخطة أعلى متى شئت."],
    ["هل يوجد عقد؟", "لا. تدفع شهريًا، وتغيّر الخطة أو تلغي متى شئت."],
    ["هل يحوّل حاجب المكالمات إليّ؟", "نعم، في كل الخطط. يخبر فريقك من المتصل ولماذا قبل أن يوصله."],
  ],
};
