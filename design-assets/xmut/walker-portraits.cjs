const fs = require('node:fs')
const { chromium } = require('../../tests/browser/node_modules/playwright')
async function run() {
  const b = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    args: process.platform === 'darwin' ? ['--use-angle=metal', '--ignore-gpu-blocklist'] : [],
  })
  const p = await b.newPage()
  try {
    p.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') console.log(m.text().slice(0, 850))
    })
    p.on('pageerror', (e) => console.error(e.message))
    await p.route('**/portraits.html', (r) => r.fulfill({ contentType: 'text/html', body: '<html></html>' }))
    await p.goto((process.env.CAMPUS_VITE_URL || 'http://127.0.0.1:15275') + '/portraits.html')
    const result = await p.evaluate(async () => {
      const { wardrobe } = await import('/src/features/xmut/walkerModel.js')
      const { createGait } = await import('/src/features/xmut/walkerMotion.js')
      const T = await import('/node_modules/.vite/deps/three.js')
      const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
      renderer.setSize(320, 276)
      renderer.toneMapping = T.ACESFilmicToneMapping
      const camera = new T.PerspectiveCamera(24, 320 / 276, 0.01, 10)
      const scene = new T.Scene()
      scene.add(new T.HemisphereLight(0xe7f3ff, 0xffe2d6, 1.95))
      const key = new T.DirectionalLight(0xfff2df, 2.82)
      key.position.set(0.55, 0.81, 0.92)
      const rim = new T.DirectionalLight(0xfff4db, 2.7)
      rim.position.set(-0.44, 0.42, -0.8)
      scene.add(key, rim)
      const layout = { floorHeight: () => 0.023 }
      const assets = wardrobe({
        scene,
        renderer,
        keep: (x) => x,
        signal: new AbortController().signal,
        layout,
      })
      const result = {}
      for (const [kind, y, outfit, bg, yaw] of [
        ['student', 1.51, 'ivory', 0xc8dcd4, 0.19],
        ['denim', 1.45, 'sea', 0xd7dfe7, -0.1],
        ['cream', 1.414, 'berry', 0xeee1d2, 0.19],
      ]) {
        const actor = await assets.obtain(kind)
        await actor.preparePortrait()
        camera.position.set(0, y + 0.03, 1.43)
        camera.lookAt(0, y, 0)
        scene.background = new T.Color(bg)
        const p = { x: 0, z: 0, yaw: yaw - Math.PI }
        const gait = createGait().advance(0.01, p, layout.floorHeight)
        actor.root.visible = true
        actor.update({
          p,
          gait,
          options: { look: 0, outfit, pose: 'auto' },
          dt: 0.02,
          level: 2,
          time: 2,
          photo: true,
          reduced: true,
        })
        renderer.render(scene, camera)
        result[kind] = renderer.domElement.toDataURL('image/webp', 0.92)
        actor.hide()
      }
      return result
    })
    for (const [name, url] of Object.entries(result)) {
      fs.writeFileSync(
        'web/frontend/student/public/models/walker/' + name + '.webp',
        Buffer.from(url.split(',')[1], 'base64'),
      )
      console.log(name, url.length)
    }
  } finally {
    await b.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
