import { describe, expect, it } from 'vitest'
import { dayKey } from '../src/lib/date'
import { initialState, readState } from '../src/lib/state'
import { stats } from '../src/lib/stats'
import { addWater, resetToday, setGoal, totalOf, undoWater } from '../src/lib/water'

const noon = new Date(2026, 11, 29, 12, 0)
const lateNight = new Date(2026, 11, 29, 23, 59, 59)
const midnight = new Date(2026, 11, 30, 0, 0, 0)

describe('su ekleme ve geri alma', () => {
  it('eklenenleri toplar, geri alma yalnızca sonuncuyu siler', () => {
    let s = addWater(addWater(initialState(), 200, noon), 300, noon)
    expect(totalOf(s.days['2026-12-29'])).toBe(500)
    s = undoWater(s, noon)
    expect(totalOf(s.days['2026-12-29'])).toBe(200)
    s = undoWater(s, noon)
    expect(s.days).toEqual({})
    expect(undoWater(s, noon)).toBe(s)
  })
})

describe('gün değişimi', () => {
  it('gece yarısı sayaç sıfırlanır, geçmiş kalır', () => {
    let s = addWater(initialState(), 250, lateNight)
    expect(totalOf(s.days[dayKey(midnight)])).toBe(0)
    s = addWater(s, 150, midnight)
    expect(totalOf(s.days['2026-12-29'])).toBe(250)
    expect(totalOf(s.days['2026-12-30'])).toBe(150)
  })

  it('yeni günde geri alma ve sıfırlama düne dokunmaz', () => {
    const s = addWater(initialState(), 250, lateNight)
    expect(undoWater(s, midnight).days).toEqual(s.days)
    expect(resetToday(s, midnight).days).toEqual(s.days)
  })

  it('hedef değişince geçmiş günün hedefi değişmez', () => {
    let s = addWater(initialState(), 250, lateNight)
    s = setGoal(addWater(s, 150, midnight), 1500, midnight)
    expect(s.days['2026-12-29'].goal).toBe(2000)
    expect(s.days['2026-12-30'].goal).toBe(1500)
  })
})

describe('istatistik', () => {
  it('son 7 günü, oranı ve en iyi günü hesaplar', () => {
    let s = initialState()
    s = addWater(s, 2000, new Date(2026, 11, 28, 10))
    s = addWater(s, 500, noon)
    const r = stats(s, '2026-12-29')
    expect(r.week.map((d) => d.key)).toEqual([
      '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29',
    ])
    expect(r).toMatchObject({ today: 500, recorded: 2, completed: 1, rate: 50, best: { key: '2026-12-28', total: 2000 } })
  })

  it('kayıt yokken oran uydurmaz', () => {
    expect(stats(initialState(), '2026-12-29')).toMatchObject({ rate: null, best: null })
  })
})

describe('yedek', () => {
  it('kaydedilen veri aynen geri okunur', () => {
    const s = addWater(initialState(), 200, noon)
    expect(readState(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })
  it('ilgisiz dosyayı reddeder, bozuk alanı ayıklar', () => {
    expect(readState({ merhaba: 1 })).toBeNull()
    expect(readState([])).toBeNull()
    const bad = { ...initialState(), settings: { goal: -5 }, days: { '2026-12-29': { entries: [{ ml: 'x' }] } } }
    expect(readState(bad)).toMatchObject({ settings: { goal: 2000 }, days: {} })
  })
})
