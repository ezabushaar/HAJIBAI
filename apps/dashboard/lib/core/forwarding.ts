// Dial codes for forwarding an existing phone to the receptionist line.
// These are the common codes in the US; carriers differ, so the page says to check with yours.
export type ForwardKind = "all" | "noAnswer" | "busy" | "off";

export type ForwardFamily = { key: "gsm" | "cdma"; name: string; note: string; codes: Array<{ kind: ForwardKind; label: string; dial: string }> };

const digits = (e164: string) => e164.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");

export function forwardingCodes(e164: string): ForwardFamily[] {
  const n = digits(e164);
  return [
    {
      key: "gsm",
      name: "AT&T, T-Mobile and most mobile carriers",
      note: "Dial the code and press call. You hear a short tone or see a message when it is set.",
      codes: [
        { kind: "all", label: "Forward every call", dial: `**21*${n}#` },
        { kind: "noAnswer", label: "Forward when you do not answer", dial: `**61*${n}#` },
        { kind: "busy", label: "Forward when you are on another call", dial: `**67*${n}#` },
        { kind: "off", label: "Stop forwarding", dial: "##21#" },
      ],
    },
    {
      key: "cdma",
      name: "Verizon and most landlines",
      note: "Dial the code, then wait for the line to ring or for a tone before you hang up.",
      codes: [
        { kind: "all", label: "Forward every call", dial: `*72${n}` },
        { kind: "noAnswer", label: "Forward when you do not answer or are busy", dial: `*71${n}` },
        { kind: "off", label: "Stop forwarding", dial: "*73" },
      ],
    },
  ];
}
