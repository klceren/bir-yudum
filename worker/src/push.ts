// Web Push: RFC 8291 (şifreleme) ve RFC 8292 (VAPID kimliği), yalnızca WebCrypto ile.
import type { Report } from '../../src/lib/nag'

type Bytes = Uint8Array<ArrayBuffer>
const utf8 = (s: string) => new TextEncoder().encode(s) as Bytes
const EC = { name: 'ECDH', namedCurve: 'P-256' }
const SIGN = { name: 'ECDSA', namedCurve: 'P-256' }

export const toB64 = (b: ArrayBuffer | Bytes) =>
  btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')

export const fromB64 = (s: string): Bytes =>
  Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))

const concat = (...parts: Bytes[]): Bytes => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

async function hkdf(salt: Bytes, ikm: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8))
}

export async function encrypt(
  text: string,
  sub: Report['subscription'],
  // Yalnızca test için dışarıdan verilir
  keys?: CryptoKeyPair,
  salt: Bytes = crypto.getRandomValues(new Uint8Array(16)),
): Promise<Bytes> {
  const own = keys ?? ((await crypto.subtle.generateKey(EC, true, ['deriveBits'])) as CryptoKeyPair)
  const theirs = fromB64(sub.p256dh)
  const ours = new Uint8Array((await crypto.subtle.exportKey('raw', own.publicKey)) as ArrayBuffer)
  const theirKey = await crypto.subtle.importKey('raw', theirs, EC, false, [])
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirKey }, own.privateKey, 256))
  const ikm = await hkdf(fromB64(sub.auth), shared, concat(utf8('WebPush: info\0'), theirs, ours), 32)
  const cek = await hkdf(salt, ikm, utf8('Content-Encoding: aes128gcm\0'), 16)
  const iv = await hkdf(salt, ikm, utf8('Content-Encoding: nonce\0'), 12)
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, concat(utf8(text), new Uint8Array([2])))
  return concat(salt, new Uint8Array([0, 0, 16, 0, ours.length]), ours, new Uint8Array(sealed))
}

export interface VapidKeys {
  publicKey: string
  privateJwk: JsonWebKey
}

export async function createVapidKeys(): Promise<VapidKeys> {
  const pair = (await crypto.subtle.generateKey(SIGN, true, ['sign', 'verify'])) as CryptoKeyPair
  return {
    publicKey: toB64((await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer),
    privateJwk: (await crypto.subtle.exportKey('jwk', pair.privateKey)) as JsonWebKey,
  }
}

export async function vapidHeader(keys: VapidKeys, endpoint: string, contact: string, now: number): Promise<string> {
  const part = (o: object) => toB64(utf8(JSON.stringify(o)))
  const claims = { aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: contact }
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part(claims)}`
  const key = await crypto.subtle.importKey('jwk', keys.privateJwk, SIGN, false, ['sign'])
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf8(unsigned))
  return `vapid t=${unsigned}.${toB64(signature)}, k=${keys.publicKey}`
}

const PUSH_HOSTS = ['.push.apple.com', 'fcm.googleapis.com', '.push.services.mozilla.com', '.notify.windows.com']

/** Sunucu yalnızca gerçek bildirim servislerine istek atar. */
export function isPushEndpoint(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 1000 || !URL.canParse(value)) return false
  const { protocol, hostname, port } = new URL(value)
  return protocol === 'https:' && !port && PUSH_HOSTS.some((h) => (h[0] === '.' ? hostname.endsWith(h) : hostname === h))
}

/** 'yok': abonelik artık geçersiz. 'hata': geçici sorun, birazdan denenir. 'red': istek kabul edilmedi, sıradaki beklenir. */
export async function sendPush(
  sub: Report['subscription'],
  payload: { title: string; body: string },
  opts: { keys: VapidKeys; contact: string; ttl: number },
): Promise<'tamam' | 'yok' | 'hata' | 'red'> {
  try {
    const res = await fetch(sub.endpoint, {
      method: 'POST',
      headers: {
        Authorization: await vapidHeader(opts.keys, sub.endpoint, opts.contact, Date.now()),
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: String(opts.ttl),
        Urgency: 'high',
        // Telefon kapalıyken biriken bildirimlerden yalnızca sonuncusu ulaşır.
        Topic: 'su',
      },
      body: await encrypt(JSON.stringify(payload), sub),
    })
    if (res.ok) return 'tamam'
    console.log('push reddedildi', res.status, (await res.text()).slice(0, 200))
    if (res.status === 404 || res.status === 410) return 'yok'
    return res.status === 429 || res.status >= 500 ? 'hata' : 'red'
  } catch (e) {
    console.log('push gönderilemedi', String(e))
    return 'hata'
  }
}
