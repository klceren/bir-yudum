import { useId } from 'react'
import { HEART, Petals, vars } from './art'

/** Son hareket: su eklendi ya da geri alındı. id değişince animasyon yeniden oynar. */
export interface Splash {
  id: number
  kind: 'pour' | 'undo'
  /** Hareketten önceki doluluk oranı */
  from: number
}

const BOWL = 'M52 24C44 58 34 86 44 114C52 135 72 146 96 146C120 146 140 135 148 114C158 86 148 58 140 24Z'
const SHELL = 'M50 22C41 58 30 88 41 117C50 139 71 149 96 149C121 149 142 139 151 117C162 88 151 58 142 22Z'
const BOTTOM = 146

const surface = (ratio: number) => (ratio <= 0 ? BOTTOM + 14 : 134 - Math.min(1, ratio) * 94)

const wave = (h: number) =>
  `M-40 0${Array.from({ length: 4 }, () => `q16.5 ${h} 33 0t33 0`).join('')}V150H-40Z`

const mix = (a: number[], b: number[], t: number) =>
  `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(' ')})`

/** Dalın üzerindeki çiçekler: yer, boyut ve açtığı doluluk oranı */
const BLOSSOMS = [
  { x: 15, y: 176, s: 0.2, at: 0.15 },
  { x: 181, y: 168, s: 0.23, at: 0.3 },
  { x: 9, y: 136, s: 0.24, at: 0.5 },
  { x: 184, y: 124, s: 0.2, at: 0.65 },
  { x: 14, y: 96, s: 0.19, at: 0.85 },
  { x: 178, y: 82, s: 0.27, at: 1 },
]

/** Dalın ucu, çiçek açtığı anda çiçeğin yerine varmış olsun: [doluluk, dalın uzunluğu] */
const LEFT = [[0, 0], [0.15, 0.48], [0.5, 0.77], [0.85, 1], [1, 1]]
const RIGHT = [[0, 0], [0.3, 0.48], [0.65, 0.77], [1, 1]]

function grown(steps: number[][], t: number): number {
  const i = Math.max(1, steps.findIndex(([at]) => at >= t))
  const [[t0, l0], [t1, l1]] = [steps[i - 1], steps[i]]
  return l0 + ((t - t0) / (t1 - t0)) * (l1 - l0)
}

export function Goblet({ ratio, percent, splash }: { ratio: number; percent: number; splash: Splash | null }) {
  const id = useId()
  const t = Math.min(1, Math.max(0, ratio))
  const y = surface(ratio)
  const mood = ratio <= 0 ? 'empty' : ratio >= 1 ? 'full' : 'filling'
  const hitY = splash ? Math.min(surface(splash.from), BOTTOM - 4) : 0
  const pour = splash?.kind === 'pour'

  return (
    <div className={`goblet ${mood}`}>
      <span className="halo" />
      <span className="halo late" />
      <svg
        key={splash?.kind === 'undo' ? splash.id : 'kadeh'}
        className={splash?.kind === 'undo' ? 'tilt' : ''}
        viewBox="0 0 252 240"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={id + 'w'} x1="0" y1="0" x2="0.2" y2="1">
            <stop className="tint" offset="0" style={{ stopColor: mix([253, 228, 234], [246, 184, 200], t) }} />
            <stop className="tint" offset="0.8" style={{ stopColor: mix([248, 200, 212], [217, 125, 151], t) }} />
          </linearGradient>
          <linearGradient id={id + 'g'} x1="0" x2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.88" />
            <stop offset="0.25" stopColor="#fff" stopOpacity="0.45" />
            <stop offset="0.75" stopColor="#fde4ea" stopOpacity="0.35" />
            <stop offset="1" stopColor="#f8c8d4" stopOpacity="0.65" />
          </linearGradient>
          <linearGradient id={id + 's'} x1="0" x2="1">
            <stop offset="0" stopColor="#f0b8c3" />
            <stop offset="0.45" stopColor="#fff" />
            <stop offset="1" stopColor="#e598ae" />
          </linearGradient>
          <clipPath id={id + 'b'}>
            <path d={BOWL} />
          </clipPath>
        </defs>
        <g transform="translate(30 0)">
          <ellipse cx="96" cy="224" rx="44" ry="8" fill="#a94f68" fillOpacity="0.1" />

          {/* Su içtikçe büyüyen dal */}
          <g className="vine">
            <path style={vars({ '--grow': 1 - grown(LEFT, t) })} pathLength={1} d="M62 219C34 220 12 204 13 176C14 158 4 148 9 130C12 116 10 106 14 94" />
            <path style={vars({ '--grow': 1 - grown(RIGHT, t) })} pathLength={1} d="M130 219C160 220 184 200 181 168C179 150 190 140 184 122C180 108 186 96 178 80" />
          </g>
          {BLOSSOMS.map((b) => (
            <g key={b.at} transform={`translate(${b.x} ${b.y})`}>
              <g className={ratio >= b.at ? 'bloom open' : 'bloom'} style={vars({ '--s': b.s })}>
                <g className="blossom" style={{ animationDelay: `${-b.at * 9}s` }}>
                  <Petals />
                </g>
              </g>
            </g>
          ))}

          <path d="M56 218C64 210 82 206 96 206C110 206 128 210 136 218C139 221 134 225 96 225C58 225 53 221 56 218Z" fill={`url(#${id}g)`} className="edge" />
          <path d="M90 146C91 151 87 154 87 158C87 162 92 164 92 170L91 198C91 203 82 208 76 211H116C110 208 101 203 101 198L100 170C100 164 105 162 105 158C105 154 101 151 102 146Z" fill={`url(#${id}s)`} className="edge" />
          <path d="M94 152V202" className="shine" />
          <path d={SHELL} fill={`url(#${id}g)`} className="edge" />

          <g clipPath={`url(#${id}b)`}>
            <g className={splash?.kind === 'undo' ? 'water' : 'water pouring'} style={{ transform: `translateY(${y}px)` }}>
              <g transform="translate(96 0)">
                <g key={pour ? splash.id : 0} className={pour ? 'slosh' : ''}>
                  <g transform="translate(-96 0)">
                    <path className="wave back" d={wave(-9)} />
                    <path className="wave" d={wave(7)} fill={`url(#${id}w)`} />
                    <path className="wave crest" d={wave(7).split('V')[0]} />
                    {[64, 118, 84, 130, 74, 106].slice(0, ratio <= 0 ? 0 : 2 + Math.ceil(t * 4)).map((x, i) => (
                      <g key={x} transform={`translate(${x} 0)`}>
                        <g className="bubble" style={{ animationDelay: `${-i * 1.1}s`, ...vars({ '--deep': `${BOTTOM - y}px` }) }}>
                          <path transform={`scale(${0.3 + (i % 3) * 0.08}) translate(-12 -12)`} d={HEART} />
                        </g>
                      </g>
                    ))}
                    {ratio >= 0.3 && (
                      <g transform="translate(56 1)">
                        <g className="afloat">
                          <g transform="scale(0.13)">
                            <Petals />
                          </g>
                        </g>
                      </g>
                    )}
                  </g>
                </g>
              </g>
            </g>
            <rect className="glint" x="20" y="10" width="22" height="150" />
          </g>

          <ellipse cx="96" cy="22" rx="46" ry="7.5" fill="#fff" fillOpacity="0.45" className="edge" />
          <path d="M55 36C48 68 46 96 58 122" className="shine wide" />
          <path d="M136 44C142 70 140 96 130 116" className="shine" />
          <text x="96" y="106" className="percent">%{percent}</text>

          {/* Mektuptan kopup kadehe düşen kalp ve sıçrattığı damlalar */}
          {pour && (
            <g key={splash.id}>
              <g className="fall-x">
                <g className="fall-y" style={vars({ '--hit': `${hitY}px` })}>
                  <path transform="scale(0.95) translate(-12 -14)" d={HEART} />
                </g>
              </g>
              <g transform={`translate(96 ${hitY})`}>
                <ellipse className="ring" rx="30" ry="6" />
                {[-34, -20, -7, 9, 22, 35].map((dx, i) => (
                  <g key={dx} className="spray" style={vars({ '--dx': `${dx}px`, '--dy': `${-34 - ((i * 13) % 24)}px` })}>
                    <circle r={2.2 + (i % 3) * 0.8} />
                  </g>
                ))}
              </g>
            </g>
          )}
        </g>
      </svg>
    </div>
  )
}
