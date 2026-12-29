const pad = (n: number) => String(n).padStart(2, '0')

/** Telefonun yerel saatine göre gün anahtarı: 2026-12-29 */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function parseDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Bugün dahil son n günün anahtarları, eskiden yeniye. */
export function lastDays(today: string, n: number): string[] {
  const t = parseDayKey(today)
  return Array.from({ length: n }, (_, i) =>
    dayKey(new Date(t.getFullYear(), t.getMonth(), t.getDate() - (n - 1 - i))),
  )
}

export function formatDay(key: string, opts: Intl.DateTimeFormatOptions): string {
  return parseDayKey(key).toLocaleDateString('tr-TR', opts)
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
}

/** "23:30" -> 1410; geçersizse null */
export function parseClock(value: unknown): number | null {
  if (typeof value !== 'string') return null
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

export function toClock(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
}

export const formatMl = (ml: number) => ml.toLocaleString('tr-TR')
