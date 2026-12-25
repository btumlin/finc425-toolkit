import { pct, usd, work } from '../../app/format'
import { Chart } from '../../components/Chart'
import { FormulaPage, type FSpec } from '../../components/FormulaPage'
import * as f from '../../finance'
import { Averages } from './Averages'

const SPEC: FSpec = {
  unknown: 'r',
  vars: [
    { k: 'p0', label: 'Price paid', sym: 'P_0', kind: 'usd', def: 3 }, { k: 'p1', label: 'Price sold', sym: 'P_1', kind: 'usd', def: 4 },
    { k: 'cf', label: 'Dividends or interest received', sym: 'CF', kind: 'usd', def: 0.5 }, { k: 'r', label: 'Holding period return', sym: 'HPR', kind: 'pct', def: 50 },
  ],
  forms: {
    r: { tpl: '\\frac{@p1 - @p0 + @cf}{@p0}', fn: (v) => f.hpr(v.p0, v.p1, v.cf) }, p1: { tpl: '@p0(1+@r) - @cf', fn: (v) => f.hprEnd(v.r, v.p0, v.cf) },
    cf: { tpl: '@p0(1+@r) - @p1', fn: (v) => f.hprCash(v.r, v.p0, v.p1) }, p0: { tpl: '\\frac{@p1 + @cf}{1+@r}', fn: (v) => f.hprStart(v.r, v.p1, v.cf) },
  },
  more: (v) => {
    const gain = f.hpr(v.p0, v.p1, 0), inc = v.r - gain, hi = Math.max(v.p0, v.p1) * 1.4
    return {
      stats: [{ label: 'From price change', value: pct(gain, 2), tone: gain < 0 ? 'loss' : 'gain' }, { label: 'From cash received', value: pct(inc, 2) }, { label: 'Dollars gained', value: usd(v.p1 - v.p0 + v.cf) }],
      says: `Each dollar invested ${v.r >= 0 ? 'earned' : 'lost'} ${usd(Math.abs(v.r))} over the period.`,
      steps: [work('Split into price gain and income', 'HPR', '@g + @i', { g: ['\\frac{P_1-P_0}{P_0}', pct(gain, 2)], i: ['\\frac{CF}{P_0}', pct(inc, 2)] }, pct(v.r, 2))],
      chart: <Chart title="Return by selling price" x={{ label: 'Price sold', fmt: (x) => usd(x, 2) }} y={{ label: 'Holding period return', fmt: (x) => pct(x, 0) }} series={[{ id: 'h', label: 'Return', noLabel: true, signed: true, data: [0, hi].map((p) => [p, f.hpr(v.p0, p, v.cf)]) }]} points={[{ x: v.p1, y: v.r, label: pct(v.r, 2), pos: 'l' }]} />,
    }
  },
  examples: [{ label: 'Class example', state: { p0: 3, p1: 4, cf: 0.5 } }],
}
export default ({ view }: { view: string }) => (view === 'averages' ? <Averages /> : <FormulaPage spec={SPEC} />)
