import { finite, need } from './solve'

const pos = (x: number, n: string) => need(finite(x, n) > 0, `Enter a value above zero for ${n}.`)
const checkMaint = (mm: number) => need(finite(mm, 'maintenance margin') >= 0 && mm < 1, 'Maintenance margin must be at least 0% and below 100%.')

export interface LongMargin { shares: number; p0: number; equity: number; p1: number; maintenance: number; interest: number }
export function longMargin(x: LongMargin) {
  pos(x.shares, 'shares'); pos(x.p0, 'the purchase price'); pos(x.p1, 'the new price'); pos(x.equity, 'your equity'); checkMaint(x.maintenance)
  finite(x.interest, 'the loan interest rate')
  const cost = x.shares * x.p0
  need(x.equity <= cost, 'Your equity is more than the shares cost, so there is no loan.')
  const loan = cost - x.equity
  const value = x.shares * x.p1
  const owed = loan * (1 + x.interest)
  return {
    cost, loan, value, owed,
    margin0: x.equity / cost,
    margin1: (value - loan) / value,
    callPrice: loan / (x.shares * (1 - x.maintenance)),
    marginCall: (value - loan) / value < x.maintenance,
    ret: (value - owed - x.equity) / x.equity,
    unlevered: x.p1 / x.p0 - 1,
  }
}

export interface ShortSale { shares: number; p0: number; equity: number; p1: number; maintenance: number; dividend: number }
/** Class version: margin = equity posted / value of the shares owed. */
export function shortSale(x: ShortSale) {
  pos(x.shares, 'shares'); pos(x.p0, 'the sale price'); pos(x.p1, 'the new price'); pos(x.equity, 'the equity posted'); checkMaint(x.maintenance)
  need(finite(x.dividend, 'the dividend') >= 0, 'The dividend cannot be negative.')
  need(x.maintenance > 0, 'Maintenance margin must be above 0% to find a margin-call price.')
  const proceeds = x.shares * x.p0
  const owed = x.shares * x.p1
  const dividends = x.shares * x.dividend
  const profit = proceeds - owed - dividends
  return {
    proceeds, owed, dividends, profit,
    margin0: x.equity / proceeds,
    margin1: x.equity / owed,
    /** Counts the sale proceeds and the running profit as equity. */
    fullMargin: (x.equity + profit) / owed,
    callPrice: x.equity / (x.shares * x.maintenance),
    marginCall: x.equity / owed < x.maintenance,
    ret: profit / x.equity,
  }
}
export const equityFor = (shares: number, price: number, margin: number) => shares * price * margin
