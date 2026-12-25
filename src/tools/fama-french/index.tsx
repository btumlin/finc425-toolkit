import { num, pct, trim } from '../../app/format'
import { Chart } from '../../components/Chart'
import { FormulaPage, type FSpec, type V } from '../../components/FormulaPage'
import * as f from '../../finance'

const x = (v: V): f.FF3 => ({ rf: v.rf, rm: v.rm, b: v.b, bSmb: v.bs, smb: v.smb, bHml: v.bh, hml: v.hml })
const S: FSpec = {
  unknown: 'er',
  vars: [{ k: 'rf', label: 'Risk-free rate', sym: 'r_f', kind: 'pct', def: 4.25 }, { k: 'rm', label: 'Expected market return', sym: 'E(r_M)', kind: 'pct', def: 12 }, { k: 'b', label: 'Market beta', sym: '\\beta_M', kind: 'num', def: 0.98, slider: [-1, 3, 0.02] }, { k: 'bs', label: 'SMB beta (size)', sym: '\\beta_{SMB}', kind: 'num', def: -1.5, slider: [-2, 2, 0.05] }, { k: 'smb', label: 'SMB premium', sym: 'SMB', kind: 'pct', def: 2.3 }, { k: 'bh', label: 'HML beta (value)', sym: '\\beta_{HML}', kind: 'num', def: 0.5, slider: [-2, 2, 0.05] }, { k: 'hml', label: 'HML premium', sym: 'HML', kind: 'pct', def: 5.2 }, { k: 'er', label: 'Expected return', sym: 'E(r)', kind: 'pct', def: 10.995 }],
  forms: {
    er: { tpl: '@rf + @b(@rm - @rf) + @bs(@smb) + @bh(@hml)', fn: (v) => f.ff3(x(v)).er },
    b: { tpl: '\\frac{@er - @rf - @bs(@smb) - @bh(@hml)}{@rm - @rf}', fn: (v) => f.ff3Solve(x(v), 'b', v.er) },
    bs: { tpl: '\\frac{@er - @rf - @b(@rm - @rf) - @bh(@hml)}{@smb}', fn: (v) => f.ff3Solve(x(v), 'bSmb', v.er) },
    bh: { tpl: '\\frac{@er - @rf - @b(@rm - @rf) - @bs(@smb)}{@hml}', fn: (v) => f.ff3Solve(x(v), 'bHml', v.er) },
  },
  more: (v) => {
    const r = f.ff3(x(v)), parts = [v.rf, r.market, r.size, r.value], names = ['Risk-free', 'Market', 'Size', 'Value']
    return {
      stats: [{ label: 'From market', value: pct(r.market, 3) }, { label: 'From size', value: pct(r.size, 3) }, { label: 'From value', value: pct(r.value, 3) }, { label: 'CAPM alone', value: pct(f.capm(v.rf, v.b, v.rm), 3) }],
      says: `The stock behaves like a ${v.bs >= 0 ? 'small' : 'large'} ${v.bh >= 0 ? 'value' : 'growth'} company. Its size and value exposures ${r.size + r.value >= 0 ? 'add' : 'remove'} ${pct(Math.abs(r.size + r.value), 2)} compared with CAPM.`,
      chart: <Chart title="What builds the expected return" x={{ label: 'Source', domain: [0.4, 5.6], ticks: [1, 2, 3, 4, 5], fmt: (n) => [...names, 'Total'][Math.round(n) - 1] ?? '' }} y={{ label: 'Contribution', fmt: (y) => pct(y, 0) }} bars={[...parts, r.er].map((y, i) => ({ x: i + 1, y, w: 0.7, color: i === 4 ? 's1' : 's2', label: pct(y, 2), group: [...names, 'Total'][i] }))} />,
      steps: [{ title: 'Add up the pieces', tex: [`${trim(v.rf * 100)}\\% + (${num(r.market * 100, 3)}\\%) + (${num(r.size * 100, 3)}\\%) + (${num(r.value * 100, 3)}\\%) = \\mathbf{${num(r.er * 100, 3)}\\%}`], note: 'A positive SMB beta means the stock acts like a small company. A positive HML beta means it acts like a value stock.' }],
    }
  },
  examples: [{ label: 'Class example', state: { rf: 4.25, rm: 12, b: 0.98, bs: -1.5, smb: 2.3, bh: 0.5, hml: 5.2 } }],
}
export default () => <FormulaPage spec={S} />
