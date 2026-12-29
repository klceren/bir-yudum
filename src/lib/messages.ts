import bundled from '../../messages.json'
import type { AppState, Message } from './state'
import { newId } from './water'

type Messages = AppState['messages']

/** Aynı metin her zaman aynı kimliği alır; Kaan dosyada kimlikle uğraşmaz. */
function textId(text: string): string {
  let h = 5381
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 33) ^ text.charCodeAt(i)) >>> 0
  return 'k-' + h.toString(36)
}

/** messages.json içeriğini okur: ["metin", ...]. Liste değilse null. */
export function parseRemote(raw: unknown): Message[] | null {
  if (!Array.isArray(raw)) return null
  const seen = new Map<string, Message>()
  for (const item of raw) {
    if (typeof item !== 'string' || !item.trim()) continue
    const text = item.trim()
    seen.set(textId(text), { id: textId(text), text })
  }
  return [...seen.values()]
}

const BUNDLED = parseRemote(bundled) ?? []

export interface VisibleMessage extends Message {
  local: boolean
}

/** Kaan'ın listesi + telefondaki değişiklikler. Yerel düzenleme ve silmeler hep korunur. */
export function visibleMessages(m: Messages): VisibleMessage[] {
  const remote = m.remote ?? BUNDLED
  const ids = new Set(remote.map((r) => r.id))
  const orphans = Object.entries(m.edits).filter(([id]) => !ids.has(id))
  return [
    ...m.local.map((l) => ({ ...l, local: true })),
    ...orphans.map(([id, text]) => ({ id, text, local: true })),
    ...remote.map((r) => ({ id: r.id, text: m.edits[r.id] ?? r.text, local: r.id in m.edits })),
  ].filter((x) => !m.deleted.includes(x.id))
}

export function addMessage(m: Messages, text: string): Messages {
  return { ...m, local: [{ id: newId(), text: text.trim() }, ...m.local] }
}

export function editMessage(m: Messages, id: string, text: string): Messages {
  const t = text.trim()
  if (m.local.some((l) => l.id === id)) {
    return { ...m, local: m.local.map((l) => (l.id === id ? { id, text: t } : l)) }
  }
  return { ...m, edits: { ...m.edits, [id]: t } }
}

export function deleteMessage(m: Messages, id: string): Messages {
  if (m.local.some((l) => l.id === id)) return { ...m, local: m.local.filter((l) => l.id !== id) }
  const { [id]: _removed, ...edits } = m.edits
  return { ...m, edits, deleted: [...new Set([...m.deleted, id])] }
}

/** Son gösterilenleri atlayarak rastgele mesaj seçer. */
export function pickMessage(
  m: Messages,
  random: () => number = Math.random,
): { message: Message | null; messages: Messages } {
  const all = visibleMessages(m)
  if (!all.length) return { message: null, messages: m }
  const avoid = m.recent.slice(-Math.min(5, all.length - 1) || m.recent.length)
  const pool = all.filter((x) => !avoid.includes(x.id))
  const message = pool[Math.floor(random() * pool.length)]
  return { message, messages: { ...m, recent: [...m.recent, message.id].slice(-5) } }
}

export async function fetchRemote(): Promise<Message[] | null> {
  try {
    const res = await fetch('./messages.json', { cache: 'no-cache' })
    return res.ok ? parseRemote(await res.json()) : null
  } catch {
    return null // çevrimdışı: eldeki liste kalır
  }
}
