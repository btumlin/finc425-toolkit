import { num, pct, pctT, trim, tex, work } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { Rows, Slider, Num, Total } from '../../components/Inputs'
import { Table } from '../../components/Table'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'

export const JOINT = [{ p: 60, a: 10, b: 4 }, { p: 15, a: 15, b: -3 }, { p: 20, a: -2, b: 8 }, { p: 5, a: -15, b: -9 }]
const DEF = { w: 50, rows: JOINT }
export default function TwoAsset() {
  const [s, set] = useToolState(DEF)
  const result = attempt<Result>(() => {
    const j = f.jointScenario(s.rows.map((r) => r.p / 100), s.rows.map((r) => r.a / 100), s.rows.map((r) => r.b / 100), s.w / 100), p = j.portfolio
    const avg = p.w * j.a.sd + (1 - p.w) * j.b.sd, d = (x: number) => tex(pctT(x))
    return {
      stats: [{ label: 'Correlation', value: num(j.rho) }, { label: 'Covariance', value: num(j.cov, 6) }, { label: 'Portfolio expected return', value: pct(p.er) }, { label: 'Portfolio standard deviation', value: pct(p.sd) }],
      says: `The two assets ${Math.abs(j.rho) < 0.1 ? 'move almost independently' : j.rho > 0 ? 'tend to move together' : 'tend to move in opposite directions'}. Mixing them gives ${pct(p.sd, 2)} risk, below the ${pct(avg, 2)} weighted average of their separate risks.`,
      chart: <Chart title="Returns in each scenario" x={{ label: 'Stock return', fmt: (v) => pct(v, 0) }} y={{ label: 'Bond return', fmt: (v) => pct(v, 0) }} vlines={[{ at: j.a.mean, label: 'Stock average' }]} hlines={[{ at: j.b.mean, label: 'Bond average' }]} points={j.rows.map((r, i) => ({ x: j.a.rows[i].r, y: j.b.rows[i].r, r: 4 + Math.sqrt(r.p) * 14, color: r.cross >= 0 ? 's1' : 's2', label: pct(r.p, 0), pos: 't' }))} legend={[{ label: 'Same side of average', color: 's1' }, { label: 'Opposite sides', color: 's2' }]} />,
      controls: <Slider label="Weight in stock" v={s.w} set={(w) => set({ w })} min={0} max={100} step={1} show={`${trim(s.w)}%`} />,
      extra: <><Table title="Working table" head={['Probability', 'Stock', 'Bond', 'Stock − avg', 'Bond − avg', 'p × product']} rows={j.rows.map((r, i) => ({ cells: [pct(r.p, 0), pct(j.a.rows[i].r, 2), pct(j.b.rows[i].r, 2), pct(r.d1, 2), pct(r.d2, 2), num(r.cross, 6)] }))} foot={['Result', pct(j.a.mean, 2), pct(j.b.mean, 2), `SD ${pct(j.a.sd, 2)}`, `SD ${pct(j.b.sd, 2)}`, num(j.cov, 6)]} /><p><a href={`#/opportunity-set?e1=${+(j.a.mean * 100).toFixed(6)}&s1=${+(j.a.sd * 100).toFixed(6)}&e2=${+(j.b.mean * 100).toFixed(6)}&s2=${+(j.b.sd * 100).toFixed(6)}&rho=${+j.rho.toFixed(6)}&w=${s.w}&n1=Stock&n2=Bond`}>Open these two assets in the opportunity set chart</a></p></>,
      steps: [
        { title: 'Expected return and risk of each asset', tex: [`E(r_S) = \\mathbf{${tex(pct(j.a.mean))}}\\quad \\sigma_S = \\mathbf{${tex(pct(j.a.sd))}}`, `E(r_B) = \\mathbf{${tex(pct(j.b.mean))}}\\quad \\sigma_B = \\mathbf{${tex(pct(j.b.sd))}}`], note: 'These use the same steps as the scenario tool.' },
        { title: 'Covariance', tex: ['Cov = \\sum p\\,[r_S-E(r_S)][r_B-E(r_B)]', `= ${j.rows.map((r) => `${trim(r.p)}(${d(r.d1)})(${d(r.d2)})`).join(' + ')}`, `= \\mathbf{${num(j.cov, 6)}}`] },
        work('Correlation', '\\rho', '\\frac{@c}{@a \\times @b}', { c: ['Cov', num(j.cov, 6)], a: ['\\sigma_S', num(j.a.sd)], b: ['\\sigma_B', num(j.b.sd)] }, num(j.rho)),
        work('Portfolio expected return', 'E(r_p)', '@w(@a) + (1-@w)(@b)', { w: ['w_S', trim(p.w)], a: ['E(r_S)', pct(j.a.mean)], b: ['E(r_B)', pct(j.b.mean)] }, pct(p.er)),
        work('Portfolio variance', '\\sigma_p^2', '(@w\\,@a)^2 + (@v\\,@b)^2 + 2(@w\\,@a)(@v\\,@b)@r', { w: ['w_S', trim(p.w)], v: ['w_B', trim(1 - p.w)], a: ['\\sigma_S', `(${num(j.a.sd)})`], b: ['\\sigma_B', `(${num(j.b.sd)})`], r: ['\\rho', num(j.rho)] }, num(p.variance, 6)),
        work('Portfolio standard deviation', '\\sigma_p', '\\sqrt{@v}', { v: ['\\sigma_p^2', num(p.variance, 6)] }, pct(p.sd)),
      ],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'Class example', state: DEF }]} given={[['Scenarios', s.rows.map((r) => `${trim(r.p)}%: ${trim(r.a)}% / ${trim(r.b)}%`).join(', ')], ['Weight in stock', `${trim(s.w)}%`]]}
    inputs={<><Rows label="Scenarios" rows={s.rows} set={(rows) => set({ rows })} blank={{ p: 0, a: 0, b: 0 }} cols={[{ k: 'p', label: 'Prob', unit: '%' }, { k: 'a', label: 'Stock', unit: '%' }, { k: 'b', label: 'Bond', unit: '%' }]} total={<Total values={s.rows.map((r) => r.p)} />} /><Num label="Weight in stock" v={s.w} set={(w) => set({ w })} unit="%" slider={[0, 100, 1]} hint="The rest goes in the bond" /></>} />
}
