// The greeting is spoken word for word at the start of every call, so it must tell the caller
// that they are talking to an AI. Checked whenever a greeting is saved.

const DISCLOSURE = [/\bAI\b/i, /artificial intelligence/i, /automated assistant/i, /virtual assistant/i, /ذكاء\s*(ال)?[اإ]صطناعي/, /مساعد\s*(ال)?آلي/, /مساعد\s*(ال)?افتراضي/];

export function greetingProblem(text: string): string | null {
  const t = text.trim();
  if (t.length < 10) return "Write a greeting of at least one full sentence.";
  if (t.length > 500) return "Keep the greeting under 500 characters.";
  if (!DISCLOSURE.some((re) => re.test(t))) {
    return "The greeting must tell callers they are speaking with an AI assistant.";
  }
  return null;
}

export function defaultGreeting(name: string, businessType: string): string {
  const opening = businessType === "masjid" ? "Assalamu alaikum, thank you" : "Thank you";
  return `${opening} for calling ${name}. I am an AI assistant. How can I help you?`;
}

// The same default in Arabic, for owners using the dashboard in Arabic.
export function defaultGreetingAr(name: string, businessType: string): string {
  const opening = businessType === "masjid" ? "السلام عليكم، شكرًا" : "أهلًا بك، شكرًا";
  return `${opening} لاتصالك بـ${name}. أنا مساعد ذكاء اصطناعي. كيف أقدر أساعدك؟`;
}

export const greetingFor = (locale: string, name: string, businessType: string) =>
  locale === "ar" ? defaultGreetingAr(name, businessType) : defaultGreeting(name, businessType);
