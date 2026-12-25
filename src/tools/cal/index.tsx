import { num, pct, pctT, trim, work } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { Num, Segmented, Slider } from '../../components/Inputs'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'

const DEF = { er: 10, sd: 22, rf: 2, A: 4, know: 'y' as string, y: 41.32, ter: 6, tsd: 11, ind: true }
export default function Cal() {
  const [s, set] = useToolState(DEF)
  const er = s.er / 100, sd = s.sd / 100, rf = s.rf / 100
  const result = attempt<Result>(() => {
    const y = s.know === 'er' ? f.shareForReturn(s.ter / 100, er, rf) : s.know === 'sd' ? f.shareForRisk(s.tsd / 100, sd) : s.y / 100
    f.finite(y, 'the target')
    const c = f.complete(er, sd, rf, y), star = f.optimalRiskyShare(er, sd, rf, s.A), best = f.complete(er, sd, rf, star)
    const top = Math.max(1.5, Math.min(3, Math.max(y, star) * 1.15)), max = top * sd
    const line: [number, number][] = [0, max].map((x) => [x, f.calReturn(rf, c.slope, x)])
    return {
      stats: [{ label: 'Best risky share, y*', value: pct(star, 2) }, { label: 'Your risky share, y', value: pct(y, 2) }, { label: 'Your expected return', value: pct(c.er) }, { label: 'Your standard deviation', value: pct(c.sd) }, { label: 'Sharpe ratio (slope)', value: num(c.slope) }],
      says: `With risk aversion ${trim(s.A)}, put ${pct(star, 1)} in the risky portfolio and ${pct(1 - star, 1)} in T-bills${star > 1 ? ', which means borrowing' : ''}. ${y > 1 ? `Your point borrows ${pct(y - 1, 0)} of your money to hold more risk.` : `Your point lends ${pct(1 - y, 0)} at the risk-free rate.`}`,
      chart: <Chart title="Capital allocation line" x={{ label: 'Standard deviation', fmt: (v) => pct(v, 0), domain: [0, max] }} y={{ label: 'Expected return', fmt: (v) => pct(v, 0), domain: [Math.min(0, rf, line[1][1]) - 0.005, Math.max(line[1][1], rf) * 1.12] }}
        series={[{ id: 'cal', label: 'CAL', data: line, width: 3 }, ...(s.ind && er > rf ? [{ id: 'i', label: `Indifference curve, A = ${trim(s.A)}`, color: 's2' as const, dash: '6 4', noLabel: true, data: f.indifference(best.er, best.sd, s.A, max) }] : [])]} legend={s.ind ? [{ label: `Indifference, A = ${trim(s.A)}`, color: 's2', dash: '6 3' }] : undefined}
        points={[{ x: 0, y: rf, label: 'T-bills', pos: 'r', color: 'mute' }, { x: sd, y: er, label: 'Risky portfolio', color: 'ink', pos: 't' }, { x: best.sd, y: best.er, label: `y* ${pct(star, 1)}`, hollow: true, color: 's2', pos: 'b' }, { x: c.sd, y: c.er, label: `You ${pct(y, 0)}`, name: 'Your risky share', step: sd * 0.01, drag: (x) => set({ know: 'y', y: +(Math.max(0, Math.min(top, x / sd)) * 100).toFixed(1) }) }]} />,
      controls: <><Slider label="Risky share, y" v={y * 100} set={(v) => set({ know: 'y', y: v })} min={0} max={+(top * 100).toFixed(0)} step={0.5} show={pct(y, 1)} /><Slider label="Risk aversion, A" v={s.A} set={(A) => set({ A })} min={1} max={10} step={0.1} show={trim(s.A)} /></>,
      steps: [
        work('Best risky share', 'y^*', '\\frac{@e - @f}{@A \\times @s^2}', { e: ['E(r_p)', trim(er, 6)], f: ['r_f', trim(rf, 6)], A: ['A', trim(s.A)], s: ['\\sigma_p', trim(sd, 6)] }, pct(star, 2), 'Use decimals here, not percents.'),
        ...(s.know === 'er' ? [work('Share needed for your target return', 'y', '\\frac{@t - @f}{@e - @f}', { t: ['E(r_C)', pctT(s.ter / 100)], f: ['r_f', pctT(rf)], e: ['E(r_p)', pctT(er)] }, pct(y, 2))] : s.know === 'sd' ? [work('Share that gives your target risk', 'y', '\\frac{@t}{@s}', { t: ['\\sigma_C', pctT(s.tsd / 100)], s: ['\\sigma_p', pctT(sd)] }, pct(y, 2))] : []),
        work('Expected return at your share', 'E(r_C)', '@f + @y\\,(@e - @f)', { f: ['r_f', pctT(rf)], y: ['y', trim(y)], e: ['E(r_p)', pctT(er)] }, pct(c.er)),
        work('Risk at your share', '\\sigma_C', '@y \\times @s', { y: ['y', trim(y)], s: ['\\sigma_p', pctT(sd)] }, pct(c.sd)),
      ],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'Class example', state: DEF }]} given={[['E(r)', `${trim(s.er)}%`], ['Standard deviation', `${trim(s.sd)}%`], ['Risk-free', `${trim(s.rf)}%`], ['A', trim(s.A)]]}
    inputs={<><Num label="Risky portfolio expected return" v={s.er} set={(x) => set({ er: x })} unit="%" /><Num label="Risky portfolio standard deviation" v={s.sd} set={(x) => set({ sd: x })} unit="%" min={0} /><Num label="Risk-free rate" v={s.rf} set={(x) => set({ rf: x })} unit="%" /><Num label="Risk aversion, A" v={s.A} set={(A) => set({ A })} />
      <Segmented label="Set your portfolio by" v={s.know} set={(know) => set({ know })} options={[['y', 'Share'], ['er', 'Return'], ['sd', 'Risk']]} />
      {s.know === 'er' ? <Num label="Target expected return" v={s.ter} set={(ter) => set({ ter })} unit="%" /> : s.know === 'sd' ? <Num label="Target standard deviation" v={s.tsd} set={(tsd) => set({ tsd })} unit="%" min={0} /> : <Num label="Share in the risky portfolio, y" v={s.y} set={(y) => set({ y })} unit="%" min={0} hint="Above 100% means borrowing at the risk-free rate" />}
      <Segmented label="Indifference curve" v={s.ind} set={(ind) => set({ ind })} options={[[true, 'Show'], [false, 'Hide']]} /></>} />
}
