"use client";

import { useEffect, useState } from "react";

// Starts on the visitor's own time zone when the browser can tell us, so most people never touch it.
export function TimezoneSelect({ zones, className }: { zones: string[]; className: string }) {
  const [value, setValue] = useState("America/New_York");
  useEffect(() => {
    const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (local && zones.includes(local)) setValue(local);
  }, [zones]);
  return (
    <select id="timezone" name="timezone" value={value} onChange={(e) => setValue(e.target.value)} className={className}>
      {zones.map((z) => (
        <option key={z} value={z}>{z.replaceAll("_", " ")}</option>
      ))}
    </select>
  );
}
