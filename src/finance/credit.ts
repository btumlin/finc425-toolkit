import { finite, need } from './solve'

export const DEFAULT_RATES: { rating: string; pd: number }[] = [
  { rating: 'AAA', pd: 0 }, { rating: 'AA', pd: 0.0003 }, { rating: 'A', pd: 0.0008 }, { rating: 'BBB', pd: 0.0023 },
  { rating: 'BB', pd: 0.0087 }, { rating: 'B', pd: 0.05 }, { rating: 'CCC/C', pd: 0.2591 },
]
export const RECOVERY: { seniority: string; rr: number }[] = [
  { seniority: 'Senior secured', rr: 0.635 }, { seniority: 'Senior unsecured', rr: 0.492 },
  { seniority: 'Senior subordinated', rr: 0.294 }, { seniority: 'Subordinated', rr: 0.293 },
  { seniority: 'Junior subordinated', rr: 0.184 },
]

const checkRR = (rr: number) => need(finite(rr, 'the recovery rate') >= 0 && rr < 1, 'The recovery rate must be at least 0% and below 100%.')
const checkPD = (pd: number) => need(finite(pd, 'the default probability') >= 0 && pd <= 1, 'The default probability must be between 0% and 100%.')

/** Yield that makes a risky one-year zero worth the same, on average, as a Treasury. pd = probability of default. */
export function riskAdjustedYield(rf: number, pd: number, rr: number): number {
  finite(rf, 'the risk-free rate'); checkPD(pd); checkRR(rr)
  const kept = 1 - pd + pd * rr
  need(kept > 0, 'With certain default and no recovery, no yield is high enough.')
  return (1 + rf) / kept - 1
}
/** From 1 + rf = P(1+rc) + (1-P)(1+rc)RR. Returns 1 - P. */
export function impliedDefault(rc: number, rf: number, rr: number): number {
  finite(rc, 'the corporate yield'); finite(rf, 'the risk-free rate'); checkRR(rr)
  need(rc > -1, 'The corporate yield must be greater than -100%.')
  const pd = (1 - (1 + rf) / (1 + rc)) / (1 - rr)
  need(pd >= -1e-12, 'The corporate yield is below the risk-free yield, so the implied default probability would be negative.')
  need(pd <= 1, 'This spread implies a default probability above 100%. Lower the recovery rate or the corporate yield.')
  return Math.max(0, pd)
}
export function impliedRiskFree(rc: number, pd: number, rr: number): number {
  finite(rc, 'the corporate yield'); checkPD(pd); checkRR(rr)
  return (1 + rc) * (1 - pd + pd * rr) - 1
}
export function impliedRecovery(rc: number, rf: number, pd: number): number {
  checkPD(pd)
  need(pd > 0, 'Recovery cannot be found when the default probability is zero.')
  const rr = 1 - (1 - (1 + finite(rf, 'the risk-free rate')) / (1 + finite(rc, 'the corporate yield'))) / pd
  need(rr >= 0 && rr <= 1, 'These yields do not match any recovery rate between 0% and 100%.')
  return rr
}

export function cdsDefaultProb(spread: number, rr: number): number {
  need(finite(spread, 'the CDS spread') >= 0, 'The CDS spread cannot be negative.'); checkRR(rr)
  const p = spread / (1 - rr)
  need(p <= 1, 'This spread implies a default probability above 100%.')
  return p
}
export const cdsSpread = (pd: number, rr: number) => { checkPD(pd); checkRR(rr); return pd * (1 - rr) }
export const cdsRecovery = (spread: number, pd: number) => {
  checkPD(pd)
  need(pd > 0 && finite(spread, 'the CDS spread') <= pd, 'The spread cannot be larger than the default probability.')
  return 1 - spread / pd
}

/** Payout when the bond is worth `marketPct` of par after default. */
export function cdsPayout(notional: number, marketPct: number) {
  need(finite(notional, 'the notional') > 0, 'The notional must be greater than zero.')
  need(finite(marketPct, 'the value after default') >= 0 && marketPct <= 1, 'The value after default must be between 0% and 100% of par.')
  const lost = 1 - marketPct
  return { lost, payout: lost * notional }
}
export const cdsPremium = (notional: number, spread: number) => finite(notional, 'the notional') * finite(spread, 'the CDS spread')

export function creditRatios(x: { ebit: number; interest: number; currentAssets: number; currentLiabilities: number; debt: number; equity: number }) {
  need(finite(x.interest, 'interest expense') > 0, 'Interest expense must be greater than zero.')
  need(finite(x.currentLiabilities, 'current liabilities') > 0, 'Current liabilities must be greater than zero.')
  need(finite(x.equity, 'equity') > 0, 'Equity must be greater than zero. Negative equity means the firm is insolvent.')
  finite(x.ebit, 'EBIT'); finite(x.currentAssets, 'current assets'); finite(x.debt, 'total debt')
  return {
    coverage: x.ebit / x.interest,
    current: x.currentAssets / x.currentLiabilities,
    debtToEquity: x.debt / x.equity,
    debtToAssets: x.debt / (x.debt + x.equity),
  }
}
export function cdsNotional(payout: number, marketPct: number) {
  need(finite(marketPct, 'the value after default') < 1, 'If the bond is still worth par, there is no payout.')
  return finite(payout, 'the payout') / (1 - marketPct)
}
export function cdsValueAfter(payout: number, notional: number) {
  need(finite(notional, 'the notional') > 0 && finite(payout, 'the payout') <= notional, 'The payout cannot be larger than the notional.')
  return 1 - payout / notional
}
