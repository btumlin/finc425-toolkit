import { finite, need } from './solve'

export interface Level { price: number; size: number }
/** Walk a market order through the book, best price first. */
export function marketOrder(side: 'buy' | 'sell', qty: number, bids: Level[], asks: Level[]) {
  need(finite(qty, 'the order size') > 0, 'The order size must be greater than zero.')
  const all = [...bids, ...asks]
  all.forEach((l) => { need(finite(l.price, 'every price') > 0, 'Prices must be greater than zero.'); need(finite(l.size, 'every size') >= 0, 'Sizes cannot be negative.') })
  need(bids.length > 0 && asks.length > 0, 'The book needs at least one bid and one ask.')
  const B = [...bids].sort((a, b) => b.price - a.price)
  const A = [...asks].sort((a, b) => a.price - b.price)
  need(B[0].price < A[0].price, 'The best bid must be below the best ask. Otherwise those orders would already have traded.')
  const book = side === 'buy' ? A : B
  let left = qty
  const fills = book.map((l) => {
    const filled = Math.min(left, l.size)
    left -= filled
    return { ...l, filled, cost: filled * l.price }
  })
  const filled = qty - left
  need(filled > 0, 'There are no shares on that side of the book.')
  const total = fills.reduce((a, f) => a + f.cost, 0)
  const avg = total / filled
  const best = book[0].price
  return { fills, filled, unfilled: left, total, avg, best, slippage: side === 'buy' ? avg - best : best - avg, spread: A[0].price - B[0].price, bid: B[0].price, ask: A[0].price, bids: B, asks: A }
}
