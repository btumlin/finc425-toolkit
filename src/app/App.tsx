import { Component, lazy, type ReactNode, Suspense, useEffect, useState } from 'react'
import { Home } from './Home'
import { Palette } from './Palette'
import { findTool, GROUPS } from './registry'
import { parseHash, type Route, RouteCtx, usePersisted } from './state'

const Calculator = lazy(() => import('../tools/calculator/Calculator'))

class Boundary extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  componentDidCatch(e: unknown) { console.error(e) }
  render() {
    return this.state.bad ? (
      <div className="problem"><strong>This tool stopped working</strong><p>The saved or linked inputs may be damaged. Clearing them usually fixes it.</p>
        <button className="btn" type="button" onClick={() => { const r = parseHash(); try { localStorage.removeItem(`finc425:${r.tool}/${r.view}`) } catch { /* ignore */ } location.hash = `#/${r.tool}${r.view ? `/${r.view}` : ''}`; location.reload() }}>Clear inputs and reload</button></div>
    ) : this.props.children
  }
}

export function App() {
  const [nav, setNav] = useState<{ r: Route; n: number }>({ r: parseHash(), n: 0 })
  const [palette, setPalette] = useState(false)
  const [calc, setCalc] = useState(false)
  const [menu, setMenu] = useState(false)
  const [theme, setTheme] = usePersisted<'dark' | 'light'>('theme', 'dark')
  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])
  useEffect(() => {
    const on = () => { setNav((v) => ({ r: parseHash(), n: v.n + 1 })); setMenu(false); window.scrollTo(0, 0) }
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!document.querySelector('dialog[open]')) setPalette(true) }
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) { setCalc(false); setMenu(false) }
    }
    addEventListener('hashchange', on); addEventListener('keydown', key)
    return () => { removeEventListener('hashchange', on); removeEventListener('keydown', key) }
  }, [])
  const tool = findTool(nav.r.tool)
  useEffect(() => { document.title = tool ? `${tool.title} | FINC 425 Toolkit` : 'FINC 425 Toolkit' }, [tool])
  return (
    <RouteCtx.Provider value={nav.r}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
      <header className="top">
        <button type="button" className="btn menu" aria-expanded={menu} aria-controls="nav" onClick={() => setMenu(!menu)}>Menu</button>
        <a className="brand" href="#/">FINC 425 <span>Toolkit</span></a>
        <button type="button" className="search" onClick={() => setPalette(true)}><span>Jump to a tool</span><kbd>Ctrl K</kbd></button>
        <button type="button" className="btn" disabled={tool?.id === 'calculator'} aria-expanded={calc} onClick={() => setCalc(!calc)}>Calculator</button>
        <button type="button" className="btn theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? 'Light' : 'Dark'}<span className="sr"> mode</span></button>
      </header>
      <div className="shell">
        <nav id="nav" className={`side${menu ? ' open' : ''}`} aria-label="Tools">
          {GROUPS.map((g) => (
            <div key={g.name}><h2>{g.name}</h2><ul>{g.tools.map((t) => <li key={t.id}><a href={`#/${t.id}`} onClick={() => setMenu(false)} aria-current={t.id === tool?.id ? 'page' : undefined}><span className="code num">{t.code}</span>{t.title}</a></li>)}</ul></div>
          ))}
        </nav>
        <main id="main" tabIndex={-1}>
          <Boundary key={nav.n}>
            <Suspense fallback={<p className="muted loading">Loading…</p>}>
              {tool ? <tool.C view={nav.r.view} /> : nav.r.tool ? <div className="problem"><strong>No tool at this address</strong><p>The link may be cut off. <a href="#/">See all tools</a>.</p></div> : <Home />}
            </Suspense>
          </Boundary>
          <footer className="foot">Unofficial student project. Not affiliated with or endorsed by the university. For study only, not investment advice.</footer>
        </main>
        {calc && tool?.id !== 'calculator' && <aside className="drawer" aria-label="Calculator"><div className="drawer-head"><h2>Calculator</h2><button type="button" className="btn small" onClick={() => setCalc(false)}>Close</button></div><Suspense fallback={null}><Calculator /></Suspense></aside>}
      </div>
      {palette && <Palette close={() => setPalette(false)} />}
    </RouteCtx.Provider>
  )
}
