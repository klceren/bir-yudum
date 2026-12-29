import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'

export const HEART =
  'M12 21s-6.500-4.300-8.500-8.200C2 9.800 3.800 6.500 7 6.500c1.900 0 3.500 1 5 2.700 1.500-1.700 3.100-2.700 5-2.700 3.200 0 5 3.300 3.500 6.300C18.500 16.700 12 21 12 21Z'
const DROP = 'M12 3S6 10.500 6 14.500a6 6 0 0 0 12 0C18 10.500 12 3 12 3Z'
const PETAL = 'M0-6C-20-18-20-44-6-46Q0-40 6-46C20-44 20-18 0-6Z'

export const vars = (v: Record<`--${string}`, string | number>) => v as CSSProperties

/** Merkezi 0,0 olan beş yapraklı çiçek; her yerde aynı çiçek kullanılır. */
export const Petals = () => (
  <>
    {[0, 72, 144, 216, 288].map((r) => (
      <path key={r} className="petal" transform={`rotate(${r})`} d={PETAL} />
    ))}
    <circle className="pistil" r="8" />
  </>
)

export const Flower = ({ className = '' }: { className?: string }) => (
  <svg className={'flower ' + className} viewBox="-50 -50 100 100" aria-hidden="true">
    <Petals />
  </svg>
)

function Bit({ kind }: { kind: number }) {
  if (kind === 1) return <Flower />
  return (
    <svg viewBox="0 0 24 24" className={kind === 2 ? 'bit-drop' : 'bit-heart'}>
      <path d={kind === 2 ? DROP : HEART} />
    </svg>
  )
}

/** Ana ekranın arkasında ağır ağır düşen kalpler. */
export const Ambient = () => (
  <div className="ambient" aria-hidden="true">
    {[8, 20, 34, 48, 62, 76, 88, 14, 55, 82].map((left, i) => (
      <svg
        key={left}
        viewBox="0 0 24 24"
        className={i % 3 === 1 ? 'deep' : ''}
        style={{
          left: `${left}%`,
          width: 12 + ((i * 5) % 9),
          animationDuration: `${11 + ((i * 7) % 6)}s`,
          animationDelay: `${-i * 1.7}s`,
          ...vars({ '--y': `${(i * 37) % 92}%` }),
        }}
      >
        <path d={HEART} />
      </svg>
    ))}
  </div>
)

export const Confetti = () => (
  <div className="confetti" aria-hidden="true">
    {Array.from({ length: 24 }, (_, i) => (
      <span
        key={i}
        style={{
          left: `${(i * 37) % 97}%`,
          width: 16 + ((i * 7) % 18),
          animationDuration: `${4.5 + (i % 5) * 0.7}s`,
          animationDelay: `${(i % 12) * 0.3}s`,
          ...vars({ '--y': `${(i * 53) % 96}%`, '--sway': `${((i % 5) - 2) * 22}px` }),
        }}
      >
        <Bit kind={i % 3} />
      </span>
    ))}
  </div>
)

/** Oranı kadar suyla dolan kalp. */
export function WaterHeart({ ratio }: { ratio: number }) {
  const id = useId()
  return (
    <svg className="water-heart" viewBox="0 3 24 21" aria-hidden="true">
      <clipPath id={id}>
        <path d={HEART} />
      </clipPath>
      <path d={HEART} className="wh-back" />
      <g clipPath={`url(#${id})`}>
        <g className="wh-level" style={vars({ '--level': `${21.5 - Math.min(1, ratio) * 16.5}px` })}>
          <path className="wh-wave" d="M-12 0q3-1.500 6 0t6 0 6 0 6 0 6 0 6 0V22H-12Z" />
        </g>
      </g>
      <path d={HEART} className="wh-edge" />
    </svg>
  )
}

/** Kaan'ın yazısı, mürekkeple yazılıyormuş gibi kelime kelime belirir. */
export function Ink({ text, className = '' }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setSeen(true)
        io.disconnect()
      }
    })
    io.observe(ref.current!)
    return () => io.disconnect()
  }, [])
  return (
    <p ref={ref} className={`hand ink ${seen ? 'writing' : ''} ${className}`}>
      <span className="sr">{text}</span>
      <span aria-hidden="true">
        {text.split(' ').map((word, i) => (
          <span key={i}>
            <span className="word" style={vars({ '--i': i })}>{word}</span>{' '}
          </span>
        ))}
      </span>
    </p>
  )
}
