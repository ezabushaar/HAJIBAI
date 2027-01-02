// Topics for the blog index, by article slug. Shared by the index (client) and article pages.
export const TOPICS: Array<[string, string[]]> = [
  ["Get started", ["what-is-an-ai-receptionist", "set-up-ai-receptionist-in-an-afternoon", "ai-receptionist-vs-answering-service-vs-voicemail", "stop-missing-business-calls", "how-fast-to-call-customers-back", "take-phone-messages-that-get-returned", "track-missed-calls-and-caller-questions", "write-answers-for-your-phone-receptionist", "business-phone-greeting-examples"]],
  ["Industries", ["after-hours-calls-hvac-plumbing", "retail-do-you-have-it-in-stock-calls", "auto-repair-shop-phone-calls", "law-firm-intake-calls", "restaurant-phone-orders-dinner-rush", "wholesale-reorders-by-phone", "dental-and-clinic-front-desk-phone-calls", "real-estate-sign-calls-to-leads", "salon-and-barbershop-phone-booking", "masjid-phone-line-prayer-times-programs", "restaurant-catering-inquiries-by-phone"]],
  ["Phone setup", ["small-business-team-phone-extensions-911", "call-forwarding-keep-your-business-number", "get-a-local-business-phone-number", "holiday-hours-phone-message", "urgent-call-routing-small-business", "ramadan-and-eid-business-hours"]],
  ["Bilingual service", ["bilingual-customer-service-english-arabic", "serving-arabic-speaking-customers-by-phone"]],
  ["Trust and privacy", ["phone-call-privacy-recording-summaries", "should-ai-tell-callers-it-is-ai"]],
];
export const topicOf = (slug: string) => TOPICS.find(([, s]) => s.includes(slug))?.[0] ?? "Get started";

