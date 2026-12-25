import { describe, expect, it } from 'vitest'
import * as f from '..'

const b: f.Bond = { face: 100, coupon: 0.06, years: 5, m: 2 }

describe('round trips', () => {
  const t: f.Tvm = { n: 10, iy: 0.09, pv: -88.1309, pmt: 3, fv: 100, py: 2, cy: 2, begin: false }
  it('TVM solves each variable back', () => {
    for (const [cy, begin] of [[2, false], [12, true], [1, false]] as const) {
      const base = { ...t, cy, begin }
      const full = { ...base, pv: f.solveTvm(base, 'pv') }
      for (const k of ['n', 'iy', 'pv', 'pmt', 'fv'] as const) expect(f.solveTvm({ ...full, [k]: NaN }, k)).toBeCloseTo(full[k], 6)
    }
  })
  it('explains sign errors', () => expect(() => f.solveTvm({ ...t, pv: 88 }, 'iy')).toThrow(/same sign/))
  it('zero rate', () => expect(f.solveTvm({ ...t, iy: 0 }, 'pv')).toBeCloseTo(-130, 9))
  it('bond inverses', () => {
    const p = f.bondPrice(b, 0.09)
    expect(f.bondYield(b, p)).toBeCloseTo(0.09, 9)
    expect(f.couponForPrice(b, 0.09, p)).toBeCloseTo(0.06, 9)
    expect(f.yearsForPrice(b, 0.09, p)).toBeCloseTo(5, 9)
    expect(f.faceForPrice(b, 0.09, p)).toBeCloseTo(100, 9)
  })
  it('credit inverses', () => {
    const pd = f.impliedDefault(0.1, 0.08, 0.6)
    expect(f.riskAdjustedYield(0.08, pd, 0.6)).toBeCloseTo(0.1, 12)
    expect(f.impliedRiskFree(0.1, pd, 0.6)).toBeCloseTo(0.08, 12)
    expect(f.impliedRecovery(0.1, 0.08, pd)).toBeCloseTo(0.6, 12)
  })
  it('APR and EAR', () => expect(f.apr(f.ear(0.12, 12), 12)).toBeCloseTo(0.12, 12))
  it('Black-Scholes implied inputs', () => {
    const x = { S: 100, K: 95, T: 0.25, r: 0.1, sigma: 0.5 }
    const c = f.blackScholes(x).call
    for (const k of ['S', 'K', 'T', 'r', 'sigma'] as const) expect(f.bsImplied(x, k, c)).toBeCloseTo(x[k], 6)
  })
  it('CAPM inverses', () => {
    const e = f.capm(0.04, 1.2, 0.12)
    expect(f.capmBeta(e, 0.04, 0.12)).toBeCloseTo(1.2, 12)
    expect(f.capmMarket(e, 0.04, 1.2)).toBeCloseTo(0.12, 12)
    expect(f.capmRf(e, 1.2, 0.12)).toBeCloseTo(0.04, 12)
  })
  it('R squared inverses', () => {
    const { r2 } = f.rSquared(1.5, 0.00029, 0.00238)
    expect(f.betaFromR2(0.00029, 0.00238, r2)).toBeCloseTo(1.5, 10)
    expect(f.firmVarFromR2(1.5, 0.00029, r2)).toBeCloseTo(0.00238, 12)
  })
})

describe('behaviour', () => {
  it('normal CDF', () => { expect(f.normCdf(0)).toBeCloseTo(0.5, 14); expect(f.normCdf(1.96)).toBeCloseTo(0.9750021049, 9); expect(f.normCdf(-1.96) + f.normCdf(1.96)).toBeCloseTo(1, 14) })
  it('zero-coupon Macaulay equals maturity', () => expect(f.duration({ ...b, coupon: 0 }, 0.09).mac).toBeCloseTo(5, 12))
  it('realized yield locks in near duration', () => {
    const d = f.duration(b, 0.09).mac
    expect(f.realizedYield(b, 0.09, 0.09, 3)).toBeCloseTo(0.09, 12)
    expect(f.realizedYield(b, 0.09, 0.1, d)).toBeCloseTo(0.09, 3)
    expect(f.realizedYield(b, 0.09, 0.1, 1)).toBeLessThan(0.09)
    expect(f.realizedYield(b, 0.09, 0.1, 5)).toBeGreaterThan(0.09)
  })
  it('immunized surplus stays near zero and never negative for a barbell', () => {
    const a1 = { face: 100, coupon: 0.05, years: 2, m: 2 }
    const b1 = { face: 100, coupon: 0.06, years: 20, m: 2 }
    const p = f.immunize(a1, b1, 0.06, 10000, 7)
    for (const y of [0.04, 0.05, 0.06, 0.07, 0.08]) expect(f.shocked(a1, b1, p, p.w, 10000, 7, y).surplus).toBeGreaterThanOrEqual(-1e-8)
  })
  it('yield spread tie returns both Treasuries', () => expect(f.yieldSpread(0.1, [{ years: 5, y: 0.03 }, { years: 10, y: 0.05 }], 7.5)).toHaveLength(2))
  it('G-spread refuses to extrapolate', () => expect(() => f.gSpread(0.1, [{ years: 5, y: 0.03 }], 7)).toThrow(/interpolate/))
  it('probabilities must total 100%', () => expect(() => f.scenario([0.5, 0.4], [0.1, 0.2])).toThrow(/100%/))
  it('straddle breakevens', () => {
    const a = f.analyze([{ kind: 'call', side: 'long', strike: 50, price: 3, qty: 1 }, { kind: 'put', side: 'long', strike: 50, price: 2, qty: 1 }])
    expect(a.breakevens).toEqual([45, 55]); expect(a.maxLoss).toBe(-5); expect(a.maxGain).toBe(Infinity)
  })
  it('covered call', () => {
    const a = f.analyze([{ kind: 'stock', side: 'long', strike: 0, price: 50, qty: 1 }, { kind: 'call', side: 'short', strike: 55, price: 2, qty: 1 }])
    expect(a.maxGain).toBeCloseTo(7, 12); expect(a.maxLoss).toBeCloseTo(-48, 12); expect(a.breakevens).toEqual([48])
  })
  it('margin call refills to the initial margin', () => {
    const m = f.markToMarket({ settlements: [100, 90, 95], units: 10, side: 'long', initial: 200, maintenance: 150 })
    expect(m.rows[1].call).toBe(true); expect(m.rows[1].deposit).toBe(100); expect(m.rows[2].balance).toBe(250)
  })
  it('order book walks levels', () => {
    const o = f.marketOrder('buy', 300, [{ price: 9.9, size: 100 }], [{ price: 10.1, size: 200 }, { price: 10, size: 200 }])
    expect(o.avg).toBeCloseTo((200 * 10 + 100 * 10.1) / 300, 12); expect(o.unfilled).toBe(0)
  })
  it('regression recovers a known line', () => {
    const m = [0.01, 0.02, -0.01, 0.03]
    const r = f.regress(m.map((x) => 0.002 + 1.5 * x), m, 0)
    expect(r.beta).toBeCloseTo(1.5, 10); expect(r.alpha).toBeCloseTo(0.002, 10); expect(r.r2).toBeCloseTo(1, 10)
  })
  it('APT gap', () => { const a = f.aptMimic({ rf: 0.04, f1: 0.1, f2: 0.12, b1: 0.5, b2: 0.75, offered: 0.12 }); expect(a.fair).toBeCloseTo(0.13, 12); expect(a.gap).toBeCloseTo(-0.01, 12) })
  it('IRR', () => expect(f.irrs([-100, 60, 60])[0]).toBeCloseTo(0.130662, 5))
  it('APT trade costs nothing today and earns the gap', () => {
    const t = f.aptTrade({ rf: 0.04, f1: 0.1, f2: 0.12, b1: 0.5, b2: 0.75, offered: 0.12 }, 100000)
    expect(t.netToday).toBeCloseTo(0, 8); expect(t.netLater).toBeCloseTo(1000, 6); expect(t.profit).toBeCloseTo(1000, 6); expect(t.legs[0].dollars).toBe(-100000)
  })
  it('risky share for a target return or risk lands on the target', () => {
    const y = f.shareForReturn(0.06, 0.1, 0.02), z = f.shareForRisk(0.11, 0.22)
    expect(f.complete(0.1, 0.22, 0.02, y).er).toBeCloseTo(0.06, 12); expect(f.complete(0.1, 0.22, 0.02, z).sd).toBeCloseTo(0.11, 12)
    expect(f.calReturn(0.02, f.complete(0.1, 0.22, 0.02, 1).slope, 0.22)).toBeCloseTo(0.1, 12)
  })
  it('realized yield is the growth rate from cost to horizon value', () => {
    expect(b.face && f.bondPrice(b, 0.09) * (1 + f.realizedYield(b, 0.09, 0.1, 3) / 2) ** 6).toBeCloseTo(f.futureValueAfterMove(b, 0.1, 3), 9)
  })
  it('weight for a target return', () => { const a = { e1: 0.071, s1: 0.07, e2: 0.031, s2: 0.04, rho: 0 }; expect(f.mix(a, f.weightForReturn(a, 0.05)).er).toBeCloseTo(0.05, 12) })
  it('a blank call year asks for a number', () => expect(() => f.yieldTable(b, 100, [{ kind: 'call', years: NaN, price: 100 }])).toThrow(/Enter a number for the call year/))
  it('hedgers net the futures price', () => { const r = f.futuresProfit(6, 6.5, 5000); expect(r.buyerPays).toBeCloseTo(6, 12); expect(r.sellerGets).toBeCloseTo(6, 12) })
})
