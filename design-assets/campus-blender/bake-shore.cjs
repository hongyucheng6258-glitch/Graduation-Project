// Bake a static cylindrical reflection from the same meshes the student app renders.
// Run while the student Vite dev server is active. No people or UI appear in the atlas.
const { createRequire } = require('node:module')
const { writeFile } = require('node:fs/promises')
const { resolve } = require('node:path')
const { chromium } = createRequire(resolve(__dirname, '../../tests/browser/package.json'))('playwright')

async function main() {
  const browser = await chromium.launch({ args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] })
  try {
    const page = await browser.newPage()
    page.on('pageerror', console.error)
    page.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text())
    })
    await page.goto((process.env.E2E_STUDENT_WEB_URL || 'http://127.0.0.1:5173') + '/models/campus/CREDITS.txt')
    const data = await page.evaluate(async () => {
      const source = (name) => import('/src/features/campus3d/campus-' + name + '.js')
      const T = await import('/node_modules/.vite/deps/three.js')
      const { createArt } = await source('art')
      const { createGround, placeFor } = await source('layout')
      const { configureRendering, createSkyMaterial, qualityFor } = await source('rendering')
      const { buildWorld } = await source('world')
      const { plantGardens } = await source('planting')
      const { loadCampusModels, plantTrees } = await source('models')
      const renderer = new T.WebGLRenderer({ antialias: true })
      const scene = new T.Scene()
      const render = configureRendering(renderer, scene)
      const art = createArt(() => {})
      const loaded = loadCampusModels(art)
      const campus = buildWorld(scene, art, createGround())
      const models = await loaded
      for (const key of [
        'garden',
        'plane',
        'avenue',
        'beech',
        'study',
        'life',
        'union',
        'office',
        'libraryHall',
      ])
        if (!models[key]) throw Error('Missing model ' + key)
      campus.install(models)
      const garden = plantGardens(scene, art, models, campus.trees)
      const trees = plantTrees(
        scene,
        art,
        campus.trees.filter((t) => !t.willow),
        models,
      )
      const { x, z } = placeFor('lake')
      art.mesh(scene, new T.SphereGeometry(245, 40, 24), art.keep(createSkyMaterial()), x, 0.03, z)
      campus.water.visible = false
      const profile = qualityFor('ultra')
      render.setQuality(profile)
      campus.setQuality(profile)
      render.setTimeOfDay('day')
      campus.setTimeOfDay('day')
      const width = 256,
        height = 224,
        sectors = 8
      const canvas = document.createElement('canvas')
      canvas.width = width * sectors
      canvas.height = height
      const ctx = canvas.getContext('2d')
      const fov = (2 * Math.PI) / sectors,
        edge = Math.tan(fov / 2)
      const size = width * 2
      const camera = new T.PerspectiveCamera(360 / sectors, 1, 0.04, 360)
      camera.position.set(x, 0.03, z)
      camera.setViewOffset(size, size, 0, -size / 2, size, size)
      renderer.setSize(size, size)
      for (let i = 0; i < sectors; i++) {
        camera.rotation.y = -(i + 0.5) * fov
        camera.updateMatrixWorld()
        campus.updateDetail(camera.position, false)
        garden(0, camera, false, 'ultra')
        trees(0, camera, false, 'ultra')
        renderer.render(scene, camera)
        // In the output, U is azimuth and V is the height above the lake divided by 20.8 m.
        for (let col = 0; col < width; col++) {
          const angle = ((col + 0.5) / width - 0.5) * fov
          const sx = (1 + Math.tan(angle) / edge) * size * 0.5
          const h = (size * 0.72) / (2 * edge * Math.cos(angle))
          ctx.drawImage(renderer.domElement, sx - 1, size - h, 2, h, i * width + col, 0, 1, height)
        }
      }
      render.dispose()
      art.destroy()
      renderer.dispose()
      return canvas.toDataURL('image/webp', 0.8)
    })
    if (!data.startsWith('data:image/webp;base64,')) throw Error('Failed to bake WebP')
    const bytes = Buffer.from(data.split(',')[1], 'base64')
    await writeFile(resolve(__dirname, '../../web/frontend/student/public/models/campus/shore.webp'), bytes)
    console.log('shore.webp', bytes.length)
  } finally {
    await browser.close()
  }
}
main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
