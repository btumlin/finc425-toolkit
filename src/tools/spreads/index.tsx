import { num, pct, pctT, trim, tex, work } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { Num, Rows, Segmented, Slider } from '../../components/Inputs'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'

const DEF = { years: 7, know: 'ytm' as string, x: 10, curve: [{ t: 5, y: 3 }, { t: 10, y: 5 }] }
const SAMPLE = { years: 7.5, know: 'ytm', x: 6.4, curve: [{ t: 1, y: 4.1 }, { t: 2, y: 3.9 }, { t: 5, y: 4 }, { t: 10, y: 4.4 }, { t: 20, y: 4.8 }, { t: 30, y: 4.7 }] }
export default function Spreads() {
  const [s, set] = useToolState(DEF)
  const result = attempt<Result>(() => {
    const curve = s.curve.map((c) => ({ years: c.t, y: c.y / 100 })).sort((a, b) => a.years - b.years)
    const ytm = s.know === 'ytm' ? f.finite(s.x, 'the bond yield') / 100 : f.ytmFromSpread(s.know === 'g' ? 'g' : 'yield', s.x / 100, curve, s.years)
    const ys = f.yieldSpread(ytm, curve, s.years), g = attempt(() => f.gSpread(ytm, curve, s.years))
    const tie = ys.length > 1, span = Math.max(...curve.map((c) => c.years), s.years) - Math.min(...curve.map((c) => c.years), s.years) || 1
    return {
      stats: [{ label: tie ? `Yield spread (two ties: ${ys.map((q) => `${trim(q.treasury.years)}-yr`).join(' and ')})` : `Yield spread over the ${trim(ys[0].treasury.years)}-year`, value: ys.map((q) => pct(q.spread)).join(' or ') }, { label: 'G-spread (interpolated)', value: g.ok ? pct(g.v.spread) : 'Not available', note: g.ok ? undefined : g.error }, ...(s.know === 'ytm' ? [] : [{ label: 'Bond yield', value: pct(ytm) }])],
      says: tie ? `Two Treasuries are equally close to ${trim(s.years)} years, so both yield spreads are shown. Say which one you used.` : `The bond pays ${pct(ys[0].spread, 2)} more than its closest Treasury${g.ok ? `, and ${pct(g.v.spread, 2)} more than a Treasury of exactly its own maturity would` : ''}.`,
      chart: <Chart title="Corporate bond against the Treasury curve" x={{ label: 'Maturity (years)', domain: [Math.max(0, Math.min(...curve.map((c) => c.years), s.years) - span * 0.15), Math.max(...curve.map((c) => c.years), s.years) + span * 0.15] }} y={{ label: 'Yield', fmt: (v) => pct(v, 1), domain: [Math.max(0, Math.min(...curve.map((c) => c.y), ytm) - 0.01), Math.max(...curve.map((c) => c.y), ytm) + 0.01] }}
        series={[{ id: 't', label: 'Treasury curve', color: 's2', data: curve.map((c) => [c.years, c.y]) }, ...ys.map((q) => ({ id: `r${q.treasury.years}`, label: `${trim(q.treasury.years)}-yr`, faint: true, noLabel: true, dash: '3 4', color: 's1' as const, data: [[q.treasury.years, q.treasury.y], [s.years - span * 0.02, q.treasury.y]] as [number, number][] }))]}
        gaps={[...ys.map((q, i) => ({ x: s.years - span * (0.02 + i * 0.035), y0: q.treasury.y, y1: ytm, label: `Yield spread ${pct(q.spread, 2)}`, color: 's1' as const, pos: 'l' as const })).slice(0, 1), ...ys.slice(1).map((q) => ({ x: s.years - span * 0.055, y0: q.treasury.y, y1: ytm, label: '', color: 's1' as const, pos: 'l' as const })), ...(g.ok ? [{ x: s.years + span * 0.02, y0: g.v.y, y1: ytm, label: `G-spread ${pct(g.v.spread, 2)}`, color: 's3' as const, pos: 'r' as const }] : [])]}
        points={[...curve.map((c) => ({ x: c.years, y: c.y, color: 's2' as const, label: curve.length <= 4 || c === ys[0].treasury || (g.ok && (c === g.v.lo || c === g.v.hi)) ? pct(c.y, 2) : undefined, pos: 'b' as const })), { x: s.years, y: ytm, color: 'ink' as const, label: `Bond ${pct(ytm, 2)}`, name: 'Bond maturity and yield', step: undefined, drag: s.know === 'ytm' ? (x, y) => set({ years: +Math.max(0.5, x).toFixed(1), x: +(y * 100).toFixed(2) }) : undefined }, ...(g.ok && g.v.lo !== g.v.hi ? [{ x: s.years, y: g.v.y, hollow: true, color: 's3' as const }] : [])]} />,
      controls: <Slider label="Bond maturity" v={s.years} set={(years) => set({ years })} min={Math.min(...curve.map((c) => c.years))} max={Math.max(...curve.map((c) => c.years))} step={0.5} show={`${trim(s.years)} yr`} />,
      steps: [
        ...ys.map((q) => work(`Yield spread: use the closest Treasury (${trim(q.treasury.years)}-year)`, '\\text{Yield spread}', '@b - @t', { b: ['YTM', pctT(ytm)], t: ['y_{T,\\text{closest}}', pctT(q.treasury.y)] }, pct(q.spread), 'Never interpolate for the yield spread.')),
        ...(g.ok ? [
          { title: 'G-spread: interpolate a Treasury at the bond’s own maturity', tex: g.v.lo === g.v.hi ? [`y_T(${trim(s.years)}) = ${tex(pctT(g.v.y))}`] : ['y_T = y_1 + (y_2-y_1)\\frac{T-T_1}{T_2-T_1}', `= ${tex(pctT(g.v.lo.y))} + (${tex(pctT(g.v.hi.y))}-${tex(pctT(g.v.lo.y))})\\frac{${trim(s.years)}-${trim(g.v.lo.years)}}{${trim(g.v.hi.years)}-${trim(g.v.lo.years)}}`, `= \\mathbf{${tex(pct(g.v.y))}}`] },
          work('G-spread', '\\text{G-spread}', '@b - @t', { b: ['YTM', pctT(ytm)], t: ['y_T', pctT(g.v.y)] }, pct(g.v.spread)),
        ] : []),
      ],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'class example', state: DEF }, { label: 'a full curve (sample data)', state: SAMPLE }]} given={[['Bond maturity', `${trim(s.years)} years`], [{ ytm: 'Bond yield', g: 'G-spread' }[s.know] ?? 'Yield spread', `${num(s.x, 2)}%`], ['Treasuries', s.curve.map((c) => `${trim(c.t)}y ${trim(c.y)}%`).join(', ')]]}
    inputs={<><Num label="Bond maturity (years)" v={s.years} set={(years) => set({ years })} min={0} />
      <Segmented label="What you know" v={s.know} set={(know) => set({ know })} options={[['ytm', 'Bond yield'], ['ys', 'Yield spread'], ['g', 'G-spread']]} />
      <Num label={{ ytm: 'Bond yield', g: 'G-spread' }[s.know] ?? 'Yield spread'} v={s.x} set={(x) => set({ x })} unit="%" />
      <Rows label="Treasury curve" rows={s.curve} set={(curve) => set({ curve })} blank={{ t: 30, y: 5 }} cols={[{ k: 't', label: 'Years' }, { k: 'y', label: 'Yield', unit: '%' }]} />
      <p className="msg">Type in the yields from your problem. These are sample numbers, not live data.</p></>} />
}
