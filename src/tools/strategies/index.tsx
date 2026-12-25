import { num, signed, trim, usd } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart, type XY } from '../../components/Chart'
import { Explainer } from '../../components/Explainer'
import { Rows, Segmented, Select, Slider } from '../../components/Inputs'
import { Table } from '../../components/Table'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'

type L = { kind: string; side: string; strike: number; price: number; qty: number }
const leg = (side: string, kind: string, strike: number, price: number): L => ({ side, kind, strike, price, qty: 1 })
const PRESETS: Record<string, [string, L[], string]> = {
  lc: ['Long call', [leg('long', 'call', 50, 3)], 'A bet that the price rises. The most you can lose is the premium.'],
  sc: ['Short call', [leg('short', 'call', 50, 3)], 'You keep the premium if the price stays low, but losses have no limit if it rises.'],
  lp: ['Long put', [leg('long', 'put', 50, 2)], 'A bet that the price falls. The most you can lose is the premium.'],
  sp: ['Short put', [leg('short', 'put', 50, 2)], 'You keep the premium if the price stays up, and you must buy at the strike if it falls.'],
  cc: ['Covered call', [leg('long', 'stock', 0, 50), leg('short', 'call', 55, 2)], 'You own the stock and sell a call. You gain the premium and give up gains above the strike.'],
  pp: ['Protective put', [leg('long', 'stock', 0, 50), leg('long', 'put', 50, 2)], 'You own the stock and buy a put as insurance. Your loss has a floor.'],
  sd: ['Straddle', [leg('long', 'call', 50, 3), leg('long', 'put', 50, 2)], 'A bet on a big move in either direction. You lose the most if the price stays at the strike.'],
  sg: ['Strangle', [leg('long', 'call', 55, 1.5), leg('long', 'put', 45, 1)], 'Like a straddle but cheaper, because the price must move further before you profit.'],
  ex: ['Class call example', [leg('long', 'call', 2, 0.5)], 'You paid for the right to buy at the strike.'],
}
const DEF = { preset: 'ex' as string, mode: 'profit' as string, s: 2.97, legs: PRESETS.ex[1] }
const spot = (l: L[]) => { const k = l.filter((x) => x.kind !== 'stock').map((x) => x.strike); return k.length ? k.reduce((a, b) => a + b, 0) / k.length : (l[0]?.price ?? 50) }
export default function Strategies() {
  const [s, set] = useToolState(DEF)
  const result = attempt<Result>(() => {
    const legs = s.legs as f.Leg[], a = f.analyze(legs), pay = s.mode === 'payoff'
    const fn = (x: number) => (pay ? f.payoff(legs, x) : f.profit(legs, x)), one = (l: f.Leg, x: number) => (pay ? f.legPayoff(l, x) : f.legProfit(l, x))
    const mid = spot(s.legs), hi = Math.max(mid * 2, ...a.breakevens.map((b) => b * 1.3), s.s * 1.1), xs = [...new Set([0, ...a.kinks, ...a.breakevens, hi, ...f.linspace(0, hi, 60)])].filter((x) => x <= hi).sort((p, q) => p - q)
    const line = (g: (x: number) => number): XY[] => xs.map((x) => [x, g(x)])
    const ys = xs.map(fn), lo = Math.min(...ys, 0), up = Math.max(...ys, 0), pad = (up - lo) * 0.12 || 1
    const name = (l: f.Leg) => `${l.side === 'long' ? 'Long' : 'Short'} ${l.qty !== 1 ? `${trim(l.qty)} ` : ''}${l.kind}${l.kind === 'stock' ? '' : ` ${trim(l.strike)}`}`
    const S = trim(s.s), P = f.payoff(legs, s.s), G = f.profit(legs, s.s), t = (x: number) => num(x, 2).replace('−', '-')
    f.need(f.finite(s.s, 'the stock price') >= 0, 'The stock price cannot be negative.')
    return {
      stats: [{ label: `Profit at ${usd(s.s)}`, value: signed(usd, G), tone: G < 0 ? 'loss' : 'gain' }, { label: `Payoff at ${usd(s.s)}`, value: usd(P) }, { label: a.breakevens.length > 1 ? 'Breakevens' : 'Breakeven', value: a.breakevens.length ? a.breakevens.map((b) => usd(b)).join(' and ') : 'None' }, { label: 'Most you can gain', value: usd(a.maxGain) }, { label: 'Most you can lose', value: a.maxLoss === -Infinity ? 'Unlimited' : a.maxLoss < 0 ? usd(-a.maxLoss) : usd(0) }, { label: a.cost >= 0 ? 'Cost to open' : 'Cash received to open', value: usd(Math.abs(a.cost)) }],
      says: PRESETS[s.preset]?.[2] ?? 'Your own mix. Faint lines show each leg and the solid line adds them together.',
      chart: <Chart title={pay ? 'Payoff at expiration' : 'Profit at expiration'} x={{ label: 'Stock price at expiration', domain: [0, hi], fmt: (v) => usd(v, hi < 10 ? 1 : 0) }} y={{ label: pay ? 'Payoff' : 'Profit', fmt: (v) => usd(v, up - lo < 10 ? 1 : 0), domain: [lo - pad, up + pad] }}
        series={[...(legs.length > 1 ? legs.map((l, i) => ({ id: `l${i}`, label: name(l), faint: true, color: (['s2', 's3', 'mute'] as const)[i % 3], data: line((x) => one(l, x)) })) : []), { id: 't', label: pay ? 'Payoff' : 'Profit', signed: !pay, width: 3, color: 's1' as const, noLabel: legs.length === 1, data: line(fn) }]}
        points={[...(pay ? [] : a.breakevens.filter((b) => b <= hi).map((b) => ({ x: b, y: 0, label: `Breakeven ${usd(b)}`, color: 'ink' as const, pos: 'b' as const }))), { x: Math.min(s.s, hi), y: fn(Math.min(s.s, hi)), label: usd(fn(s.s)), name: 'Stock price at expiration', step: hi / 200, drag: (x) => set({ s: +Math.max(0, Math.min(hi, x)).toFixed(2) }) }]} />,
      controls: <Slider label="Stock price at expiration" v={s.s} set={(x) => set({ s: x })} min={0} max={+hi.toFixed(0)} step={+(hi / 200).toPrecision(1)} show={usd(s.s)} />,
      extra: <><Table title={`Each leg at ${usd(s.s)}`} head={['Leg', 'Price or premium', 'Payoff', 'Profit']} rows={legs.map((l) => ({ cells: [name(l), usd(l.price), usd(f.legPayoff(l, s.s)), signed(usd, f.legProfit(l, s.s))] }))} foot={['Total', '', usd(P), signed(usd, G)]} /><Explainer id="protective" /></>,
      steps: [
        ...legs.map((l) => { const q = l.qty === 1 ? '' : `${trim(l.qty)}\\times `, neg = l.side === 'short' ? '-' : '', v = f.legPayoff(l, s.s), body = l.kind === 'stock' ? S : l.kind === 'call' ? `\\max(0,\\ ${S} - ${trim(l.strike)})` : `\\max(0,\\ ${trim(l.strike)} - ${S})`
          return { title: name(l), tex: [`\\text{Payoff} = ${neg}${q}${l.kind === 'stock' ? 'S_T' : l.kind === 'call' ? '\\max(0,\\ S_T - K)' : '\\max(0,\\ K - S_T)'}`, `= ${neg}${q}${body} = ${t(v)}`, `\\text{Profit} = ${t(v)} ${l.side === 'long' ? '-' : '+'} ${q}${t(l.price)} = \\mathbf{${t(f.legProfit(l, s.s))}}`], note: l.side === 'long' ? undefined : 'Short positions flip the sign of the payoff, and you keep what you were paid.' } }),
        ...(legs.length > 1 ? [{ title: 'Add the legs', tex: [`\\text{Profit} = ${legs.map((l) => `(${t(f.legProfit(l, s.s))})`).join(' + ')} = \\mathbf{${t(G)}}`] }] : []),
        { title: 'Breakeven: where profit is zero', tex: [a.breakevens.length ? `S_T = \\mathbf{${a.breakevens.map((b) => t(b)).join(',\\ ')}}` : '\\text{Profit never crosses zero}'] },
      ],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'Class example', state: DEF }]} given={s.legs.map((l, i): [string, string] => [`Leg ${i + 1}`, `${l.side} ${l.kind}${l.kind === 'stock' ? ` at ${usd(l.price)}` : `, K ${trim(l.strike)}, premium ${usd(l.price)}`}`])}
    inputs={<><Select label="Strategy" v={s.preset} set={(p) => (PRESETS[p] ? set({ preset: p, legs: PRESETS[p][1], s: p === 'ex' ? 2.97 : +(spot(PRESETS[p][1]) * 1.2).toFixed(2) }) : set({ preset: p }))} options={[...Object.entries(PRESETS).map(([k, v]) => [k, v[0]] as const), ['custom', 'Your own mix']]} />
      <Segmented label="Show" v={s.mode} set={(mode) => set({ mode })} options={[['profit', 'Profit'], ['payoff', 'Payoff']]} />
      <Rows label="Legs" rows={s.legs} set={(legs) => set({ legs, preset: 'custom' })} blank={leg('long', 'call', 50, 3)} max={8} cols={[{ k: 'side', label: 'Side', options: [['long', 'Long'], ['short', 'Short']] }, { k: 'kind', label: 'Type', options: [['call', 'Call'], ['put', 'Put'], ['stock', 'Stock']] }, { k: 'strike', label: 'Strike' }, { k: 'price', label: 'Price' }, { k: 'qty', label: 'Qty' }]} />
      <p className="msg">For stock, Price is what you paid and the strike is ignored. Amounts are per share.</p></>} />
}
