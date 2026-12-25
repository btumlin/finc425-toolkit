import { FinError, finite, need, root, roots } from './solve'

export interface Tvm {
  n: number
  /** Annual nominal rate as a decimal. */
  iy: number
  pv: number
  pmt: number
  fv: number
  /** Payments per year. */
  py: number
  /** Compounding periods per year. */
  cy: number
  begin: boolean
}
export type TvmKey = 'n' | 'iy' | 'pv' | 'pmt' | 'fv'

/** Rate per payment period. */
export const periodicRate = (iy: number, py: number, cy: number) => (1 + iy / cy) ** (cy / py) - 1
export const nominalRate = (i: number, py: number, cy: number) => ((1 + i) ** (py / cy) - 1) * cy

/** PV of $1 per period for n periods. */
export const annuity = (i: number, n: number) => (Math.abs(i) < 1e-11 ? n : (1 - (1 + i) ** -n) / i)

const balance = (i: number, n: number, pv: number, pmt: number, fv: number, begin: boolean) =>
  pv + pmt * (begin ? 1 + i : 1) * annuity(i, n) + fv * (1 + i) ** -n

function checkSigns(flows: number[], what: string) {
  const nz = flows.filter((x) => x !== 0)
  need(nz.length > 0, 'All of the cash flows are zero, so there is nothing to solve.')
  need(
    nz.some((x) => x > 0) && nz.some((x) => x < 0),
    `Every cash flow has the same sign, so no ${what} can balance them. Money you pay out is negative and money you receive is positive. When you buy a bond, PV is negative while PMT and FV are positive.`,
  )
}

export function solveTvm(t: Tvm, key: TvmKey): number {
  const names = { n: 'N', iy: 'I/Y', pv: 'PV', pmt: 'PMT', fv: 'FV' }
  for (const k of Object.keys(names) as TvmKey[]) if (k !== key) finite(t[k], names[k])
  need(t.py > 0 && t.cy > 0, 'P/Y and C/Y must be greater than zero.')
  if (key !== 'n') need(t.n > 0, 'N must be greater than zero.')
  if (key !== 'iy') need(t.iy > -t.cy, 'I/Y is too negative to be a real rate.')
  const i = key === 'iy' ? 0 : periodicRate(t.iy, t.py, t.cy)
  const due = t.begin ? 1 + i : 1
  switch (key) {
    case 'pv':
      return -(t.pmt * due * annuity(i, t.n) + t.fv * (1 + i) ** -t.n)
    case 'fv':
      return -(t.pv + t.pmt * due * annuity(i, t.n)) * (1 + i) ** t.n
    case 'pmt':
      return -(t.pv + t.fv * (1 + i) ** -t.n) / (due * annuity(i, t.n))
    case 'iy': {
      checkSigns([t.pv, t.pmt, t.fv], 'interest rate')
      const r = root(
        (x) => balance(x, t.n, t.pv, t.pmt, t.fv, t.begin),
        -0.5,
        3,
        'No interest rate balances these cash flows. Check that PV has the opposite sign from the money you get back.',
        1400,
      )
      return nominalRate(r, t.py, t.cy)
    }
    case 'n': {
      checkSigns([t.pv, t.pmt, t.fv], 'number of periods')
      if (Math.abs(i) < 1e-11) {
        need(t.pmt !== 0, 'With a 0% rate and no payment, the balance never changes, so N cannot be found.')
        const n = -(t.pv + t.fv) / t.pmt
        need(n > 0, 'These cash flows only balance at a negative N. Check the signs of PV, PMT and FV.')
        return n
      }
      const k = (t.pmt * due) / i
      const ratio = (k - t.fv) / (k + t.pv)
      need(
        ratio > 0 && Number.isFinite(ratio),
        'No number of periods works. The payment may be too small to cover the interest, or a sign is flipped.',
      )
      const n = Math.log(ratio) / Math.log(1 + i)
      need(n > 0, 'These cash flows only balance at a negative N. Check the signs of PV, PMT and FV.')
      return n
    }
  }
}

/** Flow 0 happens today. */
export function npv(rate: number, flows: number[]): number {
  finite(rate, 'the discount rate')
  need(rate > -1, 'The discount rate must be greater than -100%.')
  return presentValues(rate, flows).reduce((a, c) => a + c, 0)
}
export const presentValues = (rate: number, flows: number[]) => flows.map((c, t) => finite(c, `cash flow ${t}`) / (1 + rate) ** t)

/** All IRRs between -90% and 1000%. More than one means the sign changes more than once. */
export function irrs(flows: number[]): number[] {
  flows.forEach((c, t) => finite(c, `cash flow ${t}`))
  checkSigns(flows, 'IRR')
  const r = roots((x) => npv(x, flows), -0.9, 10, 4000)
  if (!r.length) throw new FinError('No rate makes the NPV zero for these cash flows.')
  return r
}

export function ear(apr: number, m: number): number {
  finite(apr, 'APR')
  need(m > 0, 'Compounding periods per year must be greater than zero.')
  need(apr > -m, 'The APR is too negative.')
  return (1 + apr / m) ** m - 1
}
export function apr(earRate: number, m: number): number {
  finite(earRate, 'EAR')
  need(m > 0, 'Compounding periods per year must be greater than zero.')
  need(earRate > -1, 'EAR must be greater than -100%.')
  return ((1 + earRate) ** (1 / m) - 1) * m
}
