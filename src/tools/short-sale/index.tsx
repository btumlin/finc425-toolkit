import { pct, pctT, signed, trim, usd, work } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { Num, Slider } from '../../components/Inputs'
import { Table } from '../../components/Table'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'

const DEF = { shares: 1000, p0: 10, equity: 6500, p1: 9, mm: 30, div: 0 }
export default function Short() {
  const [s, set] = useToolState(DEF)
  const result = attempt<Result>(() => {
    const x: f.ShortSale = { shares: s.shares, p0: s.p0, equity: s.equity, p1: s.p1, maintenance: s.mm / 100, dividend: s.div }, r = f.shortSale(x)
    const hi = Math.max(s.p0 * 2, s.p1 * 1.2), lo = s.p0 * 0.05, xs = f.linspace(lo, hi, 90)
    return {
      stats: [{ label: `Profit at ${usd(s.p1)}`, value: signed(usd, r.profit), tone: r.profit < 0 ? 'loss' : 'gain' }, { label: `Margin at ${usd(s.p1)}`, value: pct(r.margin1, 2) }, { label: 'Margin at the sale', value: pct(r.margin0, 2) }, { label: 'Margin-call price', value: usd(r.callPrice) }, { label: 'Return on equity posted', value: signed((v) => pct(v, 2), r.ret), tone: r.ret < 0 ? 'loss' : 'gain' }],
      says: r.marginCall ? `Margin is below ${pctT(s.mm / 100)}, so the broker makes a margin call.` : `You sold at ${usd(s.p0)} and can buy back at ${usd(s.p1)}, so you ${r.profit >= 0 ? 'make' : 'lose'} ${usd(Math.abs(r.profit))}${r.dividends ? ` after paying ${usd(r.dividends)} of dividends to the lender` : ''}. Losses have no limit because the price can keep rising.`,
      chart: <Chart title="Short sale profit by stock price" x={{ label: 'Price when you buy back', fmt: (v) => usd(v, 0), domain: [lo, hi] }} y={{ label: 'Profit', fmt: (v) => usd(v, 0) }} vlines={r.callPrice < hi ? [{ at: r.callPrice, label: `Margin call ${usd(r.callPrice)}`, color: 'loss' }] : []} series={[{ id: 'p', label: 'Profit', signed: true, noLabel: true, data: xs.map((p) => [p, f.shortSale({ ...x, p1: p }).profit]) }]} points={[{ x: s.p1, y: r.profit, label: signed(usd, r.profit), pos: 'r', name: 'Buy-back price', step: hi / 200, drag: (v) => set({ p1: +Math.max(lo, Math.min(hi, v)).toFixed(2) }) }]} />,
      controls: <Slider label="Buy-back price" v={s.p1} set={(p1) => set({ p1 })} min={+lo.toFixed(2)} max={+hi.toFixed(2)} step={0.05} show={usd(s.p1)} />,
      extra: <Table title="Two ways to state the margin" head={['Version', 'Formula', 'Margin']} rows={[{ hot: true, cells: ['Class version', `${usd(s.equity)} ÷ ${usd(r.owed)}`, pct(r.margin1, 2)] }, { cells: ['With running profit counted', `(${usd(s.equity)} + ${usd(r.profit)}) ÷ ${usd(r.owed)}`, pct(r.fullMargin, 2)] }]} note="Use the class version for this course. Brokers also count your running profit or loss as equity." />,
      steps: [
        work('Margin when you sell short', '\\text{Margin}', '\\frac{@e}{@n \\times @p}', { e: ['\\text{equity}', usd(s.equity)], n: ['\\text{shares}', trim(s.shares)], p: ['P_0', usd(s.p0)] }, pct(r.margin0, 2)),
        work('Margin at the new price', '\\text{Margin}', '\\frac{@e}{@n \\times @p}', { e: ['\\text{equity}', usd(s.equity)], n: ['\\text{shares}', trim(s.shares)], p: ['P_1', usd(s.p1)] }, pct(r.margin1, 2)),
        work('Profit', '\\text{Profit}', '@n(@a - @b - @d)', { n: ['\\text{shares}', trim(s.shares)], a: ['P_0', usd(s.p0)], b: ['P_1', usd(s.p1)], d: ['\\text{dividends}', usd(s.div)] }, usd(r.profit), 'The short seller owes the lender any dividend paid while the shares are borrowed.'),
        work('Price that triggers a margin call', 'P^*', '\\frac{@e}{@n \\times @m}', { e: ['\\text{equity}', usd(s.equity)], n: ['\\text{shares}', trim(s.shares)], m: ['\\text{maintenance}', trim(s.mm / 100)] }, usd(r.callPrice)),
      ],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'Class example', state: DEF }]} given={[['Short', `${trim(s.shares)} shares at ${usd(s.p0)}`], ['Equity', usd(s.equity)], ['New price', usd(s.p1)], ['Dividend', `${usd(s.div)} a share`]]}
    inputs={<><div className="two"><Num label="Shares" v={s.shares} set={(shares) => set({ shares })} /><Num label="Sale price" v={s.p0} set={(p0) => set({ p0 })} unit="$" /></div><Num label="Equity posted" v={s.equity} set={(equity) => set({ equity })} unit="$" /><Num label="New price" v={s.p1} set={(p1) => set({ p1 })} unit="$" /><Num label="Dividend per share owed" v={s.div} set={(div) => set({ div })} unit="$" min={0} /><Num label="Maintenance margin" v={s.mm} set={(mm) => set({ mm })} unit="%" slider={[10, 60, 1]} /></>} />
}
