import { finite, need } from './solve'

export const capm = (rf: number, beta: number, rm: number) =>
  finite(rf, 'the risk-free rate') + finite(beta, 'beta') * (finite(rm, 'the market return') - rf)
export function capmBeta(er: number, rf: number, rm: number) {
  need(rm !== rf, 'The market return equals the risk-free rate, so beta cannot be found.')
  return (er - rf) / (rm - rf)
}
export function capmMarket(er: number, rf: number, beta: number) {
  need(beta !== 0, 'With a beta of zero the market return does not matter, so it cannot be found.')
  return rf + (er - rf) / beta
}
export function capmRf(er: number, beta: number, rm: number) {
  need(beta !== 1, 'With a beta of one the risk-free rate cancels out, so it cannot be found.')
  return (er - beta * rm) / (1 - beta)
}
/** Forecast return minus the return CAPM requires. */
export const alpha = (forecast: number, required: number) => finite(forecast, 'the forecast return') - required
export function betaFromCov(cov: number, varM: number) {
  need(finite(varM, 'market variance') > 0, 'Market variance must be greater than zero.')
  return finite(cov, 'the covariance') / varM
}

export interface FF3 { rf: number; rm: number; b: number; bSmb: number; smb: number; bHml: number; hml: number }
export function ff3(x: FF3) {
  const market = finite(x.b, 'market beta') * (finite(x.rm, 'the market return') - finite(x.rf, 'the risk-free rate'))
  const size = finite(x.bSmb, 'SMB beta') * finite(x.smb, 'the SMB premium')
  const value = finite(x.bHml, 'HML beta') * finite(x.hml, 'the HML premium')
  return { market, size, value, er: x.rf + market + size + value }
}

export interface AptInput { rf: number; f1: number; f2: number; b1: number; b2: number; offered: number }
/**
 * Mimicking portfolio: hold b1 of factor portfolio 1, b2 of factor portfolio 2 and the rest in T-bills.
 * It has the same factor betas as the asset, so any return gap is an arbitrage.
 */
export function aptMimic(x: AptInput) {
  finite(x.rf, 'the risk-free rate'); finite(x.f1, 'factor 1 return'); finite(x.f2, 'factor 2 return')
  finite(x.b1, 'beta 1'); finite(x.b2, 'beta 2'); finite(x.offered, 'the offered return')
  const wRf = 1 - x.b1 - x.b2
  const fair = x.b1 * x.f1 + x.b2 * x.f2 + wRf * x.rf
  const gap = x.offered - fair
  return { w1: x.b1, w2: x.b2, wRf, fair, gap, arbitrage: Math.abs(gap) > 1e-9 }
}
/** The arbitrage, position by position. Positive dollars are long. Each `later` is the expected value of the position. */
export function aptTrade(x: AptInput, amount: number) {
  const a = aptMimic(x), dir = a.gap > 0 ? 1 : -1
  finite(amount, 'the amount')
  const legs = [['Asset', 1, x.offered], ['Factor portfolio 1', -a.w1, x.f1], ['Factor portfolio 2', -a.w2, x.f2], ['T-bills', -a.wRf, x.rf]]
    .map(([name, w, r]) => { const dollars = dir * Number(w) * amount; return { name: String(name), dollars, later: dollars * (1 + Number(r)) } })
  return { legs, netToday: legs.reduce((q, l) => q + l.dollars, 0), netLater: legs.reduce((q, l) => q + l.later, 0), profit: a.arbitrage ? Math.abs(a.gap) * amount : 0 }
}
export const covFromBeta = (beta: number, varM: number) => finite(beta, 'beta') * finite(varM, 'market variance')
export function varFromBeta(cov: number, beta: number) {
  need(finite(beta, 'beta') !== 0 && finite(cov, 'the covariance') / beta > 0, 'Covariance and beta must have the same sign, and beta cannot be zero.')
  return cov / beta
}
/** Loading or premium that makes a three-factor model produce a target return. */
export function ff3Solve(x: FF3, key: keyof FF3, er: number) {
  finite(er, 'the expected return')
  const at = (v: number) => ff3({ ...x, [key]: v }).er
  const [a, b] = [at(0), at(1)]
  need(Math.abs(b - a) > 1e-12, 'This input has no effect on the answer, so it cannot be found.')
  return (er - a) / (b - a)
}
