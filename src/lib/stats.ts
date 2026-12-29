import { lastDays } from './date'
import type { AppState } from './state'
import { totalOf } from './water'

export function stats(state: AppState, today: string) {
  const recorded = Object.entries(state.days).map(([key, day]) => ({ key, total: totalOf(day), goal: day.goal }))
  const completed = recorded.filter((d) => d.total >= d.goal).length
  const best = recorded.reduce<(typeof recorded)[number] | null>(
    (top, d) => (!top || d.total > top.total ? d : top),
    null,
  )
  return {
    today: totalOf(state.days[today]),
    week: lastDays(today, 7).map((key) => ({
      key,
      total: totalOf(state.days[key]),
      goal: state.days[key]?.goal ?? state.settings.goal,
    })),
    recorded: recorded.length,
    completed,
    rate: recorded.length ? Math.round((completed / recorded.length) * 100) : null,
    best,
  }
}
