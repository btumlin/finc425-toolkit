import { useEffect, useRef, useState } from 'react'
import { searchTools } from './registry'
import { pathOf } from './state'

export function Palette({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const hits = searchTools(q).slice(0, 40)
  useEffect(() => { ref.current!.showModal() }, [])
  useEffect(() => { document.getElementById(`hit-${i}`)?.scrollIntoView({ block: 'nearest' }) }, [i])
  const go = (n: number) => { const h = hits[n]; if (h) { location.hash = pathOf({ tool: h.tool.id, view: h.view?.id ?? '' }); close() } }
  return (
    <dialog ref={ref} className="palette" aria-label="Jump to a tool" onClose={close} onClick={(e) => e.target === ref.current && close()}>
      <input role="combobox" aria-expanded="true" aria-controls="hits" aria-activedescendant={hits.length ? `hit-${i}` : undefined} aria-label="Search tools" placeholder="Type a tool or topic, like dur or margin call" autoFocus value={q}
        onChange={(e) => { setQ(e.target.value); setI(0) }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setI((i + 1) % Math.max(1, hits.length)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setI((i - 1 + hits.length) % Math.max(1, hits.length)) }
          if (e.key === 'Enter') { e.preventDefault(); go(i) }
        }} />
      <ul id="hits" role="listbox" aria-label="Tools">
        {hits.map((h, n) => (
          <li key={h.tool.id + (h.view?.id ?? '')} id={`hit-${n}`} role="option" aria-selected={n === i} onMouseMove={() => setI(n)} onClick={() => go(n)}>
            <span className="code num">{h.tool.code}</span><span>{h.view ? `${h.tool.title}: ${h.view.label}` : h.tool.title}</span><span className="muted">{h.tool.module}</span>
          </li>
        ))}
        {!hits.length && <li className="muted none">No tool matches “{q}”. Try a formula name or a topic.</li>}
      </ul>
    </dialog>
  )
}
