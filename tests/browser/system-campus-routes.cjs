// Reproducible camera stress test on the local Vite dev server only. The
// production keyboard walk and its timing are in system-campus-tour.cjs.
const { launchBrowser } = require('./system-support.cjs')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const output =
  process.env.CAMPUS_TEST_OUTPUT || path.join(require('node:os').tmpdir(), 'campus-browser-checks')
const server = process.env.CAMPUS_VITE_URL || 'http://127.0.0.1:15275'
async function run() {
  const browser = await launchBrowser()
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 860 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (/GL_INVALID|Shader Error/.test(m.text())) errors.push(m.text())
    })
    // Instrument a single page response so production does not expose a
    // teleport command, development menu or per-frame telemetry.
    await page.route('**/features/xmut/runtime.js*', async (route) => {
      const response = await route.fetch()
      const code = await response.text()
      const body = code.replace(
        /const person\s*=\s*spawn\([^\n]+/,
        (line) =>
          line +
          '\nwindow.sampleWalk={person, blocked:()=>layout.blocked(person.x,person.z), stats:()=>[level,renderer.info.render.triangles]};',
      )
      await route.fulfill({ response, body })
    })
    await page.goto(server + '/campus-3d')
    await page.waitForSelector('[data-state=walking]', { timeout: 60000 })
    assert.ok(await page.evaluate(() => !!window.sampleWalk), 'Use the Vite dev server for this camera test.')
    await page.waitForTimeout(1500)
    const results = await page.evaluate(async () => {
      const { tunnel } = await import('/src/features/xmut/tunnel.mjs')
      const { bridges, overpass, roads, segment } = await import('/src/features/xmut/grounds.mjs')
      const { person, blocked, stats } = window.sampleWalk
      const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))
      const routes = []
      function road(name, way, from, to, offset, pan) {
        const r = roads.find((row) => row.way === way)
        routes.push([
          name,
          Math.abs(to - from),
          (t) => {
            const d = from + t * (to - from)
            const [x, z] = r.sample(d, offset)
            const [u, v] = r.sample(d + Math.sign(to - from) * 4, offset)
            return {
              x,
              z,
              yaw: Math.atan2(x - u, z - v) + pan * Math.sin(t * Math.PI * 3),
              pitch: 0.09 + 0.09 * Math.cos(2 * Math.PI * t),
            }
          },
        ])
      }
      function bridge(name, span, pan) {
        routes.push([
          name,
          span.length * 2,
          (t) => {
            const progress = 1 - Math.abs(2 * t - 1)
            const [x, z] = span.at(progress * span.length)
            const turn = Math.max(0, Math.min(1, (t - 0.43) / 0.14))
            return {
              x,
              z,
              yaw: span.a + Math.PI * (1 + turn) + pan * Math.sin(4 * Math.PI * t),
              pitch: 0.04 * Math.cos(6 * Math.PI * t),
            }
          },
        ])
      }
      road('林荫弯道', 1494357514, 34, 143, 1.85, 1.15)
      road('湖前弯道与教学楼', 1494357513, 284, 401, 1.1, 1.3)
      road('明理园穿楼通道', 1494927693, 62, 177, 0, 0.66)
      bridge('西鉴桥往返', bridges[0], 1.31)
      bridge('东鉴桥往返', bridges[1], 1.31)
      bridge('东北门天桥往返', overpass, 0.7)
      bridge('海翔大道地下通道往返', tunnel, 0.25)
      bridge('图文中心台阶与穿廊', segment([-7, -37], [-8, -74]), 0.53)
      bridge('三鉴湖观景台', segment([-79, 89], [-79, 70]), 0.66)
      bridge('南岸弧台往返', segment([8.4, 127], [8.4, 108.5]), 0.48)
      bridge('图文广场旗台东侧', segment([5, 27], [5, -25]), 0.55)
      const { createPlanner } = await import('/src/features/xmut/navigationGrid.mjs')
      const { placeById } = await import('/src/features/xmut/places.mjs')
      const { track } = await import('/src/features/xmut/journey.mjs')
      const grid = createPlanner(await (await fetch('/models/xmut/layout.json')).json())
      for (const [name, from, to] of [
        ['地道西口到集美苑', 'tunnel', 'third'],
        ['体育馆到六期公寓', 'gym', 'phaseSix'],
        ['行政楼到月季花墙', 'office', 'roseWall'],
      ]) {
        const path = track(grid.route(placeById(from), placeById(to), 'short').points)
        routes.push([
          name,
          path.length,
          (t) => {
            const d = t * path.length
            const { x, z } = path.at(d)
            const a = path.at(d - 2)
            const b = path.at(d + 5)
            return { x, z, yaw: Math.atan2(a.x - b.x, a.z - b.z), pitch: 0.16 }
          },
        ])
      }
      const results = []
      for (const [name, metres, pose] of routes) {
        Object.assign(person, pose(0))
        await new Promise((resolve) => setTimeout(resolve, 600))
        const frames = [],
          levels = new Set()
        let maxTriangles = 0,
          obstructions = 0
        const start = await nextFrame()
        let last = start
        const duration = (metres / 9.4) * 1000
        while (last - start < duration) {
          const now = await nextFrame()
          if (now > last) frames.push(now - last)
          last = now
          const [level, triangles] = stats()
          levels.add(level)
          maxTriangles = Math.max(maxTriangles, triangles)
          Object.assign(person, pose(Math.min((now - start) / duration, 1)))
          if (blocked()) obstructions++
        }
        frames.sort((a, b) => a - b)
        const percentile = (p) => frames[Math.floor(frames.length * p)]
        results.push({
          name,
          metres,
          seconds: (last - start) / 1000,
          avgFps: (frames.length * 1000) / (last - start),
          p95Ms: percentile(0.95),
          p99Ms: percentile(0.99),
          over50Ms: frames.filter((v) => v > 50).length,
          maxMs: frames.at(-1),
          maxTriangles,
          levels: [...levels],
          obstructions,
        })
      }
      return results
    })
    console.table(results)
    fs.mkdirSync(output, { recursive: true })
    fs.writeFileSync(path.join(output, 'routes.json'), JSON.stringify(results, null, 2) + '\n')
    assert.deepEqual(errors, [])
    for (const r of results) assert.equal(r.obstructions, 0, r.name)
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
