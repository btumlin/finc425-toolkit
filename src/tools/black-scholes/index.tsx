import { num, pct, pctT, trim, usd, work } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { Num, Segmented } from '../../components/Inputs'
import { Table } from '../../components/Table'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'

type K = keyof f.BsInput
const DEF = { solve: 'call' as string, S: 100, K: 95, T: 0.25, r: 10, sigma: 50, call: 13.6953, axis: 'S' as string }
const INFO: Record<K, [string, string | undefined, [number, number, number], string]> = {
  S: ['Stock price', '$', [10, 200, 1], 'A higher stock price raises the call'], K: ['Strike price', '$', [10, 200, 1], 'A higher strike lowers the call'], T: ['Years to expiration', undefined, [0.02, 3, 0.01], 'More time raises the call'], r: ['Risk-free rate', '%', [0, 20, 0.25], 'A higher rate raises the call'], sigma: ['Volatility', '%', [1, 120, 1], 'More volatility raises the call'],
}
const isPct = (k: K) => k === 'r' || k === 'sigma'
export default function BlackScholes() {
  const [s, set] = useToolState(DEF)
  const k = s.solve in INFO ? (s.solve as K) : null
  const got = attempt(() => {
    const x: f.BsInput = { S: s.S, K: s.K, T: s.T, r: s.r / 100, sigma: s.sigma / 100 }
    if (k) x[k] = 1, x[k] = f.bsImplied(x, k, s.call)
    return { x, b: f.blackScholes(x) }
  })
  const disp = (q: K, x: number) => (isPct(q) ? x * 100 : x)
  const pick = (q: string) => q !== s.solve && set({ solve: q, ...(got.ok ? (k ? { [k]: +disp(k, got.v.x[k]).toPrecision(8) } : { call: +got.v.b.call.toPrecision(9) }) : {}) })
  const result = attempt<Result>(() => {
    if (!got.ok) throw new f.FinError(got.error)
    const { x, b } = got.v
    const ax = (s.axis in INFO ? s.axis : 'S') as K, cur = x[ax]
    const lo = ax === 'S' || ax === 'K' ? cur * 0.4 : ax === 'T' ? 0.005 : ax === 'r' ? 0 : 0.01, hi = ax === 'S' || ax === 'K' ? cur * 1.6 : ax === 'T' ? Math.max(1, cur * 2) : ax === 'r' ? Math.max(0.2, cur * 1.5) : Math.max(1, cur * 1.5)
    const xs = f.linspace(lo, hi, 100), at = (v: number) => f.blackScholes({ ...x, [ax]: v }).call, fmt = (v: number) => (isPct(ax) ? pct(v, 0) : ax === 'T' ? trim(v, 2) : usd(v, 0))
    const bump: [K, number, string][] = [['S', 1, '+$1'], ['K', 1, '+$1'], ['T', 0.1, '+0.1 year'], ['r', 0.01, '+1%'], ['sigma', 0.01, '+1%']]
    return {
      stats: [k ? { label: INFO[k][0], value: isPct(k) ? pct(x[k]) : num(x[k]) } : { label: 'Call price', value: usd(b.call) }, ...(k ? [{ label: 'Call price', value: usd(b.call) }] : []), { label: 'd1', value: num(b.d1) }, { label: 'd2', value: num(b.d2) }, { label: 'N(d1)', value: num(b.Nd1) }, { label: 'N(d2)', value: num(b.Nd2) }, { label: 'Put price', value: usd(b.put), note: 'Extension: not in slides' }],
      says: `The call is worth ${usd(b.call)}. ${usd(Math.max(0, x.S - x.K))} is value you could collect by exercising now, and the rest pays for time and volatility.`,
      chart: <Chart title={`Call price by ${INFO[ax][0].toLowerCase()}`} x={{ label: INFO[ax][0], fmt, domain: [lo, hi] }} y={{ label: 'Option value', fmt: (v) => usd(v, 0) }} series={[{ id: 'c', label: 'Call price', data: xs.map((v) => [v, at(v)]) }, ...(ax === 'S' || ax === 'K' ? [{ id: 'i', label: 'Value if exercised now', color: 'mute' as const, dash: '5 4', noLabel: true, data: xs.map((v) => [v, Math.max(0, ax === 'S' ? v - x.K : x.S - v)] as [number, number]) }] : [])]}
        points={[{ x: cur, y: b.call, label: usd(b.call), pos: 'l', name: INFO[ax][0], step: (hi - lo) / 200, drag: ax === k ? undefined : (v) => set({ [ax]: +disp(ax, Math.max(lo + 1e-6, Math.min(hi, v))).toPrecision(4) }) }]} />,
      controls: <Segmented label="Horizontal axis" v={ax as string} set={(axis) => set({ axis })} options={[['S', 'Stock'], ['K', 'Strike'], ['T', 'Time'], ['r', 'Rate'], ['sigma', 'Volatility']]} />,
      extra: <Table title="What moves the price" head={['Input', 'Change', 'New call price', 'Effect']} rows={bump.map(([q, d, l]) => { const n = f.blackScholes({ ...x, [q]: x[q] + d }).call; return { cells: [INFO[q][0], l, usd(n), `${n >= b.call ? '+' : ''}${usd(n - b.call)}`] } })} />,
      steps: [
        work('Find d1', 'd_1', '\\frac{\\ln(@S/@K) + (@r + @v^2/2)\\,@T}{@v\\sqrt{@T}}', { S: ['S', trim(x.S)], K: ['K', trim(x.K)], r: ['r', trim(x.r, 6)], v: ['\\sigma', trim(x.sigma, 6)], T: ['T', trim(x.T, 6)] }, num(b.d1)),
        work('Find d2', 'd_2', '@d - @v\\sqrt{@T}', { d: ['d_1', num(b.d1)], v: ['\\sigma', trim(x.sigma, 6)], T: ['T', trim(x.T, 6)] }, num(b.d2)),
        { title: 'Look up the normal probabilities', tex: [`N(${num(b.d1).replace('−', '-')}) = \\mathbf{${num(b.Nd1)}}\\qquad N(${num(b.d2).replace('−', '-')}) = \\mathbf{${num(b.Nd2)}}`] },
        work('Price the call', 'C', '@S\\,N(d_1) - @K e^{-@r \\times @T} N(d_2)', { S: ['S', trim(x.S)], K: ['K', trim(x.K)], r: ['r', trim(x.r, 6)], T: ['T', trim(x.T, 6)] }, usd(b.call), `That is ${trim(x.S)} × ${num(b.Nd1)} − ${num(b.pvK)} × ${num(b.Nd2)}.${k ? ` The calculator searched for the ${INFO[k][0].toLowerCase()} that gives this price.` : ''}`),
        work('Put, by put-call parity (extension: not in slides)', 'P', '@C - @S + @K e^{-@r \\times @T}', { C: ['C', num(b.call)], S: ['S', trim(x.S)], K: ['K', trim(x.K)], r: ['r', trim(x.r, 6)], T: ['T', trim(x.T, 6)] }, usd(b.put)),
      ],
    }
  })
  const keys = Object.keys(INFO) as K[]
  return <ToolPage state={s} set={set} result={got.ok ? result : got} examples={[{ label: 'Class-style example', state: DEF }]} given={[...keys.filter((q) => q !== k).map((q): [string, string] => [INFO[q][0], isPct(q) ? pctT(s[q] / 100) : trim(s[q])]), ...(k ? [['Call price', usd(s.call)] as [string, string]] : [])]}
    inputs={<>{keys.map((q) => <Num key={q} label={INFO[q][0]} v={s[q]} set={(v) => set({ [q]: v })} unit={INFO[q][1]} slider={INFO[q][2]} hint={k === q ? undefined : INFO[q][3]} solving={k === q} solved={got.ok && k === q ? num(disp(q, got.v.x[q])) : undefined} onSolve={() => pick(q)} />)}
      <Num label="Call price" v={s.call} set={(call) => set({ call })} unit="$" solving={!k} solved={got.ok ? num(got.v.b.call) : undefined} onSolve={() => pick('call')} hint={k ? 'Known price' : 'Press Solve on another field to back it out of a known price'} /></>} />
}
