import { num, parseNumbers, signed, trim, usd, work, tex } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { Num, Paste, Segmented, Slider } from '../../components/Inputs'
import { Table } from '../../components/Table'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'

const F = { f0: 6, s: 6.5, units: 5000 }
function Farmer() {
  const [s, set] = useToolState(F)
  const result = attempt<Result>(() => {
    const r = f.futuresProfit(s.f0, s.s, s.units), hi = Math.max(s.f0, s.s) * 1.5, u = (x: number) => signed(usd, x)
    return {
      stats: [{ label: 'Baker (buyer, long)', value: `${u(r.long)} a bushel`, tone: r.long < 0 ? 'loss' : 'gain' }, { label: 'Farmer (seller, short)', value: `${u(r.short)} a bushel`, tone: r.short < 0 ? 'loss' : 'gain' }, { label: 'Baker, whole contract', value: u(r.longTotal), tone: r.longTotal < 0 ? 'loss' : 'gain' }, { label: 'Farmer, whole contract', value: u(r.shortTotal), tone: r.shortTotal < 0 ? 'loss' : 'gain' }],
      says: `Both locked in ${usd(s.f0)}. The spot price ended at ${usd(s.s)}, so the futures gain of one side is exactly the loss of the other. Each still pays or receives ${usd(s.f0)} in total, which is the point of hedging.`,
      chart: <Chart title="Futures profit at delivery" x={{ label: 'Spot price at delivery', fmt: (v) => usd(v), domain: [0, hi] }} y={{ label: 'Profit per bushel', fmt: (v) => usd(v) }} series={[{ id: 'b', label: 'Baker (long)', data: [0, hi].map((x) => [x, f.futuresProfit(s.f0, x, 1).long]) }, { id: 'f', label: 'Farmer (short)', color: 's2', data: [0, hi].map((x) => [x, f.futuresProfit(s.f0, x, 1).short]) }]} points={[{ x: s.s, y: r.long, label: u(r.long), name: 'Spot price', step: 0.05, drag: (x) => set({ s: +Math.max(0, Math.min(hi, x)).toFixed(2) }) }, { x: s.s, y: r.short, label: u(r.short), color: 's2', pos: 'b' }]} vlines={[{ at: s.f0, label: `Futures price ${usd(s.f0)}` }]} />,
      controls: <Slider label="Spot price at delivery" v={s.s} set={(x) => set({ s: x })} min={0} max={+(s.f0 * 2).toFixed(2)} step={0.05} show={usd(s.s)} />,
      extra: <Table title="What each side ends up with, per bushel" head={['', 'Spot trade', 'Futures', 'Net price']} rows={[{ cells: ['Baker pays', usd(s.s), u(r.long), usd(r.buyerPays)] }, { cells: ['Farmer receives', usd(s.s), u(r.short), usd(r.sellerGets)] }]} />,
      steps: [work('Baker (long) profit', '\\pi_{long}', '@s - @f', { s: ['S_T', usd(s.s)], f: ['F_0', usd(s.f0)] }, usd(r.long)), work('Farmer (short) profit', '\\pi_{short}', '@f - @s', { s: ['S_T', usd(s.s)], f: ['F_0', usd(s.f0)] }, usd(r.short), 'The two always add to zero.'), work('Multiply by the contract size', '\\pi_{long}', '@p \\times @n', { p: ['\\pi', usd(r.long)], n: ['\\text{units}', trim(s.units)] }, usd(r.longTotal))],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'Class example', state: F }]} given={[['Futures price', usd(s.f0)], ['Spot at delivery', usd(s.s)], ['Bushels', trim(s.units)]]} inputs={<><Num label="Futures price agreed today" v={s.f0} set={(f0) => set({ f0 })} unit="$" /><Num label="Spot price at delivery" v={s.s} set={(x) => set({ s: x })} unit="$" /><Num label="Units per contract" v={s.units} set={(units) => set({ units })} hint="5,000 bushels for wheat" /></>} />
}
const M = { text: '1.20 1.19 1.21 1.21 1.24 1.26', units: 1000, side: 'long' as string, init: 100, maint: 80 }
const ES = { text: '7724 7614', units: 50, side: 'long', init: 28500, maint: 25000 }
function Mtm() {
  const [s, set] = useToolState(M)
  const p = parseNumbers(s.text)
  const result = attempt<Result>(() => {
    f.need(!p.bad.length, `“${p.bad[0]}” is not a price.`)
    const side = s.side === 'short' ? 'short' : 'long', r = f.markToMarket({ settlements: p.values, units: s.units, side, initial: s.init, maintenance: s.maint })
    const calls = r.rows.filter((x) => x.call), last = r.rows[r.rows.length - 1], dp = Math.max(...p.values.map(Math.abs)) < 100 ? 4 : 2, d1 = r.rows[1]
    return {
      stats: [{ label: 'Total gain or loss', value: signed(usd, r.total), tone: r.total < 0 ? 'loss' : 'gain' }, { label: 'Per unit', value: signed((v) => num(v, dp), r.totalPerUnit) }, { label: 'Ending account balance', value: usd(last.balance) }, { label: 'Margin calls', value: calls.length ? `${calls.length} (${usd(r.deposits)} deposited)` : 'None' }],
      says: calls.length ? `The balance fell below ${usd(s.maint)} on day ${calls.map((c) => c.day).join(' and day ')}, so the trader must refill the account to ${usd(s.init)}.` : `Gains and losses settle in cash every day. The daily changes add up to ${signed((v) => num(v, dp), r.totalPerUnit)} per unit.`,
      chart: <Chart title="Margin account balance" x={{ label: 'Day', ticks: r.rows.length <= 15 ? r.rows.map((x) => x.day) : undefined, fmt: (v) => trim(v, 1) }} y={{ label: 'Balance before deposits', fmt: (v) => usd(v, 0) }} hlines={[{ at: s.maint, label: 'Maintenance margin', color: 'loss' }, { at: s.init, label: 'Initial margin' }]}
        series={[{ id: 'b', label: 'Balance', noLabel: true, data: r.rows.flatMap((x): [number, number][] => (x.call ? [[x.day, x.before], [x.day, x.balance]] : [[x.day, x.balance]])) }]} points={r.rows.map((x) => ({ x: x.day, y: x.before, color: x.call ? 'loss' as const : 's1' as const, label: x.call ? 'Margin call' : undefined, pos: 'b' as const }))} />,
      extra: <Table title="Daily settlement" head={['Day', 'Settle', 'Change', 'Cash', 'Before call', 'Deposit', 'Balance']} rows={r.rows.map((x) => ({ hot: x.call, cells: [x.day, num(x.settle, dp), x.day ? signed((v) => num(v, dp), x.change) : '', x.day ? signed(usd, x.cash) : '', usd(x.before), x.call ? `${usd(x.deposit)} (call)` : '', usd(x.balance)] }))} foot={['Total', '', signed((v) => num(v, dp), r.totalPerUnit), signed(usd, r.total), '', usd(r.deposits), '']} />,
      steps: [
        work('Change on day 1', '\\Delta', side === 'long' ? '@b - @a' : '@a - @b', { a: ['F_0', num(p.values[0], dp)], b: ['F_1', num(p.values[1], dp)] }, num(d1.change, dp), side === 'long' ? 'Long gains when the price rises.' : 'Short gains when the price falls.'),
        work('Cash moved on day 1', '\\text{Cash}', '@d \\times @n', { d: ['\\Delta', num(d1.change, dp)], n: ['\\text{contract size}', trim(s.units)] }, usd(d1.cash)),
        { title: 'Add every day', tex: [`\\sum\\Delta = ${r.rows.slice(1, 9).map((x) => `(${tex(num(x.change, dp))})`).join('+')}${r.rows.length > 9 ? '+\\cdots' : ''} = \\mathbf{${tex(num(r.totalPerUnit, dp))}}`] },
        work('Final balance', '\\text{Balance}', '@i + @g + @d', { i: ['\\text{initial margin}', usd(s.init)], g: ['\\text{total gain}', usd(r.total)], d: ['\\text{deposits}', usd(r.deposits)] }, usd(last.balance)),
      ],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'daily settlements', state: M }, { label: 'E-mini example', state: ES }]} given={[['Position', s.side], ['Prices', p.values.slice(0, 8).map((v) => trim(v)).join(', ')], ['Contract size', trim(s.units)], ['Initial', usd(s.init)], ['Maintenance', usd(s.maint)]]}
    inputs={<><Segmented label="Position" v={s.side} set={(side) => set({ side })} options={[['long', 'Long'], ['short', 'Short']]} /><Paste label="Settlement prices" v={s.text} set={(text) => set({ text })} hint="Start with the price when you opened the contract." /><Num label="Contract size or multiplier" v={s.units} set={(units) => set({ units })} /><Num label="Initial margin" v={s.init} set={(init) => set({ init })} unit="$" /><Num label="Maintenance margin" v={s.maint} set={(maint) => set({ maint })} unit="$" /><p className="msg">Margin amounts are sample values. Type the ones from your problem.</p></>} />
}
const W = { text: '1.20 1.19 1.21 1.21 1.24 1.26', units: 1000 }
function Forward() {
  const [s, set] = useToolState(W)
  const p = parseNumbers(s.text)
  const result = attempt<Result>(() => {
    f.need(!p.bad.length, `“${p.bad[0]}” is not a price.`)
    const r = f.markToMarket({ settlements: p.values, units: s.units, side: 'long', initial: 0, maintenance: 0 }), n = r.rows.length - 1
    const cum = r.rows.map((x) => x.cumulativeCash)
    return {
      stats: [{ label: 'Total for both contracts', value: signed(usd, cum[n]), tone: cum[n] < 0 ? 'loss' : 'gain' }, { label: 'Futures: cash moves', value: `${n} times` }, { label: 'Forward: cash moves', value: 'Once, at the end' }],
      says: 'Both contracts end with the same total. Futures pay it out a little each day, and a forward pays it all on the last day.',
      chart: <Chart title="Cash received so far, long position" x={{ label: 'Day', fmt: (v) => trim(v, 1), ticks: n <= 14 ? r.rows.map((x) => x.day) : undefined }} y={{ label: 'Cash received so far', fmt: (v) => usd(v, 0) }} series={[{ id: 'f', label: 'Futures', data: cum.map((c, i) => [i, c]) }, { id: 'w', label: 'Forward', color: 's2', dash: '6 4', data: [[0, 0], [n, 0], [n, cum[n]]] }]} />,
      extra: <div className="panel"><h2>How they differ</h2><div className="scroll-x"><table className="t words"><thead><tr><th></th><th>Forward</th><th>Futures</th></tr></thead><tbody>{[['Where', 'Private deal between two parties', 'Traded on an exchange'], ['Terms', 'Any size and date you agree on', 'Standard sizes and dates'], ['Settlement', 'Once, at delivery', 'Every day, by marking to market'], ['Risk the other side fails', 'You carry it', 'The clearinghouse stands in between'], ['Money up front', 'Often none', 'Margin deposit'], ['Getting out early', 'Hard. You need the other party to agree', 'Easy. Make the opposite trade']].map((q) => <tr key={q[0]}><td><strong>{q[0]}</strong></td><td>{q[1]}</td><td>{q[2]}</td></tr>)}</tbody></table></div></div>,
      steps: [{ title: 'Futures: add the daily changes', tex: [`${r.rows.slice(1, 9).map((x) => `(${tex(num(x.change))})`).join('+')}${n > 8 ? '+\\cdots' : ''} = ${tex(num(r.totalPerUnit))}`] }, work('Forward: one settlement at the end', '\\pi', '@s - @f', { s: ['S_T', trim(p.values[n])], f: ['F_0', trim(p.values[0])] }, num(r.totalPerUnit)), work('Times the contract size', '\\text{Total}', '@d \\times @n', { d: ['\\pi', num(r.totalPerUnit)], n: ['\\text{units}', trim(s.units)] }, usd(cum[n]))],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'Class example', state: W }]} given={[['Prices', p.values.map((v) => trim(v)).join(', ')], ['Units', trim(s.units)]]} inputs={<><Paste label="Futures prices, day by day" v={s.text} set={(text) => set({ text })} hint="The first is the contract price. The last is the spot price at delivery." /><Num label="Units" v={s.units} set={(units) => set({ units })} /></>} />
}
export default ({ view }: { view: string }) => (view === 'mtm' ? <Mtm /> : view === 'forward' ? <Forward /> : <Farmer />)
