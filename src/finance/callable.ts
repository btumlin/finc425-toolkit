import { type Bond, bondPrice, bondYield } from './bonds'
import { finite, need } from './solve'

export interface Redemption { kind: 'maturity' | 'call' | 'put'; years: number; price: number }
export interface RedemptionYield extends Redemption { y: number }

/** Yield to maturity and to each call and put date, plus the lowest of them. */
export function yieldTable(b: Bond, price: number, dates: Redemption[]) {
  const all: Redemption[] = [{ kind: 'maturity', years: b.years, price: b.face }, ...dates]
  const rows: RedemptionYield[] = all.map((d) => {
    need(finite(d.price, `the ${d.kind} price`) > 0, `The ${d.kind} price must be greater than zero.`)
    finite(d.years, `the ${d.kind} year`)
    need(d.kind === 'maturity' || d.years < b.years, `The ${d.kind} in year ${d.years} is not before maturity.`)
    return { ...d, y: bondYield(b, price, d.price, d.years) }
  })
  return { rows, worst: rows.reduce((a, r) => (r.y < a.y ? r : a)) }
}

/** Issuer's gain from calling now: what the remaining payments are worth, less what it pays to retire them. */
export function callGain(b: Bond, newYield: number, callPrice: number, costs = 0) {
  need(finite(callPrice, 'the call price') > 0, 'The call price must be greater than zero.')
  need(finite(costs, 'transaction costs') >= 0, 'Transaction costs cannot be negative.')
  const pv = bondPrice(b, newYield)
  return { pv, gross: pv - callPrice, net: pv - callPrice - costs }
}

/** Gain from calling `wait` years from now at `laterYield`, discounted back at today's yield. */
export function callLater(b: Bond, todayYield: number, laterYield: number, callPrice: number, wait: number, costs = 0) {
  need(finite(wait, 'the wait') > 0 && wait < b.years, 'The wait must be longer than zero and end before maturity.')
  const then = callGain({ ...b, years: b.years - wait }, laterYield, callPrice, costs)
  const factor = (1 + todayYield / b.m) ** (wait * b.m)
  return { ...then, factor, today: then.net / factor }
}

export interface TreeInput {
  b: Bond
  callPrice: number
  up: number
  down: number
  /** Probability of the high-rate state. */
  pUp: number
  /** Years before the first call. Zero means callable at once. */
  protection: number
}
/** One-step rate tree: rates jump to one of two levels, and the issuer calls if the bond is worth more than the call price. */
export function binomialCallable({ b, callPrice, up, down, pUp, protection }: TreeInput) {
  need(finite(pUp, 'the probability') >= 0 && pUp <= 1, 'The probability must be between 0% and 100%.')
  need(finite(protection, 'call protection') >= 0 && protection < b.years, 'Call protection must end before maturity.')
  const branch = (y: number) => {
    const straight = bondPrice(b, y)
    const ifCalled = protection === 0 ? callPrice : bondPrice(b, y, callPrice, protection)
    return { y, straight, ifCalled, callable: Math.min(straight, ifCalled), called: ifCalled < straight }
  }
  const hi = branch(up)
  const lo = branch(down)
  const straight = pUp * hi.straight + (1 - pUp) * lo.straight
  const callable = pUp * hi.callable + (1 - pUp) * lo.callable
  const straightYield = bondYield(b, straight)
  const callableYield = bondYield(b, callable)
  return { hi, lo, straight, callable, option: straight - callable, straightYield, callableYield, spread: callableYield - straightYield }
}

/** Price of a callable bond at one yield, if the issuer calls whenever that is cheaper. */
export function callableAt(b: Bond, callPrice: number, protection: number, y: number): number {
  const straight = bondPrice(b, y)
  return Math.min(straight, protection === 0 ? callPrice : bondPrice(b, y, callPrice, protection))
}
/** New yield at which calling just breaks even. */
export const breakEvenCallYield = (b: Bond, callPrice: number, costs: number) => bondYield(b, callPrice + costs)
