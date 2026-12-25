import type { ReactNode } from 'react'
import { pctT, type Step, type TexVars, trim, usd, work } from '../app/format'
import { attempt, useToolState } from '../app/state'
import { Num } from './Inputs'
import { type Result, type Stat, ToolPage } from './ToolPage'

export type V = Record<string, number>
export interface FVar { k: string; label: string; sym: string; kind: 'pct' | 'usd' | 'num' | 'bp'; def: number; slider?: [number, number, number]; hint?: string; dp?: number }
export interface FSpec {
  vars: FVar[]
  unknown: string
  /** For each solvable variable: the rearranged formula and the finance function that evaluates it. */
  forms: Record<string, { tpl: string; fn: (v: V) => number }>
  more: (v: V, unknown: string) => Omit<Partial<Result>, 'stats' | 'steps'> & { stats?: Stat[]; steps?: Step[] }
  examples: { label: string; state: V & { solve?: never } }[]
  /** Extra inputs that are not part of the main equation. */
  others?: FVar[]
  /** Extra symbols the templates can use, such as P = 1 - default probability. */
  derived?: (v: V) => TexVars
  /** Inputs shown above the fields. */
  top?: (set: (p: V) => void, s: Record<string, number | string>) => ReactNode
}
const fmt = (d: FVar, x: number) => (d.kind === 'bp' ? `${trim(x * 1e4, 2)} bp` : d.kind === 'pct' ? pctT(x, d.dp ?? 4) : d.kind === 'usd' ? usd(x, d.dp ?? 2) : trim(x, d.dp ?? 4))
const scale = (d: FVar) => (d.kind === 'pct' ? 100 : d.kind === 'bp' ? 1e4 : 1)
const toDec = (d: FVar, x: number) => (scale(d) === 1 ? x : x / scale(d))
const texFmt = (d: FVar, x: number) => (d.kind === 'bp' ? pctT(x) : fmt(d, x))

/** A page for any single equation where each variable can be the unknown. */
export function FormulaPage({ spec }: { spec: FSpec }) {
  const every = [...spec.vars, ...(spec.others ?? [])]
  const [s, set] = useToolState<Record<string, number | string>>({ solve: spec.unknown, ...Object.fromEntries(every.map((d) => [d.k, d.def])) })
  const u = spec.forms[s.solve as string] ? (s.solve as string) : spec.unknown
  const du = spec.vars.find((d) => d.k === u)!
  const solved = attempt(() => {
    const v: V = Object.fromEntries(every.map((d) => [d.k, toDec(d, s[d.k] as number)]))
    // Check the given values before using them.
    v[u] = spec.forms[u].fn(v)
    return v
  })
  const result = attempt<Result>(() => {
    if (!solved.ok) return null as never
    const v = solved.v
    const m = spec.more(v, u)
    const texVars: TexVars = { ...Object.fromEntries(every.map((d) => [d.k, [d.sym, texFmt(d, v[d.k])] as [string, string]])), ...spec.derived?.(v) }
    return {
      ...m,
      stats: [{ label: du.label, value: fmt({ ...du, dp: du.dp ?? (du.kind === 'usd' ? 2 : 4) }, v[u]) }, ...(m.stats ?? [])],
      steps: [work(`Solve for ${du.label.toLowerCase().replace('apr', 'APR').replace('ear', 'EAR').replace('cds', 'CDS')}`, du.sym, spec.forms[u].tpl, texVars, texFmt(du, v[u])), ...(m.steps ?? [])],
    }
  })
  const pick = (k: string) => {
    if (k === u) return
    const now = solved.ok ? solved.v[u] : (du.def as number)
    const shown = solved.ok ? +(now * scale(du)).toPrecision(8) : now
    set({ solve: k, [u]: shown })
  }
  return (
    <ToolPage state={s} set={set} given={every.filter((d) => d.k !== u).map((d) => [d.label, fmt(d, toDec(d, s[d.k] as number))])}
      examples={spec.examples.map((e) => ({ label: e.label, state: { solve: spec.unknown, ...e.state } }))}
      result={solved.ok ? result : solved}
      inputs={<>{spec.top?.(set, s)}{every.map((d) => (
        <Num key={d.k} label={d.label} v={s[d.k] as number} set={(x) => set({ [d.k]: x })} unit={d.kind === 'pct' ? '%' : d.kind === 'usd' ? '$' : d.kind === 'bp' ? 'bp' : undefined}
          slider={d.slider} hint={d.hint} onSolve={spec.forms[d.k] ? () => pick(d.k) : undefined} solving={d.k === u}
          solved={solved.ok && d.k === u ? fmt(d, solved.v[d.k]).replace(/[%$]| bp/g, '') : undefined} />
      ))}</>} />
  )
}
