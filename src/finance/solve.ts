/** Error whose message is written for a student, not a developer. */
export class FinError extends Error {}

export function need(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new FinError(msg)
}

export function finite(x: number, name: string): number {
  need(typeof x === 'number' && Number.isFinite(x), `Enter a number for ${name}.`)
  return x
}

/** Every sign-change root of f on [lo, hi], found by scan then bisection. */
export function roots(f: (x: number) => number, lo: number, hi: number, n = 400): number[] {
  const out: number[] = []
  let a = lo
  let fa = f(a)
  if (fa === 0) out.push(a)
  for (let k = 1; k <= n; k++) {
    const b = lo + ((hi - lo) * k) / n
    const fb = f(b)
    if (fb === 0) out.push(b)
    else if (Number.isFinite(fa) && Number.isFinite(fb) && fa * fb < 0) {
      let l = a
      let h = b
      const up = fb > 0
      for (let i = 0; i < 100; i++) {
        const mid = (l + h) / 2
        if (f(mid) > 0 === up) h = mid
        else l = mid
      }
      out.push((l + h) / 2)
    }
    a = b
    fa = fb
  }
  return out
}

/** The root closest to zero, or a plain-English error. */
export function root(f: (x: number) => number, lo: number, hi: number, msg: string, n = 400): number {
  const r = roots(f, lo, hi, n)
  need(r.length > 0, msg)
  return r.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a))
}

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

/** n evenly spaced points from a to b inclusive. */
export const linspace = (a: number, b: number, n: number) =>
  Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1))
