// The voices a customer can pick. Short names only: the voice agent holds the matching list of
// provider voice ids, so nothing a browser sends can point a call at an arbitrary model.
// Names and descriptions follow the voice provider's own published list.
export const VOICES = [
  { key: "jacqueline", name: "Jacqueline", note: "American, female, confident" },
  { key: "ashley", name: "Ashley", note: "American, female, warm and natural" },
  { key: "olivia", name: "Olivia", note: "British, female, upbeat and friendly" },
  { key: "robyn", name: "Robyn", note: "Australian, female, neutral and mature" },
  { key: "blake", name: "Blake", note: "American, male, energetic" },
  { key: "edward", name: "Edward", note: "American, male, fast and emphatic" },
  { key: "sumayya", name: "Sumayya", note: "Arabic voice, Standard Arabic, warm and welcoming" },
  { key: "hamza", name: "Hamza", note: "Arabic voice, Standard Arabic, steady and trustworthy" },
  { key: "rakan", name: "Rakan", note: "Saudi voice, Gulf Arabic, male, warm and friendly" },
  { key: "lulwa", name: "Lulwa", note: "Saudi voice, Gulf Arabic, female, cheerful and gentle" },
  { key: "ara", name: "Ara", note: "American, warm and friendly, Arabic set to Saudi" },
  { key: "rex", name: "Rex", note: "American, confident and clear, Arabic set to Saudi" },
  { key: "astra", name: "Astra", note: "American, female, chipper and upbeat" },
  { key: "hannah", name: "Hannah", note: "American, conversational" },
  { key: "adrian", name: "Adrian", note: "American, male, friendly and casual" },
] as const;

export type VoiceKey = (typeof VOICES)[number]["key"];
export const DEFAULT_VOICE: VoiceKey = "jacqueline";
export const isVoice = (value: string): value is VoiceKey => VOICES.some((v) => v.key === value);
