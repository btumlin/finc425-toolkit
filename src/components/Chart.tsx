import { extent } from 'd3-array'
import { scaleLinear } from 'd3-scale'
import { area as d3area, line as d3line } from 'd3-shape'
import { createContext, type KeyboardEvent, type PointerEvent, useContext, useEffect, useId, useMemo, useRef, useState } from 'react'
import { trim } from '../app/format'

export type XY = [number, number]
export type Color = 's1' | 's2' | 's3' | 'ink' | 'mute' | 'gain' | 'loss'
export const css = (c: Color = 's1') => `var(--${c})`

export interface Series { id: string; label: string; data: XY[]; color?: Color; dash?: string; width?: number; faint?: boolean; /** Shade profit above zero and loss below. */ signed?: boolean; noLabel?: boolean }
export interface Pt { x: number; y: number; label?: string; color?: Color; pos?: 't' | 'b' | 'l' | 'r'; r?: number; hollow?: boolean; drag?: (x: number, y: number) => void; name?: string; step?: number }
export interface Bar { x: number; y: number; w: number; color?: Color; label?: string; group?: string }
export interface Gap { x: number; y0: number; y1: number; label: string; color?: Color; pos?: 'l' | 'r' }
export interface Ref { at: number; right?: boolean; label?: string; color?: Color; dash?: boolean }
export interface ChartProps {
  title: string
  x: { label: string; domain?: XY; fmt?: (x: number) => string; ticks?: number[] }
  y: { label: string; domain?: XY; fmt?: (y: number) => string }
  series?: Series[]
  points?: Pt[]
  dots?: XY[]
  bars?: Bar[]
  gaps?: Gap[]
  vlines?: Ref[]
  hlines?: Ref[]
  fulcrum?: { x: number; label: string }
  legend?: { label: string; color: Color; dash?: string }[]
  height?: number
}

export const PresentCtx = createContext(false)

const at = (data: XY[], x: number): number | null => {
  if (data.length < 2) return null
  const asc = data[0][0] <= data[data.length - 1][0]
  const d = asc ? data : [...data].reverse()
  if (x < d[0][0] - 1e-9 || x > d[d.length - 1][0] + 1e-9) return null
  let i = 1
  while (i < d.length - 1 && d[i][0] < x) i++
  const [a, b] = [d[i - 1], d[i]]
  return b[0] === a[0] ? b[1] : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])
}
/** A curve that doubles back in x (like an opportunity set) has no single reading. */
const isFunction = (d: XY[]) => {
  let up = false, down = false
  for (let i = 1; i < d.length; i++) { if (d[i][0] > d[i - 1][0] + 1e-12) up = true; if (d[i][0] < d[i - 1][0] - 1e-12) down = true }
  return !(up && down)
}

export function Chart(p: ChartProps) {
  const big = useContext(PresentCtx)
  const box = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const clip = useId()
  const [w, setW] = useState(640)
  const [hover, setHover] = useState<number | null>(null)
  const dragging = useRef<number | null>(null)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width)))
    ro.observe(box.current!)
    return () => ro.disconnect()
  }, [])

  const fs = big ? 18 : 12
  const h = p.height ?? (big ? Math.max(320, Math.min(window.innerHeight * 0.56, w * 0.6)) : Math.max(270, Math.min(430, w * 0.56)))
  const series = p.series ?? [], points = p.points ?? [], bars = p.bars ?? [], gaps = p.gaps ?? [], dots = p.dots ?? []
  const wide = w >= 520
  const named = series.filter((s) => !s.faint && !s.noLabel)
  const direct = wide && named.length > 0
  const labelW = direct ? Math.min(w * 0.26, Math.max(...named.map((s) => s.label.length)) * fs * 0.56 + 14) : 14

  const { sx, sy, m } = useMemo(() => {
    const xs = [...series.flatMap((s) => s.data.map((d) => d[0])), ...points.map((q) => q.x), ...dots.map((d) => d[0]), ...bars.flatMap((b) => [b.x - b.w / 2, b.x + b.w / 2])]
    const ys = [...series.flatMap((s) => s.data.map((d) => d[1])), ...points.map((q) => q.y), ...dots.map((d) => d[1]), ...bars.map((b) => b.y), ...gaps.flatMap((g) => [g.y0, g.y1]), ...(bars.length ? [0] : [])].filter(Number.isFinite)
    const pad = ([a, b]: XY, k: number): XY => (a === b ? [a - (Math.abs(a) || 1) * 0.1, b + (Math.abs(b) || 1) * 0.1] : [a - (b - a) * k, b + (b - a) * k])
    const xd = p.x.domain ?? pad(extent(xs) as XY, bars.length ? 0.02 : 0)
    let yd = p.y.domain ?? pad(extent(ys) as XY, 0.08)
    if (!p.y.domain && bars.length && Math.min(...ys) >= 0) yd = [0, yd[1] + (yd[1] * (p.fulcrum ? 0.04 : 0))]
    const sy0 = scaleLinear().domain(yd)
    const fy = p.y.fmt ?? ((v: number) => trim(v, 4))
    const tickW = Math.max(...sy0.ticks(6).map((t) => fy(t).length)) * fs * 0.62
    const mm = { t: fs * 1.9, r: labelW, b: fs * (p.fulcrum ? 4.6 : 3.2), l: tickW + 14 }
    return { m: mm, sx: scaleLinear().domain(xd).range([mm.l, w - mm.r]), sy: sy0.range([h - mm.b, mm.t]) }
  }, [p, w, h, fs, labelW]) // eslint-disable-line

  const fx = p.x.fmt ?? ((v: number) => trim(v, 4))
  const fy = p.y.fmt ?? ((v: number) => trim(v, 4))
  const [x0, x1] = sx.domain(), [y0, y1] = sy.domain()
  const xt = p.x.ticks ?? sx.ticks(Math.max(3, Math.floor((w - m.l - m.r) / (fs * 6.5))))
  const yt = sy.ticks(big ? 6 : Math.floor(h / 60))
  const path = d3line<XY>((d) => sx(d[0]), (d) => sy(d[1])).defined((d) => Number.isFinite(d[1]))
  const readable = series.filter((s) => !s.faint && s.data.length > 1 && isFunction(s.data))
  const zeroY = Math.max(m.t, Math.min(h - m.b, sy(0)))

  const labels = useMemo(() => {
    if (!direct) return []
    const L = named.map((s) => {
      const inside = s.data.filter((d) => d[1] >= y0 && d[1] <= y1 && d[0] <= x1 + 1e-9 && d[0] >= x0 - 1e-9)
      const e = inside.length ? inside.reduce((a, d) => (d[0] >= a[0] ? d : a)) : null
      return e && { s, x: sx(e[0]) + 6, y: sy(e[1]), y0: sy(e[1]) }
    }).filter((l) => !!l).sort((a, b) => a.y - b.y)
    for (let i = 1; i < L.length; i++) L[i].y = Math.max(L[i].y, L[i - 1].y + fs * 1.2)
    for (let i = L.length - 1, lim = h - m.b; i >= 0; i--) { L[i].y = Math.min(L[i].y, lim); lim = L[i].y - fs * 1.2 }
    return L
  }, [p, sx, sy]) // eslint-disable-line

  const local = (e: PointerEvent) => {
    const r = svg.current!.getBoundingClientRect()
    return [sx.invert(((e.clientX - r.left) * w) / r.width), sy.invert(((e.clientY - r.top) * h) / r.height)] as XY
  }
  const move = (e: PointerEvent) => {
    const [x, y] = local(e)
    if (dragging.current !== null) points[dragging.current]?.drag?.(x, y)
    else setHover(x >= x0 && x <= x1 ? x : null)
  }
  const key = (e: KeyboardEvent) => {
    if (e.target !== svg.current || !readable.length) return
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault(); e.stopPropagation()
    setHover((v) => Math.max(x0, Math.min(x1, (v ?? (x0 + x1) / 2) + (d * (x1 - x0)) / 50)))
  }
  const legend = [...(p.legend ?? []), ...(named.length > 1 || readable.length ? named.map((s) => ({ label: s.label, color: s.color ?? ('s1' as Color), s })) : [])]

  return (
    <figure className="chart" ref={box}>
      {legend.length > 0 && (
        <div className="readout" aria-hidden={hover === null}>
          {legend.map((l) => {
            const s = 's' in l ? (l.s as Series) : null
            const v = s && hover !== null && isFunction(s.data) ? at(s.data, hover) : null
            return (
              <div key={l.label}>
                <span className="k"><svg width="16" height="8" aria-hidden><line x1="0" x2="16" y1="4" y2="4" stroke={css(l.color)} strokeWidth="3" strokeDasharray={s?.dash ?? ('dash' in l ? (l.dash as string) : undefined)} /></svg>{l.label}</span>
                {s && isFunction(s.data) && <span className="num">{v === null ? '\u00a0' : fy(v)}</span>}
              </div>
            )
          })}
          {readable.length > 0 && <div style={{ visibility: hover === null ? 'hidden' : undefined }}><span className="k">{p.x.label}</span><span className="num">{hover === null ? '\u00a0' : fx(hover)}</span></div>}
        </div>
      )}
      <svg ref={svg} viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="group" aria-label={`${p.title}. Horizontal axis: ${p.x.label}. Vertical axis: ${p.y.label}.`} tabIndex={0}
        style={{ fontSize: fs }} onPointerMove={move} onPointerLeave={() => dragging.current === null && setHover(null)} onPointerDown={move}
        onPointerUp={() => (dragging.current = null)} onPointerCancel={() => (dragging.current = null)} onKeyDown={key}>
        <clipPath id={clip}><rect x={m.l} y={m.t - 4} width={Math.max(0, w - m.l - m.r)} height={h - m.t - m.b + 8} /></clipPath>
        {yt.map((t) => <g key={t}><line className="grid" x1={m.l} x2={w - m.r} y1={sy(t)} y2={sy(t)} /><text className="tick" x={m.l - 8} y={sy(t)} dy=".32em" textAnchor="end">{fy(t)}</text></g>)}
        {y0 < 0 && y1 > 0 && <line className="zero" x1={m.l} x2={w - m.r} y1={sy(0)} y2={sy(0)} />}
        <line className="axis" x1={m.l} x2={w - m.r} y1={h - m.b} y2={h - m.b} />
        {xt.map((t) => <text key={t} className="tick" x={sx(t)} y={h - m.b + fs * 1.4} textAnchor="middle">{fx(t)}</text>)}
        <text className="axis-label" x={m.l} y={fs}>{p.y.label}</text>
        <text className="axis-label" x={w - m.r} y={h - 5} textAnchor="end">{p.x.label}</text>
        <g clipPath={`url(#${clip})`}>
          {bars.map((b, i) => {
            const top = Math.min(sy(b.y), sy(0)), bw = Math.max(1, Math.abs(sx(b.w) - sx(0)) - 2)
            return <g key={i}><rect x={sx(b.x) - bw / 2} y={top} width={bw} height={Math.max(0.5, Math.abs(sy(b.y) - sy(0)))} rx={Math.min(3, bw / 4)} fill={css(b.color)}><title>{`${b.group ? `${b.group}: ` : ''}${fx(b.x)}, ${fy(b.y)}`}</title></rect>
              {b.label && bw > b.label.length * fs * 0.5 && <text className="pt" x={sx(b.x)} y={top - 5} textAnchor="middle">{b.label}</text>}</g>
          })}
          {series.filter((s) => s.signed).map((s) => {
            const a = d3area<XY>((d) => sx(d[0]), () => zeroY, (d) => sy(d[1]))(s.data) ?? ''
            return <g key={s.id}>
              <clipPath id={`${clip}u`}><rect x={m.l} y={0} width={w} height={zeroY} /></clipPath><clipPath id={`${clip}d`}><rect x={m.l} y={zeroY} width={w} height={h} /></clipPath>
              <path d={a} fill="var(--gain)" opacity=".16" clipPath={`url(#${clip}u)`} /><path d={a} fill="var(--loss)" opacity=".16" clipPath={`url(#${clip}d)`} />
            </g>
          })}
          {(p.vlines ?? []).map((v, i) => <line key={i} x1={sx(v.at)} x2={sx(v.at)} y1={m.t} y2={h - m.b} stroke={css(v.color ?? 'mute')} strokeDasharray={v.dash === false ? undefined : '4 4'} />)}
          {(p.hlines ?? []).map((v, i) => <line key={i} x1={m.l} x2={w - m.r} y1={sy(v.at)} y2={sy(v.at)} stroke={css(v.color ?? 'mute')} strokeDasharray={v.dash === false ? undefined : '4 4'} />)}
          {series.map((s) => <path key={s.id} d={path(s.data) ?? ''} fill="none" stroke={css(s.color)} strokeWidth={(s.width ?? (s.faint ? 1.5 : 2.25)) * (big ? 1.5 : 1)} strokeDasharray={s.dash} opacity={s.faint ? 0.5 : 1} strokeLinejoin="round" />)}
          {dots.map((d, i) => <circle key={i} cx={sx(d[0])} cy={sy(d[1])} r={big ? 6 : 4} fill="var(--s2)" stroke="var(--panel)" strokeWidth="1.5" />)}
          {hover !== null && readable.length > 0 && <g className="cross"><line x1={sx(hover)} x2={sx(hover)} y1={m.t} y2={h - m.b} />
            {readable.map((s) => { const v = at(s.data, hover); return v !== null && v >= y0 && v <= y1 ? <circle key={s.id} cx={sx(hover)} cy={sy(v)} r="4" fill={css(s.color)} stroke="var(--panel)" strokeWidth="2" /> : null })}</g>}
        </g>
        {series.filter((s) => s.faint && wide).map((s) => { const d = s.data[Math.floor(s.data.length * 0.12)]; return d && d[1] > y0 && d[1] < y1 && !s.noLabel ? <text key={s.id} className="pt mute" x={sx(d[0]) + 4} y={sy(d[1]) - 5}>{s.label}</text> : null })}
        {(p.vlines ?? []).map((v, i) => v.label && v.at >= x0 && v.at <= x1 && <text key={i} className="pt" x={sx(v.at) + (sx(v.at) > w * 0.66 ? -5 : 5)} y={m.t + fs * (0.9 + (i % 3) * 1.25)} textAnchor={sx(v.at) > w * 0.66 ? 'end' : 'start'}>{v.label}</text>)}
        {(p.hlines ?? []).map((v, i) => v.label && v.at >= y0 && v.at <= y1 && <text key={i} className="pt" x={v.right ? w - m.r - 4 : m.l + 6} textAnchor={v.right ? 'end' : undefined} y={sy(v.at) - 5}>{v.label}</text>)}
        {gaps.map((g, i) => {
          const X = sx(g.x), a = sy(g.y0), b = sy(g.y1), left = g.pos ? g.pos === 'l' : X > w * 0.6, edge = m.l + g.label.length * fs * 0.56, tight = left && X - 9 < edge
          return <g key={i} stroke={css(g.color)} strokeWidth="2"><path d={`M${X - 5} ${a}h10M${X - 5} ${b}h10M${X} ${a}V${b}`} fill="none" /><text className="pt strong" stroke="none" x={left ? Math.max(X - 9, edge) : X + 9} y={(a + b) / 2 - (tight ? fs * 1.5 : 0)} dy=".32em" textAnchor={left ? 'end' : 'start'}>{g.label}</text></g>
        })}
        {labels.map((l) => <text key={l.s.id} className="pt" x={l.x} y={l.y} dy=".32em" fill={css(l.s.color)}>{l.s.label}</text>)}
        {p.fulcrum && p.fulcrum.x >= x0 && p.fulcrum.x <= x1 && <g><path d={`M${sx(p.fulcrum.x)} ${h - m.b + fs * 1.8}l${fs * 0.75} ${fs * 1.1}h${-fs * 1.5}z`} fill="var(--accent)" />
          <text className="pt strong" x={sx(p.fulcrum.x) + (sx(p.fulcrum.x) > w * 0.6 ? -fs : fs)} y={h - m.b + fs * 2.8} textAnchor={sx(p.fulcrum.x) > w * 0.6 ? 'end' : 'start'}>{p.fulcrum.label}</text></g>}
        {points.map((q, i) => {
          if (q.x < x0 - 1e-9 || q.x > x1 + 1e-9 || q.y < y0 - 1e-9 || q.y > y1 + 1e-9) return null
          const X = sx(q.x), Y = sy(q.y), r = (q.r ?? (q.drag ? 8 : 5)) * (big ? 1.4 : 1)
          const chars = (q.label?.length ?? 0) * fs * 0.56
          let pos = q.pos ?? 't'
          if (pos === 'r' && X + r + chars > w) pos = 'l'
          if (pos === 'l' && X - r - chars < m.l) pos = 'r'
          const tx = pos === 'r' ? X + r + 5 : pos === 'l' ? X - r - 5 : Math.max(m.l + chars / 2, Math.min(w - chars / 2 - 2, X))
          const ty = pos === 't' ? Y - r - 6 : pos === 'b' ? Y + r + fs : Y
          return (
            <g key={i}>
              <circle cx={X} cy={Y} r={r} fill={q.hollow ? 'var(--panel)' : css(q.color)} stroke={q.hollow ? css(q.color) : 'var(--panel)'} strokeWidth="2" />
              {q.drag && <circle className="grab" cx={X} cy={Y} r={Math.max(22, r)} fill="transparent" tabIndex={0} role="slider" aria-label={q.name ?? q.label ?? 'Drag point'} aria-valuenow={+q.x.toFixed(4)} aria-valuetext={`${fx(q.x)}, ${fy(q.y)}`}
                onPointerDown={(e) => { e.stopPropagation(); dragging.current = i; setHover(null); svg.current!.setPointerCapture(e.pointerId) }}
                onKeyDown={(e) => { const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0; if (d) { e.preventDefault(); e.stopPropagation(); q.drag!(q.x + d * (q.step ?? (x1 - x0) / 50), q.y + d * (q.step ?? (y1 - y0) / 50)) } }} />}
              {q.label && <text className="pt strong" x={tx} y={ty} dy={pos === 'l' || pos === 'r' ? '.32em' : undefined} textAnchor={pos === 'r' ? 'start' : pos === 'l' ? 'end' : 'middle'}>{q.label}</text>}
            </g>
          )
        })}
      </svg>
      {!big && <DataTable p={p} fx={fx} fy={fy} />}
    </figure>
  )
}

function DataTable({ p, fx, fy }: { p: ChartProps; fx: (n: number) => string; fy: (n: number) => string }) {
  const [open, setOpen] = useState(false)
  const pick = (d: XY[]) => (d.length <= 14 ? d : Array.from({ length: 11 }, (_, i) => d[Math.round((i * (d.length - 1)) / 10)]))
  const rows: [string, string, string][] = open ? [
    ...(p.series ?? []).flatMap((s) => pick(s.data).map((d) => [s.label, fx(d[0]), fy(d[1])] as [string, string, string])),
    ...(p.points ?? []).filter((q) => q.label).map((q) => [q.label!, fx(q.x), fy(q.y)] as [string, string, string]),
    ...(p.bars ?? []).map((b) => [b.group ?? p.y.label, fx(b.x), fy(b.y)] as [string, string, string]),
    ...(p.dots ?? []).map((d) => ['Observation', fx(d[0]), fy(d[1])] as [string, string, string]),
  ] : []
  return (
    <details className="data" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Chart data</summary>
      {open && <div className="scroll-x tall"><table className="t"><thead><tr><th>Item</th><th>{p.x.label}</th><th>{p.y.label}</th></tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}><td>{r[0]}</td><td className="num">{r[1]}</td><td className="num">{r[2]}</td></tr>)}</tbody></table></div>}
    </details>
  )
}
