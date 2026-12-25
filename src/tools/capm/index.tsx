import { num, pct, pctT, work } from '../../app/format'
import { Chart } from '../../components/Chart'
import { FormulaPage, type FSpec } from '../../components/FormulaPage'
import * as f from '../../finance'

const SML: FSpec = {
  unknown: 'er',
  vars: [{ k: 'rf', label: 'Risk-free rate', sym: 'r_f', kind: 'pct', def: 4.25 }, { k: 'rm', label: 'Expected market return', sym: 'E(r_M)', kind: 'pct', def: 12 }, { k: 'b', label: 'Beta', sym: '\\beta', kind: 'num', def: 1.18, slider: [-0.5, 2.5, 0.01] }, { k: 'er', label: 'Required return', sym: 'E(r)', kind: 'pct', def: 13.395 }],
  others: [{ k: 'fc', label: 'Your forecast return', sym: 'r', kind: 'pct', def: 15, slider: [-5, 30, 0.1], hint: 'What you think the stock will earn' }],
  forms: { er: { tpl: '@rf + @b\\,(@rm - @rf)', fn: (v) => f.capm(v.rf, v.b, v.rm) }, b: { tpl: '\\frac{@er - @rf}{@rm - @rf}', fn: (v) => f.capmBeta(v.er, v.rf, v.rm) }, rm: { tpl: '@rf + \\frac{@er - @rf}{@b}', fn: (v) => f.capmMarket(v.er, v.rf, v.b) }, rf: { tpl: '\\frac{@er - @b \\times @rm}{1 - @b}', fn: (v) => f.capmRf(v.er, v.b, v.rm) } },
  more: (v) => {
    const a = f.alpha(v.fc, v.er), hi = Math.max(2, v.b * 1.25), lo = Math.min(0, v.b * 1.25)
    return {
      stats: [{ label: 'Alpha', value: `${a > 0 ? '+' : ''}${pct(a)}`, tone: a < 0 ? 'loss' : 'gain' }, { label: 'Market risk premium', value: pct(v.rm - v.rf, 2) }],
      says: Math.abs(a) < 1e-6 ? 'The stock is fairly priced: it sits on the line.' : a > 0 ? `You expect ${pct(a, 2)} more than its risk requires, so the stock looks underpriced. Buy.` : `You expect ${pct(-a, 2)} less than its risk requires, so the stock looks overpriced. Avoid or short.`,
      steps: [work('Alpha: the gap to the line', '\\alpha', '@f - @r', { f: ['r_{forecast}', pctT(v.fc)], r: ['E(r)', pct(v.er)] }, pct(a))],
      chart: <Chart title="Security market line" x={{ label: 'Beta', domain: [lo, hi], fmt: (x) => num(x, 1) }} y={{ label: 'Expected return', fmt: (x) => pct(x, 0) }} series={[{ id: 's', label: 'SML', data: [lo, hi].map((b) => [b, f.capm(v.rf, b, v.rm)]), width: 3 }]} gaps={Math.abs(a) > 0.002 ? [{ x: v.b, y0: v.er, y1: v.fc, label: `Alpha ${a > 0 ? '+' : ''}${pct(a, 2)}`, color: a > 0 ? 'gain' : 'loss' }] : []} points={[{ x: 0, y: v.rf, label: 'Risk-free', pos: 'r', color: 'mute' }, { x: 1, y: v.rm, label: 'Market', pos: 'b', color: 'ink' }, { x: v.b, y: v.er, hollow: true }, { x: v.b, y: v.fc, label: 'Your stock', color: 's2', pos: a >= 0 ? 't' : 'b' }]} />,
    }
  },
  examples: [{ label: 'Class example', state: { rf: 4.25, rm: 12, b: 1.18, fc: 15 } }],
}
const BETA: FSpec = {
  unknown: 'b',
  vars: [{ k: 'c', label: 'Covariance with the market', sym: 'Cov(r_i, r_M - r_f)', kind: 'num', def: 0.048, dp: 8 }, { k: 'v', label: 'Market variance', sym: '\\sigma_M^2', kind: 'num', def: 0.04, dp: 8 }, { k: 'b', label: 'Beta', sym: '\\beta', kind: 'num', def: 1.2 }],
  forms: { b: { tpl: '\\frac{@c}{@v}', fn: (v) => f.betaFromCov(v.c, v.v) }, c: { tpl: '@b \\times @v', fn: (v) => f.covFromBeta(v.b, v.v) }, v: { tpl: '\\frac{@c}{@b}', fn: (v) => f.varFromBeta(v.c, v.b) } },
  more: (v) => ({ says: `When the market moves 1%, the stock tends to move ${num(v.b, 2)}%.${v.b > 1 ? ' It is more sensitive than the market.' : ''}`, chart: <Chart title="Stock move by market move" x={{ label: 'Market excess return', fmt: (x) => pct(x, 0) }} y={{ label: 'Expected stock excess return', fmt: (x) => pct(x, 0) }} series={[{ id: 'b', label: `Beta ${num(v.b, 2)}`, data: [-0.1, 0.1].map((x) => [x, f.capm(0, v.b, x)]) }, { id: 'm', label: 'Market', color: 'mute', dash: '5 4', data: [[-0.1, -0.1], [0.1, 0.1]] }]} /> }),
  examples: [{ label: 'Example', state: { c: 0.048, v: 0.04 } }],
}
export default ({ view }: { view: string }) => <FormulaPage spec={view === 'beta' ? BETA : SML} />
