import { describe, expect, it } from 'vitest'
import file from '../messages.json'
import {
  addMessage, deleteMessage, editMessage, parseRemote, pickMessage, visibleMessages,
} from '../src/lib/messages'
import { initialState } from '../src/lib/state'

const base = () => initialState().messages
const texts = (m: ReturnType<typeof base>) => visibleMessages(m).map((x) => x.text)

describe('messages.json', () => {
  it('yalnızca dolu metinlerden oluşan bir liste', () => {
    expect(Array.isArray(file)).toBe(true)
    for (const t of file as unknown[]) expect(typeof t === 'string' && t.trim().length > 0).toBe(true)
  })
})

describe('mesaj tekrarı', () => {
  it('son 5 mesajda gösterileni tekrar etmez', () => {
    let m = base()
    const shown: string[] = []
    for (let i = 0; i < 300; i++) {
      const r = pickMessage(m)
      expect(shown.slice(-5)).not.toContain(r.message!.id)
      shown.push(r.message!.id)
      m = r.messages
    }
    expect(new Set(shown).size).toBe(visibleMessages(m).length)
  })

  it('az mesajda da çalışır', () => {
    for (const n of [1, 2, 3]) {
      let m = { ...base(), remote: parseRemote(['a', 'b', 'c'].slice(0, n)) }
      let last = ''
      for (let i = 0; i < 30; i++) {
        const r = pickMessage(m)
        expect(r.message).toBeTruthy()
        if (n > 1) expect(r.message!.id).not.toBe(last)
        last = r.message!.id
        m = r.messages
      }
    }
    expect(pickMessage({ ...base(), remote: [] }).message).toBeNull()
  })
})

describe('uzaktan gelen mesajlarla birleştirme', () => {
  it('yerel ekleme, düzenleme ve silme korunur', () => {
    let m = { ...base(), remote: parseRemote(['a', 'b', 'c']) }
    m = addMessage(m, ' yerel ')
    m = editMessage(m, visibleMessages(m).find((x) => x.text === 'a')!.id, 'a düzenlendi')
    m = deleteMessage(m, visibleMessages(m).find((x) => x.text === 'b')!.id)
    expect(texts(m)).toEqual(['yerel', 'a düzenlendi', 'c'])
    m = { ...m, remote: parseRemote(['a', 'b', 'c', 'yeni']) }
    expect(texts(m)).toEqual(['yerel', 'a düzenlendi', 'c', 'yeni'])
    // Kaan "a" mesajını dosyadan kaldırsa bile telefondaki düzenleme kaybolmaz
    m = { ...m, remote: parseRemote(['yeni']) }
    expect(texts(m)).toEqual(['yerel', 'a düzenlendi', 'yeni'])
  })

  it('bozuk dosyayı yok sayar', () => {
    expect(parseRemote({ a: 1 })).toBeNull()
    expect(parseRemote(['x', 3, '', 'x'])).toHaveLength(1)
  })
})
