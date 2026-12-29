import { dayKey } from './date'
import type { AppState, Day } from './state'

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

export const totalOf = (day?: Day) => day?.entries.reduce((sum, e) => sum + e.ml, 0) ?? 0

/** Kayıt her zaman eklendiği anın gününe yazılır; gece yarısından sonrası yeni gündür. */
export function addWater(state: AppState, ml: number, now: Date): AppState {
  const key = dayKey(now)
  const entry = { id: newId(), ml, at: now.toISOString() }
  return {
    ...state,
    days: {
      ...state.days,
      [key]: { goal: state.settings.goal, entries: [...(state.days[key]?.entries ?? []), entry] },
    },
  }
}

/** Yalnızca bugünün son kaydını geri alır; geçmiş günlere dokunmaz. */
export function undoWater(state: AppState, now: Date): AppState {
  const key = dayKey(now)
  const day = state.days[key]
  if (!day) return state
  const entries = day.entries.slice(0, -1)
  if (!entries.length) return resetToday(state, now)
  return { ...state, days: { ...state.days, [key]: { ...day, entries } } }
}

export function resetToday(state: AppState, now: Date): AppState {
  const key = dayKey(now)
  const { [key]: _removed, ...days } = state.days
  return { ...state, days, shown: state.shown?.day === key ? null : state.shown }
}

/** Yeni hedef bugünü etkiler, geçmiş günler kendi hedefiyle kalır. */
export function setGoal(state: AppState, goal: number, now: Date): AppState {
  const key = dayKey(now)
  const day = state.days[key]
  return {
    ...state,
    settings: { ...state.settings, goal },
    days: day ? { ...state.days, [key]: { ...day, goal } } : state.days,
  }
}
