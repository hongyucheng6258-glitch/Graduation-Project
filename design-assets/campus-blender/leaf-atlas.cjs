// Procedural leaf clusters. UV tiles are shared by Blender and the live canopy.
const { createRequire } = require('node:module')
const { writeFile } = require('node:fs/promises')
const { resolve } = require('node:path')
const { chromium } = createRequire(resolve(__dirname, '../../tests/browser/package.json'))('playwright')
async function run() {
  const browser = await chromium.launch()
  try {
    const p = await browser.newPage()
    for (const name of ['camphor', 'ginkgo']) {
      const data = await p.evaluate((fan) => {
        let state = 13753
        const rand = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
        const c = document.createElement('canvas')
        c.width = c.height = 1152
        const ctx = c.getContext('2d')
        ctx.scale(1.5, 1.5)
        function leaf(a, b, t, s) {
          ctx.save()
          ctx.translate(a, b)
          ctx.rotate(t)
          ctx.scale(s, s * (0.62 + rand() * 0.49))
          ctx.beginPath()
          ctx.moveTo(0, 0)
          if (fan) {
            ctx.lineTo(0.7, -6)
            ctx.bezierCurveTo(4, -11, 12, -12, 13, -22)
            for (let j = 1; j < 14; j++)
              ctx.lineTo(
                13 - j * 2,
                -23 - 5 * Math.sin((j * Math.PI) / 13) + 0.96 * Math.sin(7.3 * j) + (j === 7 ? 4 : 0),
              )
            ctx.bezierCurveTo(-10, -12, -4, -9, -0.7, -6)
          } else {
            ctx.bezierCurveTo(-10, -7, -5, -18, 0, -23)
            ctx.bezierCurveTo(3, -18, 10, -7, 0, 0)
          }
          ctx.closePath()
          const light = rand()
          const hue = fan ? 40 + rand() * 19 : 74 + rand() * 19
          const grad = ctx.createLinearGradient(-5, 0, 7, -19)
          grad.addColorStop(0, 'hsl(' + hue + ',50%,' + (14 + light * 10) + '%)')
          grad.addColorStop(0.55, 'hsl(' + hue + ',51%,' + (23 + light * 13) + '%)')
          grad.addColorStop(1, 'hsl(' + hue + ',62%,' + (31 + light * 17) + '%)')
          ctx.fillStyle = grad
          ctx.fill()
          ctx.strokeStyle = '#ffeda858'
          ctx.lineWidth = 0.49
          ctx.beginPath()
          for (const k of fan ? [-2, -1, 0, 1, 2] : [0]) {
            ctx.moveTo(0, -2)
            ctx.quadraticCurveTo(0, -12, k * 5, -21)
          }
          ctx.stroke()
          ctx.restore()
        }
        for (let n = 0; n < 9; n++) {
          ctx.save()
          ctx.translate((n % 3) * 256, Math.floor(n / 3) * 256)
          ctx.beginPath()
          ctx.rect(3, 3, 250, 250)
          ctx.clip()
          const bend = rand() * 36 - 18
          for (let j = 0; j < 11; j++) {
            const k = j % 2 ? -1 : 1,
              t = j / 11
            const x = 128 + bend * t,
              y = 232 - 178 * t
            const dx = k * (54 + 41 * Math.sin(t * 3.16)) * (0.66 + 0.34 * rand())
            const dy = -Math.min(y - 29, 50 + rand() * 53)
            ctx.beginPath()
            ctx.strokeStyle = '#644523'
            ctx.lineWidth = 1.92 - t
            ctx.moveTo(x, y)
            ctx.quadraticCurveTo(x + dx * 0.36, y + dy * 0.72, x + dx, y + dy)
            ctx.stroke()
            for (let i = 0; i < 13; i++) {
              const u = (i + 0.1) / 13
              leaf(
                x + dx * (0.72 * u + 0.28 * u * u),
                y + dy * (1.44 * u - 0.44 * u * u),
                k * ((i % 2 ? -0.32 : 1.14) + rand() * 1.13),
                (0.63 + rand() * 0.64) * (fan ? 0.87 : 1),
              )
            }
          }
          ctx.beginPath()
          ctx.strokeStyle = '#52371e'
          ctx.lineWidth = 1.64
          ctx.moveTo(128, 250)
          ctx.lineTo(128 + bend, 46)
          ctx.stroke()
          ctx.restore()
        }
        return c.toDataURL('image/webp', 0.88).split(',')[1]
      }, name === 'ginkgo')
      await writeFile(
        resolve(__dirname, '../../web/frontend/student/public/models/campus/' + name + '.webp'),
        Buffer.from(data, 'base64'),
      )
    }
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
