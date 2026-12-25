import { num, trim, usd, work } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart, type XY } from '../../components/Chart'
import { Num, Segmented, Slider } from '../../components/Inputs'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'

const DEF = { x: 100, lambda: 2.25, curve: 0.88, show: true }
export default function Prospect() {
  const [s, set] = useToolState(DEF)
  const result = attempt<Result>(() => {
    const X = Math.abs(f.finite(s.x, 'the amount')), v = (x: number) => f.prospectValue(x, s.curve, s.lambda)
    f.need(X > 0, 'Enter an amount above zero.')
    const span = Math.max(200, X * 1.5), xs = f.linspace(-span, span, 161), g = v(X), l = v(-X), line = xs.map((x): XY => [x, v(x)]), y = Math.max(-v(-span), v(span))
    return {
      stats: [{ label: `Pain of losing ${usd(X, 0)}`, value: num(l, 2), tone: 'loss' }, { label: `Pleasure of gaining ${usd(X, 0)}`, value: `+${num(g, 2)}`, tone: 'gain' }, { label: 'Pain compared with pleasure', value: `${num(-l / g, 2)}×` }],
      says: `Losing ${usd(X, 0)} hurts ${num(-l / g, 2)} times as much as gaining ${usd(X, 0)} feels good. The curve flattens for gains, so people avoid risk there. It bends the other way for losses, so they gamble to escape them.`,
      chart: <Chart title="Prospect theory value function" x={{ label: 'Gain or loss from the reference point', domain: [-span, span], fmt: (n) => usd(n, 0) }} y={{ label: 'How it feels (value)', domain: [-y * 1.08, y * 1.08], fmt: (n) => trim(n, 0) }} vlines={[{ at: 0, label: 'Reference point' }]}
        series={[{ id: 'p', label: 'Prospect theory', width: 3, noLabel: true, data: line }, ...(s.show ? [{ id: 'm', label: 'If losses felt like gains', color: 'mute' as const, dash: '5 4', noLabel: true, data: xs.map((x): XY => [x, f.prospectValue(x, s.curve, 1)]) }] : [])]}
        points={[{ x: X, y: g, label: `+${num(g, 1)}`, color: 'gain', pos: 't', name: 'Gain amount', step: 5, drag: (x) => set({ x: Math.max(5, Math.round(Math.min(span, x) / 5) * 5) }) }, { x: -X, y: l, label: num(l, 1), color: 'loss', pos: 'l' }]} />,
      controls: <><Slider label="Loss aversion" v={s.lambda} set={(lambda) => set({ lambda })} min={1} max={4} step={0.05} show={`${num(s.lambda, 2)}×`} /><Slider label="Curvature" v={s.curve} set={(curve) => set({ curve })} min={0.3} max={1} step={0.01} show={num(s.curve, 2)} /></>,
      steps: [work('Value of a gain', 'v(x)', '@x^{@a}', { x: ['x', trim(X)], a: ['\\alpha', trim(s.curve)] }, num(g)), work('Value of the same loss', 'v(-x)', '-@l\\,(@x)^{@a}', { l: ['\\lambda', trim(s.lambda)], x: ['x', trim(X)], a: ['\\alpha', trim(s.curve)] }, num(l), 'The starting values, 2.25 and 0.88, are the estimates published by Tversky and Kahneman in 1992.')],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'published estimates', state: DEF }]} given={[['Amount', usd(s.x, 0)], ['Loss aversion', trim(s.lambda)], ['Curvature', trim(s.curve)]]}
    inputs={<><Num label="Amount gained or lost" v={s.x} set={(x) => set({ x })} unit="$" min={1} slider={[5, 500, 5]} /><Num label="Loss aversion" v={s.lambda} set={(lambda) => set({ lambda })} hint="1 means a loss and a gain feel equally strong" /><Num label="Curvature" v={s.curve} set={(curve) => set({ curve })} hint="1 is a straight line. Lower bends more." /><Segmented label="Comparison line" v={s.show} set={(show) => set({ show })} options={[[true, 'Show'], [false, 'Hide']]} /></>} />
}
