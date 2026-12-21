import { useEffect, useState } from 'react'
import { isOpenAt, todaysHours, weekHours } from '../lib/hours'

/** The current time, updated every minute so "Open now" changes while the app stays open. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])
  return now
}

/** "Open now · Today 11am–10pm", or nothing when the hours are unknown. */
export function OpenStatus({ hours, at }: { hours?: string; at?: Date }) {
  const clockNow = useNow()
  const now = at ?? clockNow
  const open = isOpenAt(hours, now)
  if (open === null) return null
  return (
    <div className={`hours hours--${open ? 'open' : 'closed'}`}>
      {open ? 'Open now' : 'Closed now'} · {todaysHours(hours, now)}
    </div>
  )
}

/** The whole week, today in bold, with where the hours come from. */
export function WeekHours({ hours, at }: { hours?: string; at?: Date }) {
  const clockNow = useNow()
  const now = at ?? clockNow
  const week = weekHours(hours)
  if (!week) return null
  const today = (now.getDay() + 6) % 7
  return (
    <>
      <OpenStatus hours={hours} at={now} />
      <ul className="hours-week" aria-label="Opening hours">
        {week.map((d, i) => (
          <li key={d.day} className={i === today ? 'today' : undefined}>
            <span>{d.day}</span>
            <span>{d.hours}</span>
          </li>
        ))}
      </ul>
      <p className="muted small">Hours from OpenStreetMap. Holidays may differ.</p>
    </>
  )
}
