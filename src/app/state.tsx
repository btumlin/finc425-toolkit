import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { FinError } from '../finance'

export interface Route { tool: string; view: string; params: URLSearchParams }
export function parseHash(hash = location.hash): Route {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?')
  const [tool = '', view = ''] = path.split('/')
  return { tool, view, params: new URLSearchParams(query) }
}
export const RouteCtx = createContext<Route>({ tool: '', view: '', params: new URLSearchParams() })
export const pathOf = (r: { tool: string; view: string }) => `#/${r.tool}${r.view ? `/${r.view}` : ''}`

/** Keep a loaded value only if it has the same shape as the default. */
function shape(def: unknown, v: unknown): unknown {
  if (Array.isArray(def)) {
    if (!Array.isArray(v)) return def
    return v.slice(0, 200).map((x) => (def.length ? shape(def[0], x) : x))
  }
  if (def && typeof def === 'object') {
    if (!v || typeof v !== 'object') return def
    return Object.fromEntries(Object.entries(def).map(([k, d]) => [k, shape(d, (v as Record<string, unknown>)[k])]))
  }
  if (typeof def === 'number') return v === null ? NaN : typeof v === 'number' ? v : def
  return typeof v === typeof def ? v : def
}

function fromParams<S extends object>(defaults: S, params: URLSearchParams): Partial<S> {
  const out: Record<string, unknown> = {}
  for (const [k, d] of Object.entries(defaults)) {
    const raw = params.get(k)
    if (raw === null) continue
    if (typeof d === 'string') out[k] = raw
    else try { out[k] = shape(d, JSON.parse(raw)) } catch { /* keep the default */ }
  }
  return out as Partial<S>
}
export function toQuery(state: object): string {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(state)) p.set(k, typeof v === 'string' ? v : JSON.stringify(v))
  return p.toString()
}

const load = (key: string) => { try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null } }
export const store = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* private mode */ } }

/** Tool inputs: read from the link first, then from the last visit, then defaults. Percent fields hold what the user typed (9 means 9%). */
export function useToolState<S extends object>(defaults: S): [S, (patch: Partial<S>) => void] {
  const route = useContext(RouteCtx)
  const key = `finc425:${route.tool}/${route.view}`
  const [state, setState] = useState<S>(() => {
    if ([...route.params.keys()].length) return { ...defaults, ...fromParams(defaults, route.params) }
    const saved = load(key)
    return saved ? (shape(defaults, saved) as S) : defaults
  })
  const timer = useRef(0)
  useEffect(() => {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      store(key, state)
      const now = parseHash()
      if (now.tool === route.tool && now.view === route.view) history.replaceState(null, '', `${pathOf(route)}?${toQuery(state)}`)
    }, 250)
    return () => clearTimeout(timer.current)
  }, [state, key, route])
  const set = useCallback((patch: Partial<S>) => setState((s) => ({ ...s, ...patch })), [])
  return [state, set]
}

export function usePersisted<T>(key: string, def: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => (load(`finc425:${key}`) as T) ?? def)
  return [v, (x) => { setV(x); store(`finc425:${key}`, x) }]
}

export type Attempt<T> = { ok: true; v: T } | { ok: false; error: string }
/** Run a calculation and turn failures into a message a student can act on. */
export function attempt<T>(fn: () => T): Attempt<T> {
  try { return { ok: true, v: fn() } } catch (e) {
    if (e instanceof FinError) return { ok: false, error: e.message }
    console.error(e)
    return { ok: false, error: 'These inputs could not be calculated. Check each field, or load the class example.' }
  }
}
