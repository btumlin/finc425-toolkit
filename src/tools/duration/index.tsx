import { num, pct, pctT, trim, usd, work } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { FormulaPage, type FSpec } from '../../components/FormulaPage'
import { Num } from '../../components/Inputs'
import { Table } from '../../components/Table'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'
import { BondFields, bondGiven, bondKeys, CLASS_BOND, longSum, toBond } from '../bondParts'

const DEF = { ...CLASS_BOND, dy: 1 }
function Full() {
  const [s, set] = useToolState(DEF)
  const result = attempt<Result>(() => {
    const b = toBond(s), y = s.ytm / 100, d = f.duration(b, y), dy = f.finite(s.dy, 'the yield change') / 100
    const c = f.priceChange(d.mod, d.cx, dy), exact = f.bondPrice(b, y + dy)
    const I = trim(y / b.m, 6), P = num(d.price)
    return {
      stats: [{ label: 'Modified duration', value: num(d.mod) }, { label: 'Macaulay (years)', value: num(d.mac) }, { label: 'Convexity (years)', value: num(d.cx) }, { label: 'Price', value: P }, { label: 'Price value of 1 bp', value: num(d.pvbp) }],
      says: `If yields ${dy >= 0 ? 'rise' : 'fall'} ${trim(Math.abs(s.dy))}%, price ${c.total < 0 ? 'falls' : 'rises'} about ${pct(Math.abs(c.durationPart), 2)} by duration alone, or ${pct(Math.abs(c.total), 2)} once convexity is added.`,
      extra: <>
        <Table title="Duration table" head={['t', 'Years', 'Cash flow', 'PV', 't × PV', 't(t+1)CF/(1+y)^(t+2)']} rows={d.rows.map((r) => ({ cells: [r.t, trim(r.years), num(r.cf, 2), num(r.pv), num(r.tpv), num(r.cx)] }))} foot={['Sum', '', num(d.rows.reduce((a, r) => a + r.cf, 0), 2), P, num(d.sumTpv), num(d.sumCx)]} />
        <Table title={`Price after a ${dy >= 0 ? '+' : '−'}${trim(Math.abs(s.dy))}% yield change`} head={['Method', '% change', 'New price', 'Error']} rows={[
          { cells: ['Duration only', pct(c.durationPart), num(d.price * (1 + c.durationPart)), num(d.price * (1 + c.durationPart) - exact)] },
          { cells: ['Duration + convexity', pct(c.total), num(d.price * (1 + c.total)), num(d.price * (1 + c.total) - exact)] },
          { cells: ['Exact reprice', pct(exact / d.price - 1), num(exact), num(0)], hot: true }]} />
      </>,
      steps: [
        { title: 'Price the bond', tex: ['P = \\sum \\frac{C_t}{(1+y)^t}', `= ${longSum(d.rows.map((r) => `\\frac{${trim(r.cf)}}{(1+${I})^{${r.t}}}`))}`, `= \\mathbf{${P.replace(',', '{,}')}}`] },
        { title: 'Weight each present value by its period', tex: ['\\sum t \\times PV_t', `= ${longSum(d.rows.map((r) => `${r.t}(${num(r.pv).replace(',', '{,}')})`))}`, `= \\mathbf{${num(d.sumTpv).replace(',', '{,}')}}`] },
        work('Macaulay duration', 'D_{Mac}', '\\frac{@S / @P}{@m}', { S: ['\\textstyle\\sum t \\, PV_t', num(d.sumTpv)], P: ['P', P], m: ['m', trim(b.m)] }, `${num(d.mac)}`, `The table counts in periods, so ${num(d.macPeriods)} periods divided by ${b.m} gives years.`),
        work('Modified duration', 'D_{mod}', '\\frac{@D}{1 + @y}', { D: ['D_{Mac}', num(d.mac)], y: ['y/m', trim(y / b.m, 6)] }, num(d.mod)),
        work('Convexity', 'Cx', '\\frac{1}{@P}\\left(@S\\right) \\div @m^2', { P: ['P', P], S: ['\\textstyle\\sum \\frac{t(t+1)C_t}{(1+y)^{t+2}}', num(d.sumCx)], m: ['m', trim(b.m)] }, num(d.cx), `That is ${num(d.cxPeriods)} in periods, divided by ${b.m}² = ${b.m ** 2}.`),
        work('Estimate the price change', '\\%\\Delta P', '-@D\\,@dy + \\tfrac12 \\times @C\\,@dy^2', { D: ['D_{mod}', num(d.mod)], dy: ['\\Delta y', trim(dy, 6)], C: ['Cx', num(d.cx)] }, pct(c.total), `Duration part ${pct(c.durationPart)}, convexity part +${pct(c.convexityPart)}.`),
        work('Price value of a basis point', 'PVBP', '@D \\times @P \\times 0.0001', { D: ['D_{mod}', num(d.mod)], P: ['P', P] }, num(d.pvbp), `Repricing at one basis point higher gives a change of ${num(d.up1bp)}.`),
      ],
      keys: [bondKeys(b, y, d.price, 'PV', { title: 'price' })],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'Class example', state: DEF }]} given={[...bondGiven(s), ['Yield change', `${trim(s.dy)}%`]]}
    inputs={<><BondFields s={s} set={set} /><Num label="Yield change to test" v={s.dy} set={(dy) => set({ dy })} unit="%" slider={[-4, 4, 0.05]} /></>} />
}

const EST: FSpec = {
  unknown: 'chg',
  vars: [
    { k: 'mac', label: 'Macaulay duration (years)', sym: 'D_{Mac}', kind: 'num', def: 4 },
    { k: 'cx', label: 'Convexity (years)', sym: 'Cx', kind: 'num', def: 20 },
    { k: 'chg', label: 'Price change', sym: '\\%\\Delta P', kind: 'pct', def: -7.29 },
  ],
  others: [
    { k: 'y', label: 'Yield to maturity', sym: 'y', kind: 'pct', def: 4 }, { k: 'm', label: 'Coupons per year', sym: 'm', kind: 'num', def: 1, hint: '1, 2, 4 or 12' },
    { k: 'dy', label: 'Yield change', sym: '\\Delta y', kind: 'pct', def: 2, slider: [-4, 4, 0.05] }, { k: 'v', label: 'Amount invested', sym: 'V', kind: 'usd', def: 40000 },
  ],
  forms: {
    chg: { tpl: '-\\frac{@mac}{1+@y/@m}\\,(@dy) + \\tfrac12 (@cx)(@dy)^2', fn: (v) => f.estimateChange(v.mac, v.cx, v.y, v.m, v.dy) },
    mac: { tpl: '\\frac{\\tfrac12(@cx)(@dy)^2 - @chg}{@dy}\\,(1+@y/@m)', fn: (v) => f.macFromChange(v.chg, v.cx, v.y, v.m, v.dy) },
    cx: { tpl: '\\frac{@chg + \\frac{@mac}{1+@y/@m}\\,(@dy)}{\\tfrac12 (@dy)^2}', fn: (v) => f.convexityFromChange(v.chg, v.mac, v.y, v.m, v.dy) },
  },
  more: (v) => {
    const mod = f.modified(v.mac, v.y, v.m), at = (dy: number) => f.priceChange(mod, v.cx, dy), c = at(v.dy), span = Math.max(0.03, Math.abs(v.dy) * 1.3)
    const xs = f.linspace(-span, span, 61)
    return {
      stats: [{ label: 'Modified duration', value: num(mod) }, { label: 'New value', value: usd(v.v * (1 + c.total)) }, { label: 'Change in value', value: usd(v.v * c.total), tone: c.total < 0 ? 'loss' : 'gain' }],
      says: `If yields ${v.dy >= 0 ? 'rise' : 'fall'} ${pctT(Math.abs(v.dy), 2)}, the position ${c.total < 0 ? 'loses' : 'gains'} about ${pct(Math.abs(c.total), 2)}.`,
      steps: [{ title: 'Split the estimate', tex: [`\\text{duration} = ${pct(c.durationPart).replace('%', '\\%').replace('−', '-')}`, `\\text{convexity} = +${pct(c.convexityPart).replace('%', '\\%')}`], note: 'Convexity always helps a plain bond: it shrinks losses and enlarges gains.' }],
      chart: <Chart title="Estimated price change" x={{ label: 'Yield change', fmt: (x) => pct(x, 1) }} y={{ label: 'Price change', fmt: (x) => pct(x, 1) }}
        series={[{ id: 'd', label: 'Duration only', color: 's2', dash: '6 4', data: xs.map((x) => [x, at(x).durationPart]) }, { id: 'c', label: 'With convexity', data: xs.map((x) => [x, at(x).total]) }]} points={[{ x: v.dy, y: c.total, label: pct(c.total, 2), pos: 'r' }]} />,
    }
  },
  examples: [{ label: 'duration 4', state: { mac: 4, cx: 20, y: 4, m: 1, dy: 2, v: 40000 } }, { label: 'duration 2', state: { mac: 2, cx: 5, y: 4, m: 1, dy: 2, v: 40000 } }],
}
export default ({ view }: { view: string }) => (view === 'estimate' ? <FormulaPage spec={EST} /> : <Full />)
