import { useMemo, useState } from 'react'
import { pathOf, toQuery, useToolState } from '../../app/state'
import { Num, Segmented } from '../../components/Inputs'
import { PageHead } from '../../components/PageHead'
import { StepView } from '../../components/ToolPage'
import { generate, GENERATORS } from '../../content/generators'
import { mix } from '../../content/random'
import { TopicPicker } from '../TopicPicker'

const DEF = { title: 'FINC 425 practice', topics: ['price', 'ytm', 'capm', 'sharpe'], n: 8, seed: 425, mc: false, key: false }
export default function Worksheet() {
  const [s, set] = useToolState(DEF)
  const [msg, setMsg] = useState('')
  const n = Number.isFinite(s.n) ? Math.max(1, Math.min(40, Math.round(s.n))) : 1, seed = Number.isFinite(s.seed) ? Math.round(s.seed) : 1
  const problems = useMemo(() => {
    const gens = GENERATORS.filter((g) => s.topics.includes(g.id))
    return gens.length ? Array.from({ length: n }, (_, i) => generate(gens[i % gens.length], mix(seed, i))) : []
  }, [s.topics, n, seed])
  const copy = async () => {
    const url = `${location.origin}${location.pathname}${pathOf({ tool: 'worksheet', view: '' })}?${toQuery({ ...s, key: false })}`
    try { await navigator.clipboard.writeText(url); setMsg('Link copied') } catch { window.prompt('Copy this link', url) }
    setTimeout(() => setMsg(''), 2000)
  }
  return (
    <div className="worksheet">
      <PageHead><button type="button" className="btn" onClick={() => set({ seed: Math.floor(Math.random() * 1e6) + 1 })}>New numbers</button><button type="button" className="btn" onClick={copy}>{msg || 'Copy link'}</button><button type="button" className="btn primary" disabled={!problems.length} onClick={() => window.print()}>Print {s.key ? 'answer key' : 'worksheet'}</button></PageHead>
      <div className="split">
        <form className="inputs no-print" onSubmit={(e) => e.preventDefault()} aria-label="Worksheet settings">
          <Segmented label="Showing" v={s.key} set={(key) => set({ key })} options={[[false, 'Worksheet'], [true, 'Answer key']]} />
          <div className="field"><div className="field-top"><label htmlFor="wt">Heading</label></div><input id="wt" className="textbox" value={s.title} onChange={(e) => set({ title: e.target.value })} /></div>
          <div className="two"><Num label="Problems" v={s.n} set={(x) => set({ n: x })} min={1} max={40} /><Num label="Seed" v={s.seed} set={(x) => set({ seed: x })} hint="Same seed, same problems" /></div>
          <Segmented label="Format" v={s.mc} set={(mc) => set({ mc })} options={[[false, 'Open answer'], [true, 'Multiple choice']]} />
          <TopicPicker on={s.topics} set={(topics) => set({ topics })} />
        </form>
        <article className="paper" aria-label={s.key ? 'Answer key' : 'Worksheet'}>
          {problems.length === 0 ? <p>Choose at least one topic to build a worksheet.</p> : <>
            <header><h2>{s.title || 'Practice'}{s.key ? ': answer key' : ''}</h2>{s.key ? <span>Seed {seed}</span> : <span>Name ______________________________</span>}</header>
            <ol>{problems.map((p, i) => (
              <li key={i}><p className="ask"><b className="num">{i + 1}.</b><span>{p.prompt}</span></p>
                {s.mc && <ul className="opts">{p.choices.map((c, k) => <li key={k} className={s.key && c.ok ? 'ok' : ''}>{'ABCD'[k]}. {c.text}{s.key && c.ok ? ' (correct)' : ''}</li>)}</ul>}
                {s.key ? <div className="sol"><p><b>Answer: {p.text}</b></p><ol className="steps">{p.steps.map((q, k) => <StepView key={k} s={q} n={k + 1} />)}</ol></div> : <div className={s.mc ? 'space short' : 'space'} />}</li>
            ))}</ol>
            <footer>{s.key ? 'Answer key' : 'Worksheet'} · seed {seed} · unofficial student project</footer></>}
        </article>
      </div>
    </div>
  )
}
