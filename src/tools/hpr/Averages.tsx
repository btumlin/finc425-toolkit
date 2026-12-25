import { num, parseNumbers, pct, pctT, trim, work } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { Paste } from '../../components/Inputs'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'

const DEF = { text: '3 5 1 9' }
export function Averages() {
  const [s, set] = useToolState(DEF)
  const p = parseNumbers(s.text)
  const result = attempt<Result>(() => {
    f.need(!p.bad.length, `“${p.bad[0]}” is not a number. Use values like 3, -2.5 or 9%.`)
    const rs = p.values.map((v) => v / 100), a = f.averages(rs)
    const path = f.wealthPath(rs), terms = (g: (r: number) => string, j: string) => (rs.length > 6 ? [...rs.slice(0, 3).map(g), '\\cdots', g(rs[rs.length - 1])] : rs.map(g)).join(j)
    const paren = (r: number) => (r < 0 ? `(${trim(r, 6).replace('−', '-')})` : trim(r, 6))
    return {
      stats: [{ label: 'Geometric total (compounded)', value: pct(a.geoTotal) }, { label: 'Geometric average per period', value: pct(a.geoAvg) }, { label: 'Arithmetic total (summed)', value: pct(a.arithTotal) }, { label: 'Arithmetic average per period', value: pct(a.arithAvg) }],
      says: `$1 grows to $${num(a.growth)}. Compounding gives ${pct(a.geoTotal, 2)}, while adding the returns gives ${pct(a.arithTotal, 2)}. The geometric average is never above the arithmetic average.`,
      chart: <Chart title="Growth of one dollar" x={{ label: 'Period', ticks: path.length <= 14 ? path.map((_, i) => i) : undefined, fmt: (v) => trim(v, 1) }} y={{ label: 'Value of $1', fmt: (v) => `$${num(v, 2)}` }} series={[{ id: 'w', label: 'Actual path', data: path.map((v, i) => [i, v]) }, { id: 'g', label: 'Geometric average', color: 's2', dash: '6 4', data: f.linspace(0, rs.length, 40).map((t) => [t, a.growth ** (t / rs.length)]) }]} />,
      steps: [
        { title: 'Compound the returns (geometric, EAR style)', tex: ['r_{geo} = \\prod(1+r_t) - 1', `= ${terms((r) => `(1+${paren(r)})`, '')} - 1`, `= \\mathbf{${pct(a.geoTotal).replace('%', '\\%')}}`] },
        work('Geometric average per period', '\\bar r_{geo}', '(@g)^{1/@n} - 1', { g: ['1+r_{geo}', num(a.growth, 6)], n: ['n', String(a.n)] }, pct(a.geoAvg)),
        { title: 'Add the returns (arithmetic, APR style)', tex: ['r_{arith} = \\sum r_t', `= ${terms((r) => { const t = pctT(r).replace('%', '\\%').replace('−', '-'); return r < 0 ? `(${t})` : t }, ' + ')}`, `= \\mathbf{${pct(a.arithTotal).replace('%', '\\%')}}`] },
        work('Arithmetic average per period', '\\bar r', '\\frac{@s}{@n}', { s: ['r_{arith}', pct(a.arithTotal)], n: ['n', String(a.n)] }, pct(a.arithAvg)),
      ],
      keys: a.growth > 0 ? [{ title: 'geometric average', n: a.n, iy: a.geoAvg * 100, pv: -1, pmt: 0, fv: +a.growth.toFixed(6), solve: 'I/Y' }] : undefined,
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'Class example', state: DEF }]} given={[['Returns', p.values.map((v) => `${trim(v)}%`).join(', ')]]} inputs={<Paste label="Returns, in percent" v={s.text} set={(text) => set({ text })} hint="Separate with spaces, commas or new lines. Type 3 for 3%." />} />
}
