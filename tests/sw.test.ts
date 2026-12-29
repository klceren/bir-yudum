import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

type Handler = (e: Record<string, unknown>) => void

function load() {
  const handlers: Record<string, Handler> = {}
  const shown: [string, { body: string }][] = []
  const opened: string[] = []
  const pages: { url: string; focus: () => string }[] = []
  const self = {
    addEventListener: (name: string, fn: Handler) => (handlers[name] = fn),
    registration: { scope: 'https://x.dev/bir-yudum/', showNotification: async (t: string, o: { body: string }) => shown.push([t, o]) },
    clients: { matchAll: async () => pages, openWindow: async (u: string) => opened.push(u) },
  }
  const code = readFileSync('src/sw.template.js', 'utf8').replace('__FILES__', '[]')
  new Function('self', 'caches', 'location', code)(self, {}, { origin: 'https://x.dev' })
  const fire = async (name: string, event: object) => {
    let job: unknown
    handlers[name]({ ...event, waitUntil: (p: unknown) => (job = p) })
    await job
  }
  return { fire, shown, opened, pages }
}

describe('service worker bildirimleri', () => {
  it('gelen mesajı gösterir, içerik bozuksa da boş geçmez', async () => {
    const sw = load()
    await sw.fire('push', { data: { json: () => ({ title: 'Kaan 😠', body: 'Kalk, su iç.' }) } })
    await sw.fire('push', { data: null })
    expect(sw.shown[0]).toMatchObject(['Kaan 😠', { body: 'Kalk, su iç.' }])
    expect(sw.shown[1][1].body).toBeTruthy()
  })
  it('dokununca açık uygulamayı öne getirir, yoksa yenisini açar', async () => {
    const sw = load()
    const notification = { close: () => {} }
    await sw.fire('notificationclick', { notification })
    expect(sw.opened).toEqual(['https://x.dev/bir-yudum/'])
    let focused = 0
    sw.pages.push({ url: 'https://x.dev/bir-yudum/', focus: () => `${focused++}` })
    await sw.fire('notificationclick', { notification })
    expect([focused, sw.opened.length]).toEqual([1, 1])
  })
})
