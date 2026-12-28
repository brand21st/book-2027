/** +919847012345 from the ways people type an Indian mobile number. Null for anything else. */
export function indianMobile(typed: string): string | null {
  const text = typed.trim();
  if (!/^\+?[\d\s().-]+$/.test(text)) return null;
  const digits = text.replace(/\D/g, "");
  // After a plus comes the country, so +98470 12345 isn't Indian.
  const found = (text.startsWith("+") ? /^91([6-9]\d{9})$/ : /^(?:0|91)?([6-9]\d{9})$/).exec(digits);
  return found ? `+91${found[1]}` : null;
}
