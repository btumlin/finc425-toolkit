import { describe, expect, it } from 'vitest'
import * as f from '..'

/** Section 6 of the build spec, one test per row. */
const near = (got: number, want: number, dp: number) => expect(Math.abs(got - want), `${got} vs ${want}`).toBeLessThanOrEqual(0.5 * 10 ** -dp + 1e-9)
/** want is in percent. */
const pc = (got: number, want: number, dp = 2) => near(got * 100, want, dp)

const A: f.Bond = { face: 100, coupon: 0.06, years: 5, m: 2 }
const dA = f.duration(A, 0.09)
const B18: f.Bond = { face: 1000, coupon: 0.11, years: 18, m: 2 }
const B13: f.Bond = { face: 1000, coupon: 0.1, years: 13, m: 1 }
const B30: f.Bond = { face: 1000, coupon: 0.12, years: 30, m: 2 }
const C30: f.Bond = { face: 100, coupon: 0.1, years: 30, m: 1 }
const p1 = [0.6, 0.15, 0.2, 0.05]
const joint = f.jointScenario(p1, [0.1, 0.15, -0.02, -0.15], [0.04, -0.03, 0.08, -0.09], 0.5)
const L = { shares: 100, p0: 60, equity: 4500, p1: 60, maintenance: 0.4, interest: 0 }
const S = { shares: 1000, p0: 10, equity: 6500, p1: 9, maintenance: 0.3, dividend: 0 }

describe('answer key', () => {
  it('1 bond price', () => near(f.bondPrice(A, 0.09), 88.1309, 4))
  it('2 +1bp', () => { near(f.bondPrice(A, 0.0901), 88.0943, 4); near(dA.up1bp, -0.0366, 4) })
  it('3 sum t x PV', () => near(dA.sumTpv, 765.8953, 4))
  it('4 Macaulay, modified', () => { near(dA.mac, 4.3452, 4); near(dA.mod, 4.1581, 4) })
  it('5 convexity', () => { near(dA.sumCx, 7349.4513, 4); near(dA.cxPeriods, 83.3924, 4); near(dA.cx, 20.848, 3) })
  it('6 +1% duration only', () => { const c = f.priceChange(dA.mod, dA.cx, 0.01); pc(c.durationPart, -4.1581, 4); 
    // The key multiplies the rounded price by the rounded % change. Full precision gives 84.46635.
    near(88.1309 * (1 - 0.041581), 84.4663, 4)
    near(dA.price * (1 + c.durationPart), 84.46635, 5)
  })
  it('7 +1% with convexity', () => { const c = f.priceChange(dA.mod, dA.cx, 0.01); pc(c.total, -4.0539, 4); near(dA.price * (1 + c.total), 84.558, 3); near(f.bondPrice(A, 0.1), 84.5565, 4) })
  it('8 weight, target 4', () => pc(f.immunizeWeight(1.917, 9.95, 4), 74.07))
  it('9 weight, target 4.24', () => pc(f.immunizeWeight(1.917, 9.95, 4.24), 71.08))
  it('10 dollars', () => { const w = f.immunizeWeight(4, 1, 2); near(w * 40000, 13333.33, 2); near((1 - w) * 40000, 26666.67, 2) })
  it('11 Mac 4', () => pc(f.priceChange(f.modified(4, 0.04, 1), 20, 0.02).total, -7.29))
  it('12 Mac 2 (corrects the slide)', () => { const c = f.priceChange(f.modified(2, 0.04, 1), 5, 0.02).total; pc(c, -3.75); near(40000 * (1 + c), 38501.54, 2) })
  it('13 spreads', () => {
    const t = [{ years: 5, y: 0.03 }, { years: 10, y: 0.05 }]
    const s = f.yieldSpread(0.1, t, 7)
    expect(s).toHaveLength(1); pc(s[0].spread, 7); pc(f.gSpread(0.1, t, 7).spread, 6.2)
  })
  it('14 YTM', () => pc(f.bondYield(B18, 1169), 9.0769, 4))
  const t18 = f.yieldTable(B18, 1169, [{ kind: 'call', years: 8, price: 1055 }, { kind: 'call', years: 13, price: 1000 }, { kind: 'put', years: 5, price: 1000 }])
  it('15 calls and put', () => { pc(t18.rows[1].y, 8.5351, 4); pc(t18.rows[2].y, 8.7929, 4); pc(t18.rows[3].y, 6.9418, 4) })
  it('16 yield to worst', () => { pc(t18.worst.y, 6.9418, 4); expect(t18.worst.kind).toBe('put') })
  it('17 call schedule', () => {
    const r = f.yieldTable(B13, 900, [4, 7, 10].map((years) => ({ kind: 'call' as const, years, price: 1050 }))).rows
    ;[11.52, 14.47, 12.73, 12.06].forEach((w, i) => pc(r[i].y, w))
  })
  it('18 call at 11.5%', () => { const g = f.callGain(B30, 0.115, 1050); near(g.pv, 1041.96, 2); near(g.net, -8.04, 2) })
  it('19 call at 9%', () => { const g = f.callGain(B30, 0.09, 1050, 200); near(g.pv, 1309.57, 2); near(g.gross, 259.57, 2); near(g.net, 59.57, 2) })
  it('20 wait a year', () => { const w = f.callLater(B30, 0.09, 0.089, 1050, 1); near(w.today, 247.65, 2); expect(w.today).toBeLessThan(f.callGain(B30, 0.09, 1050).net) })
  it('21 CDS default probability', () => pc(f.cdsDefaultProb(0.0065, 0.5), 1.3, 1))
  it('22 risk-adjusted yield', () => pc(f.riskAdjustedYield(0.06, 0.0023, 0.635), 6.09))
  it('23 implied default', () => { pc(f.impliedDefault(0.1, 0.08, 0), 1.82); pc(f.impliedDefault(0.1, 0.08, 0.6), 4.55); pc(f.impliedDefault(0.1, 0.08, 0.4667), 3.41) })
  const tree = { b: C30, callPrice: 105, up: 0.12, down: 0.08, pUp: 0.5, protection: 0 }
  it('24 callable value', () => { const t = f.binomialCallable(tree); near(t.callable, 94.44, 2); near(t.straight, 103.2, 2); near(t.option, 8.76, 2) })
  it('25 callable yields', () => { const t = f.binomialCallable(tree); pc(t.callableYield, 10.62); pc(t.straightYield, 9.67); pc(t.spread, 0.95) })
  it('26 call protection', () => near(f.binomialCallable({ ...tree, protection: 5 }).callable, 97.64, 2))
  it('27 HPR', () => pc(f.hpr(3, 4, 0.5), 50))
  it('28 averages', () => { const a = f.averages([0.03, 0.05, 0.01, 0.09]); pc(a.geoTotal, 19.06); pc(a.geoAvg, 4.46); pc(a.arithTotal, 18); pc(a.arithAvg, 4.5) })
  it('29 EAR', () => pc(f.ear(0.0299, 12), 3.03))
  it('30 scenario', () => { const s = f.scenario([0.5, 0.2, 0.2, 0.1], [0.03, 0.25, -0.01, -0.4]); pc(s.mean, 2.3); pc(s.sd, 16.86) })
  it('31 scenario', () => { const s = f.scenario([0.2, 0.2, 0.4, 0.2], [-0.05, -0.01, 0.04, 0.095]); pc(s.mean, 2.3); pc(s.sd, 4.94) })
  it('32 y*', () => pc(f.optimalRiskyShare(0.1, 0.22, 0.02, 4), 41.32))
  it('33 stock and bond', () => { pc(joint.a.mean, 7.1); pc(joint.a.sd, 7.44); pc(joint.b.mean, 3.1); pc(joint.b.sd, 4.26) })
  it('34 covariance', () => { near(joint.cov, -0.000121, 6); near(joint.rho, -0.038, 3); pc(joint.portfolio.er, 5.1); pc(joint.portfolio.sd, 4.22) })
  it('35 tangency', () => { const t = f.tangency(joint.assets, 0.02); pc(t.w, 58.37); pc(t.er, 5.43); pc(t.sd, 4.63); near(t.sharpe, 0.742, 3) })
  it('36 minimum variance', () => pc(f.minVariance(joint.assets).w, 25.53))
  it('37 R squared', () => pc(f.rSquared(1.5, 0.00029, 0.00238).r2, 21.52))
  it('38 CAPM', () => pc(f.capm(0.0425, 1.18, 0.12), 13.395, 3))
  it('39 FF3', () => pc(f.ff3({ rf: 0.0425, rm: 0.12, b: 0.98, bSmb: -1.5, smb: 0.023, bHml: 0.5, hml: 0.052 }).er, 10.995, 3))
  it('40 margin', () => { pc(f.longMargin(L).margin0, 75, 1); pc(f.longMargin({ ...L, p1: 65 }).margin1, 76.9, 1); pc(f.longMargin({ ...L, p1: 55 }).margin1, 72.7, 1) })
  it('41 margin call', () => near(f.longMargin(L).callPrice, 25, 6))
  it('42 leveraged return', () => { pc(f.longMargin({ ...L, p1: 65 }).ret, 11.1, 1); pc(f.longMargin({ ...L, p1: 65, interest: 0.1 }).ret, 7.78); pc(f.longMargin({ ...L, p1: 55, interest: 0.1 }).ret, -14.4, 1) })
  it('43 short sale', () => { const s = f.shortSale(S); pc(s.margin0, 65, 1); pc(s.margin1, 72.2, 1); near(s.profit, 1000, 6) })
  it('44 call payoff', () => { const l: f.Leg = { kind: 'call', side: 'long', strike: 2, price: 0.5, qty: 1 }; near(f.legPayoff(l, 2.97), 0.97, 6); near(f.legProfit(l, 2.97), 0.47, 6) })
  it('45 Black-Scholes', () => { const b = f.blackScholes({ S: 100, K: 95, T: 0.25, r: 0.1, sigma: 0.5 }); near(b.d1, 0.4302, 4); near(b.d2, 0.1802, 4); near(b.call, 13.7, 2) })
  it('46 farmer and baker', () => { const p = f.futuresProfit(6, 6.5, 1); near(p.long, 0.5, 6); near(p.short, -0.5, 6) })
  it('47 mark to market', () => {
    const m = f.markToMarket({ settlements: [1.2, 1.19, 1.21, 1.21, 1.24, 1.26], units: 1, side: 'long', initial: 0, maintenance: 0 })
    ;[-0.01, 0.02, 0, 0.03, 0.02].forEach((w, i) => near(m.rows[i + 1].change, w, 6)); near(m.totalPerUnit, 0.06, 6)
  })
  it('48 E-mini', () => { const m = f.markToMarket({ settlements: [7724, 7614], units: 50, side: 'long', initial: 28500, maintenance: 20000 }); near(m.total, -5500, 6); near(m.rows[1].before, 23000, 6) })
})
