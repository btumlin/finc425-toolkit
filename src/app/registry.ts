import { type ComponentType, lazy } from 'react'

export interface View { id: string; label: string; hidden?: boolean }
export interface Tool {
  id: string
  /** Short terminal-style code, searchable in the palette. */
  code: string
  title: string
  module: string
  group: string
  blurb: string
  words: string
  views?: View[]
  hidden?: boolean
  C: ComponentType<{ view: string }>
}
const t = (group: string, module: string, id: string, code: string, title: string, blurb: string, words: string, load: () => Promise<{ default: ComponentType<{ view: string }> }>, more: Partial<Tool> = {}): Tool =>
  ({ group, module, id, code, title, blurb, words, C: lazy(load), ...more })

const v = (...xs: [string, string, boolean?][]): View[] => xs.map(([id, label, hidden]) => ({ id, label, hidden }))

export const TOOLS: Tool[] = [
  t('Calculator', 'All modules', 'calculator', 'CALC', 'Financial calculator', 'N, I/Y, PV, PMT, FV, NPV, IRR and rate conversion', 'tvm time value money npv irr apr ear cash flow keypad ba ii', () => import('../tools/calculator'), { views: v(['', 'TVM'], ['cashflow', 'NPV and IRR'], ['rates', 'APR and EAR'], ['compound', 'Compound returns'], ['keypad', 'Keypad']) }),

  t('Bonds', 'Module 7', 'bond-price', 'PX', 'Bond price and yield', 'Price from yield, yield from price, with a cash-flow timeline', 'ytm coupon maturity premium discount par timeline', () => import('../tools/bond-price')),
  t('Bonds', 'Module 7', 'duration', 'DUR', 'Duration and convexity', 'Full table: Macaulay, modified, convexity, basis-point value', 'macaulay modified convexity pvbp dv01 basis point', () => import('../tools/duration'), { views: v(['', 'Full table'], ['estimate', 'Estimate a price change']) }),
  t('Bonds', 'Module 7', 'price-yield', 'CURV', 'Price-yield curve', 'Actual price against the duration line and convexity curve', 'tangent error estimate convexity slider', () => import('../tools/price-yield')),
  t('Bonds', 'Module 7', 'duration-bars', 'BAL', 'Duration cash-flow bars', 'Present value of each payment, with the balance point marked', 'balance fulcrum present value bars seesaw', () => import('../tools/duration-bars')),
  t('Bonds', 'Module 7', 'immunization', 'IMM', 'Immunization', 'Match duration, shock rates, compare realized yields', 'immunize weights target liability reinvestment horizon realized', () => import('../tools/immunization'), { views: v(['', 'Solve weights'], ['match', 'Asset vs. liability'], ['realized', 'Realized yield']) }),
  t('Bonds', 'Module 7', 'spreads', 'SPRD', 'Yield spread and G-spread', 'A corporate bond plotted against the Treasury curve', 'treasury curve interpolate gspread corporate term structure', () => import('../tools/spreads')),
  t('Bonds', 'Module 7', 'credit', 'CRED', 'Credit risk', 'Default probability, recovery, CDS and credit ratios', 'default recovery cds rating bbb swap leverage coverage current ratio', () => import('../tools/credit'), { views: v(['', 'CDS-implied default'], ['yield', 'Risk-adjusted yield', true], ['implied', 'Implied default', true], ['payout', 'CDS payout', true], ['ratios', 'Credit ratios'], ['tables', 'Rating and recovery tables']) }),
  t('Bonds', 'Module 7', 'callable', 'CALL', 'Callable and putable bonds', 'Yield to call, put and worst, and whether to call now', 'ytc ytw yield to worst call put redeem refinance schedule', () => import('../tools/callable'), { views: v(['', 'Yield to worst'], ['decide', 'Should the issuer call?']) }),
  t('Bonds', 'Module 7', 'callable-tree', 'TREE', 'Pricing a callable bond', 'Two-outcome rate tree and the value of the call option', 'binomial option embedded call protection', () => import('../tools/callable-tree'), { hidden: true }),

  t('Risk and return', 'Module 2', 'hpr', 'HPR', 'Holding period return', 'One-period return, and geometric against arithmetic averages', 'holding period geometric arithmetic average dividend', () => import('../tools/hpr'), { views: v(['', 'Holding period return'], ['averages', 'Geometric vs. arithmetic']) }),
  t('Risk and return', 'Module 2', 'scenarios', 'SCEN', 'Scenario analysis', 'Expected return, variance and two distributions compared', 'expected return variance standard deviation probability distribution', () => import('../tools/scenarios')),
  t('Risk and return', 'Module 2', 'sharpe', 'SHRP', 'Sharpe ratio', 'Directly, or from pasted prices', 'reward volatility risk premium prices excess return', () => import('../tools/sharpe'), { views: v(['', 'From the formula'], ['prices', 'From prices']) }),
  t('Risk and return', 'Module 2', 'cal', 'CAL', 'Capital allocation line', 'Drag the portfolio along the line and find the best risky share', 'capital allocation line y* risk aversion utility complete portfolio borrowing', () => import('../tools/cal')),

  t('Portfolio', 'Module 3', 'two-asset', 'COV', 'Two-asset scenarios', 'Covariance, correlation and portfolio volatility', 'covariance correlation stock bond diversification', () => import('../tools/two-asset')),
  t('Portfolio', 'Module 3', 'opportunity-set', 'FRON', 'Opportunity set', 'Minimum variance, tangency portfolio and the best CAL', 'efficient frontier tangency optimal minimum variance correlation diversification', () => import('../tools/opportunity-set')),
  t('Portfolio', 'Module 3', 'index-model', 'REG', 'Index model', 'Regression for alpha, beta, R squared and firm risk', 'regression scatter alpha beta r squared systematic firm specific', () => import('../tools/index-model'), { views: v(['', 'Regression'], ['r2', 'R squared']) }),
  t('Portfolio', 'Module 4', 'capm', 'CAPM', 'CAPM and the SML', 'Required return, beta, and alpha as a gap to the line', 'security market line alpha beta required return', () => import('../tools/capm'), { views: v(['', 'Required return and alpha'], ['beta', 'Beta from covariance']) }),
  t('Portfolio', 'Module 4', 'fama-french', 'FF3', 'Fama-French three-factor', 'Expected return from market, size and value', 'smb hml size value factor', () => import('../tools/fama-french')),
  t('Portfolio', 'Module 4', 'apt', 'APT', 'APT and arbitrage', 'Build a mimicking portfolio and check for a free lunch', 'arbitrage pricing theory mimicking factor', () => import('../tools/apt')),

  t('Options', 'Modules 7 and 8', 'strategies', 'STRAT', 'Option strategy builder', 'Payoff and profit for any mix of stock, calls and puts', 'payoff profit straddle strangle covered call protective put breakeven', () => import('../tools/strategies')),
  t('Options', 'Module 8', 'black-scholes', 'BSM', 'Black-Scholes', 'Call price with d1 and d2, and how each input moves it', 'd1 d2 volatility implied put call parity', () => import('../tools/black-scholes')),

  t('Futures and margin', 'Module 1', 'margin', 'MRGN', 'Buying on margin', 'Margin, margin-call price and leveraged return', 'maintenance loan leverage margin call long', () => import('../tools/margin')),
  t('Futures and margin', 'Module 1', 'short-sale', 'SHRT', 'Short sale', 'Margin and profit, including dividends owed', 'short selling borrow dividend margin', () => import('../tools/short-sale')),
  t('Futures and margin', 'Module 1', 'order-book', 'BOOK', 'Order book', 'Walk a market order through the book', 'market order limit bid ask spread fill depth', () => import('../tools/order-book')),
  t('Futures and margin', 'Module 8', 'futures', 'FUT', 'Futures', 'Farmer and baker, daily mark to market, margin calls', 'mark to market farmer baker emini contract hedge forward settlement', () => import('../tools/futures'), { views: v(['', 'Farmer vs. baker'], ['mtm', 'Mark to market'], ['forward', 'Forward vs. futures']) }),

  t('Concepts and practice', 'All modules', 'concepts', 'DEFN', 'Concept cards', 'Searchable definitions, including all of Modules 5 and 6', 'emh efficient market anomalies behavioral biases default insolvency bankruptcy order types', () => import('../tools/concepts')),
  t('Concepts and practice', 'Module 6', 'prospect', 'PROS', 'Prospect theory', 'Shape the value function and feel loss aversion', 'loss aversion behavioral kahneman value function reference', () => import('../tools/prospect')),
  t('Concepts and practice', 'All modules', 'practice', 'QUIZ', 'Practice', 'Random problems with every wrong answer explained', 'quiz multiple choice exam questions', () => import('../tools/practice')),
  t('Concepts and practice', 'All modules', 'worksheet', 'WKST', 'Worksheet maker', 'Print a problem set and a separate answer key', 'print answer key handout seed', () => import('../tools/worksheet')),
]
export const findTool = (id: string) => TOOLS.find((x) => x.id === id)
export const GROUPS = [...new Set(TOOLS.map((x) => x.group))].map((g) => ({ name: g, tools: TOOLS.filter((x) => x.group === g) }))

export interface Hit { tool: Tool; view?: View }
export function searchTools(q: string): Hit[] {
  const s = q.trim().toLowerCase()
  const all: Hit[] = TOOLS.flatMap((tool) => [{ tool }, ...(tool.views ?? []).filter((x) => x.id).map((view) => ({ tool, view }))])
  if (!s) return all.filter((h) => !h.view)
  const words = s.split(/\s+/)
  const score = (h: Hit) => {
    const title = (h.view ? `${h.tool.title} ${h.view.label}` : h.tool.title).toLowerCase()
    let n = 0
    for (const w of words) {
      const k = !h.view && h.tool.code.toLowerCase() === w ? 100 : !h.view && h.tool.code.toLowerCase().startsWith(w) ? 60
        : title.startsWith(w) ? 50 : title.split(/[\s-]+/).some((x) => x.startsWith(w)) ? 35
        : !h.view && h.tool.words.split(' ').some((x) => x.startsWith(w)) ? 20 : title.includes(w) ? 8 : 0
      if (!k) return 0
      n += k
    }
    return n - (h.view ? 5 : 0)
  }
  return all.map((h) => ({ h, n: score(h) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).map((x) => x.h)
}
