// The voices a customer can pick. Short names only: the voice agent holds the matching list of
// provider voice ids, so nothing a browser sends can point a call at an arbitrary model.
// Names and descriptions follow the voice provider's own published list.
// Eight original voices (four English, four Arabic) plus ten ElevenLabs voices.
export const VOICES = [
  { key: "jacqueline", name: "Jacqueline", note: "American, female, confident" },
  { key: "ashley", name: "Ashley", note: "American, female, warm and natural" },
  { key: "blake", name: "Blake", note: "American, male, energetic" },
  { key: "edward", name: "Edward", note: "American, male, fast and emphatic" },
  { key: "sumayya", name: "Sumayya", note: "Arabic voice, Standard Arabic, warm and welcoming" },
  { key: "hamza", name: "Hamza", note: "Arabic voice, Standard Arabic, steady and trustworthy" },
  { key: "rakan", name: "Rakan", note: "Saudi voice, Gulf Arabic, male, warm and friendly" },
  { key: "lulwa", name: "Lulwa", note: "Saudi voice, Gulf Arabic, female, cheerful and gentle" },
  // ElevenLabs voices: five English, five Arabic; each speaks both languages.
  { key: "corbin", name: "Corbin", note: "ElevenLabs, English, American, male, calm and professional" },
  { key: "christian", name: "Christian", note: "ElevenLabs, English, American, male, warm and relaxed" },
  { key: "tiffany", name: "Tiffany", note: "ElevenLabs, English, American, female, warm and bright" },
  { key: "hope", name: "Hope", note: "ElevenLabs, English, American, female, very natural" },
  { key: "jessica", name: "Jessica", note: "ElevenLabs, English, American, female, bright and friendly" },
  { key: "fahad", name: "Fahad", note: "ElevenLabs, Arabic, Saudi, male, warm and confident" },
  { key: "maryam", name: "Maryam", note: "ElevenLabs, Arabic, Saudi, female, calm and warm" },
  { key: "hadi", name: "Hadi", note: "ElevenLabs, Arabic, Levantine, male, calm customer care" },
  { key: "ghaida", name: "Ghaida", note: "ElevenLabs, Arabic, Syrian, female, cheerful and caring" },
  { key: "salma", name: "Salma", note: "ElevenLabs, Arabic, Gulf, female, conversational" },
] as const;

export type VoiceKey = (typeof VOICES)[number]["key"];
export const DEFAULT_VOICE: VoiceKey = "jacqueline";
export const isVoice = (value: string): value is VoiceKey => VOICES.some((v) => v.key === value);

// Languages the receptionist can speak. Every ElevenLabs voice speaks all of them; the eight
// original voices speak English and Arabic only.
export const LANGUAGES = [
  { code: "en", name: "English", native: "English" },
  { code: "ar", name: "Arabic", native: "العربية" },
  { code: "es", name: "Spanish", native: "Español" },
  { code: "fr", name: "French", native: "Français" },
  { code: "tr", name: "Turkish", native: "Türkçe" },
  { code: "ur", name: "Urdu", native: "اردو" },
  { code: "hi", name: "Hindi", native: "हिन्दी" },
  { code: "fa", name: "Persian", native: "فارسی" },
  { code: "so", name: "Somali", native: "Soomaali" },
] as const;
export type LanguageCode = (typeof LANGUAGES)[number]["code"];
export const isLanguage = (v: string): v is LanguageCode => LANGUAGES.some((l) => l.code === v);
const ALL_LANGUAGE_VOICES = new Set(["corbin", "christian", "tiffany", "hope", "jessica", "fahad", "maryam", "hadi", "ghaida", "salma"]);
export const speaksAllLanguages = (voice: string) => ALL_LANGUAGE_VOICES.has(voice);
