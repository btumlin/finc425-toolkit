import { finite, linspace, need, sum } from './solve'

export function hpr(p0: number, p1: number, cf: number): number {
  need(finite(p0, 'the starting price') > 0, 'The starting price must be greater than zero.')
  return (finite(p1, 'the ending price') - p0 + finite(cf, 'the cash flow')) / p0
}
export const hprEnd = (r: number, p0: number, cf: number) => p0 * (1 + r) - cf
export const hprCash = (r: number, p0: number, p1: number) => p0 * (1 + r) - p1
export function hprStart(r: number, p1: number, cf: number): number {
  need(finite(r, 'the return') > -1, 'The return must be greater than -100%.')
  return (p1 + cf) / (1 + r)
}

export function averages(rs: number[]) {
  need(rs.length > 0, 'Enter at least one return.')
  rs.forEach((r) => need(finite(r, 'each return') >= -1, 'A return cannot be below -100%.'))
  const growth = rs.reduce((a, r) => a * (1 + r), 1)
  const total = sum(rs)
  return {
    n: rs.length, growth,
    /** Compounded total (EAR style). */
    geoTotal: growth - 1,
    geoAvg: growth ** (1 / rs.length) - 1,
    /** Sum of simple returns (APR style). */
    arithTotal: total,
    arithAvg: total / rs.length,
  }
}
/** Value of $1 after each period. */
export const wealthPath = (rs: number[]) => rs.reduce<number[]>((a, r) => [...a, a[a.length - 1] * (1 + r)], [1])

export function checkProbs(ps: number[]) {
  need(ps.length > 0, 'Add at least one scenario.')
  ps.forEach((p) => need(finite(p, 'every probability') >= 0, 'Probabilities cannot be negative.'))
  const t = sum(ps)
  need(Math.abs(t - 1) < 1e-6, `Probabilities must total 100%. They total ${+(t * 100).toFixed(4)}% now.`)
}

export function scenario(ps: number[], rs: number[]) {
  checkProbs(ps)
  rs.forEach((r) => finite(r, 'every return'))
  const mean = sum(ps.map((p, i) => p * rs[i]))
  const rows = ps.map((p, i) => ({ p, r: rs[i], pr: p * rs[i], dev: rs[i] - mean, sq: p * (rs[i] - mean) ** 2 }))
  const variance = sum(rows.map((x) => x.sq))
  return { mean, variance, sd: Math.sqrt(variance), rows }
}

export function sharpe(er: number, rf: number, sd: number): number {
  need(finite(sd, 'the standard deviation') > 0, 'The standard deviation must be greater than zero.')
  return (finite(er, 'the expected return') - finite(rf, 'the risk-free rate')) / sd
}
export const sharpeReturn = (s: number, rf: number, sd: number) => rf + s * sd
export const sharpeRf = (s: number, er: number, sd: number) => er - s * sd
export function sharpeSd(s: number, er: number, rf: number) {
  need(s !== 0 && (er - rf) / s > 0, 'The Sharpe ratio and the excess return must have the same sign.')
  return (er - rf) / s
}

export function toReturns(prices: number[]): number[] {
  need(prices.length >= 2, 'Paste at least two prices.')
  prices.forEach((p) => need(finite(p, 'every price') > 0, 'Prices must be greater than zero.'))
  return prices.slice(1).map((p, i) => p / prices[i] - 1)
}
export const mean = (xs: number[]) => sum(xs) / xs.length
export function sampleVar(xs: number[]): number {
  need(xs.length >= 2, 'At least two observations are needed for a sample variance.')
  const m = mean(xs)
  return sum(xs.map((x) => (x - m) ** 2)) / (xs.length - 1)
}

/** Sharpe from prices. rfAnnual is a yearly rate and perYear is the number of observations per year. */
export function sharpeFromPrices(prices: number[], rfAnnual: number, perYear: number) {
  const rs = toReturns(prices)
  need(rs.length >= 2, 'Paste at least three prices so there are two returns to compare.')
  const avg = mean(rs)
  const sd = Math.sqrt(sampleVar(rs))
  const rf = finite(rfAnnual, 'the risk-free rate') / perYear
  const s = sharpe(avg, rf, sd)
  return { rs, avg, sd, rf, sharpe: s, annual: s * Math.sqrt(perYear) }
}

export function complete(erp: number, sdp: number, rf: number, y: number) {
  finite(erp, 'the expected return'); finite(rf, 'the risk-free rate'); finite(y, 'the risky share')
  need(finite(sdp, 'the standard deviation') > 0, 'The standard deviation must be greater than zero.')
  return { er: rf + y * (erp - rf), sd: Math.abs(y) * sdp, slope: (erp - rf) / sdp }
}
export function optimalRiskyShare(erp: number, sdp: number, rf: number, A: number): number {
  need(finite(A, 'risk aversion A') > 0, 'Risk aversion A must be greater than zero.')
  need(finite(sdp, 'the standard deviation') > 0, 'The standard deviation must be greater than zero.')
  return (finite(erp, 'the expected return') - finite(rf, 'the risk-free rate')) / (A * sdp ** 2)
}
/** Risky share that gives a target standard deviation. */
export function shareForRisk(target: number, sdp: number): number {
  need(finite(sdp, 'the standard deviation') > 0, 'The standard deviation must be greater than zero.')
  return finite(target, 'the target standard deviation') / sdp
}
/** Risky share that gives a target expected return. */
export function shareForReturn(target: number, erp: number, rf: number): number {
  need(finite(erp, 'the expected return') !== finite(rf, 'the risk-free rate'), 'The risky portfolio must earn something different from the risk-free rate.')
  return (finite(target, 'the target return') - rf) / (erp - rf)
}
/** Expected return on the capital allocation line at a given standard deviation. */
export const calReturn = (rf: number, slope: number, sd: number) => rf + slope * sd
export const utility = (er: number, sd: number, A: number) => er - 0.5 * A * sd ** 2
/** Points on the indifference curve through (sd, er). */
export const indifference = (er: number, sd: number, A: number, max: number) => {
  const u = utility(er, sd, A)
  return linspace(0, max, 61).map((s) => [s, u + 0.5 * A * s ** 2] as [number, number])
}
