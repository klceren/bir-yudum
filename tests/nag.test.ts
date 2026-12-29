import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest'
import defaults from '../sinir-mesajlari.json'
import { faceOf, validLevels, type Report } from '../src/lib/nag'
import server, { Cihaz, readReport, type Env } from '../worker/src/index'
import { createVapidKeys, encrypt, fromB64, isPushEndpoint, toB64, vapidHeader } from '../worker/src/push'
import { afterNag, asleep, firstDue } from '../worker/src/schedule'

// RFC 8291, Ek A'daki resmi örnek
const RFC = {
  p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  serverPublic: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  serverPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  body: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
}

// Türkiye: UTC+3, yaz saati yok
const at = (clock: string, day = 29) => Date.parse(`2026-12-${day}T${clock}:00+03:00`)
const report = (r: Partial<Report> = {}): Report => ({
  subscription: { endpoint: 'https://web.push.apple.com/abc', p256dh: RFC.p256dh, auth: RFC.auth },
  interval: 60, repeat: 15, sleepStart: '23:00', sleepEnd: '08:00', tz: 'Europe/Istanbul',
  levels: ['1', '2', '3'], lastDrink: at('12:00'), done: false, ...r,
})

describe('sinir seviyeleri', () => {
  it('varsayılan mesajlar geçerli, yüzler gittikçe sinirleniyor', () => {
    expect(validLevels(defaults)).toBe(true)
    for (const n of [2, 3, 6, 10]) expect([faceOf(0, n), faceOf(n - 1, n)]).toEqual(['😊', '🤬'])
    expect(faceOf(0, 1)).toBe('😊')
  })
})

describe('zamanlama', () => {
  it('su vakti son içmeden sayılır, hedef tamamsa sabaha kalır', () => {
    expect(firstDue(report(), at('12:01'))).toBe(at('13:00'))
    expect(firstDue(report({ done: true }), at('12:01'))).toBe(at('08:00', 30))
    expect(firstDue(report({ lastDrink: null }), at('12:00'))).toBe(at('13:00'))
    // Vakti çoktan geçmişse hemen
    expect(firstDue(report(), at('15:00'))).toBe(at('15:01'))
  })
  it('uykuya denk gelen bildirim uyanma saatine kayar ve sakin başlar', () => {
    expect(firstDue(report({ lastDrink: at('22:30') }), at('22:31'))).toBe(at('08:00', 30))
    expect(afterNag(report(), 2, at('22:50'))).toEqual({ level: 0, next: at('08:00', 30) })
    expect([asleep(report(), at('23:00')), asleep(report(), at('07:59')), asleep(report(), at('08:00'))]).toEqual([true, true, false])
    // Gece yarısından sonra yatan
    const late = report({ sleepStart: '01:00', sleepEnd: '09:00' })
    expect([asleep(late, at('00:30')), asleep(late, at('01:00'))]).toEqual([false, true])
  })
})

describe('bildirim şifreleme', () => {
  it('RFC 8291 örneğiyle aynı sonucu verir', async () => {
    const pub = fromB64(RFC.serverPublic)
    const jwk = { kty: 'EC', crv: 'P-256', x: toB64(pub.slice(1, 33)), y: toB64(pub.slice(33)) }
    const ec = { name: 'ECDH', namedCurve: 'P-256' }
    const keys = {
      publicKey: await crypto.subtle.importKey('jwk', jwk, ec, true, []),
      privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: RFC.serverPrivate }, ec, true, ['deriveBits']),
    }
    const body = await encrypt('When I grow up, I want to be a watermelon', { endpoint: '', ...RFC }, keys, fromB64(RFC.salt))
    expect(toB64(body)).toBe(RFC.body)
  })
  it('VAPID imzası doğrulanır', async () => {
    const keys = await createVapidKeys()
    const header = await vapidHeader(keys, 'https://web.push.apple.com/abc', 'https://ornek.workers.dev', at('12:00'))
    const [, h, c, s] = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=/.exec(header)!
    const key = await crypto.subtle.importKey('raw', fromB64(keys.publicKey), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, fromB64(s), new TextEncoder().encode(`${h}.${c}`))).toBe(true)
    expect(JSON.parse(atob(c))).toEqual({ aud: 'https://web.push.apple.com', exp: at('12:00') / 1000 + 43200, sub: 'https://ornek.workers.dev' })
  })
  it('yalnızca gerçek bildirim servislerini kabul eder', () => {
    expect(isPushEndpoint('https://web.push.apple.com/x')).toBe(true)
    for (const bad of ['http://web.push.apple.com/x', 'https://evil.com/x', 'https://evilpush.apple.com.evil.com/', 'https://localhost/', 5])
      expect(isPushEndpoint(bad)).toBe(false)
  })
})

describe('sunucu akışı', () => {
  let objects: Map<string, { data: Map<string, unknown>; alarm: number | null; object: Cihaz }>
  let env: Env
  let status: number
  let sent: number
  const token = 'x'.repeat(43)

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(at('12:00'))
    vi.spyOn(console, 'log').mockImplementation(() => {})
    status = 201
    sent = 0
    vi.stubGlobal('fetch', async () => {
      sent++
      return new Response(null, { status })
    })
    objects = new Map()
    env = {
      CIHAZ: {
        idFromName: (n) => n,
        get: (id) => {
          const name = id as string
          if (!objects.has(name)) {
            const data = new Map<string, unknown>()
            const slot = { data, alarm: null as number | null, object: null as unknown as Cihaz }
            const storage = {
              get: async <T,>(k: string) => structuredClone(data.get(k)) as T | undefined,
              put: async (k: string, v: unknown) => void data.set(k, structuredClone(v)),
              deleteAll: async () => data.clear(),
              setAlarm: async (t: number) => void (slot.alarm = t),
              deleteAlarm: async () => void (slot.alarm = null),
            }
            slot.object = new Cihaz({ storage }, env)
            objects.set(name, slot)
          }
          return { fetch: (url, init) => objects.get(name)!.object.fetch(new Request(url, init)) }
        },
      },
    }
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const call = (method: string, path: string, body?: unknown, auth = token) =>
    server.fetch(new Request('https://ornek.workers.dev' + path, {
      method, headers: auth ? { Authorization: `Bearer ${auth}` } : {}, body: body ? JSON.stringify(body) : undefined,
    }), env)
  const phone = () => [...objects].find(([n]) => n.startsWith('cihaz:'))![1]
  const level = () => (phone().data.get('device') as { level: number }).level
  const ring = async () => {
    const slot = phone()
    vi.setSystemTime(slot.alarm!)
    await slot.object.alarm()
  }

  it('içilmedikçe 15 dakikada bir üst seviyeyle darlar, içilince sıfırlanır', async () => {
    expect((await call('PUT', '/cihaz', report())).status).toBe(200)
    expect(phone().alarm).toBe(at('13:00'))
    const log: [number, number][] = []
    for (let i = 0; i < 5; i++) {
      log.push([level(), phone().alarm!])
      await ring()
    }
    expect(log).toEqual([[0, at('13:00')], [1, at('13:15')], [2, at('13:30')], [2, at('13:45')], [2, at('14:00')]])
    expect(sent).toBe(5)

    await call('PUT', '/cihaz', report({ lastDrink: at('14:00') }))
    expect([level(), phone().alarm]).toEqual([0, at('15:00')])
  })

  it('mesaj düzenlemek ya da uygulamayı açmak sırayı bozmaz', async () => {
    await call('PUT', '/cihaz', report())
    await ring()
    await call('PUT', '/cihaz', report({ levels: ['a', 'b', 'c'] }))
    expect([level(), phone().alarm]).toEqual([1, at('13:15')])
  })

  it('geçici hatada aynı seviyeyi yeniden dener, geçersiz abonelikte susar', async () => {
    await call('PUT', '/cihaz', report())
    status = 503
    await ring()
    expect([level(), phone().alarm]).toEqual([0, at('13:02')])
    status = 400
    await ring()
    expect([level(), phone().alarm]).toEqual([1, at('13:17')])
    status = 410
    await ring()
    expect([phone().data.size, phone().alarm]).toEqual([0, null])
  })

  it('bildirim giderken içilirse yeni kayıt korunur', async () => {
    await call('PUT', '/cihaz', report())
    vi.stubGlobal('fetch', async () => {
      await call('PUT', '/cihaz', report({ lastDrink: at('13:00') }))
      return new Response(null, { status: 503 })
    })
    await ring()
    expect([level(), phone().alarm]).toEqual([0, at('14:00')])
  })

  it('özel anahtarı vermez, kimliksiz ve bozuk isteği reddeder', async () => {
    const key = await (await call('GET', '/anahtar')).json()
    expect(Object.keys(key as object)).toEqual(['anahtar'])
    expect(await (await call('GET', '/anahtar')).json()).toEqual(key)
    expect((await call('PUT', '/cihaz', report(), '')).status).toBe(401)
    expect((await call('PUT', '/cihaz', { ...report(), levels: [] })).status).toBe(400)
    expect(readReport({ ...report(), tz: 'Uydurma/Yer' })).toBeNull()
    expect((await call('POST', '/deneme')).status).toBe(404)
  })

  it('kapatınca her şey silinir', async () => {
    await call('PUT', '/cihaz', report())
    expect((await call('POST', '/deneme')).status).toBe(200)
    expect(level()).toBe(0)
    await call('DELETE', '/cihaz')
    expect([phone().data.size, phone().alarm]).toEqual([0, null])
  })
})
