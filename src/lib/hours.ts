/**
 * A small reader for OpenStreetMap opening_hours (https://wiki.openstreetmap.org/wiki/Key:opening_hours).
 * It understands the common forms: "24/7", "Mo-Fr 08:00-20:00; Sa 09:00-18:00; Su off",
 * day lists ("Mo,We"), several time ranges ("11:00-14:00,17:00-22:00"), times past
 * midnight ("18:00-02:00") and a time range alone ("10:00-22:00" = every day).
 * Anything fancier (months, holidays, sunrise, week numbers) gives null, meaning
 * "we don't know", so the app never claims a place is open when it can't tell.
 */

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Minutes from Monday 00:00 for each open span; a week has 10080 minutes. */
type Span = [number, number]
export type Week = Span[][] // index 0 = Monday, each day's spans in minutes from that day's midnight (end may pass 1440)

function parseTime(t: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t)
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 48 || min > 59) return null
  return h * 60 + min
}

function parseDays(sel: string): number[] | null {
  const out = new Set<number>()
  for (const part of sel.split(',')) {
    const range = part.split('-')
    const idx = range.map((d) => DAYS.indexOf(d.trim() as (typeof DAYS)[number]))
    if (idx.some((i) => i < 0) || idx.length > 2) return null
    if (idx.length === 1) out.add(idx[0])
    else for (let i = idx[0]; ; i = (i + 1) % 7) { out.add(i); if (i === idx[1]) break }
  }
  return [...out]
}

function parseTimes(sel: string): Span[] | null {
  const spans: Span[] = []
  for (const part of sel.split(',')) {
    const [a, b] = part.split('-').map((x) => x.trim())
    if (!a || !b) return null
    const start = parseTime(a)
    let end = parseTime(b)
    if (start === null || end === null) return null
    if (end <= start) end += 1440 // past midnight
    spans.push([start, end])
  }
  return spans
}

/** Reads an opening_hours value into a week of open spans, or null when it can't be read. */
export function parseHours(value: string | undefined | null): Week | null {
  if (!value) return null
  const text = value.trim()
  if (text === '24/7') return DAYS.map(() => [[0, 1440]])
  const week: Week = DAYS.map(() => [])
  for (const raw of text.split(';')) {
    const rule = raw.trim().replace(/\s+/g, ' ')
    if (!rule) continue
    // "PH off" / "PH 10:00-14:00": holidays aren't tracked; ignore those rules.
    if (/^PH\b/.test(rule)) continue
    const m = /^((?:Mo|Tu|We|Th|Fr|Sa|Su)(?:[-,](?:Mo|Tu|We|Th|Fr|Sa|Su))*)?(?:,PH)?\s*(.*)$/.exec(rule)
    if (!m) return null
    const days = m[1] ? parseDays(m[1]) : [0, 1, 2, 3, 4, 5, 6]
    const rest = m[2].trim()
    if (!days) return null
    let spans: Span[] | null
    if (rest === 'off' || rest === 'closed') spans = []
    else if (rest === '' && m[1]) spans = [[0, 1440]]
    else spans = parseTimes(rest)
    if (!spans) return null
    // A later rule replaces earlier ones for the days it names.
    for (const d of days) week[d] = spans
  }
  return week
}

/** Monday = 0, minutes since midnight, in the parent's own clock (the place is near them). */
function weekPosition(now: Date): { day: number; minute: number } {
  return { day: (now.getDay() + 6) % 7, minute: now.getHours() * 60 + now.getMinutes() }
}

/** true = open, false = closed, null = unknown. */
export function isOpenAt(value: string | undefined | null, now: Date = new Date()): boolean | null {
  const week = parseHours(value)
  if (!week) return null
  const { day, minute } = weekPosition(now)
  if (week[day].some(([s, e]) => minute >= s && minute < e)) return true
  // Yesterday's hours that run past midnight.
  const prev = week[(day + 6) % 7]
  return prev.some(([, e]) => e > 1440 && minute < e - 1440)
}

function clock(min: number): string {
  const m = min % 1440
  const h = Math.floor(m / 60)
  const mm = m % 60
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}${mm ? `:${String(mm).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`
}

/** Today's hours in words, e.g. "Open today 11am–10pm", or null if unknown. */
export function todaysHours(value: string | undefined | null, now: Date = new Date()): string | null {
  const week = parseHours(value)
  if (!week) return null
  const spans = week[weekPosition(now).day]
  if (spans.length === 0) return 'Closed today'
  if (spans.length === 1 && spans[0][0] === 0 && spans[0][1] >= 1440) return 'Open 24 hours today'
  return `Today ${spans.map(([s, e]) => `${clock(s)}–${clock(e)}`).join(', ')}`
}

/** Every day's hours, Monday first, for the detail view. */
export function weekHours(value: string | undefined | null): { day: string; hours: string }[] | null {
  const week = parseHours(value)
  if (!week) return null
  return week.map((spans, i) => ({
    day: DAY_NAMES[i],
    hours:
      spans.length === 0 ? 'Closed'
      : spans.length === 1 && spans[0][0] === 0 && spans[0][1] >= 1440 ? 'Open 24 hours'
      : spans.map(([s, e]) => `${clock(s)}–${clock(e)}`).join(', '),
  }))
}
