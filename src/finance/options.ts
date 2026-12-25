import { finite, need, root } from './solve'

export type LegKind = 'stock' | 'call' | 'put'
export interface Leg {
  kind: LegKind
  side: 'long' | 'short'
  /** Strike for options. Ignored for stock. */
  strike: number
  /** Premium per share for options, purchase price for stock. */
  price: number
  qty: number
}

const sign = (l: Leg) => (l.side === 'long' ? 1 : -1)
export function legPayoff(l: Leg, s: number): number {
  const v = l.kind === 'stock' ? s : l.kind === 'call' ? Math.max(0, s - l.strike) : Math.max(0, l.strike - s)
  return sign(l) * l.qty * v
}
export const legProfit = (l: Leg, s: number) => legPayoff(l, s) - sign(l) * l.qty * l.price

export function checkLegs(legs: Leg[]) {
  need(legs.length > 0, 'Add at least one leg.')
  legs.forEach((l, i) => {
    need(finite(l.qty, `the quantity of leg ${i + 1}`) > 0, 'Each quantity must be greater than zero. Use short to sell.')
    need(finite(l.price, `the price of leg ${i + 1}`) >= 0, 'Prices and premiums cannot be negative.')
    if (l.kind !== 'stock') need(finite(l.strike, `the strike of leg ${i + 1}`) > 0, 'Strikes must be greater than zero.')
  })
}
export const payoff = (legs: Leg[], s: number) => legs.reduce((a, l) => a + legPayoff(l, s), 0)
export const profit = (legs: Leg[], s: number) => legs.reduce((a, l) => a + legProfit(l, s), 0)
/** Cash paid to open the position. Negative means cash received. */
export const netCost = (legs: Leg[]) => legs.reduce((a, l) => a + sign(l) * l.qty * l.price, 0)

/** Exact breakevens and extremes, read off the kinks of the piecewise-linear profit line. */
export function analyze(legs: Leg[]) {
  checkLegs(legs)
  const kinks = [...new Set([0, ...legs.filter((l) => l.kind !== 'stock').map((l) => l.strike)])].sort((a, b) => a - b)
  const last = kinks[kinks.length - 1]
  const f = (s: number) => profit(legs, s)
  const slope = f(last + 1) - f(last)
  const vals = kinks.map(f)
  const be: number[] = []
  const add = (s: number) => { if (s >= 0 && !be.some((x) => Math.abs(x - s) < 1e-7)) be.push(s) }
  kinks.forEach((k, i) => {
    if (Math.abs(vals[i]) < 1e-9) add(k)
    if (i + 1 < kinks.length && vals[i] * vals[i + 1] < 0)
      add(k + ((kinks[i + 1] - k) * -vals[i]) / (vals[i + 1] - vals[i]))
  })
  if (Math.abs(slope) > 1e-9 && -vals[vals.length - 1] / slope > 0) add(last - vals[vals.length - 1] / slope)
  return {
    breakevens: be.sort((a, b) => a - b),
    maxGain: slope > 1e-9 ? Infinity : Math.max(...vals),
    maxLoss: slope < -1e-9 ? -Infinity : Math.min(...vals),
    cost: netCost(legs),
    kinks,
  }
}

/** Standard normal CDF (Hart 1968, as given by West 2005; about 1e-15). */
export function normCdf(x: number): number {
  const z = Math.abs(x)
  let c = 0
  if (z <= 37) {
    const e = Math.exp((-z * z) / 2)
    if (z < 7.07106781186547) {
      let b = 3.52624965998911e-2 * z + 0.700383064443688
      b = b * z + 6.37396220353165
      b = b * z + 33.912866078383
      b = b * z + 112.079291497871
      b = b * z + 221.213596169931
      b = b * z + 220.206867912376
      c = e * b
      b = 8.83883476483184e-2 * z + 1.75566716318264
      b = b * z + 16.064177579207
      b = b * z + 86.7807322029461
      b = b * z + 296.564248779674
      b = b * z + 637.333633378831
      b = b * z + 793.826512519948
      b = b * z + 440.413735824752
      c /= b
    } else {
      let b = z + 0.65
      b = z + 4 / b
      b = z + 3 / b
      b = z + 2 / b
      b = z + 1 / b
      c = e / b / 2.506628274631
    }
  }
  return x > 0 ? 1 - c : c
}

export interface BsInput { S: number; K: number; T: number; r: number; sigma: number }
export function blackScholes({ S, K, T, r, sigma }: BsInput) {
  need(finite(S, 'the stock price') > 0, 'The stock price must be greater than zero.')
  need(finite(K, 'the strike') > 0, 'The strike must be greater than zero.')
  need(finite(T, 'time to expiration') > 0, 'Time to expiration must be greater than zero.')
  need(finite(sigma, 'volatility') > 0, 'Volatility must be greater than zero.')
  finite(r, 'the risk-free rate')
  const d1 = (Math.log(S / K) + (r + sigma ** 2 / 2) * T) / (sigma * Math.sqrt(T))
  const d2 = d1 - sigma * Math.sqrt(T)
  const pvK = K * Math.exp(-r * T)
  const Nd1 = normCdf(d1)
  const Nd2 = normCdf(d2)
  const call = S * Nd1 - pvK * Nd2
  return { d1, d2, Nd1, Nd2, pvK, call, put: call - S + pvK }
}
/** Find the input that produces a given call price. */
export function bsImplied(x: BsInput, key: keyof BsInput, call: number): number {
  need(finite(call, 'the call price') > 0, 'The call price must be greater than zero.')
  const range: Record<keyof BsInput, [number, number]> = {
    S: [1e-6, x.K * 5 + call * 2], K: [1e-6, x.S * 20], T: [1e-6, 50], r: [-0.5, 2], sigma: [1e-4, 10],
  }
  const [lo, hi] = range[key]
  return root((v) => blackScholes({ ...x, [key]: v }).call - call, lo, hi, 'No value of this input produces that call price.', 600)
}
