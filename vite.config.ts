import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/** Lists every built file in the service worker so the whole app works offline after one visit. */
function offline(): Plugin {
  let out = 'dist'
  return {
    name: 'offline',
    apply: 'build',
    configResolved(c) { out = c.build.outDir },
    closeBundle() {
      const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p] })
      // Browsers that support service workers all use woff2, so skip the older font formats.
      const files = walk(out).filter((f) => !/sw\.js$|\.(woff|ttf|map)$/.test(f)).sort()
      const hash = createHash('sha256')
      files.forEach((f) => hash.update(f).update(readFileSync(f)))
      const list = ['./', ...files.map((f) => `./${relative(out, f).replaceAll('\\', '/')}`)]
      writeFileSync(join(out, 'sw.js'), readFileSync('src/sw.template.js', 'utf8').replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(list)))
    },
  }
}

// Relative base: works at any GitHub Pages path without editing this file.
export default defineConfig({ base: './', plugins: [react(), offline()], test: { environment: 'node', testTimeout: 30000 } })
