import { describe, expect, it } from "vitest";
import { defaultGreeting, greetingProblem } from "../apps/dashboard/lib/core/greeting.js";

describe("greeting rules", () => {
  it("accepts greetings that say the caller is talking to an AI, in English or Arabic", () => {
    expect(greetingProblem("Thank you for calling Al Noor. I am an AI assistant. How can I help?")).toBeNull();
    expect(greetingProblem("You have reached our automated assistant. How can I help you today?")).toBeNull();
    expect(greetingProblem("السلام عليكم، معكم مساعد يعمل بالذكاء الاصطناعي. كيف أساعدكم؟")).toBeNull();
    expect(greetingProblem("أهلًا بكم، أنا مساعد آلي لمركز النور. كيف أخدمكم؟")).toBeNull();
  });

  it("refuses greetings that hide it, or are empty or too long", () => {
    expect(greetingProblem("Thank you for calling Al Noor. This is Sarah, how can I help?")).toMatch(/AI assistant/);
    expect(greetingProblem("We are open daily and happy to assist with your claim.")).toMatch(/AI assistant/);
    expect(greetingProblem("Hi")).toMatch(/full sentence/);
    expect(greetingProblem("I am an AI. ".repeat(60))).toMatch(/500/);
  });

  it("writes a default greeting that passes its own rule", () => {
    expect(greetingProblem(defaultGreeting("Al Noor Clinic", "clinic"))).toBeNull();
    expect(defaultGreeting("Masjid Al Noor", "masjid")).toMatch(/^Assalamu alaikum/);
    expect(defaultGreeting("Al Noor Clinic", "clinic")).toMatch(/^Thank you for calling Al Noor Clinic/);
  });
});
