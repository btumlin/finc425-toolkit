import { num, pct, pctT, type Step, tex, trim, usd, work } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { Frequency, Num, ParToggle } from '../../components/Inputs'
import { Timeline } from '../../components/Timeline'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'
import { bondKeys, CLASS_BOND, longSum, toBond } from '../bondParts'

type K = 'price' | 'ytm' | 'coupon' | 'years'
const NAMES: Record<K, string> = { price: 'Price', ytm: 'Yield to maturity', coupon: 'Coupon rate', years: 'Years to maturity' }
const DEF = { solve: 'price', price: 88.1309, ...CLASS_BOND }

export default function BondPrice() {
  const [s, set] = useToolState(DEF)
  const k = (s.solve in NAMES ? s.solve : 'price') as K
  const r = attempt(() => {
    const b = toBond({ ...s, years: k === 'years' ? 1 : s.years, coupon: k === 'coupon' ? 0 : s.coupon })
    const y = s.ytm / 100
    const x = k === 'price' ? f.bondPrice(b, y) : k === 'ytm' ? f.bondYield(b, s.price) : k === 'coupon' ? f.couponForPrice(b, y, s.price) : f.yearsForPrice(b, y, s.price)
    return { x, b: { ...b, ...(k === 'coupon' || k === 'years' ? { [k]: x } : {}) } as f.Bond, y: k === 'ytm' ? x : y, price: k === 'price' ? x : s.price }
  })
  const show = (key: K, x: number) => (key === 'price' ? num(x) : key === 'years' ? num(x) : num(x * 100))
  const pick = (key: K) => key !== k && set({ solve: key, ...(r.ok ? { [k]: +(k === 'price' || k === 'years' ? r.v.x : r.v.x * 100).toPrecision(9) } : {}) })
  const result = attempt<Result>(() => {
    if (!r.ok) throw new f.FinError(r.error)
    const { b, y, price, x } = r.v
    const n = b.years * b.m, c = f.couponPayment(b), i = y / b.m
    const whole = Math.abs(n - Math.round(n)) < 1e-6
    const C = tex(trim(c)), F = tex(trim(b.face)), I = trim(i, 6), P = tex(trim(price))
    const steps: Step[] = []
    if (k !== 'coupon') steps.push(work('Find each coupon payment', 'C', '\\frac{@cr \\times @F}{@m}', { cr: ['\\text{coupon rate}', pctT(b.coupon)], F: ['\\text{par}', trim(b.face)], m: ['m', trim(b.m)] }, trim(c)))
    if (k !== 'ytm') steps.push(work('Find the yield per period', 'y', '\\frac{@q}{@m}', { q: ['YTM', pctT(y)], m: ['m', trim(b.m)] }, pctT(i, 4), 'The quoted yield is a bond-equivalent yield, so divide by payments per year. Do not take a root.'))
    if (k !== 'years') steps.push(work('Count the payments', 'n', '@T \\times @m', { T: ['\\text{years}', trim(b.years)], m: ['m', trim(b.m)] }, trim(n)))
    const eq = 'P = \\sum_{t=1}^{n}\\frac{C}{(1+y)^t} + \\frac{\\text{par}}{(1+y)^n}'
    if (k === 'price') steps.push({ title: 'Add the present value of every payment', tex: [eq, `= ${longSum(f.flows(b).map((q) => `\\frac{${tex(trim(q.cf))}}{(1+${I})^{${q.t}}}`))}`, `= ${tex(num(price - f.bondPrice({ ...b, coupon: 0 }, y)))} + ${tex(num(f.bondPrice({ ...b, coupon: 0 }, y)))}\\quad\\text{(coupons + par)}`, `= \\mathbf{${tex(num(price))}}`] })
    if (k === 'ytm') steps.push({ title: 'Find the yield that makes the present value equal the price', tex: [eq, `${P} = \\sum_{t=1}^{${trim(n)}}\\frac{${C}}{(1+y)^t} + \\frac{${F}}{(1+y)^{${trim(n)}}}`, `y = \\mathbf{${tex(pct(i))}}\\text{ per period}`], note: 'The calculator searches for this rate. There is no algebra shortcut.' }, work('Annualize the yield', 'YTM', '@y \\times @m', { y: ['y', pct(i)], m: ['m', trim(b.m)] }, pct(y)))
    if (k === 'coupon') steps.push({ title: 'Rearrange the price formula for the coupon', tex: [`C = \\frac{P - \\text{par}/(1+y)^n}{[1-(1+y)^{-n}]/y}`, `= \\frac{${P} - ${F}/(1+${I})^{${trim(n)}}}{${num(f.annuity(i, n))}}`, `= \\mathbf{${tex(num(c))}}\\text{ per period}`] }, work('Turn it into an annual rate', '\\text{coupon rate}', '\\frac{@C \\times @m}{@F}', { C: ['C', num(c)], m: ['m', trim(b.m)], F: ['\\text{par}', trim(b.face)] }, pct(b.coupon)))
    if (k === 'years') steps.push({ title: 'Rearrange the price formula for the number of payments', tex: [`n = \\frac{\\ln\\left(\\frac{C/y - \\text{par}}{C/y - P}\\right)}{\\ln(1+y)}`, `= \\frac{\\ln\\left(\\frac{${tex(num(c / i))} - ${F}}{${tex(num(c / i))} - ${P}}\\right)}{\\ln(1+${I})}`, `= \\mathbf{${num(n)}}\\text{ payments}`] }, work('Convert to years', '\\text{years}', '\\frac{@n}{@m}', { n: ['n', num(n)], m: ['m', trim(b.m)] }, num(b.years)))
    const cmp = Math.abs(price - b.face) < 1e-4 * b.face ? `at par because its coupon equals the market yield` : price < b.face ? `at a discount because its ${pctT(b.coupon, 2)} coupon is below the ${pct(y, 2)} market yield` : `at a premium because its ${pctT(b.coupon, 2)} coupon is above the ${pct(y, 2)} market yield`
    const yc = whole ? b : { ...b, years: Math.max(1, Math.round(n)) / b.m }
    const lo = Math.max(0.001, Math.min(y, b.coupon) - 0.05), hi = Math.max(y, b.coupon) + 0.05
    return {
      stats: [{ label: NAMES[k], value: k === 'price' || k === 'years' ? num(x) : pct(x) }, { label: 'Current yield', value: pct((c * b.m) / price) }, { label: 'Price as % of par', value: pct(price / b.face, 2) }],
      says: `The bond sells ${cmp}.`,
      chart: <Chart title="Bond price by yield" x={{ label: 'Yield to maturity', fmt: (v) => pct(v, 1), domain: [lo, hi] }} y={{ label: `Price per $${b.face}`, fmt: (v) => num(v, b.face > 100 ? 0 : 1) }}
        series={[{ id: 'p', label: 'Price', data: f.linspace(lo, hi, 90).map((v) => [v, f.bondPrice(yc, v)]) }]} hlines={[{ at: b.face, label: 'Par' }]}
        points={[{ x: y, y: whole ? price : f.bondPrice(yc, y), label: `${num(price, 2)} at ${pct(y, 2)}`, name: 'Yield', step: 0.0005, drag: k === 'price' ? (v) => set({ ytm: +(Math.max(lo, Math.min(hi, v)) * 100).toFixed(2) }) : undefined }]} />,
      extra: whole ? <Timeline price={price} caption="Cash flows for the buyer" flows={f.flows(b).map((q) => ({ ...q, label: b.m === 1 ? `Year ${q.t}` : `Period ${q.t}` }))} /> : <p className="muted">{num(n, 2)} is not a whole number of payments, so no real bond matches exactly. The nearest is {Math.round(n)} payments.</p>,
      steps, keys: [bondKeys(b, y, price, ({ price: 'PV', ytm: 'I/Y', coupon: 'PMT', years: 'N' } as const)[k])],
    }
  })
  const F = (key: K, more: Partial<Parameters<typeof Num>[0]>) => <Num label={NAMES[key]} v={s[key]} set={(v) => set({ [key]: v })} solving={k === key} solved={r.ok ? show(key, r.v.x) : undefined} onSolve={() => pick(key)} {...more} />
  return (
    <ToolPage state={s} set={set} result={r.ok ? result : r}
      examples={[{ label: '5-year 6% bond', state: DEF }, { label: '18-year 11% bond', state: { solve: 'ytm', price: 1169, coupon: 11, years: 18, m: 2, face: 1000 } }]}
      given={([['price', num(s.price)], ['ytm', pctT(s.ytm / 100)], ['coupon', pctT(s.coupon / 100)], ['years', trim(s.years)]] as [K, string][]).filter((g) => g[0] !== k).map(([a, v]): [string, string] => [NAMES[a], v]).concat([['Payments', `${s.m} a year`], ['Par', usd(s.face, 0)]])}
      inputs={<>
        {F('price', { unit: '$', min: 0 })}
        {F('ytm', { unit: '%', slider: [0.5, 16, 0.05] })}
        {F('coupon', { unit: '%', min: 0, slider: [0, 15, 0.25] })}
        {F('years', { min: 0, slider: [1, 30, 1] })}
        <Frequency v={s.m} set={(m) => set({ m })} />
        <ParToggle v={s.face} set={(face) => set({ face, price: +((s.price * face) / s.face).toPrecision(10) })} />
      </>} />
  )
}
