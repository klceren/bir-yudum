import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Messages } from './components/Messages'
import { NagSheet } from './components/Nag'
import { RemindersSheet } from './components/Reminders'
import { Settings } from './components/Settings'
import { Stats } from './components/Stats'
import { Today } from './components/Today'
import { Ambient } from './components/art'
import { Icon, type IconName } from './components/ui'
import { parseClock } from './lib/date'
import { fetchRemote } from './lib/messages'
import { INTERVALS } from './lib/state'
import { motionOn } from './lib/motion'
import { pushReady } from './lib/push'
import { getState, update, useAppState, useSaveFailed, useToday } from './lib/store'

const TABS: { id: string; label: string; icon: IconName }[] = [
  { id: 'bugun', label: 'Bugün', icon: 'drop' },
  { id: 'mesajlar', label: 'Kalbimden', icon: 'heart' },
  { id: 'istatistik', label: 'İstatistik', icon: 'chart' },
  { id: 'ayarlar', label: 'Ayarlar', icon: 'gear' },
]

async function syncMessages() {
  const remote = await fetchRemote()
  if (remote && JSON.stringify(remote) !== JSON.stringify(getState().messages.remote)) {
    update((s) => ({ ...s, messages: { ...s.messages, remote } }))
  }
}

/** Ana ekran uygulamasından Safari'ye geçişte seçili hatırlatma ayarları adresle taşınır. */
function readSetupLink(): boolean {
  const q = new URLSearchParams(location.search)
  if (q.get('kur') !== '1') return false
  const interval = Number(q.get('aralik'))
  const [sleepStart, sleepEnd] = [q.get('uyku'), q.get('uyanma')]
  history.replaceState(null, '', location.pathname)
  if ((INTERVALS as readonly number[]).includes(interval) && parseClock(sleepStart) !== null && parseClock(sleepEnd) !== null) {
    update((s) => ({
      ...s,
      settings: { ...s.settings, interval, sleepStart: sleepStart!, sleepEnd: sleepEnd! },
    }))
  }
  return true
}
const openedForSetup = readSetupLink()

export function App() {
  const today = useToday()
  const motion = motionOn(useAppState().settings)
  const saveFailed = useSaveFailed()
  const [tab, setTab] = useState('bugun')
  const [reminders, setReminders] = useState(openedForSetup)
  const [nag, setNag] = useState(false)
  const main = useRef<HTMLElement>(null)

  useEffect(() => {
    void syncMessages()
    const onVisible = () => document.visibilityState === 'visible' && void syncMessages()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  useLayoutEffect(() => {
    document.documentElement.dataset.motion = motion ? 'on' : 'off'
  }, [motion])

  const go = (id: string) => {
    setTab(id)
    main.current?.scrollTo(0, 0)
  }

  return (
    <>
      {tab === 'bugun' && <Ambient />}
      <main ref={main}>
        <div className="page" key={tab}>
          {saveFailed && (
            <p className="note" role="alert">
              Telefon kaydı saklayamadı, uygulama kapanınca son değişiklikler kaybolabilir. Telefonda biraz yer aç ve tekrar dene.
            </p>
          )}
          {tab === 'bugun' && (
            <Today
              today={today}
              onReminders={() => (pushReady ? setNag(true) : setReminders(true))}
              toTop={() => main.current?.scrollTo({ top: 0, behavior: motion ? 'smooth' : 'auto' })}
            />
          )}
          {tab === 'mesajlar' && <Messages />}
          {tab === 'istatistik' && <Stats today={today} />}
          {tab === 'ayarlar' && (
            <Settings
              onReminders={() => setReminders(true)}
              onNag={() => setNag(true)}
              onMessages={() => go('mesajlar')}
            />
          )}
        </div>
      </main>
      <nav aria-label="Bölümler">
        {TABS.map((t) => (
          <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            <span className="tab">
              <Icon name={t.icon} />
              {t.label}
            </span>
          </button>
        ))}
      </nav>
      {nag && <NagSheet onClose={() => setNag(false)} />}
      {reminders && <RemindersSheet onClose={() => setReminders(false)} />}
    </>
  )
}
