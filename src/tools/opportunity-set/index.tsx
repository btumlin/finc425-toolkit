import { num, pct, pctT, trim, work } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart, type Pt, type XY } from '../../components/Chart'
import { Explainer } from '../../components/Explainer'
import { Num, Segmented, Slider } from '../../components/Inputs'
import { Table } from '../../components/Table'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'

// Asset inputs are the class stock and bond scenarios at full precision.
const J = f.jointScenario([0.6, 0.15, 0.2, 0.05], [0.1, 0.15, -0.02, -0.15], [0.04, -0.03, 0.08, -0.09], 0.5).assets
const r6 = (x: number) => +x.toFixed(6)
const DEF = { e1: r6(J.e1 * 100), s1: r6(J.s1 * 100), e2: r6(J.e2 * 100), s2: r6(J.s2 * 100), rho: r6(J.rho), rf: 2, w: 50, short: false, n1: 'Stock', n2: 'Bond' }
export default function OpportunitySet() {
  const [s, set] = useToolState(DEF)
  const result = attempt<Result>(() => {
    const a: f.TwoAssets = { e1: s.e1 / 100, s1: s.s1 / 100, e2: s.e2 / 100, s2: s.s2 / 100, rho: s.rho }, rf = s.rf / 100
    const [lo, hi] = s.short ? [-0.5, 1.5] : [0, 1]
    const you = f.mix(a, s.w / 100), g = attempt(() => f.minVariance(a)), t = attempt(() => f.tangency(a, rf))
    const xy = (x: TwoA, l = lo, h = hi, n = 121): XY[] => f.opportunitySet(x, l, h, n).map((p) => [p.sd, p.er])
    type TwoA = f.TwoAssets
    const inside = (w: number) => w >= lo - 1e-9 && w <= hi + 1e-9
    const xmax = Math.max(a.s1, a.s2, you.sd) * 1.18, es = [a.e1, a.e2, rf, you.er], range = Math.max(...es) - Math.min(...es) || 0.02
    const slope = t.ok ? t.v.sharpe : null, ymax = Math.max(...es) + range * 0.22, ymin = Math.min(...es) - range * 0.12
    const n1 = s.n1 || 'Asset 1', n2 = s.n2 || 'Asset 2'
    const pts: Pt[] = [{ x: a.s1, y: a.e1, label: n1, color: 'ink', pos: 'b' }, { x: a.s2, y: a.e2, label: n2, color: 'ink', pos: 'b' }, { x: 0, y: rf, label: 'Risk-free', color: 'mute', pos: 'r' }]
    if (g.ok && inside(g.v.w)) pts.push({ x: g.v.sd, y: g.v.er, label: 'Minimum variance', color: 's3', pos: 'l', r: 6 })
    if (t.ok && inside(t.v.w)) pts.push({ x: t.v.sd, y: t.v.er, label: 'Tangency', color: 's2', pos: 'l', r: 6 })
    pts.push({ x: you.sd, y: you.er, label: `You ${trim(s.w, 0)}% ${n1.toLowerCase()}`, pos: 'r', name: `Weight in ${n1}`, step: Math.abs(a.e1 - a.e2) / 100, drag: (_x, y) => a.e1 !== a.e2 && set({ w: Math.round(Math.max(lo, Math.min(hi, f.weightForReturn(a, y))) * 1000) / 10 }) })
    const S1 = `\\sigma_1`, V = { a: ['R_1', num(a.e1 - rf)], b: ['R_2', num(a.e2 - rf)], x: [S1, num(a.s1)], y: ['\\sigma_2', num(a.s2)], r: ['\\rho', trim(a.rho)] } satisfies Record<string, [string, string]>
    const row = (l: string, p: ReturnType<typeof f.mix>) => ({ cells: [l, pct(p.w, 2), pct(1 - p.w, 2), pct(p.er, 2), pct(p.sd, 2), p.sd > 1e-9 ? num(f.sharpe(p.er, rf, p.sd), 3) : '—'] })
    return {
      stats: [{ label: `Tangency weight in ${n1.toLowerCase()}`, value: t.ok ? pct(t.v.w, 2) : 'None', note: t.ok ? undefined : t.error }, { label: 'Best Sharpe ratio', value: t.ok ? num(t.v.sharpe) : '—' }, { label: `Minimum-variance weight in ${n1.toLowerCase()}`, value: g.ok ? pct(g.v.w, 2) : 'None', note: g.ok ? undefined : g.error }, { label: 'Your portfolio', value: `${pct(you.er, 2)} at ${pct(you.sd, 2)} risk` }],
      says: a.rho <= -0.999 ? 'With perfect negative correlation, one mix removes all risk.' : a.rho >= 0.999 ? 'With perfect positive correlation, mixing only averages the risks. There is no diversification benefit.' : t.ok ? `Every investor should hold the tangency mix, ${pct(t.v.w, 1)} ${n1.toLowerCase()} and ${pct(1 - t.v.w, 1)} ${n2.toLowerCase()}, then add T-bills to suit their risk tolerance.` : 'Lower the correlation to see the curve bend toward less risk.',
      chart: <Chart title="Opportunity set, minimum-variance and tangency portfolios" x={{ label: 'Standard deviation', domain: [0, xmax], fmt: (v) => pct(v, 0) }} y={{ label: 'Expected return', domain: [ymin, ymax], fmt: (v) => pct(v, 1) }}
        legend={[{ label: 'Opportunity set', color: 's1' }, ...(slope !== null ? [{ label: 'Best CAL', color: 's2' as const, dash: '6 3' }] : [])]}
        series={[{ id: 'p1', label: 'ρ = 1', faint: true, color: 'mute', data: xy({ ...a, rho: 1 }, 0, 1, 3), noLabel: true }, { id: 'm1', label: 'ρ = −1', faint: true, color: 'mute', data: xy({ ...a, rho: -1 }, 0, 1, 201), noLabel: true }, { id: 'o', label: 'Opportunity set', data: xy(a), width: 3.25, noLabel: true }, ...(slope !== null ? [{ id: 'cal', label: 'Best CAL', color: 's2' as const, dash: '7 4', noLabel: true, data: [[0, rf], [xmax, rf + slope * xmax]] as XY[] }] : [])]} points={pts} />,
      controls: <><Slider label="Correlation" v={s.rho} set={(rho) => set({ rho })} min={-1} max={1} step={0.01} show={num(s.rho, 2)} /><Slider label={`Weight in ${n1.toLowerCase()}`} v={s.w} set={(w) => set({ w })} min={lo * 100} max={hi * 100} step={1} show={`${trim(s.w, 1)}%`} /></>,
      extra: <><Table title="Portfolios compared" head={['Portfolio', n1, n2, 'E(r)', 'SD', 'Sharpe']} rows={[...(g.ok ? [row('Minimum variance', g.v)] : []), ...(t.ok ? [{ ...row('Tangency', t.v), hot: true }] : []), row('Yours', you)]} note="The gray lines show the same two assets at correlations of 1 and −1." /><Explainer id="diversify" /><Explainer id="tangency" /></>,
      steps: [
        ...(t.ok ? [work('Tangency weight', 'w_1', '\\frac{@a\\,@y^2 - @b\\,@x\\,@y\\,@r}{@a\\,@y^2 + @b\\,@x^2 - (@a+@b)\\,@x\\,@y\\,@r}', Object.fromEntries(Object.entries(V).map(([k, v]) => [k, [v[0], `(${v[1]})`]])) as Record<string, [string, string]>, pct(t.v.w, 2), `R₁ and R₂ are excess returns: ${pct(a.e1, 2)} − ${pctT(rf)} and ${pct(a.e2, 2)} − ${pctT(rf)}.`),
          work('Tangency Sharpe ratio (slope of the best CAL)', 'S', '\\frac{@e - @f}{@s}', { e: ['E(r_T)', pct(t.v.er)], f: ['r_f', pctT(rf)], s: ['\\sigma_T', pct(t.v.sd)] }, num(t.v.sharpe))] : []),
        ...(g.ok ? [work('Minimum-variance weight', 'w_1', '\\frac{@y^2 - @x\\,@y\\,@r}{@x^2 + @y^2 - 2\\,@x\\,@y\\,@r}', { x: [S1, `(${num(a.s1)})`], y: ['\\sigma_2', `(${num(a.s2)})`], r: ['\\rho', `(${trim(a.rho)})`] }, pct(g.v.w, 2))] : []),
        work('Your expected return', 'E(r_p)', '@w(@a) + (1-@w)(@b)', { w: ['w_1', trim(you.w)], a: ['E(r_1)', pct(a.e1, 2)], b: ['E(r_2)', pct(a.e2, 2)] }, pct(you.er)),
        work('Your risk', '\\sigma_p', '\\sqrt{(@w\\,@x)^2 + (@v\\,@y)^2 + 2(@w\\,@x)(@v\\,@y)\\,@r}', { w: ['w_1', trim(you.w)], v: ['w_2', trim(1 - you.w)], x: [S1, `(${num(a.s1)})`], y: ['\\sigma_2', `(${num(a.s2)})`], r: ['\\rho', `(${trim(a.rho)})`] }, pct(you.sd)),
      ],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'Class example', state: DEF }]} given={[[s.n1, `${trim(s.e1, 2)}%, SD ${trim(s.s1, 2)}%`], [s.n2, `${trim(s.e2, 2)}%, SD ${trim(s.s2, 2)}%`], ['Correlation', trim(s.rho, 3)], ['Risk-free', `${trim(s.rf)}%`]]}
    inputs={<><fieldset><legend>{s.n1 || 'Asset 1'}</legend><div className="two"><Num label="E(r)" v={s.e1} set={(e1) => set({ e1 })} unit="%" /><Num label="SD" v={s.s1} set={(s1) => set({ s1 })} unit="%" min={0} /></div></fieldset>
      <fieldset><legend>{s.n2 || 'Asset 2'}</legend><div className="two"><Num label="E(r)" v={s.e2} set={(e2) => set({ e2 })} unit="%" /><Num label="SD" v={s.s2} set={(s2) => set({ s2 })} unit="%" min={0} /></div></fieldset>
      <Num label="Correlation" v={s.rho} set={(rho) => set({ rho })} min={-1} max={1} /><Num label="Risk-free rate" v={s.rf} set={(rf) => set({ rf })} unit="%" /><Num label={`Weight in ${(s.n1 || 'asset 1').toLowerCase()}`} v={s.w} set={(w) => set({ w })} unit="%" />
      <Segmented label="Short selling" v={s.short} set={(short) => set({ short, w: short ? s.w : Math.max(0, Math.min(100, s.w)) })} options={[[false, 'Not allowed'], [true, 'Allowed']]} /></>} />
}
