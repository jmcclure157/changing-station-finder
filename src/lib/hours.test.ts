import { describe, expect, it } from 'vitest'
import { isOpenAt, parseHours, todaysHours, weekHours } from './hours'

// Dec 21 2026 is a Monday.
const at = (day: number, h: number, m = 0) => new Date(2026, 11, 21 + day, h, m)

describe('opening hours', () => {
  it('reads common forms', () => {
    const v = 'Mo-Fr 08:00-20:00; Sa 09:00-18:00; Su off'
    expect(isOpenAt(v, at(0, 9))).toBe(true)
    expect(isOpenAt(v, at(0, 20))).toBe(false)
    expect(isOpenAt(v, at(5, 8, 30))).toBe(false)
    expect(isOpenAt(v, at(5, 12))).toBe(true)
    expect(isOpenAt(v, at(6, 12))).toBe(false)
    expect(isOpenAt('24/7', at(3, 3))).toBe(true)
    expect(isOpenAt('10:00-22:00', at(6, 21))).toBe(true)
  })

  it('handles split hours, day lists and times past midnight', () => {
    const v = 'Mo,We 11:00-14:00,17:00-22:00; Fr-Sa 18:00-02:00'
    expect(isOpenAt(v, at(0, 15))).toBe(false)
    expect(isOpenAt(v, at(2, 18))).toBe(true)
    expect(isOpenAt(v, at(1, 12))).toBe(false) // Tuesday not listed
    expect(isOpenAt(v, at(5, 1))).toBe(true) // Saturday 1am, from Friday night
    expect(isOpenAt(v, at(6, 1, 30))).toBe(true) // Sunday 1:30am, from Saturday night
  })

  it('lets later rules override and wraps day ranges', () => {
    expect(isOpenAt('Mo-Su 07:00-22:00; Su 09:00-17:00', at(6, 8))).toBe(false)
    expect(isOpenAt('Sa-Mo 10:00-16:00', at(0, 11))).toBe(true)
    expect(isOpenAt('Mo-Fr 09:00-17:00; PH off', at(0, 10))).toBe(true)
  })

  it("says unknown when it can't read the hours", () => {
    expect(isOpenAt(undefined)).toBeNull()
    expect(isOpenAt('sunrise-sunset')).toBeNull()
    expect(isOpenAt('Jan-Mar Mo-Fr 08:00-12:00')).toBeNull()
    expect(parseHours('Mo-Fr 8am-5pm')).toBeNull()
  })

  it('describes hours in words', () => {
    expect(todaysHours('Mo-Fr 11:00-22:00; Sa,Su off', at(0, 9))).toBe('Today 11am–10pm')
    expect(todaysHours('Mo-Fr 11:00-22:00; Sa,Su off', at(5, 9))).toBe('Closed today')
    expect(weekHours('Mo-Sa 07:30-21:00; Su 10:00-18:00')?.at(-1)).toEqual({ day: 'Sun', hours: '10am–6pm' })
  })
})
