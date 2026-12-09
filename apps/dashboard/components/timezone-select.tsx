"use client";

import { useEffect, useState } from "react";

// Starts on the visitor's own time zone when the browser can tell us, so most people never touch it.
// When a saved time zone is passed in, it starts there instead and the browser is not consulted.
//
// The browser's name for a zone can differ from the server's ("Asia/Kolkata" and "Asia/Calcutta"
// are the same place), so a value that is missing from the list is offered as an extra option
// rather than dropped. The server checks whatever is submitted.
export function TimezoneSelect({ zones, className, initial }: { zones: string[]; className: string; initial?: string }) {
  const [value, setValue] = useState(initial || "America/New_York");
  useEffect(() => {
    if (initial) return;
    const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (local && /^[A-Za-z][A-Za-z0-9_+\-/]{1,63}$/.test(local)) setValue(local);
  }, [initial]);
  const options = zones.includes(value) ? zones : [value, ...zones];
  return (
    <select id="timezone" name="timezone" value={value} onChange={(e) => setValue(e.target.value)} className={className}>
      {options.map((z) => (
        <option key={z} value={z}>{z.replaceAll("_", " ")}</option>
      ))}
    </select>
  );
}
