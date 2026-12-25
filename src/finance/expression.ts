import { FinError, need } from './solve'

const FN: Record<string, (x: number) => number> = { sqrt: Math.sqrt, ln: Math.log, log: Math.log10, exp: Math.exp, abs: Math.abs }

/** Safe arithmetic parser for the keypad: + - * / ^ ( ) %, functions, and `ans`. */
export function evaluate(src: string, ans = 0): number {
  const s = src.replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/√/g, 'sqrt').replace(/[,$\s]/g, '').toLowerCase()
  need(s, 'Type a calculation first.')
  let i = 0
  const eat = (c: string) => (s[i] === c ? (i++, true) : false)
  const sum = (): number => {
    let v = product()
    for (;;) { if (eat('+')) v += product(); else if (eat('-')) v -= product(); else return v }
  }
  const product = (): number => {
    let v = unary()
    for (;;) {
      if (eat('*')) v *= unary()
      else if (eat('/')) { const d = unary(); need(d !== 0, 'That divides by zero.'); v /= d }
      else if (i < s.length && /[(a-z]/.test(s[i])) v *= power()
      else return v
    }
  }
  const unary = (): number => (eat('-') ? -unary() : eat('+') ? unary() : power())
  const power = (): number => {
    let base = atom()
    while (eat('%')) base /= 100
    return eat('^') ? base ** unary() : base
  }
  const atom = (): number => {
    if (eat('(')) { const v = sum(); need(eat(')'), 'A closing parenthesis is missing.'); return v }
    const n = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i))
    if (n) { i += n[0].length; return Number(n[0]) }
    const w = /^[a-z]+/.exec(s.slice(i))
    if (w) {
      i += w[0].length
      if (w[0] === 'ans') return ans
      if (w[0] === 'pi') return Math.PI
      if (w[0] === 'e') return Math.E
      const f = FN[w[0]]
      need(f, `“${w[0]}” is not a function this keypad knows.`)
      need(eat('('), `Put parentheses after ${w[0]}, like ${w[0]}(2).`)
      const v = sum()
      need(eat(')'), 'A closing parenthesis is missing.')
      return f(v)
    }
    throw new FinError(i >= s.length ? 'The calculation is not finished.' : `“${s[i]}” is not expected there.`)
  }
  const v = sum()
  need(i === s.length, `“${s[i]}” is not expected there.`)
  need(Number.isFinite(v), 'The result is not a real number.')
  return v
}
