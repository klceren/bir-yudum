import { useEffect, useRef } from 'react'
import { formatMl } from '../lib/date'
import { Confetti, WaterHeart } from './art'

export function Celebration({ total, onClose }: { total: number; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="party"
      aria-labelledby="kutlama"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <Confetti />
      <div className="party-card">
        <span className="party-heart">
          <i />
          <i />
          <WaterHeart ratio={1} />
        </span>
        <h2 id="kutlama">Sadece senin için değil bizim için kocaman bir aferim sanaaa ❤️</h2>
        <p>{formatMl(total)} ml su içtin, Ravziss.</p>
        <button className="btn" onClick={onClose}>Harika 💗</button>
      </div>
    </dialog>
  )
}
