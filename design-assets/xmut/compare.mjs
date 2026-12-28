// Only the local test response contains the review controls. No debug API in the student bundle.
import { createRequire } from 'node:module'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
const { chromium } = createRequire(new URL('../../tests/browser/system-support.cjs', import.meta.url))(
  'playwright',
)
const dir = resolve(process.env.CAMPUS_TEST_OUTPUT || 'campus-review')
const server = process.env.CAMPUS_VITE_URL || 'http://127.0.0.1:15275'
const poses = {
  gate: [0, 461, 0, 0.135],
  pier: [-79, 76, -0.88, 0.08],
  shore: [8, 115, 0.033, 0.076],
  lake: [9, 149, 0.018, -0.186, 31],
  library: [-12, -29, -0.34, 0.21],
  admin: [-74, 38, 0.08, 0.278],
  garden: [-55.49, -158.65, -1.14, 0.02],
  slope: [-98.08, -52.6, 2.38, -0.1],
  arch: [88, 75, -2.36, 0.183],
  avenue: [8, 331, 0, 0.09],
  park: [-62, -153, -0.35, 0.025],
  science: [-103, 241, 0.91, 0.23],
  theater: [-177, 25, 0.9, 0.187],
  pitch: [185, -299, 0.72, 0.2],
  north: [-87, -444, -2.94, 0.091],
  dorm: [238, -283, -0.87, 0.53],
  sixth: [244, -325, -1.64, 0.55],
  sports: [288, -130, 0, -0.31, 118],
  third: [-90, -587, 0, 0.18],
  outer: [-159, -460, 0.03, -0.45, 117],
  link: [-356, -507, 1.5, 0.03],
  west: [-347, -554, -1.6, 0.04],
  east: [-164, -559, -1.41, 0.015],
  walk: [-65, 122, -0.89, -0.142],
  overhead: [0, 35, 0, -1.561, 818],
}
if (process.env.REVIEW_CAMERAS)
  Object.assign(poses, JSON.parse(await readFile(process.env.REVIEW_CAMERAS, 'utf8')))
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || chromium.executablePath(),
  args: process.platform === 'darwin' ? ['--use-angle=metal', '--ignore-gpu-blocklist'] : [],
})
try {
  await mkdir(dir, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1366, height: 800 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.stack?.slice(0, 350) || e.message))
  page.on('console', (m) => {
    if (/GL_INVALID|Shader Error/.test(m.text())) errors.push(m.text().slice(0, 160))
  })
  await page.route('**/features/xmut/runtime.js*', async (route) => {
    const response = await route.fetch()
    const body = (await response.text())
      .replace(
        /const person\s*=\s*spawn\([^\n]+/,
        (m) =>
          m +
          '\nwindow.review=(o)=>{Object.assign(person,o);lastX=Infinity;camera.fov=o.fov;camera.updateProjectionMatrix()};window.measure=()=>({blocked:layout.blocked(person.x,person.z),draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,level})',
      )
      .replace('1.67 + layout.floorHeight(x, z)', 'person.height ?? (1.67 + layout.floorHeight(x,z))')
    await route.fulfill({ response, body })
  })
  await page.goto(server + '/campus-3d')
  await page.locator('[data-state=walking]').waitFor({ timeout: 50000 })
  await page.keyboard.press('h')
  await page.waitForTimeout(2600)
  const data = {}
  for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(poses)) {
    const [x, z, yaw, pitch, height = null, fov = 56, width = 1366, h = 800] = poses[name]
    await page.setViewportSize({ width, height: h })
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    )
    await page.evaluate((o) => window.review(o), { x, z, yaw, pitch, height, fov })
    await page.waitForTimeout(470)
    data[name] = { camera: poses[name], ...(await page.evaluate(() => window.measure())) }
    await page.screenshot({ path: resolve(dir, name + '.jpg'), quality: 93 })
  }
  await writeFile(resolve(dir, 'views.json'), JSON.stringify(data, null, 2))
  if (errors.length) throw Error(errors.join('\n'))
  console.log(Object.keys(data).length, 'views at', dir)
} finally {
  await browser.close()
}
