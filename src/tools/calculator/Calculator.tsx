import { useState } from 'react'
import { RouteCtx } from '../../app/state'
import { CompactCtx } from '../../components/ToolPage'
import { PARTS } from '.'

/** The drawer version, available from every page. */
export default function Calculator() {
  const [id, setId] = useState('')
  const P = PARTS.find((p) => p.id === id)!
  return (
    <RouteCtx.Provider key={id} value={{ tool: 'calculator', view: id, params: new URLSearchParams() }}>
      <CompactCtx.Provider value={true}>
        <div className="tabs">{PARTS.map((p) => <button key={p.id} type="button" aria-pressed={p.id === id} onClick={() => setId(p.id)}>{p.label}</button>)}</div>
        <P.C />
      </CompactCtx.Provider>
    </RouteCtx.Provider>
  )
}
