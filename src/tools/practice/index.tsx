import { useMemo, useState } from 'react'
import { useToolState, usePersisted } from '../../app/state'
import { Segmented } from '../../components/Inputs'
import { PageHead } from '../../components/PageHead'
import { StepView } from '../../components/ToolPage'
import { type Choice, generate, GENERATORS, type Problem } from '../../content/generators'
import { QUESTIONS } from '../../content/questions'
import { mix, Rng } from '../../content/random'
import { TopicPicker } from '../TopicPicker'

const newSeed = () => Math.floor(Math.random() * 1e6) + 1
const DEF = { kind: 'both' as string, how: 'mc' as string, topics: GENERATORS.filter((g) => !g.hidden).map((g) => g.id), mods: [1, 2, 3, 4, 5, 6, 7, 8], seed: 425, i: 0 }
type Item = { title: string; prompt: string; choices: Choice[]; p?: Problem }

function build(s: typeof DEF): Item | null {
  const r = new Rng(mix(s.seed, s.i)), gens = GENERATORS.filter((g) => s.topics.includes(g.id)), qs = QUESTIONS.filter((q) => s.mods.includes(q.module))
  const useQ = s.kind === 'concepts' || (s.kind === 'both' && qs.length > 0 && (gens.length === 0 || r.next() < 0.4))
  if (useQ) {
    if (!qs.length) return null
    // Walk a shuffled deck so questions do not repeat until every one has been seen.
    const deck = new Rng(s.seed).shuffle(qs), q = deck[s.i % deck.length]
    return { title: `Module ${q.module} concept`, prompt: q.q, choices: r.shuffle(q.choices.map(([text, why], k) => ({ text, why, ok: k === 0 }))) }
  }
  if (!gens.length) return null
  const p = generate(r.pick(gens), mix(s.seed + 7, s.i))
  return { title: p.title, prompt: p.prompt, choices: p.choices, p }
}

/** Compare a typed answer with the displayed one, allowing for rounding in the last places. */
const matches = (p: Problem, typed: string) => {
  const n = Number(typed.replace(/[$,%\s]/g, '').replace('\u2212', '-')), want = p.kind === 'pct' ? p.answer * 100 : p.answer
  return typed.trim() !== '' && Number.isFinite(n) && Math.abs(n - want) <= Math.max(p.kind === 'usd' ? 0.02 : 0.0151, Math.abs(want) * 0.0005)
}

export default function Practice() {
  const [s, set] = useToolState(DEF)
  const [picked, setPicked] = useState<number | null>(null)
  const [typed, setTyped] = useState('')
  const [checked, setChecked] = useState<boolean | null>(null)
  const [score, setScore] = usePersisted('score', { right: 0, done: 0 })
  const item = useMemo(() => build(s), [s])
  const typing = s.how === 'type' && !!item?.p
  const done = picked !== null || checked !== null
  const good = typing ? checked : picked !== null && item?.choices[picked].ok
  const grade = (ok: boolean) => setScore({ right: score.right + (ok ? 1 : 0), done: score.done + 1 })
  const clear = () => { setPicked(null); setTyped(''); setChecked(null) }
  const change = (p: Partial<typeof DEF>) => { clear(); set(p) }
  const next = () => { change({ i: s.i + 1 }); document.getElementById('prompt')?.focus() }
  return (
    <div className="practice">
      <PageHead><span className="num">{score.right} of {score.done} right</span><button type="button" className="btn" onClick={() => setScore({ right: 0, done: 0 })}>Reset score</button><button type="button" className="btn" onClick={() => change({ seed: newSeed(), i: 0 })}>New set</button></PageHead>
      <div className="split">
        <form className="inputs" onSubmit={(e) => e.preventDefault()} aria-label="Practice settings">
          <Segmented label="Questions" v={s.kind} set={(kind) => change({ kind })} options={[['both', 'Both'], ['problems', 'Problems'], ['concepts', 'Concepts']]} />
          <Segmented label="Answer problems by" v={s.how} set={(how) => change({ how })} options={[['mc', 'Choosing'], ['type', 'Typing']]} />
          {s.kind !== 'problems' && <div className="field"><div className="field-top"><span className="lbl">Concept modules</span></div><div className="seg wrap">{[1, 2, 3, 4, 5, 6, 7, 8].map((m) => <label key={m} className={s.mods.includes(m) ? 'on' : ''}><input type="checkbox" checked={s.mods.includes(m)} onChange={(e) => change({ mods: e.target.checked ? [...s.mods, m] : s.mods.filter((x) => x !== m), i: 0 })} />{m}</label>)}</div></div>}
          {s.kind !== 'concepts' && <details open={innerWidth > 760}><summary>Choose problem topics ({s.topics.length})</summary><TopicPicker on={s.topics} set={(topics) => change({ topics, i: 0 })} /></details>}
        </form>
        <section className="results" aria-label="Question">
          {!item ? <div className="problem"><strong>Nothing to practice yet</strong><p>Choose at least one topic or module.</p></div> : <>
            <div><p className="muted">Question {s.i + 1} · {item.title}</p><h2 id="prompt" tabIndex={-1} className="prompt">{item.prompt}</h2></div>
            {typing && <form className="type-row" onSubmit={(e) => { e.preventDefault(); if (!done && typed.trim()) { const ok = matches(item.p!, typed); setChecked(ok); grade(ok) } }}>
              <label className="sr" htmlFor="ans">Your answer</label><div className="control">{item.p!.kind === 'usd' && <span className="unit">$</span>}<input id="ans" className="num" autoComplete="off" disabled={done} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={item.p!.kind === 'pct' ? 'Two decimals, like 8.25' : 'Your answer'} />{item.p!.kind === 'pct' && <span className="unit">%</span>}</div>
              <button type="submit" className="btn primary" disabled={done || !typed.trim()}>Check</button></form>}
            {(!typing || done) && <ul className="choices">{item.choices.map((c, k) => (
              <li key={k} className={done ? (c.ok ? 'right' : k === picked ? 'wrong' : 'other') : ''}>
                <button type="button" disabled={done} onClick={() => { setPicked(k); grade(c.ok) }}><span className="num letter">{'ABCD'[k]}</span><span className={item.p ? 'num' : ''}>{c.text}</span>{done && <span className="mark">{c.ok ? 'Correct' : k === picked ? 'Your answer: incorrect' : 'Incorrect'}</span>}</button>
                {done && <p>{c.why}</p>}
              </li>))}</ul>}
            {done && <div role="status" className={`verdict ${good ? 'gain' : 'loss'}`}>{good ? 'Right.' : typing ? `Not quite. The answer is ${item.p!.text}. Common mistakes are listed above.` : 'Not quite. Read why each choice is right or wrong.'}</div>}
            {done && item.p && <div className="panel"><h2>Show work</h2><ol className="steps">{item.p.steps.map((q, k) => <StepView key={k} s={q} n={k + 1} />)}</ol></div>}
            <div><button type="button" className={`btn ${done ? 'primary' : ''}`} onClick={next}>{done ? 'Next question' : 'Skip'}</button></div>
          </>}
        </section>
      </div>
    </div>
  )
}
