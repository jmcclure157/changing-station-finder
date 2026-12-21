// Draws the app icons in public/. Run with: node pwa/render-icons.cjs   (needs Playwright installed)
const path = require('node:path')
const { chromium } = require('playwright')
const pub = path.join(__dirname, '..', 'public')
const DIAPER = 'M2 5h20v4c-3.5 0-6 2.5-7 6l-.8 4H9.8L9 15c-1-3.5-3.5-6-7-6z'
// Diaper path spans x 2..22, y 5..19 (20 x 14), centre (12, 12).
const diaper = (cx, cy, w, sw) => {
  const s = w / 20
  return `<g transform="translate(${cx} ${cy}) scale(${s}) translate(-12 -12)">
    <path d="${DIAPER}" fill="#ffd23f" stroke="#1d2b36" stroke-width="${sw / s}" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M5.5 7h13" stroke="#1d2b36" stroke-width="${(sw * 0.55) / s}" stroke-linecap="round" opacity="0.9"/>
  </g>`
}
// "any": rounded teal tile with ink outline and offset ink shadow, on a transparent background.
const tile = (n) => {
  const u = n / 512
  const pad = 28 * u, sh = 18 * u, line = 14 * u, r = 110 * u
  const size = n - pad * 2 - sh
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}" viewBox="0 0 ${n} ${n}">
    <rect x="${pad + sh}" y="${pad + sh}" width="${size}" height="${size}" rx="${r}" fill="#1d2b36"/>
    <rect x="${pad + line / 2}" y="${pad + line / 2}" width="${size - line}" height="${size - line}" rx="${r - line / 2}" fill="#0b5d66" stroke="#1d2b36" stroke-width="${line}"/>
    <circle cx="${pad + size * 0.75}" cy="${pad + size * 0.74}" r="${size * 0.07}" fill="#ff6b4a" stroke="#1d2b36" stroke-width="${line * 0.7}"/>
    ${diaper(pad + size / 2, pad + size / 2 + size * 0.03, size * 0.66, line)}
  </svg>`
}
// Full-bleed (maskable / apple-touch): the OS crops it, so keep the mark inside the middle ~60%.
const bleed = (n) => {
  const u = n / 512, line = 14 * u
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}" viewBox="0 0 ${n} ${n}">
    <rect width="${n}" height="${n}" fill="#0b5d66"/>
    <circle cx="${n * 0.67}" cy="${n * 0.66}" r="${n * 0.045}" fill="#ff6b4a" stroke="#1d2b36" stroke-width="${line * 0.7}"/>
    ${diaper(n / 2, n / 2 + n * 0.03, n * 0.5, line)}
  </svg>`
}
const jobs = [
  ['icons/icon-192.png', 192, tile(192)],
  ['icons/icon-512.png', 512, tile(512)],
  ['icons/icon-maskable-512.png', 512, bleed(512)],
  ['apple-touch-icon.png', 180, bleed(180)],
]
;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  for (const [name, n, svg] of jobs) {
    await page.setViewportSize({ width: n, height: n })
    await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`)
    await page.locator('svg').screenshot({ path: path.join(pub, name), omitBackground: true })
  }
  await browser.close()
})()
