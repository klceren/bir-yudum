import { useEffect, useRef, useState } from 'react'
import type { Settings } from './state'

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

/** Ayarlarda seçim yapılmadıysa telefonun "Hareketi Azalt" tercihine uyar. */
export const motionOn = (s: Settings) => s.motion ?? !reduced.matches

/** Sayıyı suyla birlikte yükseltir. */
export function useCountUp(target: number, animate: boolean): number {
  const [value, setValue] = useState(target)
  const current = useRef(target)
  useEffect(() => {
    const from = current.current
    if (!animate || from === target) {
      current.current = target
      setValue(target)
      return
    }
    // Artışta kalbin kadehe düşmesi beklenir (styles.css: --fall).
    const start = performance.now() + (target > from ? 550 : 0)
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, (now - start) / 1300))
      current.current = from + (target - from) * (1 - (1 - t) ** 3)
      setValue(current.current)
      if (t < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [target, animate])
  return Math.round(value)
}
