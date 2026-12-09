// The voices a customer can pick. Short names only: the voice agent holds the matching list of
// provider voice ids, so nothing a browser sends can point a call at an arbitrary model.
// Names and descriptions follow the voice provider's own published list.
export const VOICES = [
  { key: "jacqueline", name: "Jacqueline", note: "American, female, confident", group: "english" },
  { key: "ashley", name: "Ashley", note: "American, female, warm and natural", group: "english" },
  { key: "olivia", name: "Olivia", note: "British, female, upbeat and friendly", group: "english" },
  { key: "robyn", name: "Robyn", note: "Australian, female, neutral and mature", group: "english" },
  { key: "blake", name: "Blake", note: "American, male, energetic", group: "english" },
  { key: "edward", name: "Edward", note: "American, male, fast and emphatic", group: "english" },
  { key: "sumayya", name: "Sumayya", note: "Arabic voice, Standard Arabic, warm and welcoming", group: "arabic" },
  { key: "hamza", name: "Hamza", note: "Arabic voice, Standard Arabic, steady and trustworthy", group: "arabic" },
  { key: "ara", name: "Ara", note: "American, warm and friendly, Arabic set to Saudi", group: "arabic" },
  { key: "rex", name: "Rex", note: "American, confident and clear, Arabic set to Saudi", group: "arabic" },
  { key: "astra", name: "Astra", note: "American, female, chipper and upbeat", group: "english" },
  { key: "hannah", name: "Hannah", note: "American, conversational", group: "english" },
  { key: "adrian", name: "Adrian", note: "American, male, friendly and casual", group: "english" },
] as const;

// Tabs on the voice page. "arabic" holds the voices made for Arabic callers, or set to speak it.
export const VOICE_GROUPS = [
  { key: "arabic", label: "Arabic" },
  { key: "english", label: "English" },
] as const;
export type VoiceGroup = (typeof VOICE_GROUPS)[number]["key"];

// The tab to open first: the one holding the saved voice, so the owner sees their choice.
export function groupOf(voice: string | null | undefined): VoiceGroup {
  return VOICES.find((v) => v.key === voice)?.group ?? VOICES.find((v) => v.key === DEFAULT_VOICE)!.group;
}

export type VoiceKey = (typeof VOICES)[number]["key"];
export const DEFAULT_VOICE: VoiceKey = "jacqueline";
export const isVoice = (value: string): value is VoiceKey => VOICES.some((v) => v.key === value);
