import { useMemo } from 'react'
import { an, num, pct, trim, work } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { Explainer } from '../../components/Explainer'
import { Slider } from '../../components/Inputs'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'
import { BondFields, bondGiven, bondKeys, CLASS_BOND, toBond } from '../bondParts'

const DEF = { ...CLASS_BOND, dy: 1 }
export default function PriceYield() {
  const [s, set] = useToolState(DEF)
  const y = s.ytm / 100
  const lo = Math.max(0.0005, y - 0.05), hi = Math.max(0.0005, y - 0.05) + 0.1
  const { coupon, years, m, face } = s
  const curve = useMemo(() => attempt(() => { const b = toBond({ coupon, years, m, face }); return { c: f.priceYieldCurve(b, y, lo, hi), d: f.duration(b, y) } }), [coupon, years, m, face, y, lo, hi])
  const result = attempt<Result>(() => {
    if (!curve.ok) throw new f.FinError(curve.error)
    const b = toBond(s), { c, d } = curve.v
    const dy = Math.max(lo - y, Math.min(hi - y, f.finite(s.dy, 'the yield change') / 100))
    const e = f.priceChange(d.mod, d.cx, dy), exact = f.bondPrice(b, y + dy), p1 = d.price * (1 + e.durationPart), p2 = d.price * (1 + e.total)
    const dp = b.face > 100 ? 2 : 4
    return {
      stats: [{ label: `Actual price at ${pct(y + dy, 2)}`, value: num(exact, dp) }, { label: 'Duration line', value: num(p1, dp), note: `Misses by ${num(Math.abs(p1 - exact), 4)}` }, { label: 'Duration + convexity', value: num(p2, dp), note: `Misses by ${num(Math.abs(p2 - exact), 4)}` }],
      says: Math.abs(dy) < 1e-9 ? 'With no yield change, all three agree. Move the slider to see them separate.' : `For ${an(trim(dy * 100, 2))}% move, the straight line ${p1 < exact ? 'understates' : 'overstates'} the price by ${num(Math.abs(p1 - exact), 4)}. Adding convexity cuts that error to ${num(Math.abs(p2 - exact), 4)}.`,
      chart: <Chart title="Price-yield curve with duration and convexity estimates" x={{ label: 'Yield to maturity', domain: [lo, hi], fmt: (v) => pct(v, 1) }} y={{ label: `Price per $${b.face}`, fmt: (v) => num(v, b.face > 100 ? 0 : 1) }}
        series={[{ id: 'a', label: 'Actual price', color: 'ink', data: c.actual, width: 3 }, { id: 'l', label: 'Duration line', color: 's2', dash: '7 4', data: c.line }, { id: 'c', label: 'With convexity', color: 's1', dash: '2 3', data: c.curve }]}
        gaps={Math.abs(p1 - exact) > 1e-4 * b.face ? [{ x: y + dy, y0: exact, y1: p1, label: `Error ${num(Math.abs(p1 - exact), 2)}`, color: 's2' }] : []}
        points={[{ x: y, y: d.price, color: 'mute', label: 'Today', pos: 'l' }, { x: y + dy, y: exact, color: 'ink', name: 'New yield', step: 0.0005, drag: (v) => set({ dy: +((Math.max(lo, Math.min(hi, v)) - y) * 100).toFixed(2) }) }]} />,
      controls: <Slider label="Yield change" v={dy * 100} set={(v) => set({ dy: v })} min={+((lo - y) * 100).toFixed(2)} max={+((hi - y) * 100).toFixed(2)} step={0.05} show={`${dy > 0 ? '+' : ''}${trim(dy * 100, 2)}%`} />,
      steps: [
        work('Duration only (straight line)', 'P_{new}', '@P\\,[1 - @D(@dy)]', { P: ['P', num(d.price)], D: ['D_{mod}', num(d.mod)], dy: ['\\Delta y', trim(dy, 6)] }, num(p1)),
        work('Add convexity (curve)', 'P_{new}', '@P\\,[1 - @D(@dy) + \\tfrac12 \\times @C(@dy)^2]', { P: ['P', num(d.price)], D: ['D_{mod}', num(d.mod)], C: ['Cx', num(d.cx)], dy: ['\\Delta y', trim(dy, 6)] }, num(p2)),
        work('Reprice exactly', 'P_{new}', '\\sum_{t=1}^{@n}\\frac{@C}{(1+@y)^t} + \\frac{@F}{(1+@y)^{@n}}', { n: ['n', trim(b.years * b.m)], C: ['C', trim(f.couponPayment(b))], y: ['y', trim((y + dy) / b.m, 6)], F: ['\\text{par}', trim(b.face)] }, num(exact)),
      ],
      keys: [bondKeys(b, y + dy, exact, 'PV', { title: 'exact new price' })],
      extra: <Explainer id="curve" />,
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'Class example', state: DEF }]} given={[...bondGiven(s), ['Yield change', `${trim(s.dy)}%`]]} inputs={<BondFields s={s} set={set} />} />
}
