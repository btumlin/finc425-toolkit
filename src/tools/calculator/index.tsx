import { useState } from 'react'
import { num, pct, type Step, tex, trim, usd } from '../../app/format'
import { attempt, usePersisted, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { FormulaPage, type FSpec } from '../../components/FormulaPage'
import { Num, Rows, Segmented } from '../../components/Inputs'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'
import { longSum } from '../bondParts'
import { Averages } from '../hpr/Averages'

const KEYS = [['n', 'N'], ['iy', 'I/Y'], ['pv', 'PV'], ['pmt', 'PMT'], ['fv', 'FV']] as const
const TVM = { solve: 'pv' as string, n: 10, iy: 9, pv: -88.1309, pmt: 3, fv: 100, py: 2, cy: 2, begin: false }

function tvmSteps(t: f.Tvm, k: f.TvmKey): Step[] {
  const i = f.periodicRate(t.iy, t.py, t.cy)
  const a = f.annuity(i, t.n)
  const I = num(i, 6), due = t.begin ? `(1+${I})` : '', dueS = t.begin ? '(1+i)' : ''
  const p = (x: number) => { const s = tex(trim(x, 4)); return s.startsWith('-') ? `(${s})` : s }
  const out: Step[] = []
  if (k !== 'iy') out.push({ title: 'Find the rate per payment period', tex: t.py === t.cy ? [`i = \\frac{I/Y}{P/Y} = \\frac{${tex(trim(t.iy * 100))}\\%}{${t.py}} = \\mathbf{${tex(pct(i))}}`] : [`i = \\left(1+\\frac{I/Y}{C/Y}\\right)^{C/P} - 1 = \\left(1+\\frac{${trim(t.iy, 6)}}{${t.cy}}\\right)^{${t.cy}/${t.py}} - 1 = \\mathbf{${tex(pct(i))}}`] })
  const eq = `PV + PMT${dueS}\\frac{1-(1+i)^{-N}}{i} + \\frac{FV}{(1+i)^N} = 0`
  out.push({ title: 'Set today’s value of every cash flow to zero', tex: [eq, ...(k === 'iy' || k === 'n' ? [] : [`\\frac{1-(1+${I})^{-${trim(t.n)}}}{${I}} = ${num(a)}`])], note: t.begin ? 'BEGIN mode: each payment arrives one period earlier, so payments earn one extra period.' : undefined })
  const solve: Record<f.TvmKey, string[]> = {
    pv: [`PV = -\\left[${p(t.pmt)}${due}\\times ${num(a)} + \\frac{${p(t.fv)}}{(1+${I})^{${trim(t.n)}}}\\right]`],
    fv: [`FV = -\\left[${p(t.pv)} + ${p(t.pmt)}${due}\\times ${num(a)}\\right](1+${I})^{${trim(t.n)}}`],
    pmt: [`PMT = -\\frac{${p(t.pv)} + ${p(t.fv)}/(1+${I})^{${trim(t.n)}}}{${num(a)}${due}}`],
    n: i === 0 ? [`N = -\\frac{PV+FV}{PMT}`] : [`N = \\frac{\\ln\\left(\\frac{PMT${dueS}/i - FV}{PMT${dueS}/i + PV}\\right)}{\\ln(1+i)}`],
    iy: [`${p(t.pv)} + ${p(t.pmt)}${dueS}\\frac{1-(1+i)^{-${trim(t.n)}}}{i} + \\frac{${p(t.fv)}}{(1+i)^{${trim(t.n)}}} = 0`],
  }
  const name = KEYS.find((x) => x[0] === k)![1]
  out.push({ title: `Solve for ${name}`, tex: [...solve[k], `${name} = \\mathbf{${tex(k === 'iy' ? pct(t.iy) : num(t[k]))}}`], note: k === 'iy' ? 'There is no algebra shortcut for the rate. The calculator searches for the i that makes this true.' : undefined })
  return out
}

function Tvm() {
  const [s, set] = useToolState(TVM)
  const k = (KEYS.some((x) => x[0] === s.solve) ? s.solve : 'pv') as f.TvmKey
  const given: f.Tvm = { ...s, iy: s.iy / 100 }
  const r = attempt(() => { const x = f.solveTvm(given, k); return { x, t: { ...given, [k]: x } as f.Tvm } })
  const shown = r.ok ? (k === 'iy' ? num(r.v.x * 100) : num(r.v.x)) : undefined
  const result = attempt<Result>(() => {
    if (!r.ok) throw new f.FinError(r.error)
    const { t } = r.v
    const steps = tvmSteps(t, k)
    const name = KEYS.find((x) => x[0] === k)![1]
    const says = k === 'n' ? `It takes ${trim(t.n, 2)} periods, or ${trim(t.n / t.py, 2)} years.` : k === 'iy' ? `The cash flows balance at ${pct(t.iy)} a year, quoted as a nominal rate.` : t[k] < 0 ? `${name} is negative because you pay it.` : `${name} is positive because you receive it.`
    return { stats: [{ label: name, value: k === 'iy' ? pct(t.iy) : num(t[k]) }], steps, says }
  })
  return (
    <ToolPage state={s} set={set} examples={[{ label: 'Class example', state: TVM }]} result={r.ok ? result : r}
      given={KEYS.filter((x) => x[0] !== k).map(([key, l]) => [l, key === 'iy' ? `${trim(s.iy)}%` : trim(s[key])])}
      inputs={<>
        {KEYS.map(([key, l]) => (
          <Num key={key} label={l} v={s[key]} set={(x) => set({ [key]: x })} unit={key === 'iy' ? '%' : undefined} solving={k === key} solved={shown}
            hint={key === 'iy' ? 'Annual rate' : key === 'n' ? 'Total payments, not years' : undefined}
            onSolve={() => key !== k && set({ solve: key, ...(r.ok ? { [k]: +(k === 'iy' ? r.v.x * 100 : r.v.x).toPrecision(8) } : {}) })} />
        ))}
        <div className="two"><Num label="P/Y" v={s.py} set={(py) => set({ py })} min={1} /><Num label="C/Y" v={s.cy} set={(cy) => set({ cy })} min={1} /></div>
        <Segmented label="Payments arrive" v={s.begin} set={(begin) => set({ begin })} options={[[false, 'END'], [true, 'BEGIN']]} />
        <p className="msg">Money you pay is negative. Money you receive is positive.</p>
      </>} />
  )
}

const CF = { rate: 10, rows: [{ cf: -1000, n: 1 }, { cf: 300, n: 3 }, { cf: 500, n: 1 }] }
function CashFlows() {
  const [s, set] = useToolState(CF)
  const result = attempt<Result>(() => {
    s.rows.forEach((r) => f.need(Number.isInteger(r.n) && r.n >= 1 && r.n <= 200, 'Each frequency must be a whole number from 1 to 200.'))
    const flows = s.rows.flatMap((r) => Array<number>(r.n).fill(r.cf))
    f.need(flows.length <= 400, 'Use 400 cash flows or fewer.')
    const v = f.npv(s.rate / 100, flows)
    const irr = attempt(() => f.irrs(flows))
    const pvs = f.presentValues(s.rate / 100, flows)
    const p = (x: number) => { const y = tex(trim(x)); return y.startsWith('-') ? `(${y})` : y }
    return {
      stats: [{ label: 'NPV', value: usd(v) }, { label: irr.ok && irr.v.length > 1 ? 'IRRs (more than one)' : 'IRR', value: irr.ok ? irr.v.map((x) => pct(x)).join(', ') : 'None', note: irr.ok ? undefined : irr.error }],
      says: `At ${trim(s.rate)}%, ${v >= 0 ? `taking this adds ${usd(v)} of value today` : `taking this loses ${usd(-v)} of value today`}.${irr.ok && irr.v.length > 1 ? ' The cash flows change sign more than once, so IRR is not reliable here. Use NPV.' : ''}`,
      chart: <Chart title="Present value of each cash flow" x={{ label: 'Period', fmt: (x) => trim(x, 0), ticks: flows.length <= 14 ? flows.map((_, i) => i) : undefined }} y={{ label: 'Present value', fmt: (x) => usd(x, 0) }} legend={[{ label: 'Received', color: 's2' }, { label: 'Paid', color: 's1' }]} bars={pvs.map((y, x) => ({ x, y, w: 0.7, color: y >= 0 ? 's2' : 's1' }))} />,
      steps: [
        { title: 'Discount every cash flow and add', tex: ['NPV = \\sum_t \\frac{CF_t}{(1+r)^t}', `= ${longSum(flows.map((c, t) => (t ? `\\frac{${p(c)}}{(1+${trim(s.rate / 100, 6)})^{${t}}}` : p(c))))}`, `= \\mathbf{${tex(usd(v))}}`] },
        { title: 'IRR is the rate that makes NPV zero', tex: ['0 = \\sum_t \\frac{CF_t}{(1+IRR)^t}', `IRR = \\mathbf{${irr.ok ? tex(irr.v.map((x) => pct(x)).join(', ')) : '\\text{none}'}}`] },
      ],
      extra: <p className="muted">Calculator: press CF, enter CF0 as the first amount, then each amount and its frequency. Press NPV, enter I = {trim(s.rate)}, then CPT. Press IRR, then CPT.</p>,
    }
  })
  return <ToolPage state={s} set={set} examples={[{ label: 'Example', state: CF }]} given={[['Rate', `${trim(s.rate)}%`], ['Cash flows', s.rows.map((r) => `${trim(r.cf)}${r.n > 1 ? ` ×${r.n}` : ''}`).join(', ')]]} result={result}
    inputs={<><Num label="Discount rate per period" v={s.rate} set={(rate) => set({ rate })} unit="%" slider={[0, 30, 0.5]} />
      <Rows label="Cash flows, starting today" rows={s.rows} set={(rows) => set({ rows })} blank={{ cf: 0, n: 1 }} cols={[{ k: 'cf', label: 'Amount' }, { k: 'n', label: 'Times' }]} /></>} />
}

const RATES: FSpec = {
  unknown: 'ear',
  vars: [
    { k: 'apr', label: 'APR (quoted)', sym: 'APR', kind: 'pct', def: 2.99, slider: [0, 30, 0.01] },
    { k: 'ear', label: 'EAR (compounded)', sym: 'EAR', kind: 'pct', def: 3.0313 },
  ],
  others: [{ k: 'm', label: 'Compounding periods per year', sym: 'm', kind: 'num', def: 12, hint: '1 annual, 2 semiannual, 4 quarterly, 12 monthly, 365 daily' }],
  forms: {
    ear: { tpl: '\\left(1+\\frac{@apr}{@m}\\right)^{@m} - 1', fn: (v) => f.ear(v.apr, v.m) },
    apr: { tpl: '@m\\left[(1+@ear)^{1/@m} - 1\\right]', fn: (v) => f.apr(v.ear, v.m) },
  },
  more: (v) => ({
    stats: [{ label: 'Rate each period', value: pct(v.apr / v.m) }],
    says: `A quoted ${pct(v.apr, 2)} compounded ${trim(v.m)} times a year really earns ${pct(v.ear, 2)}.`,
    chart: <Chart title="Effective rate as compounding gets more frequent" x={{ label: 'Periods per year', ticks: [1, 2, 4, 12].filter((x) => x <= Math.max(12, v.m)) }} y={{ label: 'EAR', fmt: (x) => pct(x, 2) }} series={[{ id: 'e', label: 'EAR', data: f.linspace(1, Math.max(12, v.m), 60).map((m) => [m, f.ear(v.apr, m)]) }]} points={[{ x: v.m, y: v.ear, label: pct(v.ear, 2), pos: 'b' }]} />,
  }),
  examples: [{ label: 'Class example', state: { apr: 2.99, m: 12 } }],
}

const PAD = ['(', ')', '^', '√(', '⌫', '7', '8', '9', '÷', 'ln(', '4', '5', '6', '×', 'exp(', '1', '2', '3', '−', 'Ans', '0', '.', '%', '+', '=']
function Keypad() {
  const [s, set] = useToolState({ expr: '1.03 × 1.05 × 1.01 × 1.09 − 1' })
  const [hist, setHist] = usePersisted<{ e: string; v: number }[]>('history', [])
  const [msg, setMsg] = useState('')
  const last = hist[0]?.v ?? 0
  const live = attempt(() => f.evaluate(s.expr, last))
  const enter = () => {
    if (!live.ok) { setMsg(live.error); return }
    setMsg(''); setHist([{ e: s.expr, v: live.v }, ...hist].slice(0, 50)); set({ expr: String(+live.v.toPrecision(12)) })
  }
  const press = (k: string) => {
    setMsg('')
    if (k === '=') enter()
    else if (k === '⌫') set({ expr: s.expr.replace(/(Ans|√\(|ln\(|exp\(|.)$/, '') })
    else set({ expr: s.expr + k })
  }
  return <ToolPage state={s} set={set} examples={[{ label: 'Example', state: { expr: '1.03 × 1.05 × 1.01 × 1.09 − 1' } }]} given={[['Expression', s.expr]]}
    result={{ ok: true, v: { stats: [{ label: 'Result', value: live.ok ? trim(live.v, 8) : '—', note: msg || undefined }], steps: [], extra: (
      <div className="panel"><h2>History</h2>{hist.length ? <><ul className="hist">{hist.map((h, i) => <li key={i}><button type="button" onClick={() => set({ expr: s.expr && /[-+×÷−^(*/]\s*$/.test(s.expr) ? s.expr + String(+h.v.toPrecision(12)) : String(+h.v.toPrecision(12)) })}><span className="muted num">{h.e}</span><span className="num">{trim(h.v, 6)}</span></button></li>)}</ul><button type="button" className="btn small" onClick={() => setHist([])}>Clear history</button></> : <p className="muted">Press = to save a result here. Click a saved result to use it again.</p>}</div>
    ) } }}
    inputs={<><div className="field"><div className="field-top"><label htmlFor="expr">Expression</label><button type="button" className="solve" onClick={() => set({ expr: '' })}>Clear</button></div><div className="control"><input id="expr" className="num" autoComplete="off" value={s.expr} onChange={(e) => { set({ expr: e.target.value }); setMsg('') }} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), enter())} /></div></div>
      <div className="pad">{PAD.map((k) => <button key={k} type="button" className={k === '=' ? 'eq' : ''} aria-label={k === '⌫' ? 'Delete' : undefined} onClick={() => press(k)}>{k}</button>)}</div></>} />
}

export const PARTS: { id: string; label: string; C: () => React.ReactNode }[] = [
  { id: '', label: 'TVM', C: Tvm }, { id: 'cashflow', label: 'Cash flows', C: CashFlows }, { id: 'rates', label: 'APR and EAR', C: () => <FormulaPage spec={RATES} /> },
  { id: 'compound', label: 'Compound returns', C: Averages }, { id: 'keypad', label: 'Keypad', C: Keypad },
]
export default function CalculatorPage({ view }: { view: string }) {
  const P = PARTS.find((p) => p.id === view) ?? PARTS[0]
  return <P.C />
}
