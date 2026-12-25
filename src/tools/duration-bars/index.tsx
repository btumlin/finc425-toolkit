import { num, pct, trim, work } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { Explainer } from '../../components/Explainer'
import { Slider } from '../../components/Inputs'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'
import { BondFields, bondGiven, bondKeys, CLASS_BOND, longSum, toBond } from '../bondParts'

export default function Bars() {
  const [s, set] = useToolState(CLASS_BOND)
  const result = attempt<Result>(() => {
    const b = toBond(s), y = s.ytm / 100, d = f.duration(b, y)
    const last = d.rows[d.rows.length - 1]
    return {
      stats: [{ label: 'Balance point (Macaulay duration)', value: `${num(d.mac)} years` }, { label: 'Final payment’s share of price', value: pct(last.pv / d.price, 2) }, { label: 'Price', value: num(d.price) }],
      says: b.coupon === 0 ? 'A zero-coupon bond pays once, so it balances exactly at maturity.' : `The payments balance at ${num(d.mac, 2)} years, which is ${num(b.years - d.mac, 2)} years before maturity because coupons arrive early.`,
      chart: <Chart title="Present value of each payment" x={{ label: 'Years', domain: [0, b.years + 0.5 / b.m + b.years * 0.01], fmt: (v) => trim(v, 2) }} y={{ label: 'Present value', fmt: (v) => num(v, v < 10 && b.face === 100 ? 1 : 0) }}
        legend={[{ label: 'Coupons', color: 's2' }, { label: 'Final coupon and par', color: 's1' }]}
        bars={d.rows.map((r) => ({ x: r.years, y: r.pv, w: 0.72 / b.m, color: r === last ? 's1' : 's2', label: num(r.pv, 2), group: `Period ${r.t}` }))} fulcrum={{ x: d.mac, label: `${num(d.mac, 2)} years` }} />,
      controls: <><Slider label="Coupon" v={s.coupon} set={(coupon) => set({ coupon })} min={0} max={15} step={0.25} show={`${trim(s.coupon)}%`} /><Slider label="Yield" v={s.ytm} set={(ytm) => set({ ytm })} min={0.5} max={16} step={0.1} show={`${trim(s.ytm)}%`} /></>,
      steps: [
        work('Weight for each payment', 'w_t', '\\frac{PV_t}{@P}', { P: ['P', num(d.price)] }, `${pct(last.pv / d.price, 2)}`, `Shown for the final payment, whose present value is ${num(last.pv)}.`),
        { title: 'Average the payment times using those weights', tex: ['D_{Mac} = \\sum w_t \\times \\text{years}_t', `= ${longSum(d.rows.map((r) => `${trim(r.pv / d.price)}(${trim(r.years)})`))}`, `= \\mathbf{${num(d.mac)}}\\text{ years}`] },
      ],
      keys: [bondKeys(b, y, d.price, 'PV', { title: 'price' })],
      extra: <Explainer id="balance" />,
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'Class example', state: CLASS_BOND }]} given={bondGiven(s)} inputs={<BondFields s={s} set={set} />} />
}
