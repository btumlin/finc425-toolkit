import { GENERATORS } from '../content/generators'

export function TopicPicker({ on, set }: { on: string[]; set: (t: string[]) => void }) {
  const mods = [...new Set(GENERATORS.map((g) => g.module))].sort()
  return (
    <div className="field topics">
      <div className="field-top"><span className="lbl">Topics</span><span><button type="button" className="solve" onClick={() => set(GENERATORS.filter((g) => !g.hidden).map((g) => g.id))}>All</button> <button type="button" className="solve" onClick={() => set([])}>None</button></span></div>
      {mods.map((m) => (
        <fieldset key={m}><legend>Module {m}</legend><div className="checks">
          {GENERATORS.filter((g) => g.module === m).map((g) => <label key={g.id}><input type="checkbox" checked={on.includes(g.id)} onChange={(e) => set(e.target.checked ? [...on, g.id] : on.filter((x) => x !== g.id))} />{g.title}{g.hidden && <span className="tag">Hidden in slides</span>}</label>)}
        </div></fieldset>
      ))}
    </div>
  )
}
