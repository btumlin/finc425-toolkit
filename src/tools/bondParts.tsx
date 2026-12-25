import { Frequency, Num, ParToggle } from '../components/Inputs'
import type { Keys } from '../components/ToolPage'
import { type Bond, couponPayment, periods } from '../finance'
import { pctT, usd } from '../app/format'

export interface BondState { coupon: number; years: number; ytm: number; m: number; face: number }
export const CLASS_BOND: BondState = { coupon: 6, years: 5, ytm: 9, m: 2, face: 100 }
export const toBond = (s: Omit<BondState, 'ytm'>): Bond => ({ face: s.face, coupon: s.coupon / 100, years: s.years, m: s.m })

export function BondFields<S extends BondState>({ s, set }: { s: S; set: (p: Partial<S>) => void }) {
  const put = (p: Partial<BondState>) => set(p as Partial<S>)
  return (
    <>
      <Num label="Coupon rate" v={s.coupon} set={(coupon) => put({ coupon })} unit="%" min={0} slider={[0, 15, 0.25]} />
      <Num label="Years to maturity" v={s.years} set={(years) => put({ years })} min={0} slider={[1, 30, 1]} />
      <Num label="Yield to maturity" v={s.ytm} set={(ytm) => put({ ytm })} unit="%" slider={[0.5, 16, 0.1]} />
      <Frequency v={s.m} set={(m) => put({ m })} />
      <ParToggle v={s.face} set={(face) => put({ face })} />
    </>
  )
}
export const bondGiven = (s: BondState): [string, string][] => [['Coupon', pctT(s.coupon / 100)], ['Maturity', `${s.years} years`], ['YTM', pctT(s.ytm / 100)], ['Payments', `${s.m} a year`], ['Par', usd(s.face, 0)]]

/** Buyer's view: pay the price (negative), receive coupons and par. */
export const bondKeys = (b: Bond, y: number, price: number, solve: Keys['solve'], more: { title?: string; redemption?: number; years?: number } = {}): Keys => ({
  title: more.title, n: solve === 'N' ? (more.years ?? b.years) * b.m : periods(more.years ?? b.years, b.m), iy: (y / b.m) * 100, pv: -price, pmt: couponPayment(b), fv: more.redemption ?? b.face, solve,
  then: solve === 'I/Y' ? `Multiply by ${b.m} for the quoted annual yield: ${pctT(y)}.` : solve === 'N' ? `Divide by ${b.m} for years.` : solve === 'PMT' ? `Multiply by ${b.m} and divide by par for the coupon rate: ${pctT(b.coupon)}.` : undefined,
})

/** First terms, dots, last term. */
export const longSum = (terms: string[]) => (terms.length <= 4 ? terms.join(' + ') : `${terms.slice(0, 2).join(' + ')} + \\cdots + ${terms[terms.length - 1]}`)
