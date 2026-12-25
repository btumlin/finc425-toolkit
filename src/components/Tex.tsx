import katex from 'katex'
import { memo } from 'react'

export const Tex = memo(function Tex({ children, block }: { children: string; block?: boolean }) {
  return <span className={block ? 'tex block' : 'tex'} dangerouslySetInnerHTML={{ __html: katex.renderToString(children.replace(/(\d),(?=\d{3})/g, '$1{,}'), { throwOnError: false, displayMode: !!block }) }} />
})
