import { useMemo, useState } from 'react'
import { Chart } from '../components/Chart'
import { Slider } from '../components/Inputs'
import { bondPrice, priceYieldCurve } from '../finance'
import { num, pct } from './format'
import { GROUPS } from './registry'

const BOND = { face: 100, coupon: 0.06, years: 20, m: 2 }
export function Home() {
  const [y, setY] = useState(6)
  const curve = useMemo(() => priceYieldCurve(BOND, 0.06, 0.02, 0.12, 81), [])
  const price = bondPrice(BOND, y / 100)
  return (
    <div className="home">
      <section className="hero">
        <div>
          <h1>Every calculation and graph in FINC 425.</h1>
          <p>Pick a tool, type the numbers from the problem, and see the formula, the substitution and the calculator keys.</p>
          <dl className="stats"><div className="main"><dt>20-year, 6% bond at {pct(y / 100, 2)}</dt><dd className="num">{num(price)}</dd></div></dl>
          <Slider label="Yield" v={y} set={setY} min={2} max={12} step={0.05} show={pct(y / 100, 2)} />
        </div>
        <Chart title="Price of a 20-year 6% bond by yield" x={{ label: 'Yield', domain: [0.02, 0.12], fmt: (v) => pct(v, 1) }} y={{ label: 'Price per $100', domain: [40, 180], fmt: (v) => num(v, 0) }}
          series={[{ id: 'a', label: 'Price', data: curve.actual, noLabel: true }]}
          points={[{ x: y / 100, y: price, label: num(price, 2), name: 'Yield', step: 0.0005, drag: (x) => setY(Math.round(Math.max(2, Math.min(12, x * 100)) * 20) / 20) }]} />
      </section>
      {GROUPS.map((g) => (
        <section key={g.name} className="dir"><h2>{g.name}</h2><ul>{g.tools.map((t) => (
          <li key={t.id}><a href={`#/${t.id}`}><span className="code num">{t.code}</span><span className="name">{t.title}{t.hidden && <span className="tag">Hidden in slides</span>}</span><span className="blurb">{t.blurb}</span><span className="mod">{t.module}</span></a></li>
        ))}</ul></section>
      ))}
    </div>
  )
}
