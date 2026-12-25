import { an, pct, pctT, signed, trim, usd, work } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { Num, Segmented, Slider } from '../../components/Inputs'
import { Table } from '../../components/Table'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'

const DEF = { shares: 100, p0: 60, by: 'usd' as string, equity: 4500, init: 75, p1: 65, mm: 40, i: 0 }
export default function Margin() {
  const [s, set] = useToolState(DEF)
  const equity = s.by === 'pct' ? f.equityFor(s.shares, s.p0, s.init / 100) : s.equity
  const result = attempt<Result>(() => {
    const x: f.LongMargin = { shares: s.shares, p0: s.p0, equity, p1: s.p1, maintenance: s.mm / 100, interest: s.i / 100 }, m = f.longMargin(x)
    const lo = Math.max(m.loan / s.shares * 0.9, s.p0 * 0.2, 0.01), hi = Math.max(s.p0, s.p1) * 1.4, xs = f.linspace(lo, hi, 100), at = (p1: number) => f.longMargin({ ...x, p1 })
    const U = (v: number) => usd(v)
    return {
      stats: [{ label: `Margin at ${usd(s.p1)}`, value: pct(m.margin1, 2) }, { label: 'Margin at purchase', value: pct(m.margin0, 2) }, { label: 'Margin-call price', value: usd(m.callPrice) }, { label: 'Your return', value: signed((v) => pct(v, 2), m.ret), tone: m.ret < 0 ? 'loss' : 'gain' }, { label: 'Return without a loan', value: signed((v) => pct(v, 2), m.unlevered), tone: m.unlevered < 0 ? 'loss' : 'gain' }],
      says: m.marginCall ? `Margin is below ${pctT(s.mm / 100)}, so the broker makes a margin call. Add cash or sell shares.` : m.loan === 0 ? 'You paid in full, so there is no loan and no margin call.' : `Borrowing turns ${an(pct(m.unlevered, 1))} stock move into ${an(pct(m.ret, 1))} return on your money. A margin call comes if the price falls below ${usd(m.callPrice)}.`,
      chart: <Chart title="Return on your money by stock price" x={{ label: 'New stock price', fmt: (v) => usd(v, 0), domain: [lo, hi] }} y={{ label: 'Return', fmt: (v) => pct(v, 0) }} vlines={m.callPrice > lo && m.loan > 0 ? [{ at: m.callPrice, label: `Margin call ${usd(m.callPrice)}`, color: 'loss' }] : []}
        series={[{ id: 'l', label: 'With margin', data: xs.map((p) => [p, at(p).ret]), signed: true }, { id: 'u', label: 'Paid in full', color: 's2', dash: '6 4', data: xs.map((p) => [p, at(p).unlevered]) }]} points={[{ x: s.p1, y: m.ret, label: pct(m.ret, 1), pos: 'l', name: 'New stock price', step: hi / 200, drag: (v) => set({ p1: +Math.max(lo, Math.min(hi, v)).toFixed(2) }) }]} />,
      controls: <Slider label="New stock price" v={s.p1} set={(p1) => set({ p1 })} min={+lo.toFixed(2)} max={+hi.toFixed(0)} step={0.25} show={usd(s.p1)} />,
      extra: <Table title={`Account at ${usd(s.p1)}`} head={['', 'At purchase', 'Now']} rows={[{ cells: ['Stock value', U(m.cost), U(m.value)] }, { cells: ['Loan', U(m.loan), U(m.loan)] }, { cells: ['Equity', U(equity), U(m.value - m.loan)] }]} foot={['Margin', pct(m.margin0, 2), pct(m.margin1, 2)]} />,
      steps: [
        work('Loan', '\\text{Loan}', '@n \\times @p - @e', { n: ['\\text{shares}', trim(s.shares)], p: ['P_0', U(s.p0)], e: ['\\text{equity}', U(equity)] }, U(m.loan)),
        work('Margin at purchase', '\\text{Margin}', '\\frac{@v - @l}{@v}', { v: ['\\text{value}', U(m.cost)], l: ['\\text{loan}', U(m.loan)] }, pct(m.margin0, 2)),
        work('Margin at the new price', '\\text{Margin}', '\\frac{@v - @l}{@v}', { v: ['\\text{value}', U(m.value)], l: ['\\text{loan}', U(m.loan)] }, pct(m.margin1, 2)),
        work('Price that triggers a margin call', 'P^*', '\\frac{@l}{@n(1-@m)}', { l: ['\\text{loan}', U(m.loan)], n: ['\\text{shares}', trim(s.shares)], m: ['\\text{maintenance}', trim(s.mm / 100)] }, U(m.callPrice)),
        work('Return on your money', 'r', '\\frac{@v - @l(1+@i) - @e}{@e}', { v: ['\\text{ending value}', U(m.value)], l: ['\\text{loan}', U(m.loan)], i: ['i', trim(s.i / 100, 6)], e: ['\\text{equity}', U(equity)] }, pct(m.ret, 2)),
      ],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'price up to $65', state: DEF }, { label: '10% loan interest', state: { ...DEF, i: 10 } }, { label: 'price down to $55', state: { ...DEF, p1: 55, i: 10 } }]} given={[['Buy', `${trim(s.shares)} shares at ${usd(s.p0)}`], ['Equity', usd(equity)], ['New price', usd(s.p1)], ['Maintenance', `${trim(s.mm)}%`], ['Loan rate', `${trim(s.i)}%`]]}
    inputs={<><div className="two"><Num label="Shares" v={s.shares} set={(shares) => set({ shares })} /><Num label="Purchase price" v={s.p0} set={(p0) => set({ p0 })} unit="$" /></div>
      <Segmented label="Your money in" v={s.by} set={(by) => set({ by, ...(by === 'pct' ? { init: +((s.equity / (s.shares * s.p0)) * 100).toPrecision(8) } : { equity: +equity.toPrecision(8) }) })} options={[['usd', 'Dollars'], ['pct', 'Initial margin %']]} />
      {s.by === 'pct' ? <Num label="Initial margin" v={s.init} set={(init) => set({ init })} unit="%" min={0} max={100} /> : <Num label="Your equity" v={s.equity} set={(e) => set({ equity: e })} unit="$" />}
      <Num label="New price" v={s.p1} set={(p1) => set({ p1 })} unit="$" /><Num label="Maintenance margin" v={s.mm} set={(mm) => set({ mm })} unit="%" min={0} slider={[10, 60, 1]} /><Num label="Loan interest for the period" v={s.i} set={(i) => set({ i })} unit="%" /></>} />
}
