import { annuity } from './tvm'
import { finite, linspace, need, root, sum } from './solve'

export interface Bond {
  face: number
  /** Annual coupon rate, decimal. */
  coupon: number
  years: number
  /** Coupons per year. */
  m: number
}

/** Whole number of coupon periods, or an explanation of why there isn't one. */
export function periods(years: number, m: number): number {
  finite(years, 'years')
  need(years > 0, 'Years must be greater than zero.')
  const n = Math.round(years * m)
  need(
    Math.abs(n - years * m) < 1e-6 && n > 0,
    `${years} years is not a whole number of coupon periods at ${m} per year.`,
  )
  need(n <= 1200, 'Maturity is too long. Use 100 years or less.')
  return n
}

export function checkBond(b: Bond) {
  need(finite(b.face, 'par value') > 0, 'Par value must be greater than zero.')
  need(finite(b.coupon, 'the coupon rate') >= 0, 'The coupon rate cannot be negative.')
  return periods(b.years, b.m)
}

/** Dollar coupon paid each period. */
export const couponPayment = (b: Bond) => (b.face * b.coupon) / b.m

export function flows(b: Bond, redemption = b.face, years = b.years): { t: number; cf: number }[] {
  const n = periods(years, b.m)
  const c = couponPayment(b)
  return Array.from({ length: n }, (_, k) => ({ t: k + 1, cf: c + (k + 1 === n ? redemption : 0) }))
}

/** Price at a quoted (bond-equivalent) annual yield. Redemption and years can be swapped for a call or put. */
export function bondPrice(b: Bond, ytm: number, redemption = b.face, years = b.years): number {
  checkBond(b)
  finite(ytm, 'the yield')
  need(ytm > -b.m, 'The yield is too negative.')
  const n = periods(years, b.m)
  const y = ytm / b.m
  return couponPayment(b) * annuity(y, n) + redemption * (1 + y) ** -n
}

export function bondYield(b: Bond, price: number, redemption = b.face, years = b.years): number {
  checkBond(b)
  need(finite(price, 'the price') > 0, 'The price must be greater than zero.')
  const y = root(
    (x) => bondPrice(b, x * b.m, redemption, years) - price,
    -0.5,
    3,
    'No yield gives this price. Check that the price and par value are on the same scale (per $100 or per $1,000).',
    1400,
  )
  return y * b.m
}

export function couponForPrice(b: Bond, ytm: number, price: number): number {
  const n = periods(b.years, b.m)
  const y = finite(ytm, 'the yield') / b.m
  const c = ((finite(price, 'the price') - b.face * (1 + y) ** -n) / annuity(y, n)) * (b.m / b.face)
  need(c >= 0, 'This price is below the value of par alone, so the coupon would have to be negative.')
  return c
}

/** Years to maturity (may be fractional, like a calculator's N). */
export function yearsForPrice(b: Bond, ytm: number, price: number): number {
  const y = finite(ytm, 'the yield') / b.m
  need(y > 0, 'The yield must be greater than zero to solve for maturity.')
  const k = couponPayment(b) / y
  const ratio = (k - b.face) / (k - finite(price, 'the price'))
  need(
    ratio > 1 && Number.isFinite(ratio),
    'No maturity gives this price. A bond only trades at a discount when its yield is above its coupon rate, and at a premium when it is below.',
  )
  return Math.log(ratio) / Math.log(1 + y) / b.m
}

export function faceForPrice(b: Bond, ytm: number, price: number): number {
  return finite(price, 'the price') / bondPrice({ ...b, face: 1 }, ytm)
}

export interface DurationRow {
  t: number
  years: number
  cf: number
  pv: number
  tpv: number
  /** t(t+1)CF/(1+y)^(t+2) */
  cx: number
}
export interface DurationResult {
  rows: DurationRow[]
  price: number
  sumTpv: number
  sumCx: number
  macPeriods: number
  mac: number
  mod: number
  cxPeriods: number
  cx: number
  /** Dollar change in price for one basis point, from modified duration. */
  pvbp: number
  /** Exact repriced change for +1bp (negative). */
  up1bp: number
}

export function duration(b: Bond, ytm: number): DurationResult {
  const price = bondPrice(b, ytm)
  const y = ytm / b.m
  const rows = flows(b).map(({ t, cf }) => {
    const pv = cf / (1 + y) ** t
    return { t, years: t / b.m, cf, pv, tpv: t * pv, cx: (t * (t + 1) * cf) / (1 + y) ** (t + 2) }
  })
  const sumTpv = sum(rows.map((r) => r.tpv))
  const sumCx = sum(rows.map((r) => r.cx))
  const macPeriods = sumTpv / price
  const mac = macPeriods / b.m
  const mod = modified(mac, ytm, b.m)
  const cxPeriods = sumCx / price
  return {
    rows, price, sumTpv, sumCx, macPeriods, mac, mod, cxPeriods,
    cx: cxPeriods / b.m ** 2,
    pvbp: mod * price * 0.0001,
    up1bp: bondPrice(b, ytm + 0.0001) - price,
  }
}

export const modified = (mac: number, ytm: number, m: number) => mac / (1 + ytm / m)

/** Percentage price change estimates. */
export function priceChange(mod: number, cx: number, dy: number) {
  finite(mod, 'duration')
  finite(cx, 'convexity')
  finite(dy, 'the yield change')
  const durationPart = -mod * dy
  const convexityPart = 0.5 * cx * dy ** 2
  return { durationPart, convexityPart, total: durationPart + convexityPart }
}

/** Price-yield curve with its two approximations, as [yield, price] points. */
export function priceYieldCurve(b: Bond, ytm: number, lo: number, hi: number, n = 121) {
  const d = duration(b, ytm)
  const at = (y: number) => priceChange(d.mod, d.cx, y - ytm)
  const ys = linspace(lo, hi, n)
  return {
    actual: ys.map((y) => [y, bondPrice(b, y)] as [number, number]),
    line: ys.map((y) => [y, d.price * (1 + at(y).durationPart)] as [number, number]),
    curve: ys.map((y) => [y, d.price * (1 + at(y).total)] as [number, number]),
  }
}

/* ---------- Immunization ---------- */

/** Weight in A so the portfolio duration hits the target. */
export function immunizeWeight(dA: number, dB: number, target: number): number {
  finite(dA, 'duration A')
  finite(dB, 'duration B')
  finite(target, 'the target duration')
  need(dA !== dB, 'Both bonds have the same duration, so no mix of them can change the portfolio duration.')
  return (target - dB) / (dA - dB)
}
export const portfolioDuration = (w: number, dA: number, dB: number) => w * dA + (1 - w) * dB

export interface ImmunizedPlan {
  pvLiability: number
  dA: number
  dB: number
  w: number
  priceA: number
  priceB: number
}
/** Fund a lump sum due in `horizon` years with two bonds, all valued at the same yield. */
export function immunize(a: Bond, b: Bond, y: number, liability: number, horizon: number): ImmunizedPlan {
  need(finite(liability, 'the liability') > 0, 'The liability must be greater than zero.')
  need(finite(horizon, 'the horizon') > 0, 'The horizon must be greater than zero.')
  const A = duration(a, y)
  const B = duration(b, y)
  return {
    pvLiability: liability / (1 + y / a.m) ** (horizon * a.m),
    dA: A.mac, dB: B.mac, priceA: A.price, priceB: B.price,
    w: immunizeWeight(A.mac, B.mac, horizon),
  }
}
/** Asset and liability values if every yield jumps to `yNew` right after purchase, holding weight w in A. */
export function shocked(a: Bond, b: Bond, p: ImmunizedPlan, w: number, liability: number, horizon: number, yNew: number) {
  const assets = p.pvLiability * ((w * bondPrice(a, yNew)) / p.priceA + ((1 - w) * bondPrice(b, yNew)) / p.priceB)
  const owed = liability / (1 + yNew / a.m) ** (horizon * a.m)
  return { assets, owed, surplus: assets - owed }
}

/** Annualized (bond-equivalent) realized yield when yields move once, right after purchase, and coupons reinvest at the new yield. */
export function realizedYield(b: Bond, y0: number, y1: number, horizon: number): number {
  need(horizon > 0, 'The horizon must be greater than zero.')
  return ((futureValueAfterMove(b, y1, horizon) / bondPrice(b, y0)) ** (1 / (horizon * b.m)) - 1) * b.m
}
/** Value at the horizon when the bond is repriced at y1 today and everything then earns y1. */
export const futureValueAfterMove = (b: Bond, y1: number, horizon: number) => bondPrice(b, y1) * (1 + y1 / b.m) ** (horizon * b.m)

/* ---------- Spreads ---------- */

export interface CurvePoint { years: number; y: number }

const sorted = (curve: CurvePoint[]) => {
  need(curve.length > 0, 'Add at least one Treasury yield.')
  curve.forEach((p) => { finite(p.years, 'each Treasury maturity'); finite(p.y, 'each Treasury yield') })
  const s = [...curve].sort((a, b) => a.years - b.years)
  s.forEach((p, i) => need(i === 0 || p.years !== s[i - 1].years, `The curve lists ${p.years} years twice.`))
  return s
}

/** Treasuries closest in maturity. Two results means a tie. */
export function closestTreasuries(curve: CurvePoint[], years: number): CurvePoint[] {
  const s = sorted(curve)
  finite(years, 'the bond maturity')
  const best = Math.min(...s.map((p) => Math.abs(p.years - years)))
  return s.filter((p) => Math.abs(Math.abs(p.years - years) - best) < 1e-9)
}

export function yieldSpread(ytm: number, curve: CurvePoint[], years: number) {
  finite(ytm, 'the bond yield')
  return closestTreasuries(curve, years).map((t) => ({ treasury: t, spread: ytm - t.y }))
}

export function interpolate(curve: CurvePoint[], years: number) {
  const s = sorted(curve)
  finite(years, 'the bond maturity')
  const hit = s.find((p) => p.years === years)
  if (hit) return { y: hit.y, lo: hit, hi: hit }
  const k = s.findIndex((p) => p.years > years)
  need(k > 0, `The curve has no Treasury on both sides of ${years} years, so there is nothing to interpolate between.`)
  const lo = s[k - 1]
  const hi = s[k]
  return { y: lo.y + ((hi.y - lo.y) * (years - lo.years)) / (hi.years - lo.years), lo, hi }
}

export function gSpread(ytm: number, curve: CurvePoint[], years: number) {
  const at = interpolate(curve, years)
  return { ...at, spread: finite(ytm, 'the bond yield') - at.y }
}

/** Bond yield implied by a known spread. */
export function ytmFromSpread(kind: 'yield' | 'g', spread: number, curve: CurvePoint[], years: number): number {
  finite(spread, 'the spread')
  if (kind === 'g') return interpolate(curve, years).y + spread
  const near = closestTreasuries(curve, years)
  need(near.length === 1, 'Two Treasuries are equally close, so one yield spread does not pin down a single bond yield. Use the G-spread instead.')
  return near[0].y + spread
}

/** Estimated % price change from a stated Macaulay duration. */
export const estimateChange = (mac: number, cx: number, ytm: number, m: number, dy: number) => priceChange(modified(mac, ytm, m), cx, dy).total
export function macFromChange(chg: number, cx: number, ytm: number, m: number, dy: number) {
  need(dy !== 0, 'The yield change must not be zero.')
  return ((0.5 * cx * dy ** 2 - chg) / dy) * (1 + ytm / m)
}
export function convexityFromChange(chg: number, mac: number, ytm: number, m: number, dy: number) {
  need(dy !== 0, 'The yield change must not be zero.')
  return (chg + modified(mac, ytm, m) * dy) / (0.5 * dy ** 2)
}
/** Duration bond A must have for a given weight and target. */
export function durationForWeight(w: number, other: number, target: number) {
  need(w !== 0, 'With a zero weight, this duration does not affect the portfolio.')
  return (target - (1 - w) * other) / w
}
