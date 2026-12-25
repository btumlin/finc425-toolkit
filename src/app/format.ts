/** Display only. No finance here. */
const MINUS = '\u2212'
const fix = (s: string) => (/^-[0.,]*$/.test(s) ? s.slice(1) : s).replace('-', MINUS)
const ok = (x: number) => typeof x === 'number' && !Number.isNaN(x)

export const num = (x: number, dp = 4) => {
  if (!ok(x)) return '—'
  if (!Number.isFinite(x)) return x > 0 ? 'Unlimited' : `${MINUS}Unlimited`
  return fix(x.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }))
}
/** Up to dp decimals, no trailing zeros. */
export const trim = (x: number, dp = 4) =>
  !ok(x) ? '—' : fix(x.toLocaleString('en-US', { maximumFractionDigits: dp }))
export const pct = (x: number, dp = 4) => (ok(x) ? `${num(x * 100, dp)}%` : '—')
export const pctT = (x: number, dp = 4) => (ok(x) ? `${trim(x * 100, dp)}%` : '—')
export const usd = (x: number, dp = 2) => {
  if (!ok(x)) return '—'
  if (!Number.isFinite(x)) return num(x)
  const s = num(Math.abs(x), dp)
  return x < 0 && /[1-9]/.test(s) ? `${MINUS}$${s}` : `$${s}`
}
/** With an explicit + for gains. */
export const signed = (f: (x: number) => string, x: number) => (x > 0 && /[1-9]/.test(f(x)) ? `+${f(x)}` : f(x))
export const tone = (x: number): 'gain' | 'loss' | undefined => (x > 1e-9 ? 'gain' : x < -1e-9 ? 'loss' : undefined)

/** Escape a display string for KaTeX. */
export const tex = (s: string) => s.replaceAll(MINUS, '-').replaceAll('%', '\\%').replaceAll('$', '\\$').replaceAll(',', '{,}').replaceAll('—', '\\text{?}')

export interface Step { title: string; tex: string[]; note?: string }
export type TexVars = Record<string, [symbol: string, value: string]>

/**
 * One template gives both the formula and the substituted line.
 * '@P1' becomes its symbol, then its number (in parentheses when negative).
 */
export function work(title: string, lhs: string, tpl: string, vars: TexVars, answer: string, note?: string): Step {
  const put = (which: 0 | 1) =>
    tpl.replace(/@([A-Za-z0-9]+)/g, (_, k: string) => {
      const v = vars[k]
      if (!v) throw new Error(`Missing template variable ${k}`)
      if (which === 0) return `{${v[0]}}`
      const t = tex(v[1])
      return t.startsWith('-') ? `(${t})` : `{${t}}`
    })
  return { title, tex: [`${lhs} = ${put(0)}`, `\\phantom{${lhs}} = ${put(1)}`, `\\phantom{${lhs}} = \\mathbf{${tex(answer)}}`], note }
}

/** Parse pasted numbers: spaces, tabs, new lines or commas. Accepts $ and %. */
export function parseNumbers(text: string): { values: number[]; bad: string[]; percent: boolean } {
  const values: number[] = []
  const bad: string[] = []
  let percent = false
  for (const raw of text.split(/[\s;]+/)) {
    const parts = /^[-+]?\$?\d{1,3}(,\d{3})+(\.\d+)?$/.test(raw) ? [raw.replaceAll(',', '')] : raw.split(',')
    for (const p of parts) {
      if (!p) continue
      if (p.endsWith('%')) percent = true
      const n = Number(p.replace(/[$%]/g, '').replace(MINUS, '-'))
      if (Number.isFinite(n)) values.push(n)
      else bad.push(p)
    }
  }
  return { values, bad, percent }
}

/** "a 4%" or "an 8%", for sentences built around a number. */
export const an = (text: string | number) => `${/^(8|11(?!\d)|18(?!\d))/.test(String(text)) ? 'an' : 'a'} ${text}`
export const An = (text: string | number) => an(text).replace(/^a/, 'A')
