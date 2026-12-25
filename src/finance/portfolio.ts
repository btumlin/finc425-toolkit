import { checkProbs, mean, sampleVar, scenario, sharpe } from './returns'
import { finite, linspace, need, sum } from './solve'

export interface TwoAssets { e1: number; s1: number; e2: number; s2: number; rho: number }

const check = (a: TwoAssets) => {
  finite(a.e1, 'expected return 1'); finite(a.e2, 'expected return 2')
  need(finite(a.s1, 'standard deviation 1') >= 0 && finite(a.s2, 'standard deviation 2') >= 0, 'Standard deviations cannot be negative.')
  need(finite(a.rho, 'the correlation') >= -1 && a.rho <= 1, 'The correlation must be between -1 and 1.')
}

/** w is the weight in asset 1. */
export function mix(a: TwoAssets, w: number) {
  check(a)
  finite(w, 'the weight')
  const x = w * a.s1
  const z = (1 - w) * a.s2
  const variance = Math.max(0, x ** 2 + z ** 2 + 2 * x * z * a.rho)
  return { w, er: w * a.e1 + (1 - w) * a.e2, variance, sd: Math.sqrt(variance) }
}

export function minVariance(a: TwoAssets) {
  check(a)
  const c = a.rho * a.s1 * a.s2
  const d = a.s1 ** 2 + a.s2 ** 2 - 2 * c
  need(d > 1e-12, 'Every mix has the same risk, so there is no single minimum-variance portfolio.')
  return mix(a, (a.s2 ** 2 - c) / d)
}

export function tangency(a: TwoAssets, rf: number) {
  check(a)
  const R1 = a.e1 - finite(rf, 'the risk-free rate')
  const R2 = a.e2 - rf
  const c = a.s1 * a.s2 * a.rho
  const d = R1 * a.s2 ** 2 + R2 * a.s1 ** 2 - (R1 + R2) * c
  need(Math.abs(d) > 1e-14, 'No tangency portfolio exists for these inputs.')
  const p = mix(a, (R1 * a.s2 ** 2 - R2 * c) / d)
  need(p.sd > 1e-9, 'This mix has no risk at all, so its Sharpe ratio is not defined.')
  need(p.er > rf, 'The best mix does not beat the risk-free rate, so there is no tangency portfolio worth holding.')
  return { ...p, sharpe: sharpe(p.er, rf, p.sd) }
}

/** Weight in asset 1 that gives a target expected return. */
export const weightForReturn = (a: TwoAssets, er: number) => { need(a.e1 !== a.e2, 'Both assets have the same expected return.'); return (er - a.e2) / (a.e1 - a.e2) }
export const opportunitySet = (a: TwoAssets, lo = 0, hi = 1, n = 101) => linspace(lo, hi, n).map((w) => mix(a, w))

export function jointScenario(ps: number[], r1: number[], r2: number[], w: number) {
  checkProbs(ps)
  const a = scenario(ps, r1)
  const b = scenario(ps, r2)
  const rows = ps.map((p, i) => ({ p, d1: a.rows[i].dev, d2: b.rows[i].dev, cross: p * a.rows[i].dev * b.rows[i].dev }))
  const cov = sum(rows.map((r) => r.cross))
  need(a.sd > 0 && b.sd > 0, 'One asset has the same return in every scenario, so the correlation is not defined.')
  const rho = cov / (a.sd * b.sd)
  const assets: TwoAssets = { e1: a.mean, s1: a.sd, e2: b.mean, s2: b.sd, rho: Math.max(-1, Math.min(1, rho)) }
  return { a, b, rows, cov, rho, assets, portfolio: mix(assets, w) }
}

export function rSquared(beta: number, varM: number, varE: number) {
  finite(beta, 'beta')
  need(finite(varM, 'market variance') >= 0 && finite(varE, 'firm-specific variance') >= 0, 'Variances cannot be negative.')
  const systematic = beta ** 2 * varM
  const total = systematic + varE
  need(total > 0, 'Total variance is zero, so R squared is not defined.')
  return { systematic, firm: varE, total, sd: Math.sqrt(total), r2: systematic / total }
}
export function firmVarFromR2(beta: number, varM: number, r2: number) {
  need(finite(r2, 'R squared') > 0 && r2 <= 1, 'R squared must be above 0% and at most 100%.')
  return (beta ** 2 * varM * (1 - r2)) / r2
}
export function betaFromR2(varM: number, varE: number, r2: number) {
  need(finite(r2, 'R squared') >= 0 && r2 < 1, 'R squared must be at least 0% and below 100%.')
  need(varM > 0, 'Market variance must be greater than zero.')
  return Math.sqrt((r2 * varE) / ((1 - r2) * varM))
}

/** Index-model regression of stock excess returns on market excess returns. */
export function regress(stock: number[], market: number[], rf: number) {
  need(stock.length === market.length, `The two lists have different lengths (${stock.length} and ${market.length}).`)
  need(stock.length >= 3, 'Paste at least three pairs of returns.')
  const x = market.map((m) => finite(m, 'every market return') - rf)
  const y = stock.map((s) => finite(s, 'every stock return') - rf)
  const mx = mean(x)
  const my = mean(y)
  const varM = sampleVar(x)
  need(varM > 0, 'The market return never changes, so beta is not defined.')
  const cov = sum(x.map((v, i) => (v - mx) * (y[i] - my))) / (x.length - 1)
  const beta = cov / varM
  const total = sampleVar(y)
  const firm = Math.max(0, total - beta ** 2 * varM)
  return {
    x, y, beta, cov, varM, alpha: my - beta * mx, fitted: (v: number) => my + beta * (v - mx), meanX: mx, meanY: my,
    ...rSquared(beta, varM, firm),
  }
}
