import { HEART } from './art'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="sheet-body">
        <span className="grabber" aria-hidden="true" />
        <header className="sheet-head">
          <h2 id={id} tabIndex={-1} autoFocus>{title}</h2>
          <button className="icon-btn round" onClick={onClose} aria-label="Kapat">
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export function Confirm(props: {
  title: string
  body: string
  action: string
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Sheet title={props.title} onClose={props.onClose}>
      <p>{props.body}</p>
      <div className="row-2">
        <button className="btn quiet" onClick={props.onClose}>Vazgeç</button>
        <button
          className="btn"
          onClick={() => {
            props.onConfirm()
            props.onClose()
          }}
        >
          {props.action}
        </button>
      </div>
    </Sheet>
  )
}

/** Yazarken serbest, alandan çıkınca doğrulanan ml alanı. */
export function MlField(props: {
  label: string
  value: number
  min: number
  max: number
  onCommit: (n: number) => void
}) {
  const id = useId()
  const [draft, setDraft] = useState(String(props.value))
  const [error, setError] = useState(false)
  useEffect(() => setDraft(String(props.value)), [props.value])
  const commit = () => {
    const n = Number(draft)
    const ok = /^\d+$/.test(draft) && n >= props.min && n <= props.max
    setError(!ok)
    if (!ok) setDraft(String(props.value))
    else if (n !== props.value) props.onCommit(n)
  }
  return (
    <div className="field">
      <label htmlFor={id}>{props.label}</label>
      <span className="unit-input">
        <input
          id={id}
          inputMode="numeric"
          enterKeyHint="done"
          value={draft}
          onChange={(e) => setDraft(e.target.value.trim())}
          onFocus={(e) => e.target.select()}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          aria-describedby={error ? id + 'e' : undefined}
        />
        ml
      </span>
      {error && (
        <p className="error" id={id + 'e'} role="alert">
          {props.min} ile {props.max} arasında bir sayı yaz. Önceki değer korundu.
        </p>
      )}
    </div>
  )
}

const PATHS = {
  drop: 'M12 3c3.6 4.3 6 7.4 6 10.6A6 6 0 0 1 6 13.600C6 10.400 8.400 7.300 12 3Z',
  heart: HEART,
  chart: '',
  gear: '',
  close: 'M6 6l12 12M18 6 6 18',
  undo: 'M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11h-3',
  edit: 'M4 20l1-4L16 5l3 3L8 19l-4 1Z',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  plus: 'M12 5v14M5 12h14',
  cloudUp: 'M8 18H7a4 4 0 0 1-.500-8A6 6 0 0 1 18 9.500a4.300 4.300 0 0 1-.500 8.500H16M12 19v-7M9.500 14 12 11.500 14.500 14',
  cloudDown: 'M8 18H7a4 4 0 0 1-.500-8A6 6 0 0 1 18 9.500a4.300 4.300 0 0 1-.500 8.500H16M12 11.500v7M9.500 16.500 12 19l2.500-2.500',
  chevron: 'M9.500 6l6 6-6 6',
  reset: 'M7 7.500A7 7 0 1 0 12 5M12 2v6L8.500 5Z',
  bell: 'M6 17V11a6 6 0 0 1 12 0v6l1.500 1.500h-15ZM10 21h4',
}
export type IconName = keyof typeof PATHS

export const Icon = ({ name }: { name: IconName }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    {name === 'chart' ? (
      [[4, 11], [10, 4], [16, 14]].map(([x, y], i) => (
        <rect key={x} className={`bar b${i}`} x={x} y={y} width="4" height={20 - y} rx="1" />
      ))
    ) : name === 'gear' ? (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 3l1.200 2.700a6.500 6.500 0 0 1 2.300 1.300l2.900-.400 1.800 3.100-1.700 2.300a6.500 6.500 0 0 1 0 0l1.700 2.300-1.800 3.100-2.900-.400a6.500 6.500 0 0 1-2.300 1.300L12 21l-1.200-2.700a6.500 6.500 0 0 1-2.300-1.300l-2.900.400-1.800-3.100L5.500 12 3.800 9.700l1.800-3.100 2.900.400a6.500 6.500 0 0 1 2.300-1.300Z" />
      </>
    ) : (
      <path d={PATHS[name]} />
    )}
  </svg>
)
