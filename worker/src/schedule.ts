import { parseClock } from '../../src/lib/date'
import type { Report } from '../../src/lib/nag'

const MIN = 60_000
type Clock = Pick<Report, 'sleepStart' | 'sleepEnd' | 'tz'>

/** Telefonun saat dilimine göre günün kaçıncı dakikası */
export function localMinutes(tz: string, at: number): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(at)
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value)
  return get('hour') * 60 + get('minute')
}

export function asleep(c: Clock, at: number): boolean {
  const start = parseClock(c.sleepStart)!
  const length = (parseClock(c.sleepEnd)! - start + 1440) % 1440
  return (localMinutes(c.tz, at) - start + 1440) % 1440 < length
}

/** Verilen andan sonraki ilk uyanma saati */
export function nextWake(c: Clock, at: number): number {
  const wait = (parseClock(c.sleepEnd)! - localMinutes(c.tz, at) + 1440) % 1440 || 1440
  return (Math.floor(at / MIN) + wait) * MIN
}

const outsideSleep = (c: Clock, at: number) => (asleep(c, at) ? nextWake(c, at) : at)

/** Yeni su kaydı ya da ayar değişikliğinden sonraki ilk bildirim. Hedef tamamsa ertesi sabaha kalır. */
export function firstDue(r: Report, now: number): number {
  const last = r.lastDrink === null ? now : Math.min(r.lastDrink, now)
  const due = r.done ? nextWake(r, last) : last + r.interval * MIN
  return outsideSleep(r, Math.max(due, now + MIN))
}

/** Bildirim gönderildikten sonraki adım: bir üst seviye; araya uyku girerse sabah sakin başlar. */
export function afterNag(r: Report, level: number, now: number): { level: number; next: number } {
  const next = now + r.repeat * MIN
  if (asleep(r, next)) return { level: 0, next: nextWake(r, next) }
  return { level: Math.min(level + 1, r.levels.length - 1), next }
}
