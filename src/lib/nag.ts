// Hem uygulama hem bildirim sunucusu (worker/) kullanır.

const FACES = ['😊', '🙂', '😐', '😒', '😠', '😡', '🤬']

/** Seviye sayısı kaç olursa olsun ilk yüz sakin, son yüz en sinirli olur. */
export const faceOf = (level: number, count: number) =>
  FACES[count < 2 ? 0 : Math.round((level / (count - 1)) * (FACES.length - 1))]

export const NAG_LIMITS = { levels: 10, text: 160 }
export const REPEATS = [5, 10, 15, 20, 30] as const

export const validLevels = (v: unknown): v is string[] =>
  Array.isArray(v) &&
  v.length >= 1 &&
  v.length <= NAG_LIMITS.levels &&
  v.every((t) => typeof t === 'string' && t.trim() !== '' && t.length <= NAG_LIMITS.text)

/** Uygulamanın sunucuya bildirdiği her şey. Su geçmişi gönderilmez. */
export interface Report {
  subscription: { endpoint: string; p256dh: string; auth: string }
  interval: number
  repeat: number
  sleepStart: string
  sleepEnd: string
  tz: string
  levels: string[]
  /** Son içme anı (ms); hiç yoksa null */
  lastDrink: number | null
  /** Son içilen günün hedefi tamamlandı mı */
  done: boolean
}
