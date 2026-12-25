import { useToolState } from '../../app/state'
import { Select } from '../../components/Inputs'
import { PageHead } from '../../components/PageHead'
import { CARDS } from '../../content/concepts'

export default function Concepts() {
  const [s, set] = useToolState({ q: '', m: 0 })
  const words = s.q.toLowerCase().split(/\s+/).filter(Boolean)
  const rank = (c: (typeof CARDS)[number]) => (words.every((w) => c.term.toLowerCase().includes(w)) ? 0 : 1)
  const hits = CARDS.filter((c) => (!s.m || c.module === s.m) && words.every((w) => `${c.term} ${c.group} ${c.body} ${c.example ?? ''} module ${c.module}`.toLowerCase().includes(w))).sort((a, b) => (words.length ? rank(a) - rank(b) : 0))
  const groups = words.length ? [['Results', hits] as const] : [...new Set(hits.map((c) => c.group))].map((g) => [g, hits.filter((c) => c.group === g)] as const)
  return (
    <div className="concepts">
      <PageHead />
      <div className="filters">
        <div className="field"><div className="field-top"><label htmlFor="cq">Search concepts</label></div><input id="cq" className="textbox" type="search" placeholder="Try momentum, bankruptcy or stop order" value={s.q} onChange={(e) => set({ q: e.target.value })} /></div>
        <Select label="Module" v={s.m} set={(m) => set({ m })} options={[[0, 'All modules'], ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, `Module ${n}`] as const)]} />
      </div>
      <p className="muted" role="status">{hits.length} {hits.length === 1 ? 'concept' : 'concepts'}</p>
      {groups.map(([g, cs]) => cs.length > 0 && (
        <section key={g}><h2>{g}</h2><div className="cards">{cs.map((c) => (
          <article key={c.term}><h3>{c.term}</h3><p>{c.body}</p>{c.example && <p className="eg"><b>Example.</b> {c.example}</p>}<p className="muted small">Module {c.module}{c.tool && <> · <a href={`#/${c.tool[0]}`}>Open {c.tool[1]}</a></>}</p></article>
        ))}</div></section>
      ))}
      {!hits.length && <p>Nothing matches “{s.q}”. Try one word, or choose all modules.</p>}
    </div>
  )
}
