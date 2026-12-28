import * as T from 'three'
import { createGlazing } from './campus-glazing.js'

// Small local textures keep the surface detail independent of screen resolution.
export function createArt(invalidate) {
  let seed = 117,
    disposed = false,
    normalDetail = true
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const assets = new Set(),
    materials = new Map(),
    geometries = new Map()
  function keep(asset) {
    assets.add(asset)
    return asset
  }
  function texture(map) {
    map.colorSpace = T.SRGBColorSpace
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = 4
    return keep(map)
  }
  function image(path, aspect, onLoad) {
    return texture(
      new T.TextureLoader().load(path, (map) => {
        if (disposed) map.dispose()
        else {
          if (aspect) {
            const ratio = map.image.width / map.image.height
            map.repeat.set(Math.min(1, aspect / ratio), Math.min(1, ratio / aspect))
            map.offset.set((1 - map.repeat.x) / 2, (1 - map.repeat.y) / 2)
          }
          onLoad?.(map)
          invalidate(path)
        }
      }),
    )
  }
  function paint(w, h, draw) {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    draw(canvas.getContext('2d', { willReadFrequently: true }), w, h)
    return texture(new T.CanvasTexture(canvas))
  }
  function mat(color, options = {}, unlit = false) {
    const Type = unlit ? T.MeshBasicMaterial : T.MeshStandardMaterial
    return keep(
      new Type(
        unlit
          ? { color, ...options }
          : { color, roughness: 0.79, metalness: 0.0, envMapIntensity: 0.65, ...options },
      ),
    )
  }
  function material(m) {
    if (m.isMaterial) return m
    if (!materials.has(m)) materials.set(m, mat(m))
    return materials.get(m)
  }
  function surface(kind) {
    return paint(512, 512, (c, w, h) => {
      const brick = kind === 'brick',
        stone = kind === 'stone',
        wood = kind === 'wood',
        bark = kind === 'bark'
      c.fillStyle = brick ? '#d1a18a' : stone ? '#948d83' : wood ? '#9c623c' : bark ? '#877253' : '#809553'
      c.fillRect(0, 0, w, h)
      if (stone || brick) {
        const u = brick ? 64 : 128,
          v = brick ? 24 : 64
        for (let j = 0; j < h; j += v)
          for (let i = -u; i < w; i += u) {
            c.fillStyle = brick
              ? 'hsl(16,36%,' + (39 + random() * 13) + '%)'
              : 'hsl(35,16%,' + (72 + random() * 8) + '%)'
            const x = i + (brick && (j / v) % 2 ? u / 2 : 0)
            c.fillRect(x, j, u - 1.6, v - 1.6)
            c.fillStyle = '#ffffff55'
            c.fillRect(x, j, u - 2, 1)
          }
      } else {
        for (let i = 0; i < 6500; i++) {
          c.fillStyle = bark
            ? ['#c8bea9', '#584b38', '#a69d82', '#e2d5ac'][i % 4]
            : random() > 0.5
              ? '#fff9bf'
              : '#402f17'
          c.globalAlpha = bark ? 0.5 : wood ? 0.11 : 0.055
          c.beginPath()
          c.ellipse(
            random() * w,
            random() * h,
            wood ? 90 : bark ? random() * 16 : random() * 11,
            wood ? random() * 2 : random() * 23,
            wood ? 0 : random(),
            0,
            7,
          )
          c.fill()
        }
      }
      c.globalAlpha = 1
      // Large-scale uneven weathering and small grain are generated deterministically.
      for (let i = 0; i < 65; i++) {
        const x = random() * w,
          y = random() * h,
          r = 10 + random() * 95
        const gradient = c.createRadialGradient(x, y, 0, x, y, r)
        gradient.addColorStop(0, random() > 0.5 ? '#fff3d618' : '#3e2c2015')
        gradient.addColorStop(1, '#00000000')
        c.fillStyle = gradient
        c.fillRect(x - r, y - r, r * 2, r * 2)
      }
      const pixels = c.getImageData(0, 0, w, h)
      for (let i = 0; i < pixels.data.length; i += 4) {
        const n = (random() - 0.5) * (stone ? 20 : 32)
        // Sparse mineral flecks sit below the smooth aggregate. Keep the world seed intact.
        const fleck = stone ? (n > 9.1 ? 21 : n < -8.9 ? -33 : 0) : 0
        for (let k = 0; k < 3; k++) pixels.data[i + k] += n + fleck
      }
      c.putImageData(pixels, 0, 0)
    })
  }
  const maps = Object.fromEntries(['grass', 'stone', 'brick', 'wood', 'bark'].map((k) => [k, surface(k)]))
  const bumps = new Map()
  // Derive a small repeatable tangent normal and roughness from each original procedural surface.
  function surfaceDetails(name) {
    if (bumps.has(name)) return bumps.get(name)
    const canvas = maps[name].image
    const w = canvas.width,
      h = canvas.height
    const pixels = canvas.getContext('2d').getImageData(0, 0, w, h).data
    const normal = new Uint8Array(w * h * 4),
      rough = new Uint8Array(w * h * 4)
    // Compute the luminance once. Wrap neighbouring samples at tile seams and
    // write into the final buffers directly to avoid per-texel array allocations.
    const heights = new Float32Array(w * h)
    for (let i = 0, j = 0; j < heights.length; i += 4, j++)
      heights[j] = (0.25 * pixels[i] + 0.55 * pixels[i + 1] + 0.2 * pixels[i + 2]) / 255
    const amount = { stone: 2.1, brick: 2.5, wood: 1.15, bark: 2.8, grass: 1.4 }[name] || 1
    const base = name === 'wood' ? 164 : name === 'stone' ? 199 : 216
    for (let y = 0; y < h; y++) {
      const previous = (y === 0 ? h - 1 : y - 1) * w
      const next = (y === h - 1 ? 0 : y + 1) * w
      for (let x = 0; x < w; x++) {
        const j = y * w + x,
          i = j * 4
        const dx = (heights[x === 0 ? j + w - 1 : j - 1] - heights[x === w - 1 ? j - w + 1 : j + 1]) * amount
        const dy = (heights[previous + x] - heights[next + x]) * amount
        const inv = 127.5 / Math.sqrt(dx * dx + dy * dy + 1)
        normal[i] = dx * inv + 127.5
        normal[i + 1] = dy * inv + 127.5
        normal[i + 2] = inv + 127.5
        rough[i] = rough[i + 1] = rough[i + 2] = base - heights[j] * 35
        normal[i + 3] = rough[i + 3] = 255
      }
    }
    function make(data) {
      const t = keep(new T.DataTexture(data, w, h))
      t.colorSpace = T.NoColorSpace
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.magFilter = T.LinearFilter
      t.minFilter = T.LinearMipmapLinearFilter
      t.generateMipmaps = true
      t.flipY = true
      t.anisotropy = 4
      t.needsUpdate = true
      return t
    }
    const result = { normal: make(normal), rough: make(rough) }
    bumps.set(name, result)
    return result
  }
  const detailedMaterials = []
  maps.library = image('/images/campus3d/library.webp')
  maps.leaves = image('/images/campus3d/leaves.webp')
  maps.leaves.anisotropy = 1
  const glass = createGlazing({ image, keep })
  const textures = new Map()
  function tiled(name, u = 1, v = 1, color = 0xffffff, unlit = false) {
    const key = [name, u, v, color, unlit].join('/')
    if (!textures.has(key)) {
      const map =
        name === 'library'
          ? u === 1
            ? image('/images/campus3d/library.webp')
            : maps.library
          : keep(maps[name].clone())
      map.repeat.set(u, v)
      const surfaceMaterial = mat(color, { map }, unlit)
      if (!unlit && ['grass', 'brick', 'stone', 'wood', 'bark'].includes(name)) {
        const detail = surfaceDetails(name)
        const normal = keep(detail.normal.clone()),
          rough = keep(detail.rough.clone())
        normal.repeat.set(u, v)
        rough.repeat.set(u, v)
        surfaceMaterial.normalMap = normalDetail ? normal : null
        surfaceMaterial.roughnessMap = normalDetail ? rough : null
        surfaceMaterial.roughness = 1
        surfaceMaterial.normalScale.set(name === 'stone' ? 0.7 : 0.85, name === 'stone' ? 0.7 : 0.85)
        detailedMaterials.push({ material: surfaceMaterial, normal, rough })
      }
      textures.set(key, surfaceMaterial)
    }
    return textures.get(key)
  }
  function label(text, bg = '#21333b', ink = '#fff8e5', aspect = 5.333) {
    return mat(
      0xffffff,
      {
        map: paint(Math.min(1280, Math.round(144 * aspect)), 144, (c, w, h) => {
          c.fillStyle = bg
          c.fillRect(0, 0, w, h)
          c.fillStyle = ink
          c.font = '600 76px "PingFang SC",sans-serif'
          c.textAlign = 'center'
          c.textBaseline = 'middle'
          c.fillText(text, w / 2, h / 2 + 3, w - 60)
        }),
      },
      true,
    )
  }
  // Each batch shares one geometry and material, including the hundreds of facade fins.
  function batch(parent, combineSolids = false) {
    const groups = new Map(),
      transform = new T.Object3D(),
      base = new T.Object3D()
    function put(key, make, m, x, y, z, w, h, d, rotation, cast = true, tint) {
      if (!geometries.has(key)) geometries.set(key, keep(make()))
      // Solid colours with identical PBR properties can share one instanced
      // draw. Texture-bearing or custom materials retain their own shader.
      if (combineSolids && typeof m === 'number') {
        tint = new T.Color(m)
        m = 0xffffff
      }
      const geo = geometries.get(key),
        materialRef = material(m)
      const id = [geo.id, materialRef.id, cast].join('/')
      if (!groups.has(id)) groups.set(id, { geo, materialRef, cast, items: [] })
      base.position.set(x, y, z)
      base.scale.set(w, h, d)
      if (rotation?.isQuaternion) base.quaternion.copy(rotation)
      else base.rotation.set(0, rotation || 0, 0)
      base.updateMatrix()
      transform.updateMatrix()
      groups
        .get(id)
        .items.push({ matrix: new T.Matrix4().multiplyMatrices(transform.matrix, base.matrix), tint })
    }
    function box(m, x, y, z, w, h, d, rot = 0, cast = true) {
      put('box', () => new T.BoxGeometry(), m, x, y, z, w, h, d, rot, cast)
    }
    function cylinder(m, x, y, z, r, h, n = 24, cast = true) {
      put('c' + n, () => new T.CylinderGeometry(1, 1, 1, n), m, x, y, z, r, h, r, 0, cast)
    }
    function beam(m, a, b, r, taper = false) {
      const u = new T.Vector3(...a),
        v = new T.Vector3(...b),
        mid = u.clone().lerp(v, 0.5),
        len = u.distanceTo(v)
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.sub(u).normalize())
      put(
        'beam' + taper,
        () => new T.CylinderGeometry(taper ? 0.62 : 1, 1, 1, 8),
        m,
        mid.x,
        mid.y,
        mid.z,
        r,
        len,
        r,
        q,
      )
    }
    function flush() {
      const meshes = []
      for (const { geo, materialRef, cast, items } of groups.values()) {
        const obj = keep(new T.InstancedMesh(geo, materialRef, items.length))
        items.forEach(({ matrix, tint }, i) => {
          obj.setMatrixAt(i, matrix)
          if (tint) obj.setColorAt(i, tint)
        })
        obj.matrixAutoUpdate = false
        obj.castShadow = cast
        obj.receiveShadow = true
        parent.add(obj)
        meshes.push(obj)
      }
      groups.clear()
      return meshes
    }
    return { put, box, cylinder, beam, flush, transform }
  }
  function mesh(parent, geo, m, x, y, z) {
    const obj = new T.Mesh(keep(geo), material(m))
    obj.position.set(x, y, z)
    obj.receiveShadow = true
    parent.add(obj)
    return obj
  }
  function setQuality(profile) {
    normalDetail = profile.normals
    for (const item of detailedMaterials) {
      for (const map of [item.normal, item.rough]) {
        map.center.copy(item.material.map.center)
        map.rotation = item.material.map.rotation
      }
      if (Boolean(item.material.normalMap) === profile.normals) continue
      item.material.normalMap = profile.normals ? item.normal : null
      item.material.roughnessMap = profile.normals ? item.rough : null
      item.material.needsUpdate = true
    }
  }
  function destroy() {
    disposed = true
    for (const item of assets) item.dispose()
    assets.clear()
  }
  return { random, keep, mat, maps, glass, tiled, label, image, paint, batch, mesh, setQuality, destroy }
}
