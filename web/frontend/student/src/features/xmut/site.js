import { basinMap } from './precipitation.js'
import { ridgeProfile } from './ridges.mjs'
import { usesRegionalFlagstone } from './surfaceRules.mjs'
import { groundField, dressSurface, accessCovers } from './groundMaterials.js'
import { buildPromenade, buildCourt } from './plaza.mjs'
import { buildTunnel, tunnelGround } from './tunnel.mjs'
import * as T from 'three'
import { TAU, elevation, polar, randomSequence } from './layout.mjs'
import {
  roads,
  bridges,
  overpass,
  bridgeHeight,
  rampHeight,
  segment,
  courts,
  pitches,
  survey,
  tracks,
  entrances,
  terrace,
  terraceEdges,
  deckEdges,
  inside,
  rails,
  stairGardens,
} from './grounds.mjs'
const railColor = 0x525a61

function paving() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')
  const rand = randomSequence(22)
  ctx.fillStyle = '#776f64'
  ctx.fillRect(0, 0, 1024, 1024)
  for (let j = 0; j < 8; j++)
    for (let i = -1; i < 4; i++) {
      const x = i * 256 + (j % 2) * 128,
        y = j * 128
      const c = Math.floor(214 + rand() * 19)
      ctx.fillStyle = '#f4f4ec'
      ctx.fillRect(x + 2, y + 2, 253, 125)
      ctx.fillStyle = 'rgb(' + c + ',' + (c - 3) + ',' + (c - 9) + ')'
      ctx.fillRect(x + 4, y + 4, 250, 122)
      ctx.fillStyle = 'rgba(110,99,86,.21)'
      ctx.fillRect(x + 252, y + 3, 2, 122)
      ctx.fillRect(x + 4, y + 123, 248, 2)
      for (let k = 0; k < 10; k++) {
        const u = x + rand() * 248,
          v = y + (k % 2 ? 123 : 2)
        ctx.fillRect(u, v, 1 + rand() * 7, 1 + rand() * 3)
      }
    }
  const grain = ctx.getImageData(0, 0, 1024, 1024)
  for (let i = 0; i < grain.data.length; i += 4) {
    const n = (rand() - 0.52) * 23 - (rand() > 0.97 ? 49 : 0)
    for (let j = i; j < i + 3; j++) grain.data[j] += n
  }
  ctx.putImageData(grain, 0, 0)
  const map = new T.CanvasTexture(canvas)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}

// Combine strips, coping, circular bands and lines by material.
function surfaces(group, maps, field, tile, basins) {
  const batches = new Map()
  function strip(map, color, scale, n, pair) {
    if (!batches.has(map)) batches.set(map, { v: [], uv: [], colors: [], idx: [] })
    const { v, uv, colors, idx } = batches.get(map)
    const c = new T.Color(color)
    let prev = pair(0),
      row = prev
    for (let i = 0; i <= n; i++) {
      const next = i === n ? row : pair((i + 1) / n)
      // Straight, flat spans need only their two end sections. Curves and
      // elevation transitions retain the original sample density.
      if (
        i &&
        i < n &&
        row.every((p, j) => p.every((val, k) => Math.abs(2 * val - prev[j][k] - next[j][k]) < 0.00001))
      ) {
        prev = row
        row = next
        continue
      }
      const k = v.length / 3
      for (const [x, z, y, irradiance = 1, u, v0] of row) {
        v.push(x, y, z)
        uv.push(u ?? x / scale, v0 ?? z / scale)
        colors.push(c.r * irradiance, c.g * irradiance, c.b * irradiance)
      }
      if (i) idx.push(k - 2, k - 1, k, k, k - 1, k + 1)
      prev = row
      row = next
    }
  }
  function finish() {
    for (const [key, { v, uv, colors, idx }] of batches) {
      const map = key === 'planks' ? maps.road : key
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      geo.setIndex(idx)
      geo.computeVertexNormals()
      // The side of a strip depends on the path direction.
      const material = new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide })
      if (key === 'planks') dressSurface(material, 'planks', field, maps.road)
      else if (map === maps.road) dressSurface(material, 'road', field, maps.road)
      else if (map === tile && tile) dressSurface(material, 'stone', field, maps.road)
      else if (map === maps.hill && !field) dressSurface(material, 'ridge')
      else if (field) dressSurface(material, map === maps.grass ? 'turf' : 'plain', field, maps.road)
      if (field) material.userData.basins = basins
      const mesh = new T.Mesh(geo, material)
      mesh.receiveShadow = true
      group.add(mesh)
    }
  }
  return { strip, finish }
}

export function instances(group, geo, mat, items, cast = true) {
  const mesh = new T.InstancedMesh(geo, mat, items.length)
  const obj = new T.Object3D()
  items.forEach(([x, y, z, w, h, d, a, color], i) => {
    obj.position.set(x, y, z)
    obj.rotation.y = a
    obj.scale.set(w, h, d)
    obj.updateMatrix()
    mesh.setMatrixAt(i, obj.matrix)
    if (color !== undefined) mesh.setColorAt(i, new T.Color(color))
  })
  mesh.receiveShadow = true
  mesh.castShadow = cast
  group.add(mesh)
  return mesh
}

// A cell owns a contiguous span of matrices. Copy only nearby spans when the
// walker changes cells. Avoid rebuilding thousands of transforms every frame.
export function nearby(group, geo, mat, items, distances, cast = false) {
  const cells = new Map()
  for (const item of items) {
    const x = Math.floor(item[0] / 32) * 32 + 16,
      z = Math.floor(item[2] / 32) * 32 + 16
    const id = x * 2048 + z
    if (!cells.has(id)) cells.set(id, { x, z, items: [] })
    cells.get(id).items.push(item)
  }
  const ordered = []
  for (const cell of cells.values()) {
    cell.start = ordered.length
    ordered.push(...cell.items)
    cell.end = ordered.length
  }
  const mesh = instances(group, geo, mat, ordered, cast)
  const transforms = mesh.instanceMatrix.array.slice()
  const colors = mesh.instanceColor?.array.slice()
  // Cache the source cell at each packed offset. An unchanged prefix or
  // suffix need not be copied or uploaded when a cell enters/leaves range.
  for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) attr?.setUsage(T.DynamicDrawUsage)
  return (person, level) => {
    const radius = distances[level] + 23
    let n = 0,
      first = Infinity,
      last = 0
    for (const cell of cells.values()) {
      if ((cell.x - person.x) ** 2 + (cell.z - person.z) ** 2 >= radius * radius) {
        cell.offset = -1
        continue
      }
      const { start, end } = cell
      const next = n + end - start
      if (cell.offset !== n) {
        mesh.instanceMatrix.array.set(transforms.subarray(start * 16, end * 16), n * 16)
        if (colors) mesh.instanceColor.array.set(colors.subarray(start * 3, end * 3), n * 3)
        cell.offset = n
        first = Math.min(first, n)
        last = next
      }
      n = next
    }
    const visible = n > 0
    if (first === Infinity && mesh.count === n && mesh.visible === visible) return
    mesh.count = n
    mesh.visible = visible
    mesh.boundingSphere = null
    if (first === Infinity) return
    for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
      if (!attr) continue
      // Three clears update ranges on upload. A culled mesh may still have
      // a pending range, so merge it before scheduling the next update.
      let start = first * attr.itemSize,
        end = last * attr.itemSize
      for (const r of attr.updateRanges) {
        start = Math.min(start, r.start)
        end = Math.max(end, r.start + r.count)
      }
      attr.clearUpdateRanges()
      attr.addUpdateRange(start, end - start)
      attr.needsUpdate = true
    }
  }
}

export function buildSite(group, distant, maps, layout) {
  const tile = paving(),
    field = groundField(layout, maps.contactBake, maps.lightmaps?.terrain),
    basins = basinMap(),
    boxes = []
  maps.basins = basins
  // The pavement owns both maps. Foot contacts only read the basin data.
  tile.addEventListener('dispose', () => {
    field.dispose()
    basins.dispose()
  })
  const { strip, finish } = surfaces(group, maps, field, tile, basins)
  function lane(x, z, w, d, a, y, map, color, scale = 5, climb = false) {
    strip(map, color, scale, climb ? Math.ceil(d) : 1, (t) =>
      [-1, 1].map((side) => {
        const u = x + Math.sin(a) * (t - 0.5) * d + Math.cos(a) * side * w * 0.5
        const v = z + Math.cos(a) * (t - 0.5) * d - Math.sin(a) * side * w * 0.5
        return [u, v, y + (climb ? elevation(u, v) : 0)]
      }),
    )
  }
  function ring(r1, r2, y, map, color, start = 0, length = TAU) {
    strip(map, color, 5, Math.max(2, Math.ceil(length * 32)), (t) =>
      [r1, r2].map((r) => [...polar(start + t * length, r), y]),
    )
  }
  // The pavilion hill and walkable ground use the same elevation function.
  const turf = new T.MeshLambertMaterial({ map: maps.grass, color: 0xb6c39b })
  turf.userData.basins = basins
  dressSurface(turf, 'lawn', field, maps.road)
  // Only tessellate the two areas with relief. Keep a single quad under the rest.
  for (const [w, d, n, m, z0, x0 = 0] of [
    ...tunnelGround,
    [284, 176, 150, 96, -168],
    [220, 168, 125, 94, 272],
  ]) {
    const geo = new T.PlaneGeometry(w, d, n, m).rotateX(-Math.PI / 2).translate(x0, 0, z0)
    const { position, uv } = geo.attributes
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        z = position.getZ(i)
      position.setY(i, n === 1 ? -0.025 : elevation(x, z) - 0.006)
      uv.setXY(i, x / 6, z / 6)
    }
    geo.computeVertexNormals()
    const grass = new T.Mesh(geo, turf)
    grass.receiveShadow = true
    group.add(grass)
  }
  const hills = surfaces(distant, maps)
  const segments = 448
  for (let j = 0; j < 3; j++) {
    const point = ridgeProfile(j, segments)
    for (let l = 0; l < 8; l++)
      hills.strip(maps.hill, [0x657b62, 0x607774, 0x637e89][j], 72, segments, (t) => [
        point(t, l),
        point(t, l + 1),
      ])
  }
  hills.finish()
  const beige = 0xeee5d6,
    white = 0xfffdf5
  lane(0, 444, 93, 90, 0, 0.047, tile, beige)
  for (const s of [-1, 1]) {
    for (const x of [7.7, 15.9, 21.1]) lane(s * x, 444, 0.34, 89, 0, 0.055, tile, 0xb6ac99)
    for (const z of [417, 434, 451, 468]) lane(s * 15, z, 30, 0.33, 0, 0.059, tile, 0xb7ad9f)
  }
  function polygon(ring, y, map, color, scale = 4) {
    const points = ring.map(([x, z]) => new T.Vector2(x, z))
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(points, [])) {
      strip(map, color, scale, 1, (t) => [t ? ring[c] : ring[a], ring[b]].map((p) => [...p, y]))
    }
  }
  for (const { x, z, w, d, a } of entrances) lane(x, z, w, d, a, 0.043, tile, beige)
  for (const { x, z, w, d, a } of layout.pads) {
    lane(x, z, w, d, a, 0.051, tile, 0xd5caba, 4.3, true)
    for (const side of [-1, 1]) {
      const dx = side * (w / 2 - 0.25)
      lane(x + dx * Math.cos(a), z - dx * Math.sin(a), 0.16, d, a, 0.057, tile, 0x948d7f, 4.3, true)
    }
  }
  for (const link of layout.links) {
    lane(...link.at(link.length * 0.5), 3.5, link.length, link.a, 0.048, tile, 0xe7dfcf, 4.3, true)
  }
  for (const outline of survey.paved) polygon(outline, 0.035, tile, beige)
  lane(-90, -488, 32, 15, 0.09, 0.049, tile, beige)
  lane(-105, -621, 86, 100, 0, 0.029, tile, 0xd4d0bb)
  // Narrower footpaths underlap the road. The centreline and the walk surface
  // are sampled together, including the winding approach to the pavilion.
  for (const [index, r] of roads.entries()) {
    const { width, segments, kind, sample, length } = r
    const main = kind === 'main' || kind === 'shade',
      walk = kind === 'footway' || kind === 'garden'
    const h = (walk ? 0.058 : main ? 0.103 : 0.082) + (index % 13) * 0.00071
    const edge = width / 2
    const zebra = layout.crossings.filter((c) => r.way === c.way)
    function band(from, to, y, map, color, start = 0, stop = length, lift = null) {
      for (const seg of segments) {
        const a = Math.max(start, seg.start),
          b = Math.min(stop, seg.start + seg.length)
        if (b - a < 0.0001) continue
        strip(map, color, 4.5, Math.ceil((b - a) / (lift?.step || 1.65)), (t) =>
          [from, to].map((off, j) => {
            const d = a + t * (b - a)
            const [x, z] = sample(d, off)
            return [x, z, elevation(x, z) + y + (lift ? lift.at(d, j) : 0)]
          }),
        )
      }
    }
    const lakeside = r.way === 1494357513
    const gardenWalk = [1494936756, 1494936747].includes(r.way)
    // Keep the regional finish from spilling onto long routes that only touch it.
    const flagstone = walk && usesRegionalFlagstone(r.path)
    band(
      -edge,
      edge,
      h,
      flagstone ? maps.stone : walk ? tile : maps.road,
      gardenWalk ? 0xdca488 : walk ? beige : 0xb2b7bf,
    )
    if (walk || kind === 'circle') continue
    const sideRoads = roads
      .filter((other) => other !== r)
      .flatMap((other) => other.segments.map((seg) => ({ seg, r: other.width / 2 })))
    for (const s of [-1, 1]) {
      // Drop the raised kerb to carriageway height at side roads and crosswalks.
      // Cache the profile shared by the pavement, upstand and granite coping.
      const profile = new Map()
      const rise = (d) => {
        if (profile.has(d)) return profile.get(d)
        const [x, z] = sample(d, s * (edge + 0.24))
        let t = Math.min(1, d / 3, (length - d) / 3)
        for (const c of zebra) t = Math.min(t, (Math.abs(d - c.d) - 2.28) / 1.45)
        for (const lane of sideRoads) {
          const along = lane.seg.along(x, z)
          if (along < -lane.r - 2 || along > lane.seg.length + lane.r + 2) continue
          const margin = Math.max(-along, along - lane.seg.length, Math.abs(lane.seg.across(x, z))) - lane.r
          t = Math.min(t, (margin - 0.3) / 1.8)
          if (t < 0) break
        }
        const value = Math.max(0, t) * 0.142
        profile.set(d, value)
        return value
      }
      const lift = { at: rise, step: 1.08 }
      const vertical = { at: (d, j) => (j ? rise(d) : 0), step: 1.08 }
      const extent = main ? 3.6 : 1.32
      const out = s * (edge + extent)
      band(
        s * (edge + 0.16),
        out,
        h - 0.036,
        tile,
        lakeside ? (s > 0 ? 0xf3d5a8 : 0xd65f4a) : main ? 0xb96b58 : 0xd2cbbd,
        0,
        length,
        lift,
      )
      band(out, out, h - 0.037, tile, 0x807a6d, 0, length, vertical)
      band(s * edge, s * edge, h - 0.03, tile, 0xa09c91, 0, length, vertical)
      band(s * edge, s * (edge + 0.21), h - 0.028, tile, 0xe1dccf, 0, length, lift)
      if (main) {
        band(s * (edge - 0.42), s * (edge - 0.3), h + 0.009, null, 0xece5d3)
        if ((lakeside && s < 0) || [1494357512, 1494357514, 1494357515, 1494357516].includes(r.way)) {
          for (const seg of segments) {
            strip(tile, 0x518f89, 4.5, Math.ceil(seg.length / 0.59), (t) => {
              const d = seg.start + seg.length * t
              return [edge + 1.99 + 0.47 * Math.sin(d * 0.56), edge + 3.58].map((off) => {
                const [x, z] = sample(d, s * off)
                return [x, z, elevation(x, z) + h - 0.023 + rise(d)]
              })
            })
          }
        } else if (!lakeside && kind !== 'shade')
          band(s * (edge + 2.37), s * (edge + 3.54), h - 0.032, tile, 0x73978a, 0, length, lift)
      }
    }
    if (!main) continue
    accessCovers(r, zebra, h, boxes, strip)
    for (let d = 5; d < length - 5; d += 7.2) {
      if (kind !== 'shade' && zebra.every((c) => d > c.d + 2.5 || d + 3.46 < c.d - (c.slow ? 7.1 : 2.5)))
        band(-0.074, 0.074, h + 0.008, null, 0xeae4d2, d, d + 3.46)
      const [x, z, a] = sample(d, (edge - 0.32) * (d % 28.8 < 14.4 ? -1 : 1))
      if (d % 14.4 < 7 && elevation(x, z) < 0.02 && zebra.every((c) => Math.abs(c.d - d) > 5)) {
        boxes.push([x, h + 0.013, z, 0.39, 0.013, 0.75, a, 0x323433])
        for (let j = -2; j <= 2; j++)
          boxes.push([
            x + 0.12 * j * Math.sin(a),
            h + 0.023,
            z + 0.12 * j * Math.cos(a),
            0.37,
            0.009,
            0.04,
            a,
            0x858787,
          ])
      }
    }
  }
  for (const [x, z, a, scale] of layout.pits) {
    const y = elevation(x, z)
    boxes.push(
      [x, y + 0.159, z, 1.62 * scale, 0.157, 1.65 * scale, a, 0xbab5a5],
      [x, y + 0.235, z, 1.43 * scale, 0.02, 1.46 * scale, a, 0x514538],
    )
  }
  for (const { x, z, a, w, slow } of layout.crossings) {
    const half = Math.floor((w - 1.2) / 1.82)
    for (let k = -half; k <= half; k++)
      lane(x + 0.91 * k * Math.cos(a), z - 0.91 * k * Math.sin(a), 0.47, 3.71, a, 0.141, null, 0xebe8da)
    if (!slow) continue
    for (let k = 0; k < 3; k++)
      lane(
        x - (5 + 0.63 * k) * Math.sin(a),
        z - (5 + 0.63 * k) * Math.cos(a),
        w - 0.34,
        0.29,
        a,
        0.142,
        null,
        0xe7b338,
      )
  }
  for (const { x, z, a } of layout.barriers) {
    const at = (l, y, w, h, d, c = 0xeceeea) =>
      boxes.push([x + Math.sin(a) * l, y, z + Math.cos(a) * l, w, h, d, a, c])
    at(-1.18, 0.19, 0.45, 0.15, 0.32, railColor)
    at(-1.18, 0.7, 0.084, 1.18, 0.084)
    for (const h of [0.37, 1.15]) at(0, h, 0.063, 0.062, 2.42)
    for (let j = -5; j <= 5; j++) at(j * 0.205, 0.76, 0.026, 0.79, 0.026)
  }
  ring(0, 32.8, 0.058, tile, 0xebe2d5)
  ring(32.8, 39.98, 0.071, maps.road, 0xb7b6ad)
  ring(39.98, 43.1, 0.076, tile, 0xe1d4c0)
  // Radial crosswalks meet the library, museum and two bridge approaches.
  for (const a of [-0.675, 0.866, 2.493, 3.04, 3.88, 4.27]) {
    for (let k = -4; k <= 4; k++) {
      const [x, z] = polar(a, 36.38 + k * 0.794)
      lane(x, z, 3.95, 0.39, a, 0.116, null, 0xeeeadd)
    }
  }
  for (const r of [32.9, 39.69]) ring(r, r + 0.125, 0.098, null, 0xe4ddcd)
  buildCourt(strip, tile, maps.grass)
  // Marble treads and risers use the exact same section as the collision surface.
  function flight([r, R, a, b], y, h) {
    const path = (t, rad) => polar(Math.PI - (a + (b - a) * t), rad)
    strip(tile, 0xe0d9cf, 3.16, 96, (t) => [r, R].map((d) => [...path(t, d), h]))
    for (const d of [r, R]) strip(null, 0xa9a194, 1, 96, (t) => [y, h].map((k) => [...path(t, d), k]))
    for (const k of [0, 1])
      strip(null, 0xa9a194, 1, 1, (t) => [y, h].map((v) => [...path(k, r + (R - r) * t), v]))
  }
  for (let j = 0; j < terrace.count; j++) {
    const step = terrace.rise / terrace.count
    flight(terraceEdges((j + 0.5) / terrace.count), 0.075 + j * step, 0.075 + (j + 1) * step)
  }
  // Slender paired steel rails at the ends of the main flight.
  for (const { x, z, w, d, a, y } of stairGardens) {
    boxes.push([x, y / 2, z, w, y, d, a, 0xc7bfad], [x, y + 0.043, z, w - 0.22, 0.08, d - 0.22, a, 0x526532])
  }
  for (const axis of rails) {
    for (let j = 0; j <= 4; j++) {
      const [x, z] = axis.at((axis.length * j) / 4)
      boxes.push([x, 0.57 + (terrace.rise * j) / 4, z, 0.068, 1.05, 0.068, axis.a, 0x858e89])
    }
    for (const h of [0.64, 1.09]) {
      strip(null, 0x778481, 1, 1, (t) =>
        [0, 0.069].map((d) => [...axis.at(t * axis.length), h + terrace.rise * t + d]),
      )
      strip(null, 0xd0d6cf, 1, 1, (t) =>
        [-0.034, 0.034].map((d) => [...axis.at(t * axis.length, d), h + terrace.rise * t + 0.069]),
      )
    }
  }
  lane(-8, -52, 22, 42, 0.062, 0.045, tile, beige)
  // Grid of pale pavers with grass joints in front of the pavilion.
  for (let i = -6; i <= 6; i++)
    for (let j = -5; j <= 6; j++) {
      const x = -55.93 + i * Math.cos(0.27) + j * Math.sin(0.27)
      const z = -168.96 + j * Math.cos(0.27) - i * Math.sin(0.27)
      lane(x, z, 0.95, 0.95, 0.27, 0.106, tile, 0xcfc7b4, 3, true)
    }
  ringAt(-159, 197.2, 26, 0.05, maps.stone)
  function ringAt(x, z, r, y, map) {
    strip(map, 0xd8d6cf, 5, 64, (t) =>
      [0, r].map((d) => [x + Math.sin(t * TAU) * d, z + Math.cos(t * TAU) * d, y]),
    )
  }
  // A narrow wet toe and a grass shoulder, with a stone retaining
  // wall only around the formal pool and the inner half of the circle.
  for (const shore of [survey.lake, survey.pool]) {
    const sides = shore.map((p, i) => {
      const seg = segment(p, shore[(i + 1) % shore.length])
      const side = inside(shore, ...seg.at(seg.length / 2, 0.1)) ? 1 : -1
      return [seg.c * side, -seg.s * side]
    })
    const vertices = shore.map(([x, z], i) => {
      const [a, b] = sides.at(i - 1),
        [c, d] = sides[i]
      const scale = 1 / Math.max(0.75, 1 + a * c + b * d)
      return [x, z, (a + c) * scale, (b + d) * scale]
    })
    for (let i = 0; i < shore.length; i++) {
      const seg = segment(shore[i], shore[(i + 1) % shore.length])
      const [x, z] = seg.at(seg.length / 2)
      if (shore === survey.pool || (i <= 5 && i >= 1)) {
        boxes.push(
          [x, 0.042, z, 0.4, 0.26, seg.length + 0.12, seg.a, 0x988778],
          [x, 0.177, z, 0.49, 0.062, seg.length + 0.13, seg.a, 0xc9bdab],
        )
        continue
      }
      const [p, q] = [vertices[i], vertices[(i + 1) % shore.length]]
      const section = (t) => p.map((v, j) => v + t * (q[j] - v))
      for (const [u, v, h1, h2, map, color] of [
        [-1.46, 0, -0.03, 0.167, maps.grass, 0xabbc80],
        [0, 0.44, 0.167, 0.037, maps.hill, 0xb49f78],
      ]) {
        strip(map, color, 2.4, Math.ceil(seg.length), (t) => {
          const [X, Z, nx, nz] = section(t)
          return [
            [u, h1],
            [v, h2],
          ].map(([d, h]) => [
            X + nx * d,
            Z + nz * d,
            h + (d === 0 ? 0.021 * Math.sin(X * 1.13 + Z * 1.46) : 0),
          ])
        })
      }
    }
  }
  let plank = 0
  buildPromenade((map, color, scale, n, pair) => {
    if (map !== tile || n !== 1) return strip(map, color, scale, n, pair)
    const phase = plank++
    strip('planks', color, scale, n, (t) =>
      pair(t).map(([x, z, y]) => [x, z, y, 1, z + 0.38 * phase, t + phase]),
    )
  }, tile)
  strip(tile, 0xe7e5e0, 4.2, 54, (t) => deckEdges(t).map((p) => [...p, 0.19]))
  for (const side of [0, 1]) {
    strip(null, 0xa9a996, 1, 54, (t) => [-0.05, 0.19].map((y) => [...deckEdges(t)[side], y]))
    strip(tile, 0xb4aea8, 4, 54, (t) =>
      [0, 0.26].map((d) => {
        const [x, z] = deckEdges(t)[side]
        return [x, z + (side ? -d : d), 0.199]
      }),
    )
  }
  for (const t of [0, 1]) strip(null, 0xbdbdb3, 1, 1, (i) => [0, 0.19].map((y) => [...deckEdges(t)[i], y]))
  for (const seg of bridges) {
    for (const d of [0, seg.length]) lane(...seg.at(d), 6.3, 5.4, seg.a, 0.103, maps.stone, 0xddd2c1, 2.8)
  }
  for (const bridge of [...bridges, overpass]) {
    const sky = bridge === overpass
    const height = (t) => (sky ? rampHeight(t * bridge.length) : bridgeHeight(t))
    const point = (t, u) => bridge.at(t * bridge.length, u)
    const n = sky ? 89 : 30
    if (sky) strip(tile, 0xc1d9d8, 4, n, (t) => [-2.65, 2.65].map((u) => [...point(t, u), height(t)]))
    else {
      const boards = Math.round(bridge.length / 0.27)
      for (let i = 0; i < boards; i++) {
        strip(
          'planks',
          [0xbd8c6d, 0xbc8765, 0xc88e6e, 0xb27e60][(i * 23 + Math.floor(i / 5)) % 4],
          7,
          1,
          (t) => {
            const v = (i + t * 0.976) / boards
            return [-2.57, 2.57].map((u) => [...point(v, u), height(v), 1, u + 0.29 * i, t + i])
          },
        )
      }
      strip(null, 0x523a2b, 1, n, (t) => [-2.55, 2.55].map((u) => [...point(t, u), height(t) - 0.017]))
      for (const side of [-1, 1]) {
        strip(null, 0xaa9882, 1, n, (t) =>
          [0.012, 0.38].map((h) => [...point(t, side * 2.54), height(t) - h]),
        )
        for (let i = 1; i <= 4; i++) {
          const [x, z] = point(i / 5, side * 1.92)
          boxes.push([x, 0.13, z, 0.49, 0.84, 0.66, bridge.a, 0x817566])
        }
      }
    }
    if (sky) {
      strip(null, 0x49a4ad, 1, n, (t) => [-2.68, 2.68].map((u) => [...point(t, u), height(t) + 3.47]))
      for (let i = 0; i <= 26; i++) {
        const z = -490 - (i * bridge.length) / 26
        const y = rampHeight(-490 - z) + 3.32
        boxes.push(
          [-90, y, z, 5.4, 0.22, 0.19, 0, 0x388496],
          [-90, y - 0.12, z, 1.26, 0.072, 0.28, 0, 0xe3eeea],
        )
      }
      for (const d of [24, 37, 54, 67])
        boxes.push([-90, rampHeight(d) * 0.5, -490 - d, 1.1, rampHeight(d), 1.1, 0, 0x87a6a3])
    }
    for (const s of [-1, 1]) {
      const count = Math.ceil(bridge.length / (sky ? 3.55 : 1.47))
      for (let i = 0; i <= count; i++) {
        const [x, z] = point(i / count, s * 2.48),
          y = height(i / count)
        boxes.push([
          x,
          y + (sky ? 1.7 : 0.46),
          z,
          0.19,
          sky ? 3.6 : 1.27,
          0.19,
          bridge.a,
          sky ? 0x2d8291 : 0xedece4,
        ])
      }
      for (const [h, w, c] of [
        [-0.27, 0.28, 0x998e80],
        [0.26, 0.075, 0xbdbab3],
        [0.61, 0.069, 0xb7b6ad],
        [0.99, 0.11, white],
      ]) {
        strip(null, c, 4, n, (t) => [0, 1].map((k) => [...point(t, s * 2.48), height(t) + h + k * w]))
        strip(null, c, 4, n, (t) =>
          [-1, 1].map((k) => [...point(t, s * 2.48 + k * w * 0.5), height(t) + h + w]),
        )
      }
    }
  }
  const fieldCanvas = document.createElement('canvas')
  fieldCanvas.width = fieldCanvas.height = 256
  const inkTurf = fieldCanvas.getContext('2d')
  const noise = randomSequence(284)
  const grain = inkTurf.createImageData(256, 256)
  for (let i = 0; i < grain.data.length; i += 4) {
    const value = 186 + noise() * 69
    grain.data.set([value, value, value, 255], i)
  }
  inkTurf.putImageData(grain, 0, 0)
  const fieldMap = new T.CanvasTexture(fieldCanvas)
  fieldMap.wrapS = fieldMap.wrapT = T.RepeatWrapping
  const fencing = [],
    hoops = []
  for (const x of [-119, -79]) {
    lane(x, -621, 9.4, 52, 0, 0.079, maps.grass, 0xbad481)
    for (const side of [-1, 1]) {
      boxes.push(
        [x + side * 4.7, 0.087, -621, 0.21, 0.17, 52, 0, 0xc1bba5],
        [x, 0.087, -621 + side * 26, 9.6, 0.17, 0.21, 0, 0xc1bba5],
      )
    }
  }
  // Campus sports department photos 05–08: the faded ten-lane oval is near
  // Zhixing. The striped turf, mint apron and jump runway face the new stand.
  for (const [trackIndex, { x: cx, z: cz, a: angle, goals }] of tracks.entries()) {
    function field(x, z, w, d, h, c) {
      lane(
        cx + x * Math.cos(angle) + z * Math.sin(angle),
        cz + z * Math.cos(angle) - x * Math.sin(angle),
        w,
        d,
        angle,
        h,
        c === white ? null : fieldMap,
        c,
        2.5,
      )
    }
    for (const frame of goals) {
      const place = (along, across, y, w, h, d, c = white) => {
        const [x, z] = frame.at(along, across)
        boxes.push([x, y, z, w, h, d, frame.a, c])
      }
      place(42.5, 0, 2.54, 7.44, 0.13, 0.13)
      place(44.3, 0, 2.25, 7.44, 0.09, 0.09)
      const [x, z] = frame.at(44.3)
      fencing.push([x, 1.15, z, 7.34, 2.22, 1, frame.a])
      for (const s of [-1, 1]) {
        place(42.5, s * 3.66, 1.29, 0.125, 2.54, 0.125)
        place(44.3, s * 3.66, 1.15, 0.088, 2.26, 0.088)
        place(43.4, s * 3.66, 0.12, 0.11, 0.12, 1.85)
        place(43.4, s * 3.66, 2.25, 0.09, 0.09, 1.85)
        const [u, v] = frame.at(43.4, s * 3.66)
        fencing.push([u, 1.15, v, 1.87, 2.22, 1, frame.a + Math.PI / 2])
      }
    }
    const modern = trackIndex === 1
    const lanes = modern ? 8 : 10
    const width = 1.22,
      radius = 33,
      half = 40.5
    const edge = radius + lanes * width
    const axis = goals[1]
    function arc(x, z, r1, r2, start, sweep, y, color = white, n = 32) {
      strip(color === white ? null : fieldMap, color, 2.5, n, (t) => {
        const a = start + t * sweep
        return [r1, r2].map((r) => [...axis.at(z + r * Math.cos(a), x + r * Math.sin(a)), y])
      })
    }
    // Fill both D zones and connect the grass continuously to the inside kerb.
    const turf = modern ? [0x849e54, 0x618745] : [0x728959, 0x6c8652]
    field(0, 0, radius * 2, half * 2, 0.032, turf[1])
    for (let i = 0; i < 12; i++) field(0, (i - 5.5) * 7.5, 56, 7.5, 0.045, turf[i % 2])
    for (const s of [-1, 1]) {
      const start = s === 1 ? -Math.PI / 2 : Math.PI / 2
      arc(0, s * half, 0, radius, start, Math.PI, 0.032, turf[1], 56)
      function band(from, to, h, color) {
        arc(0, s * half, from, to, start, Math.PI, h, color, 56)
        field((s * (from + to)) / 2, 0, to - from, 2 * half, h, color)
      }
      band(radius, edge + 0.16, 0.052, modern ? 0xb55144 : 0xad6259)
      band(edge + 0.16, edge + (modern ? 3.2 : 0.8), 0.052, modern ? 0x69b69f : 0x97504a)
      for (let i = 0; i <= lanes; i++) {
        const r = radius + i * width
        band(r, r + (i === 0 ? 0.13 : 0.064), 0.068, white)
      }
      field((s * (radius + edge)) / 2, -s * (half - 0.52), edge - radius, 0.115, 0.07, white)
      // Paint numerals as short strips in the existing line batch.
      const strokes = [
        [0, 0.43, 0.44, 0.09],
        [0.2, 0.22, 0.09, 0.41],
        [0.2, -0.22, 0.09, 0.41],
        [0, -0.43, 0.44, 0.09],
        [-0.2, -0.22, 0.09, 0.41],
        [-0.2, 0.22, 0.09, 0.41],
        [0, 0, 0.44, 0.09],
      ]
      const masks = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111]
      for (let i = 0; i < lanes; i++) {
        const digits = String(i + 1)
        for (let j = 0; j < digits.length; j++) {
          const dx =
            radius + (i + 0.5) * width + (j - (digits.length - 1) / 2) * 0.49 - (digits[j] === '1' ? 0.15 : 0)
          strokes.forEach(([x, z, w, d], k) => {
            if (masks[digits[j]] & (1 << k)) field(s * (dx + x), -s * (half - 1.47 + z), w, d, 0.072, white)
          })
        }
        for (const delta of [6, 16, 26])
          field(s * (radius + width * (i + 0.5)), -s * (half - delta), 0.37, 0.075, 0.069, white)
      }
      field(26 * s, 0, 0.12, 85, 0.064, white)
      field(0, 42.5 * s, 52, 0.12, 0.064, white)
      for (const [w, depth] of [
        [14.5, 12.5],
        [7.45, 4.5],
      ]) {
        field(0, (42.5 - depth) * s, 2 * w, 0.12, 0.064, white)
        for (const l of [-w, w]) field(l, (42.5 - depth / 2) * s, 0.12, depth, 0.064, white)
      }
      for (const side of [-1, 1])
        arc(26 * side, 42.5 * s, 0.88, 1, Math.atan2(-side, -s) - Math.PI / 4, Math.PI / 2, 0.065, white, 10)
      arc(0, 34 * s, 0, 0.17, 0, TAU, 0.065, white, 12)
      const penalty = Math.acos(4 / 7.5)
      arc(0, 34 * s, 7.5, 7.62, s === 1 ? Math.PI - penalty : -penalty, 2 * penalty, 0.066, white, 22)
    }
    field(0, 0, 52, 0.12, 0.064, white)
    arc(0, 0, 7.5, 7.62, 0, TAU, 0.066, white, 48)
    arc(0, 0, 0, 0.16, 0, TAU, 0.066, white, 12)
    if (modern) {
      const runway = -edge - 5.1
      field(runway, 0, 4, 82, 0.045, 0x69b69f)
      field(runway, -5, 1.32, 60, 0.052, 0x9a4038)
      for (const sign of [-1, 1]) field(runway + sign * 0.63, -5, 0.065, 60, 0.068, white)
      field(runway, 23, 1.22, 0.23, 0.067, white)
      field(runway, 29.5, 3, 9, 0.058, 0xdac599)
    }
  }

  const wireCanvas = document.createElement('canvas')
  wireCanvas.width = wireCanvas.height = 128
  const ink = wireCanvas.getContext('2d')
  ink.strokeStyle = '#386157'
  ink.lineWidth = 4
  ink.moveTo(0, 0)
  ink.lineTo(128, 128)
  ink.moveTo(128, 0)
  ink.lineTo(0, 128)
  ink.stroke()
  const weave = new T.CanvasTexture(wireCanvas)
  weave.wrapS = weave.wrapT = T.RepeatWrapping
  weave.colorSpace = T.SRGBColorSpace
  for (const { kind, outline, fence } of courts) {
    polygon(
      outline,
      0.044,
      fieldMap,
      kind === 'basketball' ? 0xb85e56 : kind === 'tennis' ? 0x518d78 : 0x5c8783,
    )
    for (const l of fence) {
      const n = Math.ceil(l.length / 3.9)
      for (let i = 0; i <= n; i++) {
        const [x, z] = l.at((i / n) * l.length)
        boxes.push([x, 2.19, z, 0.106, 4.34, 0.106, l.a, 0x235846])
      }
      const [x, z] = l.at(l.length / 2)
      for (const y of [0.46, 3.96]) boxes.push([x, y, z, 0.068, 0.064, l.length, l.a, 0x2a5747])
      fencing.push([x, 2.14, z, l.length, 4, 1, l.a + Math.PI / 2])
    }
    for (const { axis: court, w, d } of pitches(kind, outline)) {
      const ball = kind === 'basketball',
        soccer = kind === 'soccer',
        tennis = kind === 'tennis'
      const mark = (i, j, ww, dd, c = white, h = 0.068) =>
        lane(...court.at(j, i), ww, dd, court.a, h, c === white ? null : fieldMap, c, 2.5)
      const fixture = (i, j, y, ww, hh, dd, c) => {
        const [x, z] = court.at(j, i)
        boxes.push([x, y, z, ww, hh, dd, court.a, c])
      }
      const circle = (j, r) =>
        strip(null, white, 1, 32, (t) =>
          [r, r + 0.085].map((v) => [...court.at(j + Math.cos(t * TAU) * v, Math.sin(t * TAU) * v), 0.074]),
        )
      mark(0, 0, w * 2, d * 2, ball ? 0x35816d : soccer ? 0x5e934a : tennis ? 0x437fba : 0x41856c, 0.057)
      if (ball) {
        strip(fieldMap, 0xb85e56, 2.5, 32, (t) =>
          [0, 1.8].map((r) => [...court.at(Math.cos(t * TAU) * r, Math.sin(t * TAU) * r), 0.063]),
        )
      }
      mark(0, 0, w * 2, 0.095)
      if (ball || soccer) circle(0, ball ? 1.8 : 3)
      for (const s of [-1, 1]) {
        mark(s * w, 0, 0.103, 2 * d)
        mark(0, s * d, 2 * w, 0.092)
        if (ball) {
          mark(0, s * (d - 2.9), 4.9, 5.8, 0xb85e56, 0.063)
          mark(0, s * (d - 5.8), 4.9, 0.095)
          circle(s * (d - 5.8), 1.78)
          for (const k of [-1, 1]) mark(k * 2.45, s * (d - 2.9), 0.09, 5.8)
          const cutoff = Math.asin((w - 0.9) / 6.75)
          strip(null, white, 1, 38, (t) => {
            const a = (2 * t - 1) * cutoff
            return [6.7, 6.8].map((r) => [
              ...court.at(s * (d - 1.14 - Math.cos(a) * r), Math.sin(a) * r),
              0.076,
            ])
          })
          for (const k of [-1, 1]) mark(k * (w - 0.9), s * (d - 1.28), 0.1, 2.56)
          fixture(0, s * (d + 1.12), 1.77, 0.21, 3.38, 0.21, 0x31674c)
          for (const sign of [-1, 1]) {
            fixture(sign * 0.89, s * (d - 0.85), 3.37, 0.06, 1.15, 0.09, 0x285b4d)
            fixture(0, s * (d - 0.85), 3.37 + sign * 0.55, 1.84, 0.06, 0.09, 0x285b4d)
            fixture(sign * 0.3, s * (d - 0.85), 3.28, 0.05, 0.46, 0.09, white)
            fixture(0, s * (d - 0.85), 3.28 + sign * 0.22, 0.64, 0.05, 0.09, white)
          }
          fixture(0, s * d, 3.26, 0.22, 0.18, 2.32, 0x31674c)
          const [x, z] = court.at(s * (d - 1.14))
          hoops.push([x, 3.05, z, 1, 1, 1, 0])
        } else if (soccer) {
          fixture(0, s * d, 2.14, 3.22, 0.13, 0.12, white)
          for (const k of [-1, 1]) {
            fixture(k * 1.54, s * d, 1.1, 0.13, 2.11, 0.12, white)
            mark(k * 5, s * (d - 2.6), 0.09, 5.2)
          }
          mark(0, s * (d - 5.2), 10, 0.09)
        } else {
          const h = tennis ? 0.99 : 1.58
          fixture(s * w, 0, h * 0.5, 0.08, h, 0.08, white)
          mark(0, s * (tennis ? 6.4 : d * 0.55), w * (tennis ? 1.5 : 1.65), 0.09)
          mark(w * (tennis ? 0.75 : 0.83) * s, 0, 0.08, d * 2)
          if (s === 1) {
            mark(0, 0, 0.091, tennis ? 12.8 : 2 * d)
            fixture(0, 0, h, w * 2, 0.071, 0.073, white)
            fencing.push([court.x, h / 2 + 0.06, court.z, 2 * w, h - 0.06, 1, court.a])
          }
        }
      }
    }
  }
  instances(
    group,
    new T.TorusGeometry(0.236, 0.027, 5, 14).rotateX(Math.PI / 2),
    new T.MeshLambertMaterial({ color: 0xda5522 }),
    hoops,
  )
  const net = new T.MeshBasicMaterial({ map: weave, side: T.DoubleSide, alphaTest: 0.28 })
  net.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      '#include <uv_vertex>\n vMapUv*=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz))*6.0;',
    )
  }
  instances(group, new T.PlaneGeometry(), net, fencing, false)
  const lights = []
  buildTunnel({ strip, lane, boxes, tile, maps, lights })
  const lamps = nearby(
    group,
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({ color: 0xf1fbff }),
    lights,
    [42, 62, 94],
  )

  finish()
  for (const { x, z, w, d, a } of layout.beds) {
    boxes.push([x, 0.19, z, w, 0.39, d, a, 0xd2c8ac], [x, 0.42, z, w - 0.28, 0.17, d - 0.28, a, 0x4f682d])
  }
  const fittings = nearby(
    group,
    new T.BoxGeometry(),
    new T.MeshLambertMaterial(),
    boxes,
    [100, 158, 223],
    true,
  )
  return (person, level) => {
    lamps(person, level)
    fittings(person, level)
  }
}
