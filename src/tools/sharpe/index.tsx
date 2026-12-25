import { num, parseNumbers, pct, trim, usd, work } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { FormulaPage, type FSpec } from '../../components/FormulaPage'
import { Num, Paste, Select } from '../../components/Inputs'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'

const SPEC: FSpec = {
  unknown: 's',
  vars: [{ k: 'er', label: 'Expected return', sym: 'E(r_p)', kind: 'pct', def: 10, slider: [-5, 30, 0.25] }, { k: 'rf', label: 'Risk-free rate', sym: 'r_f', kind: 'pct', def: 2 }, { k: 'sd', label: 'Standard deviation', sym: '\\sigma_p', kind: 'pct', def: 22, slider: [1, 60, 0.5] }, { k: 's', label: 'Sharpe ratio', sym: 'S', kind: 'num', def: 0.3636 }],
  forms: { s: { tpl: '\\frac{@er - @rf}{@sd}', fn: (v) => f.sharpe(v.er, v.rf, v.sd) }, er: { tpl: '@rf + @s \\times @sd', fn: (v) => f.sharpeReturn(v.s, v.rf, v.sd) }, rf: { tpl: '@er - @s \\times @sd', fn: (v) => f.sharpeRf(v.s, v.er, v.sd) }, sd: { tpl: '\\frac{@er - @rf}{@s}', fn: (v) => f.sharpeSd(v.s, v.er, v.rf) } },
  more: (v) => ({
    stats: [{ label: 'Risk premium', value: pct(v.er - v.rf, 2) }], says: `The portfolio earns ${num(v.s, 2)}% of extra return for each 1% of risk.`,
    chart: <Chart title="Sharpe ratio as the slope of the line" x={{ label: 'Standard deviation', fmt: (x) => pct(x, 0), domain: [0, v.sd * 1.5] }} y={{ label: 'Expected return', fmt: (x) => pct(x, 0) }} series={[{ id: 'c', label: `Slope ${num(v.s, 3)}`, data: [0, v.sd * 1.5].map((x) => [x, f.sharpeReturn(v.s, v.rf, x)]) }]} points={[{ x: 0, y: v.rf, label: 'Risk-free', pos: 'r', color: 'mute' }, { x: v.sd, y: v.er, label: 'Portfolio' }]} />,
  }),
  examples: [{ label: 'Class example', state: { er: 10, rf: 2, sd: 22 } }],
}
const DEF = { text: '100 104 101 108 112 109 117 121 118 126 131 129 137', rf: 3, per: 12 }
function Prices() {
  const [s, set] = useToolState(DEF)
  const p = parseNumbers(s.text)
  const result = attempt<Result>(() => {
    f.need(!p.bad.length, `“${p.bad[0]}” is not a price.`)
    const r = f.sharpeFromPrices(p.values, s.rf / 100, s.per)
    return {
      stats: [{ label: 'Sharpe ratio (annualized)', value: num(r.annual) }, { label: 'Sharpe per period', value: num(r.sharpe) }, { label: 'Average return', value: pct(r.avg) }, { label: 'Standard deviation', value: pct(r.sd) }],
      says: `From ${p.values.length} prices there are ${r.rs.length} returns. Annualizing multiplies the per-period ratio by the square root of ${s.per}.`,
      chart: <Chart title="Return in each period" x={{ label: 'Period', fmt: (v) => trim(v, 0) }} y={{ label: 'Return', fmt: (v) => pct(v, 1) }} legend={[{ label: 'Gain (above zero)', color: 'gain' }, { label: 'Loss (below zero)', color: 'loss' }]} bars={r.rs.map((y, i) => ({ x: i + 1, y, w: 0.75, color: y < 0 ? 'loss' : 'gain' }))} hlines={[{ at: r.avg, label: `Average ${pct(r.avg, 2)}` }]} />,
      steps: [work('Turn prices into returns', 'r_1', '\\frac{@b}{@a}-1', { a: ['P_0', usd(p.values[0])], b: ['P_1', usd(p.values[1])] }, pct(r.rs[0]), 'Repeat for each pair of prices. The standard deviation uses n − 1 because this is a sample.'), work('Match the risk-free rate to the period', 'r_f', '\\frac{@a}{@n}', { a: ['r_{f,\\,annual}', pct(s.rf / 100, 2)], n: ['n', String(s.per)] }, pct(r.rf)), work('Sharpe ratio per period', 'S', '\\frac{@a - @b}{@c}', { a: ['\\bar r', pct(r.avg)], b: ['r_f', pct(r.rf)], c: ['\\sigma', pct(r.sd)] }, num(r.sharpe)), work('Annualize', 'S_{annual}', '@s\\sqrt{@n}', { s: ['S', num(r.sharpe)], n: ['n', String(s.per)] }, num(r.annual))],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'sample data', state: DEF }]} given={[['Prices', `${p.values.length} values`], ['Risk-free', `${trim(s.rf)}% a year`]]} inputs={<><Paste label="Prices, oldest first" v={s.text} set={(text) => set({ text })} hint="Paste a column from a spreadsheet." rows={8} /><Num label="Annual risk-free rate" v={s.rf} set={(rf) => set({ rf })} unit="%" /><Select label="Prices are" v={s.per} set={(per) => set({ per })} options={[[252, 'Daily'], [52, 'Weekly'], [12, 'Monthly'], [4, 'Quarterly'], [1, 'Yearly']]} /></>} />
}
export default ({ view }: { view: string }) => (view === 'prices' ? <Prices /> : <FormulaPage spec={SPEC} />)
