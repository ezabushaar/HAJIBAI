// Area codes that share the same place (overlays), and the state of each code listed here, so a
// number search with no results can look next door instead of showing nothing.
const GROUPS: Array<[string, string[]]> = [
  ["IN", ["317", "463"]],
  ["IN", ["812", "930"]],
  ["IN", ["219"]], ["IN", ["260"]], ["IN", ["574"]], ["IN", ["765"]],
  ["NY", ["212", "646", "332", "917"]],
  ["NY", ["718", "347", "929", "917"]],
  ["CA", ["213", "323"]], ["CA", ["310", "424"]], ["CA", ["415", "628"]], ["CA", ["818", "747"]], ["CA", ["714", "657"]],
  ["IL", ["312", "872"]], ["IL", ["773", "872"]], ["IL", ["630", "331"]], ["IL", ["847", "224"]],
  ["FL", ["305", "786", "645"]], ["FL", ["954", "754"]], ["FL", ["407", "689"]], ["FL", ["813", "656"]],
  ["TX", ["713", "281", "832", "346"]], ["TX", ["214", "469", "972", "945"]], ["TX", ["512", "737"]], ["TX", ["210", "726"]],
  ["GA", ["404", "678", "470", "943"]],
  ["MA", ["617", "857"]],
  ["DC", ["202", "771"]],
  ["MI", ["313"]], ["MI", ["248", "947"]], ["MI", ["586"]], ["MI", ["734"]],
  ["OH", ["614", "380"]], ["OH", ["216"]], ["OH", ["513", "283"]],
  ["NJ", ["201", "551"]], ["NJ", ["973", "862"]], ["NJ", ["732", "848"]],
  ["VA", ["703", "571"]],
  ["PA", ["215", "267", "445"]], ["PA", ["412", "878"]],
  ["MN", ["612"]], ["MN", ["651"]],
  ["WA", ["206", "564"]], ["AZ", ["602", "480", "623"]], ["NV", ["702", "725"]],
  ["KY", ["502"]], ["TN", ["615", "629"]], ["NC", ["704", "980"]], ["NC", ["919", "984"]], ["MO", ["314", "557"]],
];

// Other codes for the same place, nearest first. Empty when the code is not listed.
export function overlaysOf(areaCode: string): string[] {
  const out: string[] = [];
  for (const [, codes] of GROUPS) if (codes.includes(areaCode)) for (const c of codes) if (c !== areaCode && !out.includes(c)) out.push(c);
  return out;
}

export function stateOf(areaCode: string): string | null {
  return GROUPS.find(([, codes]) => codes.includes(areaCode))?.[0] ?? null;
}
