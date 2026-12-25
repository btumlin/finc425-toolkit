import { pct, pctT, trim, tex, usd, work } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { Frequency, Num, ParToggle, Rows, Select } from '../../components/Inputs'
import { Table } from '../../components/Table'
import { Timeline } from '../../components/Timeline'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'
import { bondKeys, toBond } from '../bondParts'

type Row = { kind: string; t: number; price: number }
const DEF = { coupon: 11, years: 18, m: 2, face: 1000, price: 1169, show: -1, dates: [{ kind: 'call', t: 8, price: 1055 }, { kind: 'call', t: 13, price: 1000 }, { kind: 'put', t: 5, price: 1000 }] as Row[] }
const TWO = { coupon: 10, years: 13, m: 1, face: 1000, price: 900, show: -1, dates: [{ kind: 'call', t: 4, price: 1050 }, { kind: 'call', t: 7, price: 1050 }, { kind: 'call', t: 10, price: 1050 }] }
const name = (r: f.Redemption) => (r.kind === 'maturity' ? `Maturity (year ${trim(r.years)})` : `${r.kind === 'call' ? 'Call' : 'Put'} in year ${trim(r.years)}`)

function Worst() {
  const [s, set] = useToolState(DEF)
  const result = attempt<Result>(() => {
    const b = toBond(s)
    const t = f.yieldTable(b, s.price, s.dates.map((d) => ({ kind: d.kind === 'put' ? 'put' : 'call', years: d.t, price: d.price })))
    const w = t.worst, sel = t.rows[s.show] ?? w, c = f.couponPayment(b), ytm = t.rows[0].y
    return {
      stats: [{ label: `Yield to worst: ${name(w).toLowerCase()}`, value: pct(w.y) }, { label: 'Yield to maturity', value: pct(ytm) }],
      says: w.kind === 'maturity' ? 'Holding to maturity gives the lowest yield, so an early call would only help you.' : w.kind === 'call' ? `If the issuer calls in year ${trim(w.years)}, you earn only ${pct(w.y, 2)}. Plan on that, not the ${pct(ytm, 2)} yield to maturity.` : `The lowest yield, ${pct(w.y, 2)}, comes from putting the bond in year ${trim(w.years)}. That choice belongs to the investor, who would only use it if rates had risen.`,
      chart: <Chart title="Yield by redemption date" x={{ label: 'Redemption year', domain: [0, b.years * 1.06] }} y={{ label: 'Yield', fmt: (v) => pct(v, 1), domain: [Math.min(...t.rows.map((r) => r.y)) - 0.012, Math.max(...t.rows.map((r) => r.y)) + 0.015] }} hlines={[{ at: ytm, label: 'Yield to maturity' }]}
        points={t.rows.map((r) => ({ x: r.years, y: r.y, r: 7, color: r === w ? 's1' : r.kind === 'put' ? 's3' : r.kind === 'call' ? 's2' : 'ink', label: `${r.kind === 'maturity' ? 'Maturity' : r.kind === 'call' ? 'Call' : 'Put'} ${pct(r.y, 2)}`, pos: r.y < ytm ? 'b' : 't' }))} />,
      extra: <>
        <Table title="All redemption dates" head={['Date', 'Payments', 'You receive', 'Yield']} rows={t.rows.map((r) => ({ hot: r === w, cells: [`${name(r)}${r === w ? ' (worst)' : ''}`, trim(r.years * b.m), usd(r.price), pct(r.y)] }))} />
        <Timeline caption={`Cash flows: ${name(sel).toLowerCase()}`} price={s.price} flows={f.flows(b).map((q) => { const n = sel.years * b.m; return { t: q.t, label: b.m === 1 ? `Year ${q.t}` : `Period ${q.t}`, cf: q.t === Math.round(n) ? c + sel.price : q.cf, cut: q.t > n + 1e-6, end: sel.kind !== 'maturity' && q.t === Math.round(n) } })} />
      </>,
      steps: [
        work('Coupon each period', 'C', '\\frac{@c\\times @F}{@m}', { c: ['\\text{coupon rate}', pctT(b.coupon)], F: ['\\text{par}', trim(b.face)], m: ['m', trim(b.m)] }, usd(c)),
        ...t.rows.map((r) => { const n = trim(r.years * b.m); return { title: `Yield to ${name(r).toLowerCase()}`, tex: [`P = \\sum_{t=1}^{n}\\frac{C}{(1+y)^t} + \\frac{${r.kind === 'maturity' ? '\\text{par}' : `\\text{${r.kind} price}`}}{(1+y)^{n}}`, `${tex(trim(s.price))} = \\sum_{t=1}^{${n}}\\frac{${trim(c)}}{(1+y)^t} + \\frac{${tex(trim(r.price))}}{(1+y)^{${n}}}`, `y = ${tex(pct(r.y / b.m))}\\;\\Rightarrow\\; ${b.m}\\times y = \\mathbf{${tex(pct(r.y))}}`] } }),
        { title: 'Take the lowest', tex: [`YTW = \\min(${t.rows.map((r) => tex(pct(r.y, 2))).join(',\\ ')}) = \\mathbf{${tex(pct(w.y))}}`] },
      ],
      keys: t.rows.map((r) => bondKeys(b, r.y, s.price, 'I/Y', { title: name(r).toLowerCase(), redemption: r.price, years: r.years })),
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: '18-year bond', state: DEF }, { label: '13-year bond', state: TWO }]} given={[['Price', usd(s.price)], ['Coupon', `${trim(s.coupon)}%`], ['Maturity', `${trim(s.years)} years`], ...s.dates.map((d): [string, string] => [`${d.kind === 'put' ? 'Put' : 'Call'} yr ${trim(d.t)}`, usd(d.price)])]}
    inputs={<><Num label="Price" v={s.price} set={(price) => set({ price })} unit="$" /><Num label="Coupon rate" v={s.coupon} set={(coupon) => set({ coupon })} unit="%" min={0} /><Num label="Years to maturity" v={s.years} set={(years) => set({ years })} />
      <Frequency v={s.m} set={(m) => set({ m })} /><ParToggle v={s.face} set={(face) => set({ face, price: +((s.price * face) / s.face).toPrecision(10), dates: s.dates.map((d) => ({ ...d, price: +((d.price * face) / s.face).toPrecision(10) })) })} />
      <Rows label="Call and put dates" rows={s.dates} set={(dates) => set({ dates, show: -1 })} min={0} max={10} blank={{ kind: 'call', t: 5, price: s.face }} cols={[{ k: 'kind', label: 'Type', options: [['call', 'Call'], ['put', 'Put']] }, { k: 't', label: 'Year' }, { k: 'price', label: 'Price' }]} />
      <Select label="Timeline shows" v={s.show} set={(show) => set({ show })} options={[[-1, 'The worst case'], [0, 'Maturity'], ...s.dates.map((d, i) => [i + 1, `${d.kind === 'put' ? 'Put' : 'Call'} in year ${trim(d.t)}`] as const)]} /></>} />
}

const D = { coupon: 12, years: 30, m: 2, face: 1000, call: 1050, y: 9, costs: 0, wait: 1, later: 8.9 }
function Decide() {
  const [s, set] = useToolState(D)
  const result = attempt<Result>(() => {
    const b = toBond(s), y = s.y / 100, g = f.callGain(b, y, s.call, s.costs), w = f.callLater(b, y, s.later / 100, s.call, s.wait, s.costs), be = f.breakEvenCallYield(b, s.call, s.costs)
    const lo = Math.max(0.01, Math.min(be, y) - 0.03), hi = Math.max(be, y) + 0.02
    const verdict = g.net <= 0 && w.today <= 0 ? 'Do not call' : g.net >= w.today ? 'Call today' : 'Wait'
    const c = f.couponPayment(b), n = trim(b.years * b.m)
    return {
      stats: [{ label: `Gain from calling today: ${verdict.toLowerCase()}`, value: usd(g.net), tone: g.net < 0 ? 'loss' : 'gain' }, { label: 'Value of remaining payments', value: usd(g.pv) }, { label: `Gain from waiting ${trim(s.wait)} yr, in today’s dollars`, value: usd(w.today) }, { label: 'Break-even rate', value: pct(be) }],
      says: `${verdict}. Calling now ${g.net >= 0 ? 'saves' : 'costs'} the issuer ${usd(Math.abs(g.net))} per bond, against ${usd(w.today)} from waiting. Calling only pays when rates are below ${pct(be, 2)}.`,
      chart: <Chart title="Issuer gain from calling, by market rate" x={{ label: 'Market yield', fmt: (v) => pct(v, 1), domain: [lo, hi] }} y={{ label: 'Gain per bond', fmt: (v) => usd(v, 0) }} vlines={[{ at: be, label: `Break-even ${pct(be, 2)}` }]}
        series={[{ id: 'g', label: 'Gain from calling', noLabel: true, signed: true, data: f.linspace(lo, hi, 90).map((v) => [v, f.callGain(b, v, s.call, s.costs).net]) }]} points={[{ x: y, y: g.net, label: usd(g.net), pos: 'r', name: 'Market yield', step: 0.0005, drag: (v) => set({ y: +(Math.max(lo, Math.min(hi, v)) * 100).toFixed(2) }) }]} />,
      steps: [
        work('Value the remaining payments at today’s rate', 'PV', '\\sum_{t=1}^{@n}\\frac{@C}{(1+@y)^t} + \\frac{@F}{(1+@y)^{@n}}', { n: ['n', n], C: ['C', trim(c)], y: ['y', trim(y / b.m, 6)], F: ['\\text{par}', trim(b.face)] }, usd(g.pv)),
        work('Gain from calling today', '\\text{Gain}', '@P - @K - @T', { P: ['PV', usd(g.pv)], K: ['\\text{call price}', usd(s.call)], T: ['\\text{costs}', usd(s.costs)] }, usd(g.net)),
        work(`Gain if the issuer waits ${trim(s.wait)} year${s.wait === 1 ? '' : 's'}`, '\\text{Gain}_{later}', '@P - @K - @T', { P: ['PV_{later}', usd(w.pv)], K: ['\\text{call price}', usd(s.call)], T: ['\\text{costs}', usd(s.costs)] }, usd(w.net), `Remaining payments then number ${trim((b.years - s.wait) * b.m)}, valued at ${pctT(s.later / 100)}.`),
        work('Bring that gain back to today', '\\text{Gain}_{today}', '\\frac{@G}{(1+@y)^{@k}}', { G: ['\\text{Gain}_{later}', usd(w.net)], y: ['y', trim(y / b.m, 6)], k: ['k', trim(s.wait * b.m)] }, usd(w.today), `Compare: ${usd(g.net)} now or ${usd(w.today)} by waiting.`),
      ],
      keys: [bondKeys(b, y, g.pv, 'PV', { title: 'remaining payments today' }), bondKeys({ ...b, years: b.years - s.wait }, s.later / 100, w.pv, 'PV', { title: 'remaining payments after waiting' })],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'rates at 11.5%', state: { ...D, y: 11.5 } }, { label: 'rates at 9%', state: D }, { label: 'with $200 costs', state: { ...D, costs: 200 } }]} given={[['Coupon', `${trim(s.coupon)}%`], ['Maturity', `${trim(s.years)} years`], ['Call price', usd(s.call)], ['Rates now', `${trim(s.y)}%`], ['Costs', usd(s.costs)], [`Rate in ${trim(s.wait)} yr`, `${trim(s.later)}%`]]}
    inputs={<><Num label="Market yield today" v={s.y} set={(y) => set({ y })} unit="%" slider={[4, 16, 0.1]} /><Num label="Call price" v={s.call} set={(call) => set({ call })} unit="$" /><Num label="Transaction costs per bond" v={s.costs} set={(costs) => set({ costs })} unit="$" min={0} />
      <Num label="Coupon rate" v={s.coupon} set={(coupon) => set({ coupon })} unit="%" min={0} /><Num label="Years remaining" v={s.years} set={(years) => set({ years })} /><Frequency v={s.m} set={(m) => set({ m })} /><ParToggle v={s.face} set={(face) => set({ face, call: +((s.call * face) / s.face).toPrecision(10), costs: +((s.costs * face) / s.face).toPrecision(10) })} />
      <fieldset><legend>Or wait</legend><div className="two"><Num label="Years to wait" v={s.wait} set={(wait) => set({ wait })} /><Num label="Yield then" v={s.later} set={(later) => set({ later })} unit="%" /></div></fieldset></>} />
}
export default ({ view }: { view: string }) => (view === 'decide' ? <Decide /> : <Worst />)
