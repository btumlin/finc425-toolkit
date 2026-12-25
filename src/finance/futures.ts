import { finite, need } from './solve'

/** Per-unit profit at delivery. The buyer (baker) is long and the seller (farmer) is short. */
export function futuresProfit(f0: number, spot: number, units: number) {
  finite(f0, 'the futures price'); need(finite(spot, 'the spot price') >= 0, 'The spot price cannot be negative.')
  need(finite(units, 'the contract size') > 0, 'The number of units must be greater than zero.')
  const long = spot - f0
  return { long, short: -long, longTotal: long * units, shortTotal: -long * units, buyerPays: spot - long, sellerGets: spot - long }
}

export interface MarkRow { day: number; settle: number; change: number; cash: number; cumulative: number; cumulativeCash: number; before: number; call: boolean; deposit: number; balance: number }
/** Daily mark to market. settlements[0] is the price at which the contract was opened. A margin call refills the account to the initial margin. */
export function markToMarket(o: { settlements: number[]; units: number; side: 'long' | 'short'; initial: number; maintenance: number }) {
  need(o.settlements.length >= 2, 'Enter the opening price and at least one settlement price.')
  o.settlements.forEach((s) => finite(s, 'every settlement price'))
  need(finite(o.units, 'the contract size') > 0, 'The contract size must be greater than zero.')
  need(finite(o.initial, 'the initial margin') >= 0 && finite(o.maintenance, 'the maintenance margin') >= 0, 'Margins cannot be negative.')
  need(o.maintenance <= o.initial, 'The maintenance margin cannot be above the initial margin.')
  const dir = o.side === 'long' ? 1 : -1
  const rows: MarkRow[] = [{ day: 0, settle: o.settlements[0], change: 0, cash: 0, cumulative: 0, cumulativeCash: 0, before: o.initial, call: false, deposit: 0, balance: o.initial }]
  for (let d = 1; d < o.settlements.length; d++) {
    const prev = rows[d - 1]
    const change = dir * (o.settlements[d] - o.settlements[d - 1])
    const cash = change * o.units
    const before = prev.balance + cash
    const call = before < o.maintenance
    const deposit = call ? o.initial - before : 0
    rows.push({ day: d, settle: o.settlements[d], change, cash, cumulative: prev.cumulative + change, cumulativeCash: (prev.cumulative + change) * o.units, before, call, deposit, balance: before + deposit })
  }
  const last = rows[rows.length - 1]
  return { rows, totalPerUnit: last.cumulative, total: last.cumulative * o.units, deposits: rows.reduce((a, r) => a + r.deposit, 0) }
}
