import { useState } from 'react'
import { formatDay, formatMl } from '../lib/date'
import { stats } from '../lib/stats'
import { useAppState } from '../lib/store'
import { Flower, vars, WaterHeart } from './art'
import { Icon } from './ui'

export function Stats({ today }: { today: string }) {
  const state = useAppState()
  const s = stats(state, today)
  const [picked, setPicked] = useState(today)
  const goal = state.settings.goal
  const max = Math.max(goal, ...s.week.map((d) => d.total)) * 1.08
  const day = s.week.find((d) => d.key === picked) ?? s.week[6]

  return (
    <>
      <header className="title-row">
        <h1 className="title">İstatistik</h1>
        <Flower className="spin" />
      </header>
      <section className="card split">
        <div>
          <h2>Bugün</h2>
          <p className="big">{formatMl(s.today)} ml</p>
        </div>
        <span className="disc dripping">
          <Icon name="drop" />
        </span>
      </section>

      <section className="card">
        <div className="split">
          <h2 className="strong">Son 7 gün</h2>
          <span className="tag">Hedef {formatMl(goal)} ml</span>
        </div>
        <p className="picked" aria-live="polite">
          <b>{formatMl(day.total)} ml</b> · {formatDay(day.key, { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
        <div className="chart">
          <div className="goal-line" style={{ bottom: `${(goal / max) * 100}%` }} />
          {s.week.map((d, i) => (
            <button
              key={d.key}
              className={d.key === today ? 'today' : ''}
              aria-pressed={d.key === day.key}
              aria-label={`${formatDay(d.key, { weekday: 'long', day: 'numeric', month: 'long' })}: ${formatMl(d.total)} ml`}
              onClick={() => setPicked(d.key)}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setPicked(d.key)}
            >
              <span className={d.total ? '' : 'none'} style={{ height: d.total ? `${(d.total / max) * 100}%` : 8, ...vars({ '--i': i }) }} />
            </button>
          ))}
        </div>
        <div className="chart-days" aria-hidden="true">
          {s.week.map((d) => (
            <span key={d.key} className={d.key === day.key ? 'on' : ''}>
              {formatDay(d.key, { weekday: 'short' })}
            </span>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Hedef tamamlama</h2>
        {s.rate === null ? (
          <p className="empty">İlk suyunu eklediğinde burada oranın görünecek.</p>
        ) : (
          <div className="split">
            <div>
              <p className="big">%{s.rate}</p>
              <p className="small">
                Su kaydı olan gün: {s.recorded}. Hedefe ulaşılan: {s.completed}.
              </p>
            </div>
            <WaterHeart ratio={s.rate / 100} />
          </div>
        )}
      </section>

      <section className="card">
        <h2>En çok su içtiğin gün</h2>
        {s.best ? (
          <div className="split">
            <div>
              <p className="big">{formatMl(s.best.total)} ml</p>
              <p className="small">{formatDay(s.best.key, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
            </div>
            <span className="disc beating">
              <Icon name="heart" />
            </span>
          </div>
        ) : (
          <p className="empty">Henüz kayıt yok.</p>
        )}
      </section>
    </>
  )
}
