import { createContext, type ReactNode, useContext, useEffect, useRef, useState, memo, useDeferredValue } from 'react'
import { type Step, trim } from '../app/format'
import { findTool } from '../app/registry'
import { type Attempt, pathOf, RouteCtx, toQuery } from '../app/state'
import { PresentCtx } from './Chart'
import { Tex } from './Tex'

export interface Stat { label: string; value: string; tone?: 'gain' | 'loss'; note?: string }
export interface Keys { title?: string; n: number; iy: number; pv: number; pmt: number; fv: number; solve: 'N' | 'I/Y' | 'PV' | 'PMT' | 'FV'; then?: string }
export interface Result {
  stats: Stat[]
  chart?: ReactNode
  /** Sliders that belong with the chart, also shown when presenting. */
  controls?: ReactNode
  says?: string
  steps: Step[]
  keys?: Keys[]
  extra?: ReactNode
}
/** True inside the calculator drawer, where there is no room for a full page. */
export const CompactCtx = createContext(false)

interface Props<S> {
  state: S
  set: (p: Partial<S>) => void
  examples: { label: string; state: Partial<S> }[]
  inputs: ReactNode
  /** Known values, shown at the top of the projector view. */
  given: [string, string][]
  result: Attempt<Result>
}

export function ToolPage<S extends object>({ state, set, examples, inputs, given, result }: Props<S>) {
  const route = useContext(RouteCtx)
  const def = findTool(route.tool)!
  const view = def.views?.find((v) => v.id === route.view) ?? def.views?.[0]
  const [present, setPresent] = useState(false)
  const [copied, setCopied] = useState('')
  const link = async () => {
    const url = `${location.origin}${location.pathname}${pathOf(route)}?${toQuery(state)}`
    try { await navigator.clipboard.writeText(url); setCopied('Link copied') } catch { window.prompt('Copy this link', url) }
    setTimeout(() => setCopied(''), 2000)
  }
  const hidden = def.hidden || view?.hidden
  if (useContext(CompactCtx)) return (
    <div className="compact">
      <form className="inputs" onSubmit={(e) => e.preventDefault()} aria-label="Inputs">{inputs}</form>
      <section className="results" aria-label="Results">{result.ok ? <>
        <Stats stats={result.v.stats} />{result.v.says && <p className="muted">{result.v.says}</p>}{result.v.extra}
        {result.v.steps.length > 0 && <details className="data"><summary>Show work</summary><ol className="steps">{result.v.steps.map((s, i) => <StepView key={i} s={s} n={i + 1} />)}</ol></details>}
      </> : <div className="problem" role="alert"><p>{result.error}</p></div>}</section>
    </div>
  )
  return (
    <div className="tool">
      <header className="tool-head">
        <div>
          <h1>{def.title}</h1>
          <div className="tags"><span className="code num">{def.code}</span><span>{def.module}</span>{hidden && <span className="tag">Hidden in slides</span>}</div>
        </div>
        <div className="actions">
          {examples.map((e) => <button key={e.label} type="button" className="btn" onClick={() => set(e.state)}>{examples.length === 1 ? 'Load class example' : `Load ${e.label}`}</button>)}
          <button type="button" className="btn" onClick={link}>{copied || 'Copy link'}</button>
          <button type="button" className="btn primary" disabled={!result.ok} onClick={() => setPresent(true)}>Present</button>
          <span className="sr" role="status">{copied}</span>
        </div>
      </header>
      {def.views && (
        <nav className="tabs" aria-label={`${def.title} sections`}>
          {def.views.map((v) => <a key={v.id} href={pathOf({ tool: def.id, view: v.id })} aria-current={v === view ? 'page' : undefined}>{v.label}</a>)}
        </nav>
      )}
      <div className="split">
        <form className="inputs" onSubmit={(e) => e.preventDefault()} aria-label="Inputs">{inputs}</form>
        <section className="results" aria-label="Results">
          {result.ok ? <ResultView r={result.v} /> : <div className="problem" role="alert"><strong>Can’t calculate yet</strong><p>{result.error}</p></div>}
        </section>
      </div>
      {present && result.ok && <Present title={view && def.views!.length > 1 ? `${def.title}: ${view.label}` : def.title} given={given} r={result.v} close={() => setPresent(false)} />}
    </div>
  )
}

/** Typeset formulas are slow to draw, so they follow the chart instead of holding up a drag. */
const Work = memo(function Work({ r }: { r: Result }) {
  return (
    <>
      {r.extra}
      {r.steps.length > 0 && <div className="panel"><h2>Show work</h2><ol className="steps">{r.steps.map((s, i) => <StepView key={i} s={s} n={i + 1} />)}</ol></div>}
      {r.keys?.map((k, i) => <KeysView key={i} k={k} />)}
    </>
  )
})
function ResultView({ r }: { r: Result }) {
  const later = useDeferredValue(r)
  return (
    <>
      <Stats stats={r.stats} />
      {r.says && <p className="says">{r.says}</p>}
      {r.chart && <div className="panel chart-panel">{r.chart}{r.controls && <div className="controls">{r.controls}</div>}</div>}
      <Work r={later} />
    </>
  )
}

export const Stats = ({ stats }: { stats: Stat[] }) => (
  <dl className="stats" aria-live="polite">
    {stats.map((s, i) => (
      <div key={s.label} className={i === 0 ? 'main' : ''}>
        <dt>{s.label}</dt><dd className={`num ${s.tone ?? ''}`}>{s.value}</dd>{s.note && <span className="stat-note">{s.note}</span>}
      </div>
    ))}
  </dl>
)

export const StepView = ({ s, n }: { s: Step; n: number }) => (
  <li className="step"><h3><span className="num">{n}</span>{s.title}</h3><div className="scroll-x">{s.tex.map((t, i) => <Tex key={i} block>{t}</Tex>)}</div>{s.note && <p>{s.note}</p>}</li>
)

function KeysView({ k }: { k: Keys }) {
  const all = [['N', k.n], ['I/Y', k.iy], ['PV', k.pv], ['PMT', k.pmt], ['FV', k.fv]] as const
  const ans = all.find((a) => a[0] === k.solve)!
  return (
    <div className="panel">
      <h2>Calculator keys{k.title ? `: ${k.title}` : ''}</h2>
      <p className="muted">Set P/Y = 1 and END mode. I/Y is the rate per period.</p>
      <div className="keys">
        {all.filter((a) => a[0] !== k.solve).map(([n, v]) => <span key={n} className="pair"><span className="num">{trim(v, 6)}</span><kbd>{n}</kbd></span>)}
        <span className="pair"><kbd>CPT</kbd><kbd className="hot">{k.solve}</kbd><span className="num strong">= {trim(ans[1], 4)}</span></span>
      </div>
      {k.then && <p>{k.then}</p>}
    </div>
  )
}

function Present({ title, given, r, close }: { title: string; given: [string, string][]; r: Result; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const [n, setN] = useState(0)
  const total = r.steps.length + 1
  const end = useRef<HTMLDivElement>(null)
  const go = (d: number) => setN((v) => Math.max(0, Math.min(total, v + d)))
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    next.current?.focus()
    document.documentElement.requestFullscreen?.().catch(() => {})
    return () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}) }
  }, [])
  useEffect(() => { if (n) end.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, [n])
  return (
    <PresentCtx.Provider value={true}>
      <dialog ref={ref} className="present" aria-label={`Presenting ${title}`} onClose={close}
        onKeyDown={(e) => {
          const el = e.target as HTMLElement
          if (el.matches('input, select, textarea')) return
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && el.tagName !== 'BUTTON')) { e.preventDefault(); go(1) }
          if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); go(-1) }
        }}>
        <header><h1>{title}</h1><button type="button" className="btn" onClick={close}>Exit</button></header>
        <div className="given">{given.map(([k, v]) => <div key={k}><span>{k}</span><b className="num">{v}</b></div>)}</div>
        <div className={r.chart ? 'stage' : 'stage solo'}>
          {r.chart && <div>{r.chart}{r.controls && <div className="controls">{r.controls}</div>}</div>}
          <div className="reveal" aria-live="polite" onClick={(e) => !(e.target as HTMLElement).closest('button,a') && go(1)}>
            {n === 0 && <p className="muted">Steps are hidden. Click, press Space, or use the arrow keys to reveal them.</p>}
            <ol className="steps">{r.steps.slice(0, n).map((s, i) => <StepView key={i} s={s} n={i + 1} />)}</ol>
            {n === total && <><Stats stats={r.stats} />{r.says && <p className="says">{r.says}</p>}</>}
            <div ref={end} />
          </div>
        </div>
        <footer>
          <button type="button" className="btn" disabled={n === 0} onClick={() => go(-1)}>Back</button>
          <span className="num">{Math.min(n, r.steps.length)} / {r.steps.length} steps</span>
          <button ref={next} type="button" className="btn primary" disabled={n === total} onClick={() => go(1)}>{n < r.steps.length ? 'Reveal next step' : 'Show answer'}</button>
        </footer>
      </dialog>
    </PresentCtx.Provider>
  )
}
