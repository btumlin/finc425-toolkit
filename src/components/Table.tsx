import type { ReactNode } from 'react'
export function Table({ title, head, rows, foot, note }: { title?: string; head: string[]; rows: { cells: ReactNode[]; hot?: boolean; cut?: boolean }[]; foot?: ReactNode[]; note?: ReactNode }) {
  return (
    <div className="panel">
      {title && <h2>{title}</h2>}
      <div className="scroll-x" tabIndex={0} role="region" aria-label={title ?? 'Table'}>
        <table className="t">
          <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i} className={`${r.hot ? 'hot' : ''} ${r.cut ? 'cut' : ''}`}>{r.cells.map((c, j) => <td key={j} className="num">{c}</td>)}</tr>)}</tbody>
          {foot && <tfoot><tr>{foot.map((c, j) => <td key={j} className="num">{c}</td>)}</tr></tfoot>}
        </table>
      </div>
      {note && <p className="muted">{note}</p>}
    </div>
  )
}
export const Note = ({ title, children }: { title?: string; children: ReactNode }) => <div className="panel note">{title && <h2>{title}</h2>}{children}</div>
