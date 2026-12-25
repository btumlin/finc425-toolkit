import { num, pct, pctT, trim, work } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { Frequency, Num, ParToggle } from '../../components/Inputs'
import { Table } from '../../components/Table'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'
import { bondKeys, toBond } from '../bondParts'

const DEF = { coupon: 10, years: 30, m: 1, face: 100, call: 105, down: 8, up: 12, p: 50, prot: 0 }
export default function Tree() {
  const [s, set] = useToolState(DEF)
  const result = attempt<Result>(() => {
    const b = toBond(s), t = f.binomialCallable({ b, callPrice: s.call, up: s.up / 100, down: s.down / 100, pUp: s.p / 100, protection: s.prot })
    const lo = Math.max(0.01, Math.min(s.down, s.up) / 100 - 0.03), hi = Math.max(s.down, s.up) / 100 + 0.02, xs = f.linspace(lo, hi, 100)
    const node = (n: string, x: typeof t.hi) => [pct(x.y, 2), n, num(x.straight, 2), num(x.ifCalled, 2), x.called ? 'Called' : 'Not called', num(x.callable, 2)]
    const mix = (title: string, lhs: string, H: number, L: number, a: number) => work(title, lhs, '@p(@H) + (1-@p)(@L)', { p: ['p', trim(s.p / 100)], H: ['P_{high}', num(H)], L: ['P_{low}', num(L)] }, num(a))
    return {
      stats: [{ label: 'Callable bond value', value: num(t.callable) }, { label: 'Straight bond value', value: num(t.straight) }, { label: 'Value of the call option', value: num(t.option) }, { label: 'Callable yield', value: pct(t.callableYield) }, { label: 'Straight yield', value: pct(t.straightYield) }, { label: 'Yield spread', value: pct(t.spread) }],
      says: `Giving the issuer the right to call costs investors ${num(t.option, 2)}, so they demand ${pct(t.spread, 2)} more yield.`,
      chart: <Chart title="Straight and callable price by yield" x={{ label: 'Market yield', fmt: (v) => pct(v, 1) }} y={{ label: `Price per $${s.face}`, fmt: (v) => num(v, 0) }} series={[{ id: 's', label: 'Straight bond', color: 's2', data: xs.map((y) => [y, f.bondPrice(b, y)]) }, { id: 'c', label: 'Callable bond', width: 3, data: xs.map((y) => [y, f.callableAt(b, s.call, s.prot, y)]) }]}
        points={[{ x: t.lo.y, y: t.lo.callable, label: num(t.lo.callable, 2), pos: 'b' }, { x: t.hi.y, y: t.hi.callable, label: num(t.hi.callable, 2), pos: 't' }]} />,
      extra: <Table title="The two outcomes" head={['Yield', 'Case', 'Straight price', 'Value if called', 'Issuer', 'Callable price']} rows={[{ cells: node('Rates fall', t.lo) }, { cells: node('Rates rise', t.hi) }]} />,
      steps: [
        { title: 'Price the straight bond at each rate', tex: [`P(${trim(s.down)}\\%) = \\mathbf{${num(t.lo.straight)}}\\qquad P(${trim(s.up)}\\%) = \\mathbf{${num(t.hi.straight)}}`] },
        mix('Average for the straight bond', 'P_{straight}', t.hi.straight, t.lo.straight, t.straight),
        { title: 'Cap each price at what the issuer would pay to call', tex: [`\\min(${num(t.lo.straight, 2)},\\ ${num(t.lo.ifCalled, 2)}) = \\mathbf{${num(t.lo.callable)}}`, `\\min(${num(t.hi.straight, 2)},\\ ${num(t.hi.ifCalled, 2)}) = \\mathbf{${num(t.hi.callable)}}`], note: s.prot ? `The bond cannot be called for ${trim(s.prot)} years, so it is priced to a call at that date.` : 'The bond can be called at once.' },
        mix('Average for the callable bond', 'P_{callable}', t.hi.callable, t.lo.callable, t.callable),
        work('Value of the call option', '\\text{Option}', '@S - @C', { S: ['P_{straight}', num(t.straight)], C: ['P_{callable}', num(t.callable)] }, num(t.option)),
        work('Extra yield investors demand', '\\text{Spread}', '@C - @S', { S: ['y_{straight}', pct(t.straightYield)], C: ['y_{callable}', pct(t.callableYield)] }, pct(t.spread)),
      ],
      keys: [bondKeys(b, t.callableYield, t.callable, 'I/Y', { title: 'callable yield' }), bondKeys(b, t.straightYield, t.straight, 'I/Y', { title: 'straight yield' })],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'class example', state: DEF }, { label: '5-year call protection', state: { ...DEF, prot: 5 } }]} given={[['Coupon', pctT(s.coupon / 100)], ['Maturity', `${trim(s.years)} years`], ['Call price', trim(s.call)], ['Rates', `${trim(s.down)}% or ${trim(s.up)}%`], ['Call protection', `${trim(s.prot)} years`]]}
    inputs={<><Num label="Call price" v={s.call} set={(call) => set({ call })} unit="$" /><div className="two"><Num label="Low rate" v={s.down} set={(down) => set({ down })} unit="%" /><Num label="High rate" v={s.up} set={(up) => set({ up })} unit="%" /></div><Num label="Probability of the high rate" v={s.p} set={(p) => set({ p })} unit="%" slider={[0, 100, 5]} min={0} max={100} />
      <Num label="Call protection (years)" v={s.prot} set={(prot) => set({ prot })} slider={[0, 15, 1]} min={0} /><Num label="Coupon rate" v={s.coupon} set={(coupon) => set({ coupon })} unit="%" min={0} /><Num label="Years to maturity" v={s.years} set={(years) => set({ years })} /><Frequency v={s.m} set={(m) => set({ m })} /><ParToggle v={s.face} set={(face) => set({ face, call: +((s.call * face) / s.face).toPrecision(10) })} /></>} />
}
