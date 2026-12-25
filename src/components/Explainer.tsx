import { lazy, Suspense, useState } from 'react'

const Player = lazy(() => import('./ExplainerPlayer'))
const TITLES = { balance: ['Duration as a balance point', 15], curve: ['Why duration misses the real price', 16], diversify: ['Diversification as correlation falls', 14], tangency: ['Finding the tangency portfolio', 14], protective: ['Building a protective put', 15] } as const
export type ExplainerId = keyof typeof TITLES

/** Optional short explainer. Nothing loads until it is played, and it is drawn live from src/finance. */
export function Explainer({ id }: { id: ExplainerId }) {
  const [open, setOpen] = useState(false)
  const [title, secs] = TITLES[id]
  return (
    <div className="panel explainer">
      {open ? <Suspense fallback={<p className="muted">Loading…</p>}><Player id={id} title={title} seconds={secs} close={() => setOpen(false)} /></Suspense>
        : <button type="button" className="btn" onClick={() => setOpen(true)}>Play explainer: {title} ({secs} seconds, silent)</button>}
    </div>
  )
}
