import { parseClock } from '../../src/lib/date'
import { faceOf, validLevels, type Report } from '../../src/lib/nag'
import { createVapidKeys, fromB64, isPushEndpoint, sendPush, toB64, type VapidKeys } from './push'
import { afterNag, asleep, firstDue, nextWake } from './schedule'

interface Storage {
  get<T>(key: string): Promise<T | undefined>
  put(key: string, value: unknown): Promise<void>
  deleteAll(): Promise<void>
  setAlarm(at: number): Promise<void>
  deleteAlarm(): Promise<void>
}
interface Stub {
  fetch(url: string, init?: RequestInit): Promise<Response>
}
export interface Env {
  CIHAZ: { idFromName(name: string): unknown; get(id: unknown): Stub }
}

interface Device {
  report: Report
  level: number
  next: number
  contact: string
}

const RETRY = 2 * 60_000
const whole = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max
const bytes = (v: unknown, length: number) => {
  try {
    return typeof v === 'string' && fromB64(v).length === length
  } catch {
    return false
  }
}
const timeZone = (v: unknown) => {
  try {
    return typeof v === 'string' && !!new Intl.DateTimeFormat('en', { timeZone: v })
  } catch {
    return false
  }
}

export function readReport(raw: unknown): Report | null {
  const r = raw as Report
  const ok =
    typeof r === 'object' && r !== null &&
    isPushEndpoint(r.subscription?.endpoint) &&
    bytes(r.subscription.p256dh, 65) && bytes(r.subscription.auth, 16) &&
    whole(r.interval, 5, 720) && whole(r.repeat, 5, 120) &&
    parseClock(r.sleepStart) !== null && parseClock(r.sleepEnd) !== null &&
    timeZone(r.tz) && validLevels(r.levels) &&
    (r.lastDrink === null || whole(r.lastDrink, 0, 1e14)) && typeof r.done === 'boolean'
  if (!ok) return null
  const { endpoint, p256dh, auth } = r.subscription
  const { interval, repeat, sleepStart, sleepEnd, tz, levels, lastDrink, done } = r
  return { subscription: { endpoint, p256dh, auth }, interval, repeat, sleepStart, sleepEnd, tz, levels, lastDrink, done }
}

/**
 * Her telefonun kendi nesnesi vardır: son raporu saklar ve sıradaki bildirimin alarmını kurar.
 * "anahtar" adlı nesne yalnızca sunucunun bildirim anahtarını üretip saklar.
 */
export class Cihaz {
  private storage: Storage
  private env: Env
  constructor(state: { storage: Storage }, env: Env) {
    this.storage = state.storage
    this.env = env
  }

  async fetch(request: Request): Promise<Response> {
    const route = `${request.method} ${new URL(request.url).pathname}`
    if (route === 'GET /anahtar') {
      let keys = await this.storage.get<VapidKeys>('keys')
      if (!keys) {
        const fresh = await createVapidKeys()
        // Üretim sırasında başka istek anahtarı yazmış olabilir.
        keys = (await this.storage.get<VapidKeys>('keys')) ?? fresh
        await this.storage.put('keys', keys)
      }
      return Response.json(keys)
    }
    if (route === 'PUT /cihaz') {
      const { report, contact } = (await request.json()) as { report: Report; contact: string }
      return Response.json(await this.save(report, contact, Date.now()))
    }
    if (route === 'DELETE /cihaz') {
      await this.clear()
      return Response.json({ tamam: true })
    }
    const device = await this.storage.get<Device>('device')
    if (!device) return Response.json({ hata: 'kayit-yok' }, { status: 404 })
    // POST /deneme: seviyeyi ve sırayı değiştirmeden tek bildirim
    const result = await this.send(device, 0)
    return Response.json({ sonuc: result }, { status: result === 'tamam' ? 200 : 502 })
  }

  private async save(report: Report, contact: string, now: number) {
    const old = await this.storage.get<Device>('device')
    const drank = !old || old.report.lastDrink !== report.lastDrink || old.report.done !== report.done
    const plan = (r: Report) => [r.interval, r.repeat, r.sleepStart, r.sleepEnd, r.tz].join()
    const device: Device = {
      report,
      contact,
      level: drank ? 0 : Math.min(old.level, report.levels.length - 1),
      next: drank || plan(old.report) !== plan(report) ? firstDue(report, now) : old.next,
    }
    await this.storage.put('device', device)
    await this.storage.setAlarm(Math.max(device.next, now))
    return { level: device.level, next: device.next }
  }

  private async clear() {
    await this.storage.deleteAlarm()
    await this.storage.deleteAll()
  }

  private async send(device: Device, level: number) {
    const { levels, repeat, subscription } = device.report
    const keys = (await (
      await this.env.CIHAZ.get(this.env.CIHAZ.idFromName('anahtar')).fetch('https://ic/anahtar')
    ).json()) as VapidKeys
    return sendPush(
      subscription,
      { title: `Kaan ${faceOf(level, levels.length)}`, body: levels[level] },
      { keys, contact: device.contact, ttl: repeat * 60 },
    )
  }

  async alarm(): Promise<void> {
    const device = await this.storage.get<Device>('device')
    if (!device) return
    const now = Date.now()
    if (asleep(device.report, now)) {
      const next = nextWake(device.report, now)
      await this.storage.put('device', { ...device, level: 0, next })
      await this.storage.setAlarm(next)
      return
    }
    // Sırayı göndermeden önce ilerlet: alarm yeniden çalışırsa aynı bildirim iki kez gitmesin.
    const after = { ...device, ...afterNag(device.report, device.level, now) }
    await this.storage.put('device', after)
    await this.storage.setAlarm(after.next)

    let result: Awaited<ReturnType<typeof sendPush>> = 'hata'
    try {
      result = await this.send(device, device.level)
    } catch (e) {
      console.log('bildirim hazırlanamadı', String(e))
    }
    if (result === 'tamam' || result === 'red') return
    // Gönderim sürerken "İçtim!" gelmiş olabilir; o zaman yeni kayda dokunma.
    const current = await this.storage.get<Device>('device')
    if (!current || current.next !== after.next || current.report.lastDrink !== device.report.lastDrink) return
    if (result === 'yok') {
      if (current.report.subscription.endpoint === device.report.subscription.endpoint) await this.clear()
      return
    }
    await this.storage.put('device', { ...current, level: device.level, next: now + RETRY })
    await this.storage.setAlarm(now + RETRY)
  }
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
}

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)
  const object = (name: string) => env.CIHAZ.get(env.CIHAZ.idFromName(name))
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 })
  if (request.method === 'GET' && url.pathname === '/anahtar') {
    const { publicKey } = (await (await object('anahtar').fetch('https://ic/anahtar')).json()) as VapidKeys
    return Response.json({ anahtar: publicKey }) // özel anahtar dışarı çıkmaz
  }
  const known = ['PUT /cihaz', 'DELETE /cihaz', 'POST /deneme'].includes(`${request.method} ${url.pathname}`)
  if (!known) return Response.json({ hata: 'yok' }, { status: 404 })

  // Telefonun rastgele ürettiği gizli kod; nesnenin adı onun özetidir.
  const token = /^Bearer ([\w-]{43})$/.exec(request.headers.get('Authorization') ?? '')?.[1]
  if (!token) return Response.json({ hata: 'kimlik' }, { status: 401 })
  const name = 'cihaz:' + toB64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))

  if (request.method !== 'PUT') {
    const inner = await object(name).fetch(`https://ic${url.pathname}`, { method: request.method })
    return new Response(inner.body, inner)
  }
  const text = await request.text()
  let report: Report | null = null
  try {
    if (text.length <= 16_000) report = readReport(JSON.parse(text))
  } catch {
    /* JSON değil */
  }
  if (!report) return Response.json({ hata: 'gecersiz' }, { status: 400 })
  const inner = await object(name).fetch('https://ic/cihaz', {
    method: 'PUT',
    body: JSON.stringify({ report, contact: url.origin }),
  })
  return new Response(inner.body, inner)
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const res = await route(request, env)
    for (const [k, v] of Object.entries(CORS)) res.headers.set(k, v)
    return res
  },
}
