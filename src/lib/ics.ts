import { dayKey, parseClock, toClock } from './date'

export const REMINDER_MESSAGES = [
  "Ravziss'im, biraz zaman geçti. Birkaç yudum su içmeyi unutma olur mu? Seni seviyorum. ❤️",
  "Aşkım, bu da Kaan'dan minik bir hatırlatma. Su iç ve kendine iyi bak. 💗",
  'Güzelim, susamayı bekleme. Biraz su içmeyi unutma. Sana kocaman öpücük!',
  'Canım sevgilim, su içmeyi ihmal etme. Sağlığın benim için çok kıymetli.',
  'Ravziss, Kaan seni düşünüyor. Bir bardak su içme zamanı. 🌸',
]

/** Uyanınca başlar, uyku saatine kadar sürer. Uyku başlangıcı da uykuya dahildir. */
export function reminderTimes(interval: number, sleepStart: string, sleepEnd: string): string[] {
  const start = parseClock(sleepStart)
  const end = parseClock(sleepEnd)
  if (start === null || end === null || interval <= 0) return []
  const awake = (start - end + 1440) % 1440 || 1440
  const times: string[] = []
  for (let t = 0; t < awake; t += interval) times.push(toClock(end + t))
  return times
}

const escapeText = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

/** RFC 5545: satır en çok 75 bayt; devam satırı boşlukla başlar. */
function fold(line: string): string {
  const encoder = new TextEncoder()
  const out: string[] = []
  let current = ''
  let bytes = 0
  for (const ch of line) {
    const size = encoder.encode(ch).length
    if (bytes + size > 75) {
      out.push(current)
      current = ' '
      bytes = 1
    }
    current += ch
    bytes += size
  }
  out.push(current)
  return out.join('\r\n')
}

export interface IcsOptions {
  interval: number
  sleepStart: string
  sleepEnd: string
  appUrl: string
  now: Date
}

export function buildIcs({ interval, sleepStart, sleepEnd, appUrl, now }: IcsOptions): string {
  const date = dayKey(now).replaceAll('-', '')
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '')
  const events = reminderTimes(interval, sleepStart, sleepEnd).flatMap((time, i) => {
    const text = REMINDER_MESSAGES[i % REMINDER_MESSAGES.length]
    const hhmm = time.replace(':', '')
    return [
      'BEGIN:VEVENT',
      `UID:${stamp}-${hhmm}@bir-yudum`,
      `DTSTAMP:${stamp}`,
      // Saat dilimi yok: etkinlik telefonun yerel saatini izler.
      `DTSTART:${date}T${hhmm}00`,
      'DURATION:PT5M',
      'RRULE:FREQ=DAILY',
      `SUMMARY:${escapeText(text)}`,
      `DESCRIPTION:${escapeText(`Bir Yudum'u aç: ${appUrl}`)}`,
      `URL:${appUrl}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeText(text)}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    ]
  })
  return (
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Bir Yudum//TR',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:Bir Yudum',
      ...events,
      'END:VCALENDAR',
    ]
      .map(fold)
      .join('\r\n') + '\r\n'
  )
}
