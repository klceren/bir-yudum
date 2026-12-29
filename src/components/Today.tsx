import { useEffect, useRef, useState } from 'react'
import { dayKey, formatMl, formatTime } from '../lib/date'
import { pickMessage } from '../lib/messages'
import { motionOn, useCountUp } from '../lib/motion'
import { isIos, isStandalone } from '../lib/platform'
import { clearNotifications, usePushStatus } from '../lib/push'
import { playDrop } from '../lib/sound'
import { LIMITS } from '../lib/state'
import { update, useAppState } from '../lib/store'
import { addWater, totalOf, undoWater } from '../lib/water'
import { Celebration } from './Celebration'
import { Goblet, type Splash } from './Goblet'
import { Flower, HEART, Ink } from './art'
import { Icon } from './ui'

export function Today({ today, onReminders, toTop }: { today: string; onReminders: () => void; toTop: () => void }) {
  const state = useAppState()
  const { settings, selectedMl } = state
  const [custom, setCustom] = useState<string | null>(null)
  const [customError, setCustomError] = useState(false)
  const [party, setParty] = useState(false)
  const [splash, setSplash] = useState<Splash | null>(null)
  const partyTimer = useRef(0)
  const pushStatus = usePushStatus()
  const motion = motionOn(settings)

  const day = state.days[today]
  const total = totalOf(day)
  const goal = settings.goal
  const shownTotal = useCountUp(total, motion)
  const percent = Math.floor((shownTotal / goal) * 100)
  const last = day?.entries.at(-1)
  const message = state.shown?.day === today ? state.shown.text : null
  const isCustom = !settings.amounts.includes(selectedMl)

  useEffect(() => () => clearTimeout(partyTimer.current), [])

  const select = (ml: number) => {
    setCustom(null)
    update((s) => ({ ...s, selectedMl: ml }))
  }

  const saveCustom = () => {
    const n = Number(custom)
    const ok = /^\d+$/.test(custom ?? '') && n >= LIMITS.amount.min && n <= LIMITS.amount.max
    setCustomError(!ok)
    if (ok) select(n)
  }

  const drink = () => {
    const now = new Date()
    update((s) => {
      const { message, messages } = pickMessage(s.messages)
      return {
        ...addWater(s, s.selectedMl, now),
        messages,
        shown: message ? { day: dayKey(now), text: message.text } : null,
      }
    })
    if (settings.sound) playDrop()
    void clearNotifications()
    setSplash({ id: now.getTime(), kind: 'pour', from: total / goal })
    if (total < goal && total + selectedMl >= goal) {
      // Önce kadeh dolsun, son çiçek açsın; kutlama ondan sonra gelsin.
      partyTimer.current = window.setTimeout(() => setParty(true), motion ? 2600 : 300)
    }
    toTop()
  }

  const undo = () => {
    clearTimeout(partyTimer.current)
    update((s) => undoWater(s, new Date()))
    setSplash({ id: Date.now(), kind: 'undo', from: total / goal })
  }

  return (
    <>
      <header className="hello">
        <Flower className="f1" />
        <h1>Merhaba güzelim Ravziss! ❤️</h1>
        <p>Bugün kendine iyi bakmayı unutma. Her yudumda seni düşünen biri var.</p>
      </header>

      {isIos && !isStandalone && (
        <p className="note">
          Burası Safari. Buraya eklediklerin ana ekrandaki uygulamada görünmez. Paylaş menüsünden{' '}
          <b>Ana Ekrana Ekle</b>’yi seç ve hep oradaki simgeden aç.
        </p>
      )}

      <section className="letter" aria-live="polite" aria-label="Kaan'ın mesajı">
        {message ? (
          <Ink key={(last?.id ?? '') + message} text={message} />
        ) : (
          <p className="hint">Bugünkü ilk yudumunda burada Kaan’dan bir mesaj açılacak. 💌</p>
        )}
        <svg key={splash?.id} className={splash?.kind === 'pour' ? 'seal regrow' : 'seal'} viewBox="0 0 24 24" aria-hidden="true">
          <path d={HEART} />
        </svg>
      </section>

      <section className="glass-area" aria-label="Bugünkü su">
        <Goblet ratio={total / goal} percent={percent} splash={splash} />
        <p className="amount">
          <span className="sr">
            {formatMl(total)} / {formatMl(goal)} ml, yüzde {Math.floor((total / goal) * 100)}
          </span>
          <span aria-hidden="true">
            {formatMl(shownTotal)} / {formatMl(goal)} ml
          </span>
        </p>
      </section>

      <section className="pour" aria-label="Su ekle">
        <div className="chips" role="group" aria-label="Miktar">
          {settings.amounts.map((ml, i) => (
            <button key={i} className="chip" aria-pressed={custom === null && ml === selectedMl} onClick={() => select(ml)}>
              {ml} ml
            </button>
          ))}
          <button
            className="chip"
            aria-pressed={custom !== null || isCustom}
            aria-expanded={custom !== null}
            onClick={() => {
              setCustomError(false)
              setCustom(custom === null ? (isCustom ? String(selectedMl) : '') : null)
            }}
          >
            {isCustom && custom === null ? `${selectedMl} ml` : 'Özel'}
          </button>
        </div>
        {custom !== null ? (
          <form
            className="custom"
            onSubmit={(e) => {
              e.preventDefault()
              saveCustom()
            }}
          >
            <label htmlFor="ozel">Kaç ml?</label>
            <input
              id="ozel"
              inputMode="numeric"
              enterKeyHint="done"
              autoFocus
              value={custom}
              onChange={(e) => setCustom(e.target.value.trim())}
              aria-describedby={customError ? 'ozel-hata' : undefined}
            />
            <button className="btn">Seç</button>
            {customError && (
              <p className="error" id="ozel-hata" role="alert">
                {LIMITS.amount.min} ile {LIMITS.amount.max} arasında bir sayı yaz.
              </p>
            )}
          </form>
        ) : (
          <div className="drink-row">
            <button className="btn drink" onClick={drink}>İçtim! 💗</button>
            <button className="btn quiet" disabled={!last} onClick={undo}>
              Geri al
            </button>
          </div>
        )}
      </section>

      <dl className="facts">
        <div>
          <dt>Kalan</dt>
          <dd>{total >= goal ? 'Tamam 🌸' : `${formatMl(goal - total)} ml`}</dd>
        </div>
        <div>
          <dt>Hedef</dt>
          <dd>{formatMl(goal)} ml</dd>
        </div>
        <div>
          <dt>Son içme</dt>
          <dd>{last ? formatTime(last.at) : 'Henüz yok'}</dd>
        </div>
      </dl>

      {!state.calendar && pushStatus === 'kapali' && (
        <button className="btn quiet wide ringing" onClick={onReminders}>
          <Icon name="bell" />
          Hatırlatmaları kur
        </button>
      )}

      {party && <Celebration total={total} onClose={() => setParty(false)} />}
    </>
  )
}
