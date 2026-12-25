/**
 * City records use local wall-clock time without an offset. Everything here
 * stays in that form, so times compare as plain text and never depend on where
 * the visitor is.
 */
export function wallClock(timeZone: string, date = new Date()) {
  // The Swedish format happens to be ISO: "2026-12-24 18:05:00".
  return new Intl.DateTimeFormat("sv-SE", { timeZone, dateStyle: "short", timeStyle: "medium" })
    .format(date)
    .replace(" ", "T");
}

export const clockTime = (wallTime: string) => wallTime.slice(11, 16);

const asDate = (wallTime: string) => new Date(`${wallTime.slice(0, 10)}T00:00:00Z`);

const weekday = (wallTime: string) => asDate(wallTime).getUTCDay();

/** The day after, as "2026-12-25". */
export function nextDay(wallTime: string) {
  const date = asDate(wallTime);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

export const dayName = (wallTime: string) =>
  new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" }).format(asDate(wallTime));

export const NORMAL_HOURS = { from: "07:00", to: "18:00" };

/** Work needs no special permission on weekdays between 7:00 and 18:00. */
export function isNormalWorkTime(wallTime: string) {
  const day = weekday(wallTime);
  const time = clockTime(wallTime);
  return day >= 1 && day <= 5 && time >= NORMAL_HOURS.from && time < NORMAL_HOURS.to;
}
