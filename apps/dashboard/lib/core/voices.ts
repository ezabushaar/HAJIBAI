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
] as const;

export type VoiceKey = (typeof VOICES)[number]["key"];
export const DEFAULT_VOICE: VoiceKey = "jacqueline";
export const isVoice = (value: string): value is VoiceKey => VOICES.some((v) => v.key === value);
