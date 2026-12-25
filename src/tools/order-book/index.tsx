import { num, trim, tex, usd } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { type Bar, Chart } from '../../components/Chart'
import { Num, Rows, Segmented, Slider } from '../../components/Inputs'
import { Table } from '../../components/Table'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'

type L = { price: number; size: number }
const DEF = { side: 'buy' as string, qty: 700, asks: [{ price: 50.02, size: 300 }, { price: 50.05, size: 200 }, { price: 50.1, size: 500 }, { price: 50.15, size: 400 }] as L[], bids: [{ price: 50, size: 200 }, { price: 49.97, size: 400 }, { price: 49.92, size: 300 }, { price: 49.85, size: 600 }] as L[] }
export default function Book() {
  const [s, set] = useToolState(DEF)
  const buy = s.side !== 'sell'
  const result = attempt<Result>(() => {
    const o = f.marketOrder(buy ? 'buy' : 'sell', s.qty, s.bids, s.asks), used = o.fills.filter((x) => x.filled > 0)
    const all = [...s.bids, ...s.asks].map((x) => x.price).sort((a, b) => a - b), gap = Math.min(...all.slice(1).map((p, i) => p - all[i]).filter((d) => d > 1e-9)), w = Math.min(gap * 0.8, (all[all.length - 1] - all[0]) / 14)
    const bars: Bar[] = [...o.bids, ...o.asks].map((l) => ({ x: l.price, y: l.size, w, color: l.price <= o.bid ? 's2' : 's3', group: 'Resting' })), filled: Bar[] = used.map((l) => ({ x: l.price, y: l.filled, w, color: 's1', label: trim(l.filled), group: 'Filled' }))
    return {
      stats: [{ label: 'Average price', value: usd(o.avg, 4) }, { label: 'Shares filled', value: trim(o.filled) }, { label: buy ? 'Total cost' : 'Total proceeds', value: usd(o.total) }, { label: 'Worse than the best quote by', value: usd(o.slippage, 4) }, { label: 'Bid-ask spread', value: usd(o.spread) }],
      says: o.unfilled > 0 ? `Only ${trim(o.filled)} shares could trade. The book ran out with ${trim(o.unfilled)} shares left.` : used.length === 1 ? 'The whole order fills at the best quote.' : `The order is too large for the best quote, so it walks through ${used.length} price levels and averages ${usd(o.avg, 4)}.`,
      chart: <Chart title="Order book depth and fills" x={{ label: 'Price', fmt: (v) => usd(v), domain: [all[0] - w, all[all.length - 1] + w] }} y={{ label: 'Shares', fmt: (v) => trim(v, 0) }} legend={[{ label: 'Bids (buyers)', color: 's2' }, { label: 'Asks (sellers)', color: 's3' }, { label: 'Your fills', color: 's1' }]} bars={[...bars, ...filled]} />,
      controls: <Slider label="Order size" v={s.qty} set={(qty) => set({ qty })} min={10} max={Math.max(100, (buy ? s.asks : s.bids).reduce((a, l) => a + (l.size || 0), 0) * 1.1)} step={10} show={trim(s.qty)} />,
      extra: <Table title="Fills, best price first" head={['Price', 'Available', 'You trade', 'Cost']} rows={o.fills.map((l) => ({ hot: l.filled > 0, cells: [usd(l.price), trim(l.size), trim(l.filled), usd(l.cost)] }))} foot={['Total', '', trim(o.filled), usd(o.total)]} />,
      steps: [
        { title: 'Take shares from the best price outward', tex: used.map((l) => `${trim(l.filled)} \\times ${tex(usd(l.price))} = ${tex(usd(l.cost))}`), note: buy ? 'A market buy trades with the lowest asks first.' : 'A market sell trades with the highest bids first.' },
        { title: 'Average price', tex: ['\\bar P = \\frac{\\sum \\text{shares}\\times\\text{price}}{\\sum\\text{shares}}', `= \\frac{${tex(usd(o.total))}}{${trim(o.filled)}} = \\mathbf{${tex(usd(o.avg, 4))}}`] },
        { title: 'Cost of the order’s size', tex: [`${buy ? `${tex(num(o.avg))} - ${tex(num(o.best, 2))}` : `${tex(num(o.best, 2))} - ${tex(num(o.avg))}`} = \\mathbf{${tex(usd(o.slippage, 4))}}\\text{ a share}`] },
      ],
    }
  })
  const E = (k: 'asks' | 'bids', l: string) => <Rows label={l} rows={s[k]} set={(x) => set({ [k]: x })} blank={{ price: k === 'asks' ? 50.2 : 49.8, size: 100 }} max={12} cols={[{ k: 'price', label: 'Price' }, { k: 'size', label: 'Shares' }]} />
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'Example', state: DEF }]} given={[['Order', `Market ${s.side}, ${trim(s.qty)} shares`]]} inputs={<><Segmented label="Market order" v={s.side} set={(side) => set({ side })} options={[['buy', 'Buy'], ['sell', 'Sell']]} /><Num label="Shares" v={s.qty} set={(qty) => set({ qty })} min={1} />{E('asks', 'Asks (sellers)')}{E('bids', 'Bids (buyers)')}</>} />
}
