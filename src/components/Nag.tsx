import { useEffect, useState } from 'react'
import { faceOf, NAG_LIMITS, REPEATS } from '../lib/nag'
import { isIos, isStandalone } from '../lib/platform'
import {
  DEFAULT_LEVELS, disablePush, enablePush, fetchKey, levelsOf, pushReady, pushSupported, sendTest, usePushStatus,
} from '../lib/push'
import { update, useAppState } from '../lib/store'
import { vars } from './art'
import { ReminderFields } from './Reminders'
import { Confirm, Icon, Sheet } from './ui'

const setLevels = (levels: string[] | null) =>
  update((s) => ({ ...s, settings: { ...s.settings, levels } }))

export function NagSheet({ onClose }: { onClose: () => void }) {
  const state = useAppState()
  const { interval, repeat } = state.settings
  return (
    <Sheet title="Darlama bildirimleri" onClose={onClose}>
      <p>
        Son suyunun üstünden {interval} dakika geçerse Kaan haber verir. Hâlâ içmediysen {repeat} dakikada bir, her
        seferinde biraz daha sinirli yazar. “İçtim!” deyince sakinleşir.
      </p>
      <Connection hasCalendar={!!state.calendar} />

      <h3>Zamanlama</h3>
      <div className="rows tinted">
        <ReminderFields />
        <div className="field">
          <label htmlFor="darlama">Darlama aralığı</label>
          <select
            id="darlama"
            value={repeat}
            onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, repeat: Number(e.target.value) } }))}
          >
            {REPEATS.map((r) => (
              <option key={r} value={r}>{r} dakikada bir</option>
            ))}
          </select>
        </div>
      </div>
      <p className="small">Uyurken ve günlük hedefin tamamlandıktan sonra susar, sabah sakin başlar.</p>

      <Levels />
    </Sheet>
  )
}

function Connection({ hasCalendar }: { hasCalendar: boolean }) {
  const status = usePushStatus()
  const [key, setKey] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [text, setText] = useState('')
  const usable = pushReady && pushSupported && !(isIos && !isStandalone)
  const needsKey = usable && (status === 'kapali' || status === 'koptu')

  const loadKey = async () => {
    const k = await fetchKey()
    setKey(k)
    setText(k ? '' : 'Bildirim sunucusuna ulaşılamadı. İnternetini kontrol edip tekrar dene.')
  }
  useEffect(() => {
    if (needsKey) void loadKey()
  }, [needsKey])

  const run = async (job: () => Promise<string>) => {
    setBusy(true)
    setText('')
    setText(await job())
    setBusy(false)
  }

  if (!pushReady) {
    return <p className="note">Bildirim sunucusu henüz kurulmadı. Mesajları şimdiden düzenleyebilirsin.</p>
  }
  if (isIos && !isStandalone) {
    return (
      <p className="note">
        iPhone bildirimlere yalnızca ana ekrandaki uygulamada izin verir. Paylaş menüsünden <b>Ana Ekrana Ekle</b>’yi
        seç, uygulamayı oradaki simgeden aç ve buraya geri gel.
      </p>
    )
  }
  if (!pushSupported) {
    return <p className="note">Bu telefon web bildirimlerini desteklemiyor. iPhone’da iOS 16.4 veya üstü gerekir.</p>
  }

  return (
    <>
      {hasCalendar && status !== 'kapali' && (
        <p className="note">
          Takvim hatırlatmalarını da kurduysan ikisi birden gelir. Takvim uygulamasından Bir Yudum takvimini silebilirsin.
        </p>
      )}
      {needsKey ? (
        <>
          {status === 'koptu' && <p className="note">Bildirim izni kapanmış. Yeniden açman gerekiyor.</p>}
          <button
            className="btn wide"
            disabled={busy}
            onClick={() =>
              key
                ? run(async () => {
                    const result = await enablePush(key)
                    return {
                      tamam: '',
                      'izin-yok':
                        'Bildirime izin verilmedi. iPhone’da Ayarlar → Bildirimler → Bir Yudum kısmından açıp tekrar dene.',
                      hata: 'Bildirimler açılamadı. İnternetini kontrol edip tekrar dene.',
                    }[result]
                  })
                : run(async () => {
                    await loadKey()
                    return ''
                  })
            }
          >
            <Icon name="bell" />
            {key || !text ? 'Bildirimleri aç' : 'Tekrar dene'}
          </button>
          <p className="small">
            Açarsan son içme saatin, hatırlatma ayarların ve bu mesajlar bildirim sunucusunda saklanır. Su geçmişin
            telefonda kalır.
          </p>
        </>
      ) : (
        <>
          <p className="push-state" data-status={status}>
            {status === 'acik' ? 'Bildirimler açık' : 'Sunucuya ulaşılamadı, internet gelince tekrar denenecek'}
          </p>
          <div className="row-2">
            <button
              className="btn quiet"
              disabled={busy}
              onClick={() =>
                run(async () =>
                  (await sendTest())
                    ? 'Deneme bildirimi yola çıktı, birkaç saniye içinde gelmeli.'
                    : 'Deneme bildirimi gönderilemedi.',
                )
              }
            >
              Deneme gönder
            </button>
            <button
              className="btn quiet"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await disablePush()
                  return 'Bildirimler kapatıldı.'
                })
              }
            >
              Kapat
            </button>
          </div>
        </>
      )}
      <p role="status" className="status">{text}</p>
    </>
  )
}

function Levels() {
  const state = useAppState()
  const levels = levelsOf(state)
  const [resetting, setResetting] = useState(false)
  return (
    <section className="group">
      <h3>Sinir seviyeleri</h3>
      <p className="small">Son seviyeye gelince, su içilene kadar o mesaj tekrar eder.</p>
      <ol className="levels">
        {levels.map((text, i) => (
          <Level
            key={i}
            index={i}
            count={levels.length}
            text={text}
            onSave={(t) => setLevels(levels.map((old, j) => (j === i ? t : old)))}
            onDelete={() => setLevels(levels.filter((_, j) => j !== i))}
          />
        ))}
      </ol>
      <div className="row-2">
        <button
          className="btn quiet"
          disabled={levels.length >= NAG_LIMITS.levels}
          onClick={() => setLevels([...levels, 'Hâlâ içmedin mi?!'])}
        >
          <Icon name="plus" />
          Seviye ekle
        </button>
        <button className="btn quiet" disabled={!state.settings.levels} onClick={() => setResetting(true)}>
          Baştaki hali
        </button>
      </div>
      {resetting && (
        <Confirm
          title="Mesajlar baştaki haline dönsün mü?"
          body={`Yazdığın seviyeler silinir, ${DEFAULT_LEVELS.length} hazır mesaj geri gelir.`}
          action="Geri getir"
          onConfirm={() => setLevels(null)}
          onClose={() => setResetting(false)}
        />
      )}
    </section>
  )
}

function Level(props: {
  index: number
  count: number
  text: string
  onSave: (t: string) => void
  onDelete: () => void
}) {
  const { index, count, text } = props
  const [draft, setDraft] = useState(text)
  useEffect(() => setDraft(text), [text])
  const heat = count < 2 ? 0 : index / (count - 1)
  return (
    <li>
      <span className="face" style={vars({ '--heat': heat, '--shake': `${1.6 - heat * 1.25}s`, '--deg': `${1 + heat * 11}deg` })}>
        <span aria-hidden="true">{faceOf(index, count)}</span>
      </span>
      <textarea
        rows={Math.min(6, Math.max(2, Math.ceil(draft.length / 29)))}
        maxLength={NAG_LIMITS.text}
        aria-label={`${index + 1}. seviye mesajı`}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          const t = draft.trim()
          if (!t) setDraft(text)
          else if (t !== text) props.onSave(t)
        }}
      />
      <button className="icon-btn" aria-label={`${index + 1}. seviyeyi sil`} disabled={count < 2} onClick={props.onDelete}>
        <Icon name="trash" />
      </button>
    </li>
  )
}
