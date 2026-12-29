import { useState } from 'react'
import { buildIcs, reminderTimes } from '../lib/ics'
import { appUrl, canShareFile, isIos, isStandalone, openFile, shareFile } from '../lib/platform'
import { INTERVALS } from '../lib/state'
import { update, useAppState } from '../lib/store'
import { Sheet } from './ui'

export function ReminderFields() {
  const { settings } = useAppState()
  const set = (patch: Partial<typeof settings>) =>
    update((s) => ({ ...s, settings: { ...s.settings, ...patch } }))
  return (
    <>
      <div className="field">
        <label htmlFor="siklik">Sıklık</label>
        <select id="siklik" value={settings.interval} onChange={(e) => set({ interval: Number(e.target.value) })}>
          {INTERVALS.map((i) => (
            <option key={i} value={i}>{i} dakikada bir</option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="uyku">Uyku başlangıcı</label>
        <input id="uyku" type="time" value={settings.sleepStart} onChange={(e) => e.target.value && set({ sleepStart: e.target.value })} />
      </div>
      <div className="field">
        <label htmlFor="uyanma">Uyanma saati</label>
        <input id="uyanma" type="time" value={settings.sleepEnd} onChange={(e) => e.target.value && set({ sleepEnd: e.target.value })} />
      </div>
    </>
  )
}

export function calendarChanged(state: ReturnType<typeof useAppState>): boolean {
  const { calendar: c, settings: s } = state
  return !!c && (c.interval !== s.interval || c.sleepStart !== s.sleepStart || c.sleepEnd !== s.sleepEnd)
}

export function RemindersSheet({ onClose }: { onClose: () => void }) {
  const state = useAppState()
  const { interval, sleepStart, sleepEnd } = state.settings
  const [hadCalendar] = useState(!!state.calendar)
  const [removed, setRemoved] = useState(false)
  const [status, setStatus] = useState('')
  const times = reminderTimes(interval, sleepStart, sleepEnd)
  const blocked = hadCalendar && !removed

  const makeFile = () =>
    new File([buildIcs({ interval, sleepStart, sleepEnd, appUrl: appUrl(), now: new Date() })], 'bir-yudum.ics', {
      type: 'text/calendar',
    })
  const remember = () => update((s) => ({ ...s, calendar: { interval, sleepStart, sleepEnd } }))

  const open = () => {
    // Safari sekmesinde dosya doğrudan takvim önizlemesine gider; ana ekran uygulamasında
    // sayfadan ayrılmamak için indirme olarak açılır.
    openFile(makeFile(), { inline: isIos && !isStandalone })
    remember()
    setStatus('Takvim dosyası hazırlandı. Takvim ekranı açılmadıysa aşağıdaki diğer yolları dene.')
  }
  const share = async () => {
    const result = await shareFile(makeFile())
    if (result === 'tamam') remember()
    setStatus(
      { tamam: 'Dosya paylaşıldı. Etkinlikleri takvime eklemeyi unutma.', iptal: '', hata: 'Paylaşım açılamadı. Safari yolunu dene.' }[result],
    )
  }
  const safariUrl = `x-safari-${appUrl()}?${new URLSearchParams({ kur: '1', aralik: String(interval), uyku: sleepStart, uyanma: sleepEnd })}`

  return (
    <Sheet title="Takvim hatırlatmaları" onClose={onClose}>
      <p>Hatırlatmalar iPhone’un kendi takvimine eklenir. Uygulama kapalıyken de gelir.</p>
      <div className="rows tinted">
        <ReminderFields />
      </div>
      <p className="summary">
        Her gün <b>{times.length} hatırlatma</b>. İlki {times[0]}, sonuncusu {times.at(-1)}.
      </p>

      <h3>Kurmadan önce oku</h3>
      <ol className="steps">
        <li>
          Takvim uygulamasında <b>Takvimler</b> → <b>Takvim Ekle</b> ile <b>Bir Yudum</b> adında ayrı bir takvim oluştur.
        </li>
        <li>
          Aşağıdaki düğmeye bas, etkinliklerin <b>tümünü ekle</b> ve hedef olarak <b>Bir Yudum</b> takvimini seç.
        </li>
        <li>
          Sıklığı ya da uyku saatini değiştirirsen önce eski Bir Yudum takvimini sil, sonra yeniden kur. Silmezsen
          hatırlatmalar iki kez gelir.
        </li>
      </ol>
      <p className="note">
        Bu hatırlatmalar su içince sıfırlanmaz ve bu uygulamadan kapatılamaz. Kapatmak için Takvim uygulamasında Bir Yudum
        takvimini silmen gerekir.
      </p>

      {hadCalendar && (
        <label className="check">
          <input type="checkbox" checked={removed} onChange={(e) => setRemoved(e.target.checked)} />
          Eski Bir Yudum takvimini sildim ya da hiç eklememiştim
        </label>
      )}
      <button className="btn wide" disabled={blocked} onClick={open}>Takvim dosyasını aç</button>
      <p role="status" className="status">{status}</p>

      {!blocked && (
        <details>
          <summary>Takvim açılmadı mı?</summary>
          <p>Aşağıdaki yollardan yalnızca birini kullan. Etkinlikler zaten eklendiyse tekrar ekleme.</p>
          {isIos && isStandalone && (
            <a className="btn quiet wide" href={safariUrl} onClick={remember}>Safari’de aç ve oradan kur</a>
          )}
          {canShareFile(new File([''], 'bir-yudum.ics', { type: 'text/calendar' })) && (
            <button className="btn quiet wide" onClick={share}>Dosyayı paylaş veya kaydet</button>
          )}
          <p>
            Dosyayı Dosyalar’a kaydettiysen oradan dokunarak açabilirsin. Uygulamayı Safari’de{' '}
            <span className="url">{appUrl()}</span> adresinden açıp kurmak da olur.
          </p>
        </details>
      )}
    </Sheet>
  )
}
