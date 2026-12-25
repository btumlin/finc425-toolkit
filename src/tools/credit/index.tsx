import { An, an, num, pct, pctT, trim, usd, work } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { FormulaPage, type FSpec, type V } from '../../components/FormulaPage'
import { Num, Select } from '../../components/Inputs'
import { Table } from '../../components/Table'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'

const CDS: FSpec = {
  unknown: 'pd',
  vars: [
    { k: 's', label: 'CDS spread', sym: '\\text{spread}', kind: 'bp', def: 65, slider: [0, 1000, 5], hint: '100 basis points = 1%' },
    { k: 'rr', label: 'Recovery rate', sym: 'RR', kind: 'pct', def: 50, slider: [0, 95, 1], hint: 'The class default is 50%' },
    { k: 'pd', label: 'Default probability per year', sym: 'PD', kind: 'pct', def: 1.3 },
  ],
  others: [{ k: 'n', label: 'Bonds insured (notional)', sym: 'N', kind: 'usd', def: 10000000 }],
  forms: {
    pd: { tpl: '\\frac{@s}{1-@rr}', fn: (v) => f.cdsDefaultProb(v.s, v.rr) },
    s: { tpl: '@pd(1-@rr)', fn: (v) => f.cdsSpread(v.pd, v.rr) },
    rr: { tpl: '1-\\frac{@s}{@pd}', fn: (v) => f.cdsRecovery(v.s, v.pd) },
  },
  more: (v) => ({
    stats: [{ label: 'Yearly premium', value: usd(f.cdsPremium(v.n, v.s)) }],
    says: `The market is pricing about ${an(pct(v.pd, 2))} chance of default each year.`,
    chart: <Chart title="Implied default probability by recovery rate" x={{ label: 'Recovery rate', fmt: (x) => pct(x, 0) }} y={{ label: 'Implied default probability', fmt: (x) => pct(x, 1) }} series={[{ id: 'p', label: 'Default probability', noLabel: true, data: f.linspace(0, Math.max(0.8, v.rr), 80).filter((r) => v.s <= 1 - r).map((r) => [r, f.cdsDefaultProb(v.s, r)]) }]} points={[{ x: v.rr, y: v.pd, label: pct(v.pd, 2), pos: 'l' }]} />,
  }),
  examples: [{ label: 'Class example', state: { s: 65, rr: 50, n: 10000000 } }],
}

const near = (list: { v: number }[], x: number) => list.findIndex((r) => Math.abs(r.v * 100 - x) < 1e-9)
const Pickers = (set: (p: V) => void, s: Record<string, number | string>) => {
  const R = f.DEFAULT_RATES.map((r) => ({ v: r.pd })), Q = f.RECOVERY.map((r) => ({ v: r.rr }))
  return <div className="two">
    {s.solve !== 'pd' && <Select label="Fill from rating" v={near(R, s.pd as number)} set={(i) => i >= 0 && set({ pd: +(R[i].v * 100).toFixed(4) })} options={[[-1, 'Custom'], ...f.DEFAULT_RATES.map((r, i) => [i, r.rating] as const)]} />}
    {s.solve !== 'rr' && <Select label="Fill from seniority" v={near(Q, s.rr as number)} set={(i) => i >= 0 && set({ rr: +(Q[i].v * 100).toFixed(4) })} options={[[-1, 'Custom'], ...f.RECOVERY.map((r, i) => [i, r.seniority] as const)]} />}
  </div>
}
const risky = (unknown: 'rc' | 'pd'): FSpec => ({
  unknown,
  vars: [
    { k: 'rc', label: 'Corporate yield', sym: 'r_c', kind: 'pct', def: unknown === 'rc' ? 6.0889 : 10 }, { k: 'rf', label: 'Risk-free yield', sym: 'r_f', kind: 'pct', def: unknown === 'rc' ? 6 : 8 },
    { k: 'pd', label: 'Default probability', sym: '(1-P)', kind: 'pct', def: 0.23 }, { k: 'rr', label: 'Recovery rate', sym: 'RR', kind: 'pct', def: unknown === 'rc' ? 63.5 : 60 },
  ],
  top: Pickers,
  derived: (v) => ({ P: ['P', pctT(1 - v.pd)] }),
  forms: {
    rc: { tpl: '\\frac{1+@rf}{@P + (1-@P)\\,@rr} - 1', fn: (v) => f.riskAdjustedYield(v.rf, v.pd, v.rr) },
    pd: { tpl: '\\frac{1 - \\dfrac{1+@rf}{1+@rc}}{1-@rr}', fn: (v) => f.impliedDefault(v.rc, v.rf, v.rr) },
    rf: { tpl: '(1+@rc)\\left[@P + (1-@P)\\,@rr\\right] - 1', fn: (v) => f.impliedRiskFree(v.rc, v.pd, v.rr) },
    rr: { tpl: '1 - \\frac{1 - \\dfrac{1+@rf}{1+@rc}}{1-@P}', fn: (v) => f.impliedRecovery(v.rc, v.rf, v.pd) },
  },
  more: (v) => ({
    stats: [{ label: 'P (does not default)', value: pct(1 - v.pd) }, { label: 'Yield over risk-free', value: pct(v.rc - v.rf) }],
    says: unknown === 'rc' ? `Lenders need ${pct(v.rc, 2)} on the risky bond to expect the same ${pctT(v.rf, 2)} they could earn risk-free.` : `${An(pct(v.rc - v.rf, 2))} spread implies ${an(pct(v.pd, 2))} chance of default if ${pctT(v.rr, 0)} is recovered.`,
    steps: [work('Check it in the class equation', '1+r_f', '@P(1+@c) + (1-@P)(1+@c)\\,@R', { P: ['P', pctT(1 - v.pd)], c: ['r_c', pctT(v.rc)], R: ['RR', pctT(v.rr)] }, num(f.impliedRiskFree(v.rc, v.pd, v.rr) + 1), 'P is the probability of not defaulting. Recovery applies to the full promised amount, 1 + r_c.')],
    chart: unknown === 'rc'
      ? <Chart title="Required yield by default probability" x={{ label: 'Default probability', fmt: (x) => pct(x, 1) }} y={{ label: 'Required yield', fmt: (x) => pct(x, 1) }} series={[{ id: 'y', label: 'Required yield', noLabel: true, data: f.linspace(0, Math.min(1, Math.max(0.05, v.pd * 1.5)), 60).map((p) => [p, f.riskAdjustedYield(v.rf, p, v.rr)]) }]} points={[{ x: v.pd, y: v.rc, label: pct(v.rc, 2), pos: 'r' }]} hlines={[{ at: v.rf, label: 'Risk-free', right: true }]} />
      : <Chart title="Implied default probability by recovery rate" x={{ label: 'Recovery rate', fmt: (x) => pct(x, 0) }} y={{ label: 'Implied default probability', fmt: (x) => pct(x, 1) }} series={[{ id: 'p', label: 'Default probability', noLabel: true, data: f.linspace(0, Math.max(0.8, Math.min(0.95, v.rr)), 80).filter((r) => 1 - (1 + v.rf) / (1 + v.rc) <= 1 - r).map((r) => [r, f.impliedDefault(v.rc, v.rf, r)]) }]} points={[{ x: v.rr, y: v.pd, label: pct(v.pd, 2), pos: 'l' }]} />,
  }),
  examples: unknown === 'rc' ? [{ label: 'Class example', state: { rf: 6, pd: 0.23, rr: 63.5 } }] : [{ label: 'no recovery', state: { rc: 10, rf: 8, rr: 0 } }, { label: '60% recovery', state: { rc: 10, rf: 8, rr: 60 } }, { label: '46.67% recovery', state: { rc: 10, rf: 8, rr: 46.67 } }],
})
const YIELD = risky('rc'), IMPLIED = risky('pd')

const PAY: FSpec = {
  unknown: 'pay',
  vars: [{ k: 'n', label: 'Notional insured', sym: 'N', kind: 'usd', def: 10000000 }, { k: 'mv', label: 'Bond value after default (% of par)', sym: 'V', kind: 'pct', def: 40, slider: [0, 100, 1] }, { k: 'pay', label: 'CDS payout', sym: '\\text{Payout}', kind: 'usd', def: 6000000 }],
  others: [{ k: 's', label: 'CDS spread', sym: 's', kind: 'bp', def: 65 }],
  forms: { pay: { tpl: '(1-@mv)\\times @n', fn: (v) => f.cdsPayout(v.n, v.mv).payout }, n: { tpl: '\\frac{@pay}{1-@mv}', fn: (v) => f.cdsNotional(v.pay, v.mv) }, mv: { tpl: '1-\\frac{@pay}{@n}', fn: (v) => f.cdsValueAfter(v.pay, v.n) } },
  more: (v) => ({ stats: [{ label: 'Value lost', value: pct(1 - v.mv, 2) }, { label: 'Yearly premium', value: usd(f.cdsPremium(v.n, v.s)) }], says: `The seller pays ${usd(v.pay, 0)}, which covers the ${pct(1 - v.mv, 0)} of value the bonds lost.`,
    chart: <Chart title="CDS payout by value after default" x={{ label: 'Bond value after default', fmt: (x) => pct(x, 0) }} y={{ label: 'Payout', fmt: (x) => usd(x, 0) }} series={[{ id: 'p', label: 'Payout', noLabel: true, data: [0, 1].map((m) => [m, f.cdsPayout(v.n, m).payout]) }]} points={[{ x: v.mv, y: v.pay, label: usd(v.pay, 0) }]} /> }),
  examples: [{ label: 'Example', state: { n: 10000000, mv: 40, s: 65 } }],
}

const RA = { ebit: 500, interest: 125, ca: 800, cl: 400, debt: 1500, equity: 1000 }
function Ratios() {
  const [s, set] = useToolState(RA)
  const result = attempt<Result>(() => {
    const r = f.creditRatios({ ebit: s.ebit, interest: s.interest, currentAssets: s.ca, currentLiabilities: s.cl, debt: s.debt, equity: s.equity })
    return {
      stats: [{ label: 'Coverage (times interest earned)', value: `${num(r.coverage, 2)}×` }, { label: 'Current ratio', value: `${num(r.current, 2)}×` }, { label: 'Leverage (debt to equity)', value: `${num(r.debtToEquity, 2)}×` }, { label: 'Debt to total capital', value: pct(r.debtToAssets, 2) }],
      says: `Earnings cover interest ${num(r.coverage, 1)} times, and short-term assets ${r.current >= 1 ? 'cover' : 'do not cover'} short-term bills. Higher coverage and liquidity lower default risk, and higher leverage raises it.`,
      steps: [work('Coverage ratio', '\\text{Coverage}', '\\frac{@a}{@b}', { a: ['EBIT', usd(s.ebit)], b: ['\\text{Interest}', usd(s.interest)] }, num(r.coverage)), work('Current ratio', '\\text{Current}', '\\frac{@a}{@b}', { a: ['\\text{Current assets}', usd(s.ca)], b: ['\\text{Current liabilities}', usd(s.cl)] }, num(r.current)),
        work('Leverage ratio', '\\text{Debt to equity}', '\\frac{@a}{@b}', { a: ['\\text{Total debt}', usd(s.debt)], b: ['\\text{Equity}', usd(s.equity)] }, num(r.debtToEquity))],
    }
  })
  const N = (k: keyof typeof RA, label: string) => <Num label={label} v={s[k]} set={(v) => set({ [k]: v })} unit="$" />
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'Example', state: RA }]} given={[['EBIT', usd(s.ebit)], ['Interest', usd(s.interest)], ['Current assets', usd(s.ca)], ['Current liabilities', usd(s.cl)], ['Debt', usd(s.debt)], ['Equity', usd(s.equity)]]}
    inputs={<>{N('ebit', 'EBIT')}{N('interest', 'Interest expense')}{N('ca', 'Current assets')}{N('cl', 'Current liabilities')}{N('debt', 'Total debt')}{N('equity', 'Shareholder equity')}</>} />
}

function Tables() {
  const [s, set] = useToolState({ rf: 6, i: 3, j: 0 })
  const result = attempt<Result>(() => {
    const R = f.DEFAULT_RATES[s.i] ?? f.DEFAULT_RATES[3], Q = f.RECOVERY[s.j] ?? f.RECOVERY[0], rf = s.rf / 100
    const y = f.riskAdjustedYield(rf, R.pd, Q.rr)
    return {
      stats: [{ label: `${R.rating}, ${Q.seniority.toLowerCase()}: required yield`, value: pct(y) }, { label: 'Default probability', value: pct(R.pd, 2) }, { label: 'Recovery', value: pct(Q.rr, 1) }],
      says: `One-year zero-coupon debt rated ${R.rating} should yield about ${pct(y - rf, 2)} over the risk-free rate just to cover expected losses.`,
      extra: <><Table title={`Required one-year yield at ${an(trim(s.rf))}% risk-free rate`} head={['Rating', 'Default probability', ...f.RECOVERY.map((q) => `${q.seniority} (${pct(q.rr, 1)})`)]} rows={f.DEFAULT_RATES.map((r) => ({ hot: r === R, cells: [r.rating, pct(r.pd, 2), ...f.RECOVERY.map((q) => pct(f.riskAdjustedYield(rf, r.pd, q.rr), 2))] }))} note="Default probabilities and recovery rates are the class tables. The yields built from them use hidden-slide material." /></>,
      steps: [work('Required yield', 'r_c', '\\frac{1+@f}{@P+(1-@P)\\,@R}-1', { f: ['r_f', pctT(rf)], P: ['P', pctT(1 - R.pd)], R: ['RR', pctT(Q.rr)] }, pct(y))],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'Class example', state: { rf: 6, i: 3, j: 0 } }]} given={[['Risk-free', `${trim(s.rf)}%`], ['Rating', f.DEFAULT_RATES[s.i]?.rating ?? ''], ['Seniority', f.RECOVERY[s.j]?.seniority ?? '']]}
    inputs={<><Num label="Risk-free yield" v={s.rf} set={(rf) => set({ rf })} unit="%" /><Select label="Rating" v={s.i} set={(i) => set({ i })} options={f.DEFAULT_RATES.map((r, i) => [i, `${r.rating} (${pct(r.pd, 2)})`] as const)} /><Select label="Seniority" v={s.j} set={(j) => set({ j })} options={f.RECOVERY.map((r, i) => [i, `${r.seniority} (${pct(r.rr, 1)})`] as const)} /></>} />
}
export default ({ view }: { view: string }) => {
  switch (view) {
    case 'yield': return <FormulaPage spec={YIELD} />
    case 'implied': return <FormulaPage spec={IMPLIED} />
    case 'payout': return <FormulaPage spec={PAY} />
    case 'ratios': return <Ratios />
    case 'tables': return <Tables />
    default: return <FormulaPage spec={CDS} />
  }
}
