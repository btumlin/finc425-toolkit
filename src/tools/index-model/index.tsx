import { num, parseNumbers, pct, trim, work } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { FormulaPage, type FSpec } from '../../components/FormulaPage'
import { Num, Paste } from '../../components/Inputs'
import { Table } from '../../components/Table'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'

const DEF = { m: '2.1\n-1.4\n3.2\n0.8\n-2.6\n1.9\n4.1\n-0.7\n2.4\n-3.1\n1.2\n2.8', s: '3.4\n-1.1\n4.9\n0.2\n-4.8\n3.6\n5.2\n-2.3\n4.4\n-4.1\n0.9\n5.1', rf: 0.2 }
function Regression() {
  const [s, set] = useToolState(DEF)
  const pm = parseNumbers(s.m), ps = parseNumbers(s.s)
  const result = attempt<Result>(() => {
    const bad = [...pm.bad, ...ps.bad]
    f.need(!bad.length, `“${bad[0]}” is not a number.`)
    const r = f.regress(ps.values.map((v) => v / 100), pm.values.map((v) => v / 100), s.rf / 100)
    const lo = Math.min(...r.x) - 0.005, hi = Math.max(...r.x) + 0.005, V6 = (x: number) => num(x, 6)
    return {
      stats: [{ label: 'Beta', value: num(r.beta) }, { label: 'Alpha per period', value: pct(r.alpha), tone: r.alpha < 0 ? 'loss' : 'gain' }, { label: 'R squared', value: pct(r.r2, 2) }, { label: 'Systematic variance', value: V6(r.systematic) }, { label: 'Firm-specific variance', value: V6(r.firm) }],
      says: `When the market moves 1%, the stock moves about ${num(r.beta, 2)}%. The market explains ${pct(r.r2, 0)} of its variance, and the other ${pct(1 - r.r2, 0)} can be diversified away.`,
      chart: <Chart title="Security characteristic line" x={{ label: 'Market excess return', fmt: (v) => pct(v, 0), domain: [lo, hi] }} y={{ label: 'Stock excess return', fmt: (v) => pct(v, 0) }} dots={r.x.map((x, i) => [x, r.y[i]])} series={[{ id: 'l', label: `Slope = ${num(r.beta, 2)}`, data: [lo, hi].map((x) => [x, r.fitted(x)]) }]} points={lo < 0 && hi > 0 ? [{ x: 0, y: r.alpha, label: `Alpha ${pct(r.alpha, 2)}`, pos: 'r' }] : []} />,
      extra: <Table title="Variance split" head={['Part', 'Variance', 'Share']} rows={[{ cells: ['Systematic (β² × market)', V6(r.systematic), pct(r.r2, 2)] }, { cells: ['Firm-specific', V6(r.firm), pct(1 - r.r2, 2)] }]} foot={['Total', V6(r.total), '100%']} note="Variances use n − 1." />,
      steps: [work('Beta: slope of the line', '\\beta', '\\frac{@c}{@v}', { c: ['Cov(R_i,R_M)', num(r.cov, 8)], v: ['\\sigma_M^2', num(r.varM, 8)] }, num(r.beta), 'R means excess return: each return minus the risk-free rate.'), work('Alpha: where the line crosses zero', '\\alpha', '@a - @b(@m)', { a: ['\\bar R_i', pct(r.meanY)], b: ['\\beta', num(r.beta)], m: ['\\bar R_M', pct(r.meanX)] }, pct(r.alpha)), work('R squared: share explained by the market', 'R^2', '\\frac{@b^2\\,@v}{@b^2\\,@v + @e}', { b: ['\\beta', `(${num(r.beta)})`], v: ['\\sigma_M^2', `(${num(r.varM, 6)})`], e: ['\\sigma_e^2', num(r.firm, 6)] }, pct(r.r2, 2))],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'sample data', state: DEF }]} given={[['Observations', String(ps.values.length)], ['Risk-free per period', `${trim(s.rf)}%`]]} inputs={<><div className="two"><Paste label="Market returns (%)" v={s.m} set={(m) => set({ m })} rows={12} /><Paste label="Stock returns (%)" v={s.s} set={(x) => set({ s: x })} rows={12} /></div><p className="msg">Paste one column from a spreadsheet into each box, in the same date order.</p><Num label="Risk-free rate per period" v={s.rf} set={(rf) => set({ rf })} unit="%" /></>} />
}
const R2: FSpec = {
  unknown: 'r2',
  vars: [{ k: 'b', label: 'Beta', sym: '\\beta', kind: 'num', def: 1.5, slider: [0, 3, 0.05] }, { k: 'm', label: 'Market variance', sym: '\\sigma_M^2', kind: 'num', def: 0.00029, dp: 8 }, { k: 'e', label: 'Firm-specific variance', sym: '\\sigma_e^2', kind: 'num', def: 0.00238, dp: 8 }, { k: 'r2', label: 'R squared', sym: 'R^2', kind: 'pct', def: 21.52 }],
  forms: { r2: { tpl: '\\frac{(@b)^2 (@m)}{(@b)^2 (@m) + @e}', fn: (v) => f.rSquared(v.b, v.m, v.e).r2 }, e: { tpl: '\\frac{(@b)^2 (@m)(1-@r2)}{@r2}', fn: (v) => f.firmVarFromR2(v.b, v.m, v.r2) }, b: { tpl: '\\sqrt{\\frac{(@r2)(@e)}{(1-@r2)(@m)}}', fn: (v) => f.betaFromR2(v.m, v.e, v.r2) } },
  more: (v) => { const r = f.rSquared(v.b, v.m, v.e); return {
    stats: [{ label: 'Systematic variance', value: num(r.systematic, 6) }, { label: 'Total variance', value: num(r.total, 6) }, { label: 'Total standard deviation', value: pct(r.sd, 2) }], says: `The market explains ${pct(r.r2, 1)} of the stock’s variance. The remaining ${pct(1 - r.r2, 1)} is firm-specific.`,
    steps: [work('Systematic variance', '\\beta^2\\sigma_M^2', '(@b)^2(@m)', { b: ['\\beta', trim(v.b)], m: ['\\sigma_M^2', trim(v.m, 8)] }, num(r.systematic, 6))],
    chart: <Chart title="R squared by beta" x={{ label: 'Beta', fmt: (x) => trim(x, 2) }} y={{ label: 'R squared', fmt: (x) => pct(x, 0) }} series={[{ id: 'r', label: 'R squared', noLabel: true, data: f.linspace(0, Math.max(3, v.b * 1.2), 80).map((b) => [b, f.rSquared(b, v.m, v.e || 1e-12).r2]) }]} points={[{ x: v.b, y: r.r2, label: pct(r.r2, 2), pos: 'l' }]} />,
  } },
  examples: [{ label: 'Class example', state: { b: 1.5, m: 0.00029, e: 0.00238 } }],
}
export default ({ view }: { view: string }) => (view === 'r2' ? <FormulaPage spec={R2} /> : <Regression />)
