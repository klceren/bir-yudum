import { parseClock } from './date'
import { REPEATS, validLevels } from './nag'

export interface Entry {
  id: string
  ml: number
  /** ISO tarih-saat */
  at: string
}

export interface Day {
  goal: number
  entries: Entry[]
}

export interface Message {
  id: string
  text: string
}

export const INTERVALS = [30, 45, 60, 90, 120] as const

export interface Settings {
  goal: number
  amounts: number[]
  interval: number
  /** Su içilmezse bildirimin kaç dakikada bir tekrarlanacağı */
  repeat: number
  /** Sakinden sinirliye bildirim mesajları; null: sinir-mesajlari.json */
  levels: string[] | null
  sleepStart: string
  sleepEnd: string
  sound: boolean
  /** null: telefonun hareket tercihine uy */
  motion: boolean | null
}

export interface AppState {
  version: 1
  settings: Settings
  selectedMl: number
  days: Record<string, Day>
  messages: {
    /** messages.json dosyasından son okunan liste; hiç okunmadıysa null */
    remote: Message[] | null
    local: Message[]
    /** Kaan'ın dosyasından gelen mesajların telefonda düzenlenmiş hali */
    edits: Record<string, string>
    deleted: string[]
    recent: string[]
  }
  /** Ana ekranda duran son mesaj */
  shown: { day: string; text: string } | null
  /** Takvim dosyasının en son hangi ayarlarla hazırlandığı */
  calendar: { interval: number; sleepStart: string; sleepEnd: string } | null
}

export const LIMITS = {
  goal: { min: 250, max: 6000 },
  amount: { min: 10, max: 2000 },
  message: 400,
}

export function initialState(): AppState {
  return {
    version: 1,
    settings: {
      goal: 2000,
      amounts: [150, 200, 250, 300],
      interval: 60,
      repeat: 15,
      levels: null,
      sleepStart: '23:00',
      sleepEnd: '08:00',
      sound: true,
      motion: null,
    },
    selectedMl: 200,
    days: {},
    messages: { remote: null, local: [], edits: {}, deleted: [], recent: [] },
    shown: null,
    calendar: null,
  }
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const inRange = (v: unknown, r: { min: number; max: number }): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= r.min && v <= r.max
const strings = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
const messageList = (v: unknown): Message[] =>
  Array.isArray(v)
    ? v
        .filter((m) => isObj(m) && typeof m.id === 'string' && typeof m.text === 'string' && m.text.trim())
        .map((m) => ({ id: m.id, text: m.text }))
    : []

/**
 * Saklanan ya da yedekten gelen veriyi doğrular. Bozuk alanlar varsayılana döner;
 * veri tümüyle tanınmıyorsa null.
 */
export function readState(raw: unknown): AppState | null {
  if (!isObj(raw) || raw.version !== 1 || !isObj(raw.settings) || !isObj(raw.days)) return null
  const base = initialState()
  const s = raw.settings
  const amounts =
    Array.isArray(s.amounts) && s.amounts.length === 4 && s.amounts.every((a) => inRange(a, LIMITS.amount))
      ? (s.amounts as number[])
      : base.settings.amounts
  const settings: Settings = {
    goal: inRange(s.goal, LIMITS.goal) ? s.goal : base.settings.goal,
    amounts,
    interval: (INTERVALS as readonly unknown[]).includes(s.interval) ? (s.interval as number) : base.settings.interval,
    repeat: (REPEATS as readonly unknown[]).includes(s.repeat) ? (s.repeat as number) : base.settings.repeat,
    levels: validLevels(s.levels) ? s.levels : null,
    sleepStart: parseClock(s.sleepStart) !== null ? (s.sleepStart as string) : base.settings.sleepStart,
    sleepEnd: parseClock(s.sleepEnd) !== null ? (s.sleepEnd as string) : base.settings.sleepEnd,
    sound: typeof s.sound === 'boolean' ? s.sound : base.settings.sound,
    motion: typeof s.motion === 'boolean' ? s.motion : null,
  }

  const days: AppState['days'] = {}
  for (const [key, day] of Object.entries(raw.days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !isObj(day) || !Array.isArray(day.entries)) continue
    const entries = day.entries
      .filter(
        (e) =>
          isObj(e) &&
          typeof e.id === 'string' &&
          inRange(e.ml, LIMITS.amount) &&
          typeof e.at === 'string' &&
          !Number.isNaN(Date.parse(e.at)),
      )
      .map((e): Entry => ({ id: e.id, ml: e.ml, at: e.at }))
    if (entries.length) days[key] = { goal: inRange(day.goal, LIMITS.goal) ? day.goal : settings.goal, entries }
  }

  const m = isObj(raw.messages) ? raw.messages : {}
  const edits = Object.fromEntries(
    Object.entries(isObj(m.edits) ? m.edits : {}).filter(
      (e): e is [string, string] => typeof e[1] === 'string' && e[1].trim() !== '',
    ),
  )
  const c = raw.calendar
  return {
    version: 1,
    settings,
    selectedMl: inRange(raw.selectedMl, LIMITS.amount) ? raw.selectedMl : amounts[1],
    days,
    messages: {
      remote: Array.isArray(m.remote) ? messageList(m.remote) : null,
      local: messageList(m.local),
      edits,
      deleted: strings(m.deleted),
      recent: strings(m.recent),
    },
    shown:
      isObj(raw.shown) && typeof raw.shown.day === 'string' && typeof raw.shown.text === 'string'
        ? { day: raw.shown.day, text: raw.shown.text }
        : null,
    calendar:
      isObj(c) && typeof c.interval === 'number' && typeof c.sleepStart === 'string' && typeof c.sleepEnd === 'string'
        ? { interval: c.interval, sleepStart: c.sleepStart, sleepEnd: c.sleepEnd }
        : null,
  }
}
