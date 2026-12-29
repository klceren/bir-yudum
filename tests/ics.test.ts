import { describe, expect, it } from 'vitest'
import { buildIcs, reminderTimes, REMINDER_MESSAGES } from '../src/lib/ics'
import { INTERVALS } from '../src/lib/state'

const make = (interval = 60, sleepStart = '23:00', sleepEnd = '08:00') =>
  buildIcs({ interval, sleepStart, sleepEnd, appUrl: 'https://ornek.github.io/bir-yudum/', now: new Date(2026, 11, 29, 14, 5) })
const unfold = (s: string) => s.replace(/\r\n /g, '')
const events = (s: string) => unfold(s).split('BEGIN:VEVENT').slice(1)

describe('hatırlatma saatleri', () => {
  it('uyku saatlerine hatırlatma koymaz', () => {
    const t = reminderTimes(60, '23:00', '08:00')
    expect([t[0], t.at(-1), t.length]).toEqual(['08:00', '22:00', 15])
    for (const i of INTERVALS)
      for (const x of reminderTimes(i, '23:00', '08:00')) expect(x >= '08:00' && x < '23:00').toBe(true)
  })
  it('gece yarısından sonra başlayan uykuyu destekler', () => {
    expect(reminderTimes(120, '01:00', '09:00')).toEqual([
      '09:00', '11:00', '13:00', '15:00', '17:00', '19:00', '21:00', '23:00',
    ])
    expect(reminderTimes(60, '01:00', '09:00').at(-1)).toBe('00:00')
  })
})

describe('.ics içeriği', () => {
  it('her saat için günlük, alarmlı, yerel saatli etkinlik üretir', () => {
    const list = events(make())
    expect(list).toHaveLength(15)
    for (const e of list) {
      expect(e).toMatch(/\r\nDTSTART:20261229T\d{4}00\r\n/)
      expect(e).toContain('\r\nRRULE:FREQ=DAILY\r\n')
      expect(e).toMatch(/BEGIN:VALARM\r\nACTION:DISPLAY\r\n[^]*TRIGGER:PT0M\r\nEND:VALARM/)
      expect(e).toContain('https://ornek.github.io/bir-yudum/')
    }
    expect(new Set(list.map((e) => /UID:(.*)/.exec(e)![1])).size).toBe(15)
  })
  it('arka arkaya gelen başlıklar farklı ve hepsi Kaan mesajı', () => {
    const titles = events(make(30)).map((e) => /SUMMARY:(.*)\r/.exec(e)![1].replace(/\\([,;\\])/g, '$1'))
    titles.forEach((t, i) => {
      expect(REMINDER_MESSAGES).toContain(t)
      if (i) expect(t).not.toBe(titles[i - 1])
    })
    expect(new Set(titles).size).toBe(REMINDER_MESSAGES.length)
  })
  it('satırlar CRLF ile biter ve 75 baytı geçmez', () => {
    const s = make(30)
    expect(s.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/)
    for (const line of s.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
    expect(s.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true)
    expect(s.endsWith('END:VCALENDAR\r\n')).toBe(true)
  })
})
