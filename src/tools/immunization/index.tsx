import { an, num, pct, pctT, trim, usd, work, tex } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { FormulaPage, type FSpec } from '../../components/FormulaPage'
import { Num, Slider } from '../../components/Inputs'
import { Table } from '../../components/Table'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'
import { BondFields, bondGiven, bondKeys, CLASS_BOND, toBond } from '../bondParts'

const W: FSpec = {
  unknown: 'w',
  vars: [
    { k: 'da', label: 'Duration of bond A', sym: 'D_A', kind: 'num', def: 1.917 }, { k: 'db', label: 'Duration of bond B', sym: 'D_B', kind: 'num', def: 9.95 },
    { k: 't', label: 'Target duration', sym: 'D^*', kind: 'num', def: 4 }, { k: 'w', label: 'Weight in A', sym: 'w_A', kind: 'pct', def: 74.07 },
  ],
  others: [{ k: 'v', label: 'Amount to invest', sym: 'V', kind: 'usd', def: 40000 }],
  forms: {
    w: { tpl: '\\frac{@t - @db}{@da - @db}', fn: (v) => f.immunizeWeight(v.da, v.db, v.t) },
    t: { tpl: '@w(@da) + (1-@w)(@db)', fn: (v) => f.portfolioDuration(v.w, v.da, v.db) },
    da: { tpl: '\\frac{@t - (1-@w)(@db)}{@w}', fn: (v) => f.durationForWeight(v.w, v.db, v.t) },
    db: { tpl: '\\frac{@t - @w(@da)}{1-@w}', fn: (v) => f.durationForWeight(1 - v.w, v.da, v.t) },
  },
  more: (v) => ({
    stats: [{ label: 'Weight in B', value: pct(1 - v.w) }, { label: 'Buy of A', value: usd(v.w * v.v) }, { label: 'Buy of B', value: usd((1 - v.w) * v.v) }],
    says: v.w > 1 || v.w < 0 ? 'The target is outside the two durations, so this mix needs a short position.' : `Put ${pct(v.w, 2)} in A and ${pct(1 - v.w, 2)} in B. The portfolio then has a duration of ${trim(v.t)}.`,
    steps: [
      work('Check the portfolio duration', 'D_p', '@w(@a) + (1-@w)(@b)', { w: ['w_A', trim(v.w)], a: ['D_A', trim(v.da)], b: ['D_B', trim(v.db)] }, num(v.t)),
      { title: 'Turn weights into dollars', tex: [`A = ${trim(v.w)}\\times ${tex(usd(v.v))} = \\mathbf{${tex(usd(v.w * v.v))}}`, `B = ${trim(1 - v.w).replace('−', '-')}\\times ${tex(usd(v.v))} = \\mathbf{${tex(usd((1 - v.w) * v.v))}}`] },
    ],
    chart: <Chart title="Portfolio duration by weight" x={{ label: 'Weight in A', fmt: (x) => pct(x, 0), domain: [Math.min(0, v.w), Math.max(1, v.w)] }} y={{ label: 'Duration' }} series={[{ id: 'd', label: 'Portfolio', data: [Math.min(0, v.w), Math.max(1, v.w)].map((w) => [w, f.portfolioDuration(w, v.da, v.db)]) }]} hlines={[{ at: v.t, label: `Target ${trim(v.t, 2)}` }]} points={[{ x: v.w, y: v.t, label: pct(v.w, 2), pos: 'b' }]} />,
  }),
  examples: [{ label: 'target 4', state: { da: 1.917, db: 9.95, t: 4, v: 40000 } }, { label: 'target 4.24', state: { da: 1.917, db: 9.95, t: 4.24, v: 40000 } }, { label: '$40,000 example', state: { da: 4, db: 1, t: 2, v: 40000 } }],
}

const M = { liability: 10000, horizon: 5, y: 6, ca: 5, ta: 2, cb: 6, tb: 12, shock: 1 }
function Match() {
  const [s, set] = useToolState(M)
  const result = attempt<Result>(() => {
    const a: f.Bond = { face: 100, coupon: s.ca / 100, years: s.ta, m: 2 }, b: f.Bond = { face: 100, coupon: s.cb / 100, years: s.tb, m: 2 }
    const y = s.y / 100, p = f.immunize(a, b, y, s.liability, s.horizon)
    const at = (yn: number, w = p.w) => f.shocked(a, b, p, w, s.liability, s.horizon, yn)
    const yn = y + s.shock / 100, now = at(yn), un = at(yn, 1)
    const lo = Math.max(0.002, y - 0.035), xs = f.linspace(lo, y + 0.035, 71)
    return {
      stats: [{ label: 'Weight in bond A', value: pct(p.w) }, { label: 'Invest today', value: usd(p.pvLiability) }, { label: 'Surplus after shock', value: usd(now.surplus), tone: now.surplus < -0.005 ? 'loss' : 'gain' }, { label: 'Surplus if all in A', value: usd(un.surplus), tone: un.surplus < -0.005 ? 'loss' : 'gain' }],
      says: `After ${an(trim(s.shock))}% rate move, the matched portfolio is ${usd(Math.abs(now.surplus))} ${now.surplus >= -0.005 ? 'ahead of' : 'behind'} the liability. Holding only bond A would be ${usd(Math.abs(un.surplus))} ${un.surplus >= 0 ? 'ahead' : 'behind'}.`,
      chart: <Chart title="Surplus after a rate shock" x={{ label: 'New market yield', fmt: (v) => pct(v, 1) }} y={{ label: 'Assets minus liability', fmt: (v) => usd(v, 0) }} vlines={[{ at: y, label: 'Today' }]}
        series={[{ id: 'm', label: 'Matched', data: xs.map((v) => [v, at(v).surplus]), width: 3 }, { id: 'a', label: 'All in A', color: 's2', data: xs.map((v) => [v, at(v, 1).surplus]) }, { id: 'b', label: 'All in B', color: 's3', data: xs.map((v) => [v, at(v, 0).surplus]) }]}
        points={yn >= lo ? [{ x: yn, y: now.surplus, label: usd(now.surplus) }] : []} />,
      controls: <Slider label="Rate shock" v={s.shock} set={(shock) => set({ shock })} min={-3} max={3} step={0.1} show={`${s.shock > 0 ? '+' : ''}${trim(s.shock)}%`} />,
      extra: <Table title="Before and after" head={['', 'Today', 'After shock', 'Change']} rows={[
        { cells: ['Assets', usd(p.pvLiability), usd(now.assets), pct(now.assets / p.pvLiability - 1, 2)] }, { cells: ['Liability', usd(p.pvLiability), usd(now.owed), pct(now.owed / p.pvLiability - 1, 2)] }]} note="The match holds for one parallel shift. Durations drift as time passes and yields move, so the weights need rebalancing." />,
      steps: [
        work('Value the liability today', 'PV', '\\frac{@L}{(1+@y/2)^{2\\times @T}}', { L: ['L', usd(s.liability)], y: ['y', trim(y, 6)], T: ['T', trim(s.horizon)] }, usd(p.pvLiability)),
        { title: 'Macaulay duration of each bond', tex: [`D_A = \\mathbf{${num(p.dA)}}\\qquad D_B = \\mathbf{${num(p.dB)}}`], note: 'The liability is a single payment, so its duration equals its due date. See the duration tool for the full tables.' },
        work('Match asset duration to the liability', 'w_A', '\\frac{@T - @B}{@A - @B}', { T: ['T', trim(s.horizon)], B: ['D_B', num(p.dB)], A: ['D_A', num(p.dA)] }, pct(p.w)),
        { title: 'Dollars in each bond', tex: [`A = \\mathbf{${tex(usd(p.w * p.pvLiability))}}\\qquad B = \\mathbf{${tex(usd((1 - p.w) * p.pvLiability))}}`] },
      ],
      keys: [{ title: 'value of the liability', n: s.horizon * 2, iy: s.y / 2, pv: -p.pvLiability, pmt: 0, fv: s.liability, solve: 'PV' }],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'Example', state: M }]} given={[['Owe', `${usd(s.liability, 0)} in ${trim(s.horizon)} years`], ['Yield', `${trim(s.y)}%`], ['Bond A', `${trim(s.ca)}%, ${trim(s.ta)} yr`], ['Bond B', `${trim(s.cb)}%, ${trim(s.tb)} yr`]]}
    inputs={<>
      <Num label="Amount owed" v={s.liability} set={(liability) => set({ liability })} unit="$" /><Num label="Due in (years)" v={s.horizon} set={(horizon) => set({ horizon })} slider={[1, 15, 0.5]} /><Num label="Market yield today" v={s.y} set={(y) => set({ y })} unit="%" />
      <fieldset><legend>Bond A (semiannual)</legend><div className="two"><Num label="Coupon" v={s.ca} set={(ca) => set({ ca })} unit="%" /><Num label="Years" v={s.ta} set={(ta) => set({ ta })} /></div></fieldset>
      <fieldset><legend>Bond B (semiannual)</legend><div className="two"><Num label="Coupon" v={s.cb} set={(cb) => set({ cb })} unit="%" /><Num label="Years" v={s.tb} set={(tb) => set({ tb })} /></div></fieldset></>} />
}

const R = { ...CLASS_BOND, up: 1, h: 4.5 }
function Realized() {
  const [s, set] = useToolState(R)
  const result = attempt<Result>(() => {
    const b = toBond(s), y = s.ytm / 100, d = f.duration(b, y), up = Math.abs(f.finite(s.up, 'the yield change')) / 100
    const yd = Math.max(0.0001, y - up)
    f.need(s.h > 0 && s.h <= b.years, 'The holding period must be longer than zero and no longer than maturity.')
    const xs = f.linspace(Math.min(0.5, b.years / 4), b.years, 90), at = (y1: number, h: number) => f.realizedYield(b, y, y1, h)
    const u = at(y + up, s.h), dn = at(yd, s.h), v1 = f.bondPrice(b, y + up), fv = f.futureValueAfterMove(b, y + up, s.h)
    return {
      stats: [{ label: `Realized yield if rates rise ${trim(up * 100)}%`, value: pct(u) }, { label: 'If rates fall', value: pct(dn) }, { label: 'If unchanged', value: pct(y) }, { label: 'Macaulay duration', value: `${num(d.mac)} years` }],
      says: s.h < d.mac - 0.05 ? 'You sell before the duration date, so price risk wins: rising rates hurt you.' : s.h > d.mac + 0.05 ? 'You hold past the duration date, so reinvestment wins: rising rates help you.' : 'Holding for the duration locks in roughly the yield you bought at, whichever way rates move.',
      chart: <Chart title="Realized yield by holding period" x={{ label: 'Holding period (years)' }} y={{ label: 'Realized annual yield', fmt: (v) => pct(v, 1), domain: [y - up * 4, y + up * 4] }} vlines={[{ at: d.mac, label: `Duration ${num(d.mac, 2)}`, color: 's1' }]}
        series={[{ id: 'u', label: 'Rates rise', color: 's3', data: xs.map((h) => [h, at(y + up, h)]) }, { id: 'n', label: 'No change', color: 'mute', dash: '5 4', data: xs.map((h) => [h, y]) }, { id: 'd', label: 'Rates fall', color: 's2', data: xs.map((h) => [h, at(yd, h)]) }]} points={[{ x: s.h, y: u, color: 's3' }, { x: s.h, y: dn, color: 's2' }]} />,
      controls: <Slider label="Holding period" v={s.h} set={(h) => set({ h })} min={0.5} max={b.years} step={0.1} show={`${trim(s.h)} yr`} />,
      steps: [
        work('Price right after rates rise', 'P_1', 'P(@y)', { y: ['y_1', pct(y + up)] }, num(v1), `Bought at ${num(d.price)}, so there is an immediate ${v1 < d.price ? 'loss' : 'gain'}.`),
        work('Grow that value at the new yield until the sale date', 'FV', '@P(1+@y)^{@n}', { P: ['P_1', num(v1)], y: ['y_1/m', trim((y + up) / b.m, 6)], n: ['hm', trim(s.h * b.m)] }, num(fv), 'Coupons are reinvested at the new yield and the bond is sold at the new yield.'),
        work('Find the annual yield you actually earned', 'y_{real}', '@m\\left[\\left(\\frac{@F}{@P}\\right)^{1/@n} - 1\\right]', { m: ['m', trim(b.m)], F: ['FV', num(fv)], P: ['P_0', num(d.price)], n: ['hm', trim(s.h * b.m)] }, pct(u)),
      ],
      keys: [bondKeys(b, y + up, v1, 'PV', { title: 'price after the move' })],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'Class bond', state: R }]} given={[...bondGiven(s), ['Yield move', `±${pctT(s.up / 100)}`], ['Hold', `${trim(s.h)} years`]]} inputs={<><BondFields s={s} set={set} /><Num label="Size of the yield change" v={s.up} set={(up) => set({ up })} unit="%" min={0.01} slider={[0.25, 4, 0.25]} /></>} />
}
export default ({ view }: { view: string }) => (view === 'match' ? <Match /> : view === 'realized' ? <Realized /> : <FormulaPage spec={W} />)
