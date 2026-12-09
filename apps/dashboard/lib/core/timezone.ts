// Is this a time zone name the platform can work with?
//
// Browsers report the modern IANA name ("Asia/Kolkata", "America/Indiana/Indianapolis") while a
// server's own list may only carry the older spelling ("Asia/Calcutta", "America/Indianapolis").
// Both name the same zone and both work everywhere downstream, so the test is "does the runtime
// understand it", not "is it in a list".
export function isTimeZone(value: string): boolean {
  if (!/^[A-Za-z][A-Za-z0-9_+\-/]{1,63}$/.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
