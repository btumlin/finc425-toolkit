import { type CSSProperties, type ReactNode, useEffect, useId, useState } from 'react'

const show = (v: number) => (Number.isFinite(v) ? String(+v.toPrecision(10)) : '')

export interface NumProps {
  label: ReactNode
  v: number
  set?: (v: number) => void
  unit?: '%' | '$' | string
  min?: number
  max?: number
  /** Adds a slider: [min, max, step]. */
  slider?: [number, number, number]
  /** When present, the field can be the unknown. */
  onSolve?: () => void
  solving?: boolean
  /** Text shown while this field is the unknown. */
  solved?: string
  hint?: string
}
export function Num({ label, v, set, unit, min, max, slider, onSolve, solving, solved, hint }: NumProps) {
  const id = useId()
  const [text, setText] = useState(show(v))
  useEffect(() => {
    // Follow outside changes without fighting the person typing.
    setText((t) => (t.trim() !== '' && Number(t) === v) || (t.trim() === '' && !Number.isFinite(v)) || (!Number.isFinite(v) && Number.isNaN(Number(t))) ? t : show(v))
  }, [v])
  const change = (t: string) => {
    setText(t)
    const clean = t.replace(/[,$%\s]/g, '').replace('\u2212', '-')
    set?.(clean === '' ? NaN : Number(clean))
  }
  const err = solving ? '' : !Number.isFinite(v) ? 'Enter a number' : min !== undefined && v < min ? `Must be at least ${min}` : max !== undefined && v > max ? `Must be at most ${max}` : ''
  return (
    <div className={`field${solving ? ' solving' : ''}${err ? ' bad' : ''}`}>
      <div className="field-top">
        <label htmlFor={id}>{label}</label>
        {onSolve && (
          <button type="button" className="solve" aria-pressed={!!solving} onClick={onSolve} title="Make this the unknown">
            {solving ? 'Solving' : 'Solve'}
          </button>
        )}
      </div>
      <div className="control">
        {unit === '$' && <span className="unit">$</span>}
        {solving ? (
          <output id={id} className="num">{solved ?? '—'}</output>
        ) : (
          <input id={id} className="num" inputMode="text" autoComplete="off" value={text} aria-invalid={!!err}
            aria-describedby={err || hint ? `${id}-m` : undefined} onChange={(e) => change(e.target.value)} />
        )}
        {unit && unit !== '$' && <span className="unit">{unit}</span>}
      </div>
      {slider && !solving && (
        <input type="range" aria-label={`${typeof label === 'string' ? label : 'Value'} slider`} min={slider[0]} max={slider[1]} step={slider[2]} style={trackFill(v, slider[0], slider[1])}
          value={Number.isFinite(v) ? v : slider[0]} onChange={(e) => set?.(Number(e.target.value))} />
      )}
      {(err || hint) && <div id={`${id}-m`} className={err ? 'msg err' : 'msg'}>{err || hint}</div>}
    </div>
  )
}

/** How much of the slider track is coloured. */
export const trackFill = (v: number, min: number, max: number) => ({ '--fill': `${Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100)) || 0}%` }) as CSSProperties

export function Slider({ label, v, set, min, max, step, show: text }: { label: string; v: number; set: (v: number) => void; min: number; max: number; step: number; show: string }) {
  const id = useId()
  return (
    <div className="slider">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="range" min={min} max={max} step={step} style={trackFill(v, min, max)} value={Number.isFinite(v) ? v : min} onChange={(e) => set(Number(e.target.value))} aria-valuetext={text} />
      <output htmlFor={id} className="num">{text}</output>
    </div>
  )
}

export function Select<T extends string | number>({ label, v, set, options, hint }: { label: string; v: T; set: (v: T) => void; options: readonly (readonly [T, string])[]; hint?: string }) {
  const id = useId()
  return (
    <div className="field">
      <div className="field-top"><label htmlFor={id}>{label}</label></div>
      <select id={id} value={String(v)} onChange={(e) => set(options.find((o) => String(o[0]) === e.target.value)![0])}>
        {options.map(([k, t]) => <option key={k} value={String(k)}>{t}</option>)}
      </select>
      {hint && <div className="msg">{hint}</div>}
    </div>
  )
}

export function Segmented<T extends string | number | boolean>({ label, v, set, options, hideLabel }: { label: string; v: T; set: (v: T) => void; options: readonly (readonly [T, string])[]; hideLabel?: boolean }) {
  const id = useId()
  return (
    <div className="field" role="radiogroup" aria-labelledby={id}>
      <div className={hideLabel ? 'sr' : 'field-top'} id={id}>{label}</div>
      <div className="seg">
        {options.map(([k, t]) => (
          <label key={String(k)} className={v === k ? 'on' : ''}>
            <input type="radio" name={id} checked={v === k} onChange={() => set(k)} />{t}
          </label>
        ))}
      </div>
    </div>
  )
}

export const Frequency = ({ v, set }: { v: number; set: (v: number) => void }) => (
  <Segmented label="Coupons per year" v={v} set={set} options={[[1, '1'], [2, '2'], [4, '4'], [12, '12']]} />
)
export const ParToggle = ({ v, set }: { v: number; set: (v: number) => void }) => (
  <Segmented label="Quote price per" v={v} set={set} options={[[100, '$100 par'], [1000, '$1,000 par']]} />
)

export function Paste({ label, v, set, hint, rows = 5 }: { label: string; v: string; set: (v: string) => void; hint?: string; rows?: number }) {
  const id = useId()
  return (
    <div className="field">
      <div className="field-top"><label htmlFor={id}>{label}</label></div>
      <textarea id={id} className="num" rows={rows} value={v} spellCheck={false} onChange={(e) => set(e.target.value)} />
      {hint && <div className="msg">{hint}</div>}
    </div>
  )
}

export interface Col<R> { k: keyof R & string; label: string; unit?: string; options?: readonly (readonly [string, string])[] }
/** Editable rows of numbers. */
export function Rows<R extends object>({ rows, set, cols, blank, label, total, min = 1, max = 30 }: { rows: R[]; set: (r: R[]) => void; cols: Col<R>[]; blank: R; label: string; total?: ReactNode; min?: number; max?: number }) {
  const edit = (i: number, k: keyof R, v: unknown) => set(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)))
  return (
    <div className="field">
      <div className="field-top"><span className="lbl">{label}</span></div>
      <div className="scroll-x">
        <table className="edit">
          <thead><tr>{cols.map((c) => <th key={c.k}>{c.label}{c.unit ? ` (${c.unit})` : ''}</th>)}<th><span className="sr">Remove</span></th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {cols.map((c) => (
                  <td key={c.k}>
                    {c.options ? (
                      <select aria-label={`${c.label}, row ${i + 1}`} value={String(r[c.k])} onChange={(e) => edit(i, c.k, e.target.value)}>
                        {c.options.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
                      </select>
                    ) : <Cell label={`${c.label}, row ${i + 1}`} v={r[c.k] as number} set={(v) => edit(i, c.k, v)} />}
                  </td>
                ))}
                <td><button type="button" className="x" disabled={rows.length <= min} aria-label={`Remove row ${i + 1}`} onClick={() => set(rows.filter((_, j) => j !== i))}>×</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row-foot">
        <button type="button" className="btn small" disabled={rows.length >= max} onClick={() => set([...rows, blank])}>Add row</button>
        {total}
      </div>
    </div>
  )
}
function Cell({ v, set, label }: { v: number; set: (v: number) => void; label: string }) {
  const [text, setText] = useState(show(v))
  useEffect(() => { setText((t) => (t.trim() !== '' && Number(t) === v) || !Number.isFinite(v) ? t : show(v)) }, [v])
  return <input className="num" aria-label={label} aria-invalid={!Number.isFinite(v)} inputMode="text" autoComplete="off" value={text}
    onChange={(e) => { setText(e.target.value); const c = e.target.value.replace(/[,$%\s]/g, ''); set(c === '' ? NaN : Number(c)) }} />
}

/** Running total for probabilities and weights, in percent. */
export function Total({ values }: { values: number[] }) {
  const t = values.reduce((a, b) => a + b, 0)
  const good = Math.abs(t - 100) < 1e-4
  return <span className={`total num ${good ? '' : 'err'}`}>{Number.isFinite(t) ? `Total ${+t.toFixed(4)}%` : 'Fill in every row'}{good ? '' : ' (needs 100%)'}</span>
}
