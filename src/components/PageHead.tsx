import { type ReactNode, useContext } from 'react'
import { findTool } from '../app/registry'
import { RouteCtx } from '../app/state'
export function PageHead({ children }: { children?: ReactNode }) {
  const def = findTool(useContext(RouteCtx).tool)!
  return <header className="tool-head no-print"><div><h1>{def.title}</h1><div className="tags"><span className="code num">{def.code}</span><span>{def.module}</span></div></div><div className="actions">{children}</div></header>
}
