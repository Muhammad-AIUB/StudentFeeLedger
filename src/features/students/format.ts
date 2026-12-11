// Display formatting. Amounts are whole Bangladeshi Taka; every date/time is shown in Asia/Dhaka,
// never in the browser's own time zone.

export const DHAKA_TZ = "Asia/Dhaka"

export const formatBDT = (n: number) => `${n < 0 ? "−" : ""}৳${new Intl.NumberFormat("en-IN").format(Math.abs(n))}`

/** Parses a backend timestamp. A value without an offset is UTC, matching how the backend writes them. */
export const parseInstant = (iso: string): Date =>
  new Date(/(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(iso) ? iso : `${iso}Z`)

const dateFmt = new Intl.DateTimeFormat("en-GB", { timeZone: DHAKA_TZ, day: "2-digit", month: "short", year: "numeric" })
const dateTimeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: DHAKA_TZ,
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
})
const shortDayFmt = new Intl.DateTimeFormat("en-GB", { timeZone: DHAKA_TZ, day: "2-digit", month: "short" })
const dayKeyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: DHAKA_TZ, year: "numeric", month: "2-digit", day: "2-digit" })
const longDayFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: DHAKA_TZ,
  weekday: "short",
  day: "2-digit",
  month: "short",
  year: "numeric",
})
const partsFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: DHAKA_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

export const formatDate = (iso: string) => dateFmt.format(parseInstant(iso))
export const formatDateTime = (iso: string) => dateTimeFmt.format(parseInstant(iso))

/** Bangladesh calendar date (YYYY-MM-DD) of an instant. */
export const dhakaDateKey = (instant: Date): string => dayKeyFmt.format(instant)
export const todayInDhaka = (): string => dhakaDateKey(new Date())

/** Formats a YYYY-MM-DD Dhaka calendar date. Anchored at noon UTC so no zone can shift the day. */
export const formatDhakaDay = (dateKey: string): string => longDayFmt.format(new Date(`${dateKey}T12:00:00Z`))

/** "12 Dec" for a YYYY-MM-DD Dhaka calendar date. */
export const formatDhakaShort = (dateKey: string): string => shortDayFmt.format(new Date(`${dateKey}T12:00:00Z`))

/** YYYY-MM-DD for the day `days` before the given Dhaka date key. */
export const shiftDhakaDay = (dateKey: string, days: number): string => {
  const d = new Date(`${dateKey}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** `datetime-local` value (YYYY-MM-DDTHH:mm) for "now" on a Dhaka wall clock. */
export const dhakaNowInput = (): string => {
  const p = Object.fromEntries(partsFmt.formatToParts(new Date()).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

/** Interprets a `datetime-local` value as an Asia/Dhaka wall-clock time (UTC+6, no DST) and returns the instant. */
export const dhakaInputToDate = (value: string): Date => {
  const withSeconds = value.length === 16 ? `${value}:00` : value
  return new Date(`${withSeconds}+06:00`)
}
