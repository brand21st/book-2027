const DAY = 86_400_000;

/** All stays are in India, so "today" is always today in India. */
export const todayInIndia = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

export const addDays = (iso: string, n: number) =>
  new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10);

/** Friday to Sunday, starting with the first Friday after today. */
export const nextWeekends = (today: string, count: number) => {
  const untilFriday = ((5 - new Date(today).getUTCDay() + 6) % 7) + 1;
  return Array.from({ length: count }, (_, week) => {
    const checkIn = addDays(today, untilFriday + week * 7);
    return { checkIn, checkOut: addDays(checkIn, 2) };
  });
};

export const nightsBetween = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / DAY);

/** India has one time zone and no summer time. */
export const fromIndiaTime = (at: string) => new Date(`${at}:00+05:30`);

/** When a hold ends: at the time asked for, or a day from now, but never after its first night's day. */
export function endOfHold(firstNight: string, until: string | undefined, now: Date) {
  const asked = until ? fromIndiaTime(until).getTime() : now.getTime() + DAY;
  return new Date(Math.min(asked, fromIndiaTime(`${addDays(firstNight, 1)}T00:00`).getTime()));
}
