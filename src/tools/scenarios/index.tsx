import { num, pct, pctT, trim, tex } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { type Bar, Chart } from '../../components/Chart'
import { Rows, Segmented, Total } from '../../components/Inputs'
import { Table } from '../../components/Table'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'

type R = { p: number; r: number }
const DEF = { two: true, a: [{ p: 50, r: 3 }, { p: 20, r: 25 }, { p: 20, r: -1 }, { p: 10, r: -40 }] as R[], b: [{ p: 20, r: -5 }, { p: 20, r: -1 }, { p: 40, r: 4 }, { p: 20, r: 9.5 }] as R[] }
const calc = (x: R[]) => f.scenario(x.map((q) => q.p / 100), x.map((q) => q.r / 100))
const T = (x: number, dp = 4) => { const s = tex(pctT(x, dp)); return s.startsWith('-') ? `(${s})` : s }

export default function Scenarios() {
  const [s, set] = useToolState(DEF)
  const result = attempt<Result>(() => {
    const a = calc(s.a), b = s.two ? calc(s.b) : null
    const all = [...a.rows, ...(b?.rows ?? [])].map((x) => x.r), span = Math.max(...all) - Math.min(...all) || 0.1, w = span * 0.028
    const bars = (d: typeof a, c: 's1' | 's2', off: number, g: string): Bar[] => d.rows.map((x) => ({ x: x.r + off, y: x.p, w, color: c, label: pct(x.p, 0), group: g }))
    const table = (d: typeof a, t: string) => <Table title={t} head={['Probability', 'Return', 'p × r', 'r − E(r)', 'p × (r − E(r))²']} rows={d.rows.map((x) => ({ cells: [pct(x.p, 2), pct(x.r, 2), pct(x.pr, 3), pct(x.dev, 2), num(x.sq, 6)] }))} foot={['Sum', '', pct(d.mean, 3), '', num(d.variance, 6)]} />
    const work3 = (d: typeof a, n: string) => [
      { title: `Expected return${n}`, tex: ['E(r) = \\sum p(s)\\,r(s)', `= ${d.rows.map((x) => `${trim(x.p)}${T(x.r).startsWith('(') ? '' : '\\times '}${T(x.r)}`).join(' + ')}`, `= \\mathbf{${tex(pct(d.mean))}}`] },
      { title: `Variance${n}`, tex: ['\\sigma^2 = \\sum p(s)\\,[r(s)-E(r)]^2', `= ${d.rows.map((x) => `${trim(x.p)}(${tex(pctT(x.dev))})^2`).join(' + ')}`, `= \\mathbf{${num(d.variance, 6)}}`] },
      { title: `Standard deviation${n}`, tex: ['\\sigma = \\sqrt{\\sigma^2}', `= \\sqrt{${num(d.variance, 6)}} = \\mathbf{${tex(pct(d.sd))}}`] },
    ]
    return {
      stats: b ? [{ label: 'Expected return, A', value: pct(a.mean, 2) }, { label: 'Standard deviation, A', value: pct(a.sd, 2) }, { label: 'Expected return, B', value: pct(b.mean, 2) }, { label: 'Standard deviation, B', value: pct(b.sd, 2) }] : [{ label: 'Expected return', value: pct(a.mean) }, { label: 'Standard deviation', value: pct(a.sd) }, { label: 'Variance', value: num(a.variance, 6) }],
      says: b ? (Math.abs(a.mean - b.mean) < 5e-5 ? `Both expect ${pct(a.mean, 2)}, but ${a.sd > b.sd ? 'A' : 'B'} is ${num(Math.max(a.sd, b.sd) / Math.min(a.sd, b.sd), 1)} times as risky. A risk-averse investor picks ${a.sd > b.sd ? 'B' : 'A'}.` : `${a.mean > b.mean ? 'A' : 'B'} expects more, and ${a.sd > b.sd ? 'A' : 'B'} carries more risk.`) : `On average the investment returns ${pct(a.mean, 2)}, give or take ${pct(a.sd, 2)}.`,
      chart: <Chart title="Probability of each return" x={{ label: 'Return', fmt: (v) => pct(v, 0) }} y={{ label: 'Probability', fmt: (v) => pct(v, 0), domain: [0, Math.max(...a.rows.map((r) => r.p), ...(b?.rows.map((r) => r.p) ?? [])) * 1.18] }} legend={b ? [{ label: `A: SD ${pct(a.sd, 1)}`, color: 's1' }, { label: `B: SD ${pct(b.sd, 1)}`, color: 's2' }] : undefined}
        bars={[...bars(a, 's1', b ? -w / 2 : 0, 'A'), ...(b ? bars(b, 's2', w / 2, 'B') : [])]} vlines={b && Math.abs(a.mean - b.mean) > 1e-6 ? [{ at: a.mean, label: `E(r) A ${pct(a.mean, 1)}`, color: 's1' }, { at: b.mean, label: `E(r) B ${pct(b.mean, 1)}`, color: 's2' }] : [{ at: a.mean, label: `E(r) ${pct(a.mean, 1)}` }]} />,
      extra: <>{table(a, b ? 'Distribution A' : 'Working table')}{b && table(b, 'Distribution B')}</>,
      steps: [...work3(a, b ? ' of A' : ''), ...(b ? work3(b, ' of B') : [])],
    }
  })
  const E = (k: 'a' | 'b', l: string) => <Rows label={l} rows={s[k]} set={(x) => set({ [k]: x })} blank={{ p: 0, r: 0 }} cols={[{ k: 'p', label: 'Probability', unit: '%' }, { k: 'r', label: 'Return', unit: '%' }]} total={<Total values={s[k].map((x) => x.p)} />} />
  const g = (x: R[]) => x.map((q) => `${trim(q.p)}%: ${trim(q.r)}%`).join(', ')
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'Class example', state: DEF }]} given={[[s.two ? 'A' : 'Outcomes', g(s.a)], ...(s.two ? [['B', g(s.b)] as [string, string]] : [])]}
    inputs={<><Segmented label="Show" v={s.two} set={(two) => set({ two })} options={[[false, 'One distribution'], [true, 'Compare two']]} />{E('a', s.two ? 'Distribution A' : 'Outcomes')}{s.two && E('b', 'Distribution B')}</>} />
}
