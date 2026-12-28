import * as T from 'three'
import { landmarkMeshes } from './campus-landmarks.js'
import { offset, placeFor, planters } from './campus-layout.js'

// A narrow texture follows each drooping branch, so the crown stays open between strands.
function willowMap(art) {
  return art.paint(96, 512, (c, w, h) => {
    c.strokeStyle = '#e1d4a4'
    c.lineWidth = 1.7
    c.beginPath()
    c.moveTo(w / 2, 0)
    c.lineTo(w / 2, h)
    c.stroke()
    for (let i = 0; i < 32; i++) {
      c.save()
      c.translate(w / 2, i * 17 - 14)
      c.rotate((i % 2 ? -1 : 1) * (0.38 + 0.48 * Math.abs(Math.cos(i * 2.4))))
      c.fillStyle = i % 3 === 0 ? '#f2fae4' : '#d9e7bb'
      c.beginPath()
      c.moveTo(0, 0)
      c.bezierCurveTo(-10, 14, -6, 41, 2, 53)
      c.bezierCurveTo(6, 39, 11, 14, 0, 0)
      c.fill()
      c.restore()
    }
  })
}

// All garden instances share the prototype geometry. Only changes to the view or quality
// require compacting the visible prefix of a buffer. Wind is a vertex displacement.
export function plantGardens(world, art, models, trees) {
  const meshes = landmarkMeshes(models.garden, ['WillowWood', 'Streamers', 'BayLaurel', 'Panicle', 'Sedge'])
  if (!meshes) return
  const sources = new Map(meshes.map((m) => [m.material.name, m]))
  const borders = landmarkMeshes(models.borders, ['Hydrangea', 'Woodland', 'FountainGrass'])
  if (borders) for (const mesh of borders) sources.set(mesh.material.name, mesh)
  const phase = { value: 0 }
  const palette = [0xdee6c1, 0xaab977, 0xaac391, 0xdfd193, 0xbcd287]
  let seed = 7001
  function rand() {
    return (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  }
  const prototype = new T.Object3D()
  const batches = []
  function batch(name, range, allowAir = false) {
    const list = []
    const source = sources.get(name)
    const strand = name === 'Streamers'
    const wood = name === 'WillowWood'
    const fine = ['Hydrangea', 'FountainGrass', 'Woodland'].includes(name)
    // The small folded leaves carry their own colour ramp, with no specular
    // or normal map. Avoid evaluating a full environment BRDF per blade.
    const mat = fine ? art.keep(new T.MeshLambertMaterial({ vertexColors: true })) : source.material
    if (!wood) {
      mat.side = T.DoubleSide
      if (!fine) mat.roughness = 0.83
      if (strand) {
        mat.map = willowMap(art)
        mat.alphaTest = 0.43
      }
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.gardenTime = phase
        shader.vertexShader =
          'uniform float gardenTime;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
          #include <begin_vertex>
          vec3 point=(instanceMatrix*vec4(position,1.)).xyz;
          float wind=sin(point.x*.64+point.z*.24+gardenTime*1.13)+.38*sin(gardenTime*2.1+point.y*1.9);
          transformed.x+=wind*${strand ? 'pow(1.-uv.y,2.)*.19' : 'position.y*position.y*.028'};
        `,
          )
      }
      mat.customProgramCacheKey = () => (strand ? 'willow' : 'border')
    }
    const group = { source, mat, list, range, allowAir, fine }
    batches.push(group)
    return (x, y, z, size, h, tint, angle = rand() * Math.PI * 2) => {
      prototype.position.set(x, y, z)
      prototype.rotation.y = angle
      prototype.scale.set(size, h, size)
      prototype.updateMatrix()
      const bounds = new T.Sphere(
        new T.Vector3(x, y + h * (allowAir ? 3.8 : 0.37), z),
        allowAir ? size * 7.8 : Math.max(size, h),
      )
      list.push({ matrix: prototype.matrix.clone(), bounds, tint: new T.Color(tint), visible: null })
    }
  }
  const willow = batch('WillowWood', 90, true),
    drape = batch('Streamers', 90, true)
  const shrub = batch('BayLaurel', 26),
    bloom = batch('Panicle', 23),
    sedge = batch('Sedge', 22)
  for (const tree of trees)
    if (tree.willow) {
      const size = 0.87 + 0.31 * rand()
      for (const add of [willow, drape]) add(tree.x, -0.08, tree.z, size, size, 0xffffff, tree.angle)
    }
  function garden(x, y, z, s, i, flowers = false) {
    shrub(x, y, z, s, s * (0.83 + rand() * 0.4), palette[i % 5])
    if (flowers) bloom(x, y + 0.057, z, s, s, 0xfff6db)
    if (i % 3 === 0) sedge(x + s * 0.24, y, z + s * 0.22, s * 0.95, s * 0.88, 0xffe8a6)
  }
  for (let i = 0; i < 33; i++) {
    const a = (i * Math.PI * 2) / 33,
      r = 2.95 + rand() * 0.38
    garden(r * Math.sin(a), 0.48, r * Math.cos(a), 0.57 + rand() * 0.52, i, i % 5 === 0)
  }
  for (const side of [-1, 1]) {
    for (const z of [-37, -30, -23, 24, 31, 39, 46, 53]) {
      for (let i = 0; i < 7; i++)
        garden(side * (6.76 + rand() * 0.55), 0.02, z + i * 0.79 - 1.9, 0.71 + rand() * 0.66, i, i % 3 === 1)
    }
    for (const p of ['life', 'study', 'union', 'office', 'library'].map(placeFor)) {
      for (let i = 0; i < 6; i++) {
        if (p.id === 'union' && side > 0) continue
        const { x, z } = offset(
          p,
          side * (p.width / 2 - 2.04) + Math.cos(i) * 1.08,
          13.1 + Math.sin(i) * 0.98,
        )
        garden(x, 0.075, z, 1.12 + rand() * 0.36, i, i % 3 === 0)
      }
    }
    if (models.life)
      for (let i = 0; i < 16; i++) {
        const { x, z } = offset(placeFor('life'), side * (4.34 + i * 0.68), 8.45)
        garden(x, 5.93, z, 0.65 + rand() * 0.33, i, i % 4 === 1)
      }
  }
  for (const [x, z] of planters) {
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6
      garden(x + 1.89 * Math.sin(a), 0.23, z + 1.89 * Math.cos(a), 0.73 + rand() * 0.67, k, k % 3 === 1)
    }
  }
  if (borders) {
    const hydrangea = batch('Hydrangea', 18),
      grass = batch('FountainGrass', 23),
      herb = batch('Woodland', 15)
    // Roots stay inside the existing raised beds and off the public paths.
    function fringe(x, y, z, radius, count, flowers) {
      for (let i = 0; i < count; i++) {
        const a = ((i + rand() * 0.51) * Math.PI * 2) / count
        const u = Math.sin(a),
          v = Math.cos(a),
          s = 0.72 + 0.48 * rand()
        const r = radius - 0.14 * rand()
        herb(x + u * r, y, z + v * r, s, s * (1 + rand() * 0.35), 0xd7e8d4)
        if (i % 5 === 1 || i % 5 === 2)
          grass(x + u * (r - 0.12), y, z + v * (r - 0.12), s, s * 0.98, 0xffedcd)
        if (flowers && (i % 7 === 0 || i % 7 === 1)) {
          const scale = (y > 0.4 ? 0.76 : 0.91) + rand() * 0.32
          hydrangea(
            x + u * (r - 0.29),
            y,
            z + v * (r - 0.29),
            scale,
            scale * (1.1 + rand() * 0.21),
            i % 2 ? 0xffedd2 : 0xecffeb,
          )
        }
      }
    }
    fringe(0, 0.5, 0, 3.54, 33, true)
    for (const [x, z] of planters) fringe(x, 0.23, z, 2.29, 19, true)
    for (const side of [-1, 1]) {
      for (let j = 0; j < 19; j++) {
        const z = 21.2 + j * 2.02,
          x = side * (6.37 + 0.47 * rand())
        grass(x, 0, z, 0.92, 1.1 + rand() * 0.6, 0xf9edc1)
        if (j % 3 === 0) hydrangea(x + side * 0.31, 0.015, z + 0.44, 1.21, 1.39, 0xf9ffdd)
      }
    }
    for (let j = 0; j < 48; j++) {
      const a = j * 0.131,
        r = 16.2 - 0.74 * rand()
      grass(-34 + Math.sin(a) * r, -0.08, 34 + Math.cos(a) * r, 1.65, 1 + rand() * 0.91, 0xffe7bd)
    }
  }
  for (const group of batches) {
    const { source, mat, list } = group
    if (!list.length) continue
    const mesh = (group.mesh = art.keep(new T.InstancedMesh(source.geometry, mat, list.length)))
    mesh.receiveShadow = true
    mesh.castShadow = group.allowAir
    mesh.frustumCulled = false
    mesh.count = 0
    mesh.visible = group.allowAir
    if (group.allowAir) {
      mesh.onBeforeShadow = () => {
        mesh.count = list.length
      }
      mesh.onAfterShadow = () => {
        mesh.count = mesh.userData.visibleCount
      }
    }
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    world.add(mesh)
  }
  const frustum = new T.Frustum(),
    view = new T.Matrix4(),
    last = new T.Matrix4()
  let lastQuality, lastMode
  return (time, camera, aerial, quality) => {
    phase.value = time
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    if (lastQuality === quality && lastMode === aerial && last.equals(view)) return
    lastQuality = quality
    lastMode = aerial
    last.copy(view)
    frustum.setFromProjectionMatrix(view)
    const scale = quality === 'low' ? 0 : quality === 'balanced' ? 0.66 : quality === 'ultra' ? 1.31 : 1
    for (const { mesh, list, range, allowAir, fine } of batches) {
      if (!mesh) continue
      // Keep the shrubs at medium range. Only draw individual leaflets near
      // the viewer. A small overlap avoids flicker around the distance cutoff.
      const reach = range * (allowAir ? 1 : fine ? Math.min(1.04, scale * 0.82) : scale)
      if (!allowAir && (aerial || !reach)) {
        if (mesh.visible) {
          mesh.visible = false
          for (const item of list) item.visible = false
        }
        continue
      }
      let changed = false
      for (const item of list) {
        const visible =
          (allowAir ||
            item.bounds.center.distanceToSquared(camera.position) <
              (reach + (item.visible ? 0.68 : 0)) ** 2) &&
          frustum.intersectsSphere(item.bounds)
        changed ||= visible !== item.visible
        item.visible = visible
      }
      if (!changed) continue
      let n = 0,
        end = list.length
      for (const item of list) {
        if (!item.visible && !allowAir) continue
        const slot = item.visible ? n++ : --end
        mesh.setMatrixAt(slot, item.matrix)
        mesh.setColorAt(slot, item.tint)
      }
      mesh.count = n
      mesh.visible = allowAir || n > 0
      if (allowAir) mesh.userData.visibleCount = n
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }
}
