/// <reference types="vitest/config" />
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Writes dist/sw.js from pwa/sw.js with the list of built files to keep offline.
 * The version is a hash of those files, so every deploy that changes the app gets a new service worker.
 */
function serviceWorker(): Plugin {
  return {
    name: 'changy-service-worker',
    apply: 'build',
    enforce: 'post', // after Vite writes index.html, so it counts toward the version
    generateBundle(_options, bundle) {
      const built = Object.keys(bundle).filter((f) => !f.endsWith('.map'))
      const extras = ['manifest.webmanifest', 'favicon.svg', 'apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png']
      const files = [...new Set(['index.html', ...built, ...extras])].map((f) => `./${f}`)
      const template = readFileSync(new URL('./pwa/sw.js', import.meta.url), 'utf8')
      const hash = createHash('sha256').update(template)
      for (const f of built) {
        const item = bundle[f]
        hash.update(f).update(item.type === 'chunk' ? item.code : item.source)
      }
      for (const f of extras) hash.update(f).update(readFileSync(new URL(`./public/${f}`, import.meta.url)))
      const source = template
        .replace('__VERSION__', JSON.stringify(hash.digest('hex').slice(0, 12)))
        .replace('__PRECACHE__', JSON.stringify(files))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Relative asset paths so the build works under GitHub Pages' /changing-station-finder/ path.
  base: './',
  plugins: [react(), serviceWorker()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
  },
})
