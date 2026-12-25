import katex from 'katex'
import { describe, expect, it } from 'vitest'
import { GENERATORS, generate } from '../../content/generators'

/** Checks every other generator, so two test files can share the work in parallel. */
export const checkGenerators = (half: 0 | 1) => describe('problem generators', () => {
  for (const g of GENERATORS.filter((_, i) => i % 2 === half)) it(g.id, () => {
    for (let s = 1; s <= 200; s++) {
      const p = generate(g, s)
      expect(p.choices).toHaveLength(4)
      expect(new Set(p.choices.map((c) => c.text)).size).toBe(4)
      expect(p.choices.filter((c) => c.ok)).toHaveLength(1)
      expect(`${p.prompt}${p.text}${p.choices.map((c) => c.text + c.why)}${p.steps.flatMap((x) => x.tex)}`).not.toMatch(/NaN|undefined|Infinity|—|\d{6}\.?\d*0000\d/)
      if (s < 6) for (const t of p.steps.flatMap((x) => x.tex)) katex.renderToString(t, { throwOnError: true, strict: 'ignore' })
      expect(generate(g, s)).toEqual(p)
    }
  })
})
