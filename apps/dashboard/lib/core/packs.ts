// Industry packs: one click fills the call reasons, what can be booked and the receptionist's
// style for a kind of business. Every business can pick one or none; nothing here is a default.
// Applying a pack only adds what is missing and never removes the owner's own settings.

export type Pack = {
  key: string;
  name: string;
  persona: "front_desk" | "sales" | "masjid";
  orders?: boolean;
  reasons: Array<{ title: string; instructions: string }>;
  services: Array<{ name: string; minutes: number }>;
};

export const PACKS: Pack[] = [
  {
    key: "restaurant",
    name: "Restaurant or cafe",
    persona: "front_desk",
    orders: true,
    reasons: [
      { title: "Pickup or delivery order", instructions: "Take the order item by item with quantities, confirm it, then the name and callback number." },
      { title: "Table reservation", instructions: "Ask for the day, time and party size, then book it or take a message." },
      { title: "Hours, menu or allergens", instructions: "Answer from the knowledge only. For allergies, never guess: offer to have the kitchen call back." },
    ],
    services: [{ name: "Table for up to 4", minutes: 90 }],
  },
  {
    key: "clinic",
    name: "Clinic or medical office",
    persona: "front_desk",
    reasons: [
      { title: "New patient appointment", instructions: "Ask for the reason for the visit in a few words, then offer times. Never give medical advice." },
      { title: "Prescription or test results", instructions: "Do not discuss results or medications. Take a message for the care team." },
      { title: "Emergency", instructions: "If it sounds like an emergency, tell them to hang up and dial 911 now." },
    ],
    services: [
      { name: "New patient visit", minutes: 45 },
      { name: "Follow-up visit", minutes: 20 },
    ],
  },
  {
    key: "dental",
    name: "Dental office",
    persona: "front_desk",
    reasons: [
      { title: "Cleaning or checkup", instructions: "Ask if they are a new or returning patient, then offer times." },
      { title: "Tooth pain", instructions: "Offer the earliest time. If there is swelling or trouble breathing, tell them to call 911." },
      { title: "Insurance question", instructions: "Answer only from the knowledge. Otherwise take a message for the billing team." },
    ],
    services: [
      { name: "Cleaning and checkup", minutes: 60 },
      { name: "Emergency visit", minutes: 30 },
    ],
  },
  {
    key: "home_services",
    name: "Home services (HVAC, plumbing, electrical)",
    persona: "sales",
    reasons: [
      { title: "Service call", instructions: "Ask what is wrong, the address and how urgent it is. Book a visit or take a message." },
      { title: "Quote request", instructions: "Ask what the job is and the address, then book an estimate visit." },
      { title: "Emergency (no heat, leak, sparks)", instructions: "Mark the message urgent. For gas smell or fire, tell them to leave and call 911." },
    ],
    services: [
      { name: "Estimate visit", minutes: 60 },
      { name: "Service call", minutes: 120 },
    ],
  },
  {
    key: "legal",
    name: "Law firm",
    persona: "front_desk",
    reasons: [
      { title: "New case", instructions: "Ask the type of matter in a sentence, never give legal advice, then book a consultation." },
      { title: "Existing client", instructions: "Take a message for their attorney with the case name." },
    ],
    services: [{ name: "Consultation", minutes: 30 }],
  },
  {
    key: "salon",
    name: "Salon, barber or spa",
    persona: "front_desk",
    reasons: [
      { title: "Book an appointment", instructions: "Ask which service, then offer times." },
      { title: "Prices", instructions: "Answer from the knowledge only." },
    ],
    services: [
      { name: "Haircut", minutes: 30 },
      { name: "Color", minutes: 90 },
    ],
  },
  {
    key: "real_estate",
    name: "Real estate",
    persona: "sales",
    reasons: [
      { title: "Buying", instructions: "Ask area, budget and timing, then book a call with an agent." },
      { title: "Selling", instructions: "Ask the address and timing, then book a home valuation visit." },
      { title: "Showing request", instructions: "Ask which property and when they are free, then book or take a message." },
    ],
    services: [
      { name: "Call with an agent", minutes: 30 },
      { name: "Home valuation", minutes: 60 },
    ],
  },
  {
    key: "auto",
    name: "Auto repair or dealership",
    persona: "sales",
    reasons: [
      { title: "Service appointment", instructions: "Ask the car's year, make and model and what it needs, then offer times." },
      { title: "Is my car ready?", instructions: "Take a message with the name and car for the service desk." },
    ],
    services: [
      { name: "Oil change", minutes: 30 },
      { name: "Diagnostic", minutes: 60 },
    ],
  },
  {
    key: "wholesale",
    name: "Wholesale or distribution",
    persona: "sales",
    orders: true,
    reasons: [
      { title: "New wholesale account", instructions: "Ask the business name, what they sell and their location, then take a message for sales." },
      { title: "Order or restock", instructions: "Take the items and quantities, confirm, then the account name and callback." },
      { title: "Delivery status", instructions: "Take a message with the order or account name." },
    ],
    services: [],
  },
  {
    key: "faith",
    name: "Mosque, church or community center",
    persona: "masjid",
    reasons: [
      { title: "Service or prayer times", instructions: "Answer from the schedule only. Never guess times." },
      { title: "Events and classes", instructions: "Answer from the knowledge, or take a message for the office." },
      { title: "Funeral or urgent pastoral need", instructions: "Mark the message urgent and offer to connect the office." },
    ],
    services: [{ name: "Meeting with the office", minutes: 30 }],
  },
];

export const packFor = (key: string) => PACKS.find((p) => p.key === key) ?? null;
