import { useRef, useState } from 'react'
import { dayKey } from '../lib/date'
import { canShareFile, isIos, openFile, shareFile } from '../lib/platform'
import { motionOn } from '../lib/motion'
import { usePushStatus } from '../lib/push'
import { playDrop } from '../lib/sound'
import { LIMITS, readState, type AppState } from '../lib/state'
import { getState, update, useAppState } from '../lib/store'
import { resetToday, setGoal } from '../lib/water'
import { calendarChanged, ReminderFields } from './Reminders'
import { Flower, Ink } from './art'
import { Confirm, Icon, MlField } from './ui'

export function Settings({ onReminders, onNag, onMessages }: { onReminders: () => void; onNag: () => void; onMessages: () => void }) {
  const state = useAppState()
  const { settings } = state
  const pushStatus = usePushStatus()
  const [resetting, setResetting] = useState(false)
  const [restoring, setRestoring] = useState<AppState | null>(null)
  const [status, setStatus] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  const setAmount = (i: number, ml: number) =>
    update((s) => ({
      ...s,
      selectedMl: s.selectedMl === s.settings.amounts[i] ? ml : s.selectedMl,
      settings: { ...s.settings, amounts: s.settings.amounts.map((a, j) => (j === i ? ml : a)) },
    }))

  const backup = async () => {
    const file = new File([JSON.stringify(getState(), null, 2)], `bir-yudum-yedek-${dayKey(new Date())}.json`, {
      type: 'application/json',
    })
    if (isIos && canShareFile(file)) {
      const result = await shareFile(file)
      if (result === 'iptal') return setStatus('Yedek alınmadı.')
      if (result === 'tamam') return setStatus('Yedek dosyası paylaşıldı.')
    }
    openFile(file)
    setStatus('Yedek dosyası indirildi.')
  }

  const readBackup = async (file: File) => {
    let parsed: AppState | null = null
    try {
      parsed = readState(JSON.parse(await file.text()))
    } catch {
      /* JSON değil */
    }
    if (parsed) setRestoring(parsed)
    else setStatus('Bu dosya bir Bir Yudum yedeği değil. Verilerin değişmedi.')
  }

  return (
    <>
      <h1 className="title">Ayarlar</h1>

      <section className="group">
        <h2>Su</h2>
        <div className="card rows">
          <MlField label="Günlük hedef" value={settings.goal} {...LIMITS.goal} onCommit={(n) => update((s) => setGoal(s, n, new Date()))} />
          {settings.amounts.map((ml, i) => (
            <MlField key={i} label={`${i + 1}. bardak`} value={ml} {...LIMITS.amount} onCommit={(n) => setAmount(i, n)} />
          ))}
        </div>
        <p className="small">Bu hedef sana eşlik etsin diye var, tıbbi bir öneri değil.</p>
      </section>

      <section className="group">
        <h2>Hatırlatmalar</h2>
        <div className="card">
          <div className="rows">
            <ReminderFields />
            <button className="field" onClick={onNag}>
              Darlama bildirimleri
              <span className="value">
                {{ kapali: 'Kapalı', acik: 'Açık', bekliyor: 'Açık', koptu: 'İzin gerekli' }[pushStatus]}
                <Icon name="chevron" />
              </span>
            </button>
            <button className="field" onClick={onReminders}>
              Takvim hatırlatmaları
              <Icon name="chevron" />
            </button>
          </div>
          {calendarChanged(state) && (
            <p className="note">
              Takvimindeki hatırlatmalar hâlâ eski ayarda. Eski Bir Yudum takvimini silip yeniden kur.
            </p>
          )}
        </div>
      </section>

      <section className="group">
        <h2>Ses, hareket ve mesajlar</h2>
        <div className="card rows">
          <Switch
            label="Su damlası sesi"
            checked={settings.sound}
            onChange={(sound) => {
              update((s) => ({ ...s, settings: { ...s.settings, sound } }))
              if (sound) playDrop()
            }}
          />
          <Switch
            label="Animasyonlar"
            checked={motionOn(settings)}
            onChange={(motion) => update((s) => ({ ...s, settings: { ...s.settings, motion } }))}
          />
          <button className="field" onClick={onMessages}>
            Mesajları yönet
            <Icon name="chevron" />
          </button>
        </div>
      </section>

      <section className="group">
        <h2>Veriler</h2>
        <div className="card rows">
          <button className="field" onClick={backup}>
            Yedek al
            <Icon name="cloudUp" />
          </button>
          <button className="field" onClick={() => fileInput.current!.click()}>
            Yedek yükle
            <Icon name="cloudDown" />
          </button>
          <button className="field danger" onClick={() => setResetting(true)}>
            Bugünün verisini sıfırla
            <Icon name="reset" />
          </button>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void readBackup(file)
          }}
        />
        <p role="status" className="status">{status}</p>
        <p className="small">
          Kayıtların yalnızca bu telefonda durur. Uygulamayı ana ekrandan silersen onlar da silinir, arada bir yedek al.
        </p>
      </section>

      <footer className="closing">
        <Flower className="spin" />
        <Ink text="Bir yudum su, bir ömür sevgi... Seni seviyorum Ravziss. ❤️ — Kaan" />
      </footer>

      {resetting && (
        <Confirm
          title="Bugün sıfırlansın mı?"
          body="Bugünkü su kayıtların silinir. Önceki günler kalır."
          action="Sıfırla"
          onConfirm={() => {
            update((s) => resetToday(s, new Date()))
            setStatus('Bugünün verisi sıfırlandı.')
          }}
          onClose={() => setResetting(false)}
        />
      )}
      {restoring && (
        <Confirm
          title="Yedek yüklensin mi?"
          body={`Yedekte ${Object.keys(restoring.days).length} günlük kayıt var. Telefondaki bütün veriler, ayarlar ve mesajlar bu yedekle değiştirilir.`}
          action="Yükle"
          onConfirm={() => {
            update(() => restoring)
            setStatus('Yedek yüklendi.')
          }}
          onClose={() => setRestoring(null)}
        />
      )}
    </>
  )
}

function Switch(props: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="field">
      {props.label}
      <input
        type="checkbox"
        role="switch"
        className="switch"
        checked={props.checked}
        onChange={(e) => props.onChange(e.target.checked)}
      />
    </label>
  )
}
