import { useEffect, useMemo, useRef, useState } from 'react'
import { num, pct, trim, usd } from '../app/format'
import * as f from '../finance'
import { Chart, type ChartProps, type XY } from './Chart'
import { trackFill } from './Inputs'
import type { ExplainerId } from './Explainer'

interface Scene { frame: (t: number) => ChartProps; captions: [from: number, text: string][] }
const ease = (x: number) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v) }
/** Progress of t through the window a..b. */
const seg = (t: number, a: number, b: number) => ease((t - a) / (b - a))

const B: f.Bond = { face: 100, coupon: 0.06, years: 10, m: 1 }
const B20: f.Bond = { face: 100, coupon: 0.06, years: 20, m: 2 }
const MIX: f.TwoAssets = { e1: 0.12, s1: 0.22, e2: 0.05, s2: 0.1, rho: 1 }

const SCENES: Record<ExplainerId, () => Scene> = {
  balance: () => ({
    captions: [[0, 'A zero-coupon bond pays once, so it balances at maturity.'], [0.22, 'Add coupons and some value arrives early.'], [0.5, 'The balance point slides toward today. That point is Macaulay duration.'], [0.75, 'Raise the yield and distant payments shrink, so duration falls again.']],
    frame: (t) => {
      const coupon = 0.12 * seg(t, 0.2, 0.68), y = 0.05 + 0.09 * seg(t, 0.74, 0.97), b = { ...B, coupon }, d = f.duration(b, y)
      return { title: 'Balance point', x: { label: 'Years', domain: [0, 10.7], fmt: (v) => trim(v, 0) }, y: { label: `Present value (coupon ${pct(coupon, 1)}, yield ${pct(y, 1)})`, domain: [0, 75], fmt: (v) => trim(v, 0) }, bars: d.rows.map((r, i) => ({ x: r.years, y: r.pv, w: 0.72, color: i === 9 ? 's1' as const : 's2' as const })), fulcrum: { x: d.mac, label: `${num(d.mac, 2)} years` } }
    },
  }),
  curve: () => {
    const c = f.priceYieldCurve(B20, 0.06, 0.01, 0.11, 91), d = f.duration(B20, 0.06)
    return {
      captions: [[0, 'Duration treats the price-yield curve as a straight line.'], [0.2, 'For a small move, the line is close.'], [0.42, 'For a big move, the line falls below the real price.'], [0.65, 'It misses low on the other side too.'], [0.86, 'The gap is convexity, and it always helps the holder of a plain bond.']],
      frame: (t) => {
        const dy = t < 0.55 ? 0.005 * seg(t, 0.12, 0.28) + 0.043 * seg(t, 0.38, 0.55) : 0.048 - 0.096 * seg(t, 0.62, 0.84), y = 0.06 + dy, p = f.bondPrice(B20, y), l = d.price * (1 + f.priceChange(d.mod, d.cx, dy).durationPart)
        return { title: 'Duration line and actual curve', x: { label: 'Yield', domain: [0.01, 0.11], fmt: (v) => pct(v, 0) }, y: { label: 'Price per $100', domain: [35, 195], fmt: (v) => num(v, 0) }, series: [{ id: 'a', label: 'Actual price', color: 'ink', width: 3, data: c.actual }, { id: 'l', label: 'Duration line', color: 's2', dash: '7 4', data: c.line }], gaps: Math.abs(p - l) > 1 ? [{ x: y, y0: p, y1: l, label: `Miss ${num(p - l, 2)}`, color: 's1' }] : [], points: [{ x: y, y: p, color: 's1' }] }
      },
    }
  },
  diversify: () => ({
    captions: [[0, 'With a correlation of 1, mixing two assets only averages their risk.'], [0.25, 'As correlation falls, the curve bends left.'], [0.55, 'The same returns now come with less risk.'], [0.83, 'At a correlation of −1, one mix has no risk at all.']],
    frame: (t) => {
      const rho = 1 - 2 * seg(t, 0.15, 0.88), a = { ...MIX, rho }, set = f.opportunitySet(a).map((p): XY => [p.sd, p.er]), straight = f.opportunitySet({ ...MIX, rho: 1 }, 0, 1, 2).map((p): XY => [p.sd, p.er]), g = rho < 0.4 ? f.minVariance(a) : null
      return { title: 'Opportunity set', x: { label: 'Standard deviation', domain: [0, 0.26], fmt: (v) => pct(v, 0) }, y: { label: `Expected return (correlation ${num(rho, 2)})`, domain: [0.035, 0.135], fmt: (v) => pct(v, 0) }, series: [{ id: 's', label: 'Correlation 1', faint: true, color: 'mute', noLabel: true, data: straight }, { id: 'o', label: 'Opportunity set', noLabel: true, width: 3, data: set }], points: [{ x: a.s1, y: a.e1, label: 'Stock', color: 'ink' }, { x: a.s2, y: a.e2, label: 'Bond', color: 'ink', pos: 'b' }, ...(g ? [{ x: g.sd, y: g.er, label: `Lowest risk ${pct(g.sd, 1)}`, color: 's3' as const, pos: 'b' as const }] : [])] }
    },
  }),
  tangency: () => {
    const a = { ...MIX, rho: 0.1 }, rf = 0.03, T = f.tangency(a, rf), set = f.opportunitySet(a).map((p): XY => [p.sd, p.er])
    return {
      captions: [[0, 'Draw a line from the risk-free rate to any mix on the curve.'], [0.25, 'Its slope is the Sharpe ratio. A steeper line pays more for each unit of risk.'], [0.58, 'The steepest line just touches the curve. That mix is the tangency portfolio.'], [0.8, 'Go past it and the slope drops again.']],
      frame: (t) => {
        const w = T.w * seg(t, 0.1, 0.6) + (1 - T.w) * (seg(t, 0.78, 0.9) - seg(t, 0.92, 1)), p = f.mix(a, w), s = f.sharpe(p.er, rf, p.sd)
        return { title: 'Tangency', x: { label: 'Standard deviation', domain: [0, 0.26], fmt: (v) => pct(v, 0) }, y: { label: `Expected return (Sharpe ratio ${num(s, 3)})`, domain: [0.015, 0.15], fmt: (v) => pct(v, 0) }, series: [{ id: 'o', label: 'Opportunity set', width: 3, noLabel: true, data: set }, { id: 'c', label: 'Capital allocation line', color: 's2', noLabel: true, data: [[0, rf], [0.26, f.sharpeReturn(s, rf, 0.26)]] }], points: [{ x: 0, y: rf, label: 'Risk-free', color: 'mute', pos: 'r' }, { x: p.sd, y: p.er, label: Math.abs(w - T.w) < 0.005 ? `Tangency: ${pct(T.w, 0)} stock` : `${pct(w, 0)} stock`, color: 's2', pos: 't', r: 7 }] }
      },
    }
  },
  protective: () => {
    const stock: f.Leg = { kind: 'stock', side: 'long', strike: 0, price: 50, qty: 1 }, put: f.Leg = { kind: 'put', side: 'long', strike: 50, price: 3, qty: 1 }, xs = f.linspace(20, 80, 61)
    const line = (g: (x: number) => number, k: number): XY[] => xs.filter((x) => x <= 20 + 60 * k + 1e-9).map((x) => [x, g(x)])
    const all = f.analyze([stock, put])
    return {
      captions: [[0, 'You own a stock bought at $50. Every dollar down is a dollar lost.'], [0.3, 'Buy a put with a $50 strike for $3. It gains when the stock falls.'], [0.58, 'Add the two together at every price.'], [0.8, 'Your loss stops at $3, and you keep the upside above $53.']],
      frame: (t) => {
        const both = seg(t, 0.56, 0.78), k = seg(t, 0.28, 0.5)
        return { title: 'Protective put', x: { label: 'Stock price at expiration', domain: [20, 80], fmt: (v) => usd(v, 0) }, y: { label: 'Profit', domain: [-34, 34], fmt: (v) => usd(v, 0) }, series: [{ id: 's', label: 'Stock', color: 's2', noLabel: true, faint: both > 0.5, data: line((x) => f.legProfit(stock, x), Math.max(0.02, seg(t, 0, 0.18))) }, ...(k > 0.02 ? [{ id: 'p', label: 'Put', color: 's3' as const, noLabel: true, faint: both > 0.5, data: line((x) => f.legProfit(put, x), k) }] : []), ...(both > 0.02 ? [{ id: 'b', label: 'Stock + put', width: 4, signed: true, noLabel: true, data: xs.map((x): XY => [x, f.legProfit(stock, x) + both * f.legProfit(put, x)]) }] : [])], points: t > 0.8 ? [{ x: all.breakevens[0], y: 0, label: `Breakeven ${usd(all.breakevens[0])}`, color: 'ink', pos: 'r' }, { x: 32, y: all.maxLoss, label: `Floor ${usd(all.maxLoss)}`, color: 'ink', pos: 'b' }] : [] }
      },
    }
  },
}

export default function ExplainerPlayer({ id, title, seconds, close }: { id: ExplainerId; title: string; seconds: number; close: () => void }) {
  const scene = useMemo(() => SCENES[id](), [id])
  const still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const [t, setT] = useState(0)
  const [on, setOn] = useState(!still)
  const pos = useRef(0)
  useEffect(() => {
    if (!on) return
    let raf = 0, last = performance.now()
    const tick = (now: number) => {
      pos.current = Math.min(1, pos.current + Math.max(0, Math.min(100, now - last)) / (seconds * 1000)); last = now
      setT(pos.current)
      if (pos.current < 1) raf = requestAnimationFrame(tick)
      else setOn(false)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [on, seconds])
  const seek = (v: number) => { pos.current = v; setT(v) }
  const i = Math.max(0, scene.captions.findLastIndex((c) => t >= c[0]))
  const stops = scene.captions.map((_, j) => (scene.captions[j + 1]?.[0] ?? 1.001) - 0.001)
  return (
    <div>
      <h2>{title}</h2>
      <p className="caption" aria-live="polite">{scene.captions[i][1]}</p>
      <Chart {...scene.frame(t)} />
      <div className="player">
        {still ? <button type="button" className="btn small" onClick={() => seek(stops[(stops.findIndex((x) => t < x) + stops.length) % stops.length] ?? 0)}>{t >= 1 ? 'Start over' : 'Next'}</button>
          : <button type="button" className="btn small" onClick={() => { if (!on && t >= 1) seek(0); setOn(!on) }}>{on ? 'Pause' : t >= 1 ? 'Replay' : 'Play'}</button>}
        <input type="range" aria-label="Position in the explainer" min={0} max={1} step={0.005} style={trackFill(t, 0, 1)} value={t} onChange={(e) => { setOn(false); seek(Number(e.target.value)) }} />
        <button type="button" className="btn small" onClick={close}>Close</button>
      </div>
    </div>
  )
}
