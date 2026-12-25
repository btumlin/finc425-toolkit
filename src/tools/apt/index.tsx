import { num, pct, pctT, trim, usd, work } from '../../app/format'
import { attempt, useToolState } from '../../app/state'
import { Chart } from '../../components/Chart'
import { Num } from '../../components/Inputs'
import { Table } from '../../components/Table'
import { type Result, ToolPage } from '../../components/ToolPage'
import * as f from '../../finance'

const DEF = { rf: 4, f1: 10, f2: 12, b1: 0.5, b2: 0.75, offered: 12, amount: 100000 }
export default function Apt() {
  const [s, set] = useToolState(DEF)
  const result = attempt<Result>(() => {
    const x = { rf: s.rf / 100, f1: s.f1 / 100, f2: s.f2 / 100, b1: s.b1, b2: s.b2, offered: s.offered / 100 }, a = f.aptMimic(x), t = f.aptTrade(x, s.amount)
    const [L, S] = a.gap > 0 ? ['asset', 'mimicking portfolio'] : ['mimicking portfolio', 'asset'], act = (x: number) => (x >= 0 ? 'Buy' : 'Sell')
    return {
      stats: [{ label: 'Fair return from APT', value: pct(a.fair) }, { label: 'Gap (offered minus fair)', value: pct(a.gap), tone: a.gap < 0 ? 'loss' : 'gain' }, { label: 'Riskless profit', value: usd(t.profit) }],
      says: a.arbitrage ? `There is an arbitrage. Buy the ${L} and short the ${S}. Both have the same factor risk, so ${usd(t.profit)} is left with no money down.` : 'The asset pays exactly what its factor risk deserves, so there is no arbitrage.',
      chart: <Chart title="Offered return against fair return" x={{ label: '', domain: [0.5, 3], ticks: [1, 2], fmt: (n) => ['Mimicking portfolio', 'Asset'][Math.round(n) - 1] ?? '' }} y={{ label: 'Expected return', fmt: (v) => pct(v, 0) }} bars={[{ x: 1, y: a.fair, w: 0.6, color: 's2', label: pct(a.fair, 2) }, { x: 2, y: s.offered / 100, w: 0.6, color: 's1', label: pct(s.offered / 100, 2) }]} gaps={a.arbitrage ? [{ x: 2.45, y0: a.fair, y1: s.offered / 100, label: pct(Math.abs(a.gap), 2), color: 'ink', pos: 'r' }] : []} />,
      extra: a.arbitrage ? <Table title="The arbitrage trade" head={['Position', 'Action', 'Dollars today', 'Expected dollars later']} rows={t.legs.map((l) => ({ cells: [l.name, act(l.dollars), usd(-l.dollars), usd(l.later)] }))} foot={['Net', '', usd(-t.netToday), usd(t.netLater)]} note="The net cost today is zero, and the net exposure to both factors is zero." /> : undefined,
      steps: [
        { title: 'Build a portfolio with the same betas', tex: [`w_1 = \\beta_1 = ${trim(s.b1)}\\qquad w_2 = \\beta_2 = ${trim(s.b2)}`, `w_{rf} = 1 - ${trim(s.b1)} - ${trim(s.b2)} = \\mathbf{${num(a.wRf, 2)}}`], note: 'Each factor portfolio has a beta of 1 on its own factor and 0 on the other. A negative T-bill weight means borrowing.' },
        work('Fair return of the mimicking portfolio', 'E(r)', '@f + @a(@x - @f) + @b(@y - @f)', { f: ['r_f', pctT(s.rf / 100)], a: ['\\beta_1', trim(s.b1)], x: ['E(r_1)', pctT(s.f1 / 100)], b: ['\\beta_2', trim(s.b2)], y: ['E(r_2)', pctT(s.f2 / 100)] }, pct(a.fair)),
        work('Compare with the return on offer', '\\text{Gap}', '@o - @e', { o: ['r_{offered}', pctT(s.offered / 100)], e: ['E(r)', pct(a.fair)] }, pct(a.gap)),
      ],
    }
  })
  return <ToolPage state={s} set={set} result={result} examples={[{ label: 'Example', state: DEF }]} given={[['Risk-free', `${trim(s.rf)}%`], ['Factor 1', `${trim(s.f1)}%, β ${trim(s.b1)}`], ['Factor 2', `${trim(s.f2)}%, β ${trim(s.b2)}`], ['Offered', `${trim(s.offered)}%`]]}
    inputs={<><Num label="Risk-free rate" v={s.rf} set={(rf) => set({ rf })} unit="%" /><fieldset><legend>Factor portfolio returns</legend><div className="two"><Num label="Factor 1" v={s.f1} set={(f1) => set({ f1 })} unit="%" /><Num label="Factor 2" v={s.f2} set={(f2) => set({ f2 })} unit="%" /></div></fieldset><fieldset><legend>The asset</legend><div className="two"><Num label="Beta 1" v={s.b1} set={(b1) => set({ b1 })} /><Num label="Beta 2" v={s.b2} set={(b2) => set({ b2 })} /></div><Num label="Return it offers" v={s.offered} set={(offered) => set({ offered })} unit="%" slider={[0, 25, 0.25]} /></fieldset><Num label="Trade size" v={s.amount} set={(amount) => set({ amount })} unit="$" /></>} />
}
