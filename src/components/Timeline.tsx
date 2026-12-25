import { usd } from '../app/format'

export interface Flow { t: number; label: string; cf: number; cut?: boolean; end?: boolean }
/** Cash-flow timeline. Long runs of identical payments collapse, and flows after a call are crossed out. */
export function Timeline({ flows, caption, price }: { flows: Flow[]; caption: string; price?: number }) {
  const keep = (i: number) => {
    const n = flows.length
    if (n <= 10 || i < 2 || i >= n - 2) return true
    const e = flows.findIndex((f) => f.end)
    return e >= 0 && Math.abs(i - e) <= 1
  }
  const items: (Flow | number)[] = []
  flows.forEach((f, i) => {
    if (keep(i)) items.push(f)
    else if (typeof items[items.length - 1] === 'number') (items[items.length - 1] as number)++
    else items.push(1)
  })
  return (
    <div className="panel">
      <h2>{caption}</h2>
      <div className="scroll-x" tabIndex={0} role="region" aria-label={caption}>
        <ol className="timeline">
          {price !== undefined && <li className="now"><span className="cf num">{usd(-price)}</span>Today</li>}
          {items.map((f, i) => typeof f === 'number'
            ? <li key={i} className={`skip-gap ${flows.some((x) => x.end) && i > items.findIndex((x) => typeof x !== 'number' && x.end) ? 'cut' : ''}`}><span className="cf">{f} more</span>…</li>
            : <li key={i} className={f.cut ? 'cut' : f.end ? 'end' : ''}><span className="cf num">{usd(f.cf)}</span>{f.label}{f.cut && <span className="sr"> (not paid)</span>}</li>)}
        </ol>
      </div>
    </div>
  )
}
