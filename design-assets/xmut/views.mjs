// Capture the real WebGL frame at each tested arrival position. The
// Playwright-only hook does not expose arbitrary coordinates in production.
import { createRequire } from 'node:module'
import { writeFile, mkdir } from 'node:fs/promises'
import { places } from '../../web/frontend/student/src/features/xmut/places.mjs'

const { chromium } = createRequire(new URL('../../tests/browser/system-support.cjs', import.meta.url))(
  'playwright',
)
const dest = new URL('../../web/frontend/student/public/atlas/', import.meta.url)
const server = process.env.CAMPUS_VITE_URL || 'http://127.0.0.1:15275'
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || chromium.executablePath(),
  args: process.platform === 'darwin' ? ['--use-angle=metal', '--ignore-gpu-blocklist'] : [],
})
try {
  await mkdir(dest, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 288, height: 168 } })
  await page.route('**/features/xmut/runtime.js*', async (route) => {
    const response = await route.fetch()
    const body = (await response.text()).replace(
      '    ready = true',
      `    window.previewAt=place=>explorer.teleport(place)
    ready = true`,
    )
    await route.fulfill({ response, body })
  })
  await page.goto(server + '/campus-3d')
  await page.locator('[data-state=walking]').waitFor({ timeout: 60000 })
  await page.waitForTimeout(1700)
  let total = 0
  for (const p of places) {
    if (process.argv.length > 2 && !process.argv.includes(p.id)) continue
    const image = await page.evaluate(async (place) => {
      window.previewAt(place)
      for (let j = 0; j < 9; j++) await new Promise(requestAnimationFrame)
      return document.querySelector('canvas').toDataURL('image/webp', 0.54)
    }, p)
    if (!image.startsWith('data:image/webp;')) throw new Error(p.name)
    const data = Buffer.from(image.split(',')[1], 'base64')
    if (data.length < 360) throw new Error(p.name + ' blank preview')
    await writeFile(new URL(p.id + '.webp', dest), data)
    total += data.length
  }
  console.log('Preview bytes', total)
} finally {
  await browser.close()
}
