import { administrationWall, hillGarden, shoreGrass } from './gardenAreas.mjs'
import { floweringSites } from './planting.mjs'
import { tunnelArea, tunnelBlocked, reserveTunnel, viaducts, tunnel, tunnelHeight } from './tunnel.mjs'
import {
  survey,
  randomSequence,
  onDeck,
  onPromenade,
  terraceHeight,
  rails,
  stairGardens,
  inside,
  edgeDistance,
  TAU,
  elevation,
  bridges,
  overpass,
  polar,
  inLake,
  roads,
  residenceBounds,
  residencePaths,
  tracks,
  courts,
  pitches,
  entrances,
  crossingStations,
  approaches,
  segment,
  walkHeight,
} from './grounds.mjs'
export { randomSequence, clamp, TAU, elevation, polar, walkHeight, inLake } from './grounds.mjs'
export function spawn(portrait = false) {
  return { x: 0, z: portrait ? 480 : 461, yaw: 0, pitch: portrait ? 0.095 : 0.136 }
}
export function areaName({ x, z }) {
  const zone = tunnelArea(x, z)
  if (zone) return zone
  if (onDeck(x, z)) return '三鉴湖观景台'
  if (z > 32 && z < 83) {
    for (const [i, b] of bridges.entries()) {
      const d = b.along(x, z)
      if (d >= 0 && d <= b.length && Math.abs(b.across(x, z)) < 2.65) return i ? '东鉴桥' : '西鉴桥'
    }
  }
  if (z > 408 && Math.abs(x) < 62) return '西南大门'
  if (z < -574) return '三期生活区'
  if (z < -518 && x < -103 && inside(residenceBounds, x, z)) return '集美苑接驳步道'
  if (z <= -490 && Math.abs(x + 90) < 20) return '东北门天桥'
  if (z < -450 && Math.abs(x + 86) < 26) return '东北门'
  const pavilionDistance = Math.hypot(x + 56, z + 169)
  if (pavilionDistance < 12) return '蜂巢亭'
  if (pavilionDistance < 53) return '蜂巢花苑'
  if (x > 231 && x < 312 && z < -280 && z >= -346) return '学生公寓六期'
  if (Math.hypot(x + 159, z - 197) < 38) return '精工园圆楼'
  if (Math.hypot(x, z) < 46 || (x >= -23 && x < 127 && z <= 0 && z > -127)) return '图文信息中心'
  if (x > 100 && z > 103 && z < 296) return '明理园'
  if (x > -97 && x < 126 && z > 14 && z < 139) return '三鉴湖'
  if (z >= 139 && z < 425 && x > -46 && x < 53) return '校园大道'
  if (x > 163 && z > -50 && z < 79) return '综合楼'
  if (x > 211 && x < 360 && z < -348) return '综合体育馆'
  if ((x > 218 && z < -278) || (x > 282 && z < -215)) return '新宿舍区'
  if (courts.some((c) => inside(c.outline, x, z))) return '球场区'
  if (Math.hypot(x - 159, z + 315) < 67) return '体育馆'
  if (tracks.some((t) => Math.hypot(x - t.x, z - t.z) < 96)) return '田径场'
  if (x >= 0 && z < -90) return z < -260 ? '球场区' : '蜂巢山'
  if (z < -280 || (x < -190 && z < -76)) return '学生生活区'
  if (x < -174 && z > -68 && z < 39) return '艺术会堂'
  if (x < -18 && x > -120 && z > -80 && z <= 12) return '行政楼'
  if (x < -85 && z < -103) return '明理园北区'
  if (x < -115 && z <= -60) return '林荫大道'
  if (x < -40 && z > 28) return '实验教学区'
  return x > 40 ? '教学区' : '校园大道'
}

// Index oriented boxes and exact footprints in the same 16 m cells. The query
// uses the swept player's clearance, so thin kerbs and diagonal walls stay solid.
function index() {
  const cells = new Map()
  const id = (x, z) => Math.floor(x / 16) * 1024 + Math.floor(z / 16)
  function insert(x, z, w, d, test) {
    for (let u = Math.floor((x - w - 5) / 16); u <= Math.floor((x + w + 5) / 16); u++)
      for (let v = Math.floor((z - d - 5) / 16); v <= Math.floor((z + d + 5) / 16); v++) {
        const key = u * 1024 + v
        if (!cells.has(key)) cells.set(key, [])
        cells.get(key).push(test)
      }
  }
  function add(x, z, w, d, a = 0, owner) {
    const c = Math.cos(a),
      s = Math.sin(a)
    insert(
      x,
      z,
      (Math.abs(c * w) + Math.abs(s * d)) / 2,
      (Math.abs(s * w) + Math.abs(c * d)) / 2,
      (u, v, r, skip) =>
        (skip === undefined || owner !== skip) &&
        Math.abs((u - x) * c - (v - z) * s) < w / 2 + r &&
        Math.abs((u - x) * s + (v - z) * c) < d / 2 + r,
    )
  }
  function poly({ outline, holes = [] }, passages = []) {
    const xs = outline.map((p) => p[0]),
      zs = outline.map((p) => p[1])
    const x = Math.min(...xs),
      z = Math.min(...zs),
      w = Math.max(...xs) - x,
      d = Math.max(...zs) - z
    insert(
      x + w / 2,
      z + d / 2,
      w / 2,
      d / 2,
      (u, v, r) =>
        !passages.some(
          ([, cx, cz, a, w, d]) =>
            Math.abs((u - cx) * Math.cos(a) - (v - cz) * Math.sin(a)) < w / 2 - r - 0.09 &&
            Math.abs((u - cx) * Math.sin(a) + (v - cz) * Math.cos(a)) < d / 2 + 0.75,
        ) &&
        (inside(outline, u, v) || edgeDistance(outline, u, v) < r) &&
        !holes.some((h) => inside(h, u, v) && edgeDistance(h, u, v) > r),
    )
  }
  function hit(x, z, r = 0.34, skip) {
    const list = cells.get(id(x, z))
    if (list) for (const test of list) if (test(x, z, r, skip)) return true
    return false
  }
  function line(seg, width, owner) {
    add(...seg.at(seg.length / 2), width, seg.length, seg.a, owner)
  }
  return { add, poly, hit, line }
}

function boundary(x, z) {
  if (z > 425 && Math.abs(x) < 55 && z < 488) return true
  if (z < -481 && Math.abs(x + 90) < 2.6 && z >= -580) return true
  if (z <= -519 && x < -33 && inside(residenceBounds, x, z)) return true
  return inside(survey.bounds, x, z)
}
export function createLayout(manifest) {
  const grid = index(),
    treeStops = index(),
    roadLanes = index(),
    hardscape = index(),
    random = randomSequence(601)
  reserveTunnel(hardscape)
  // The new approach runs under the viaduct. Above the tunnel its piers
  // are separated vertically, and tunnelBlocked takes precedence.
  for (const { angle, supports } of viaducts) {
    for (const [x, z] of supports) grid.add(x, z, 2, 1.8, angle)
  }
  for (const axis of rails) grid.line(axis, 0.09)
  for (const { x, z, w, d, a } of stairGardens) grid.add(x, z, w, d, a)
  hardscape.add(-79, 76, 31, 24)
  const { pads, links } = approaches(manifest)
  const placements = [...manifest.places],
    trees = [],
    beds = [],
    bushes = [],
    barriers = [],
    crossings = [],
    pits = []
  for (const site of survey.sites) {
    if (!['Rotunda', 'Stand'].includes(site.kit))
      grid.poly(
        site,
        manifest.passages.filter((p) => p[0] === site.kit),
      )
    else hardscape.poly({ outline: site.outline })
  }
  for (const [key, x, z, a] of manifest.places) {
    for (const [u, v, w, d, b] of manifest.solids[key]) {
      grid.add(x + u * Math.cos(a) + v * Math.sin(a), z + v * Math.cos(a) - u * Math.sin(a), w, d, a + b)
    }
  }
  for (const r of roads) for (const seg of r.segments) hardscape.line(seg, r.width, r)
  // Keep mapped road lanes clear of the extra palm viewing margin.
  for (const r of roads) for (const seg of r.segments) roadLanes.line(seg, r.kind === 'shade' ? 3.7 : 0, r)
  for (const b of [...bridges, overpass]) hardscape.line(b, 5.6)
  for (const c of courts) {
    hardscape.poly(c)
    for (const l of c.fence) grid.line(l, 0.12)
    for (const { axis, w, d } of pitches(c.kind, c.outline)) {
      if (c.kind === 'basketball') for (const s of [-1, 1]) grid.add(...axis.at(s * (d + 1.12)), 0.23, 0.23)
      else if (c.kind === 'soccer')
        for (const s of [-1, 1]) for (const k of [-1, 1]) grid.add(...axis.at(s * d, k * 1.54), 0.14, 0.14)
      else grid.add(axis.x, axis.z, 2 * w, 0.09, axis.a)
    }
  }
  for (const t of tracks) hardscape.add(t.x, t.z, 101, 189, t.a)
  for (const outline of survey.paved) hardscape.poly({ outline })
  for (const link of links) hardscape.line(link, 3.5)
  for (const entry of [...entrances, ...pads]) hardscape.add(entry.x, entry.z, entry.w, entry.d, entry.a)
  hardscape.add(0, 445, 96, 86)
  hardscape.add(8.4, 263, 5, 257)
  hardscape.add(-90, -586, 8, 27)
  function available(x, z, r, owner) {
    return (
      boundary(x, z) &&
      !terraceHeight(x, z) &&
      !onPromenade(x, z, -r) &&
      !grid.hit(x, z, r) &&
      !hardscape.hit(x, z, r, owner) &&
      !inLake(x, z, r)
    )
  }
  function tree(x, z, scale, banyan = false, outer = false, street = false) {
    const y = elevation(x, z)
    trees.push({ x, z, y, scale, banyan, street, a: random() * TAU, tint: random(), outer })
    if (banyan && !outer) placements.push(['Banyan', x, z, trees.at(-1).a, scale, street])
    if (!outer) {
      grid.add(x, z, banyan ? 0.84 : 0.49, banyan ? 0.84 : 0.49)
      // Preserve planting layout while keeping the camera a little clear of scaled trunks.
      const width = Math.max(1, scale) * (banyan ? 0.84 : 0.49) + 1.5
      treeStops.add(x, z, width, width)
    }
  }
  function plant(key, x, z, a = 0, s = 1) {
    placements.push([key, x, z, a, s])
    grid.add(x, z, 0.48, 0.48)
    // Palm stems also need viewing clearance, independent of planting spacing.
    if (key === 'Palm') {
      const width = Math.max(1, s) * 0.7 + 1.0
      if (!roadLanes.hit(x, z, (width * Math.SQRT2) / 2 + 0.34)) treeStops.add(x, z, width, width)
    }
  }
  function bed(x, z, w, d, a = 0) {
    grid.add(x, z, w, d, a)
    beds.push({ x, z, w, d, a })
  }
  function shrub(x, z, size) {
    bushes.push([
      x,
      elevation(x, z) + 0.36 * size,
      z,
      size * (1 + random() * 0.46),
      size * (0.74 + random() * 0.5),
      size,
      random() * TAU,
      random(),
    ])
  }
  // The planters and the flowers share the same gate-local coordinates.
  const [, gx, gz, ga] = manifest.places.find(([key]) => key === 'Gate')
  const urns = []
  function urn(dx, dz) {
    const x = gx + Math.cos(ga) * dx + Math.sin(ga) * dz
    const z = gz - Math.sin(ga) * dx + Math.cos(ga) * dz
    urns.push([x, z])
    plant('Urn', x, z, ga)
    grid.add(x, z, 0.76, 0.76)
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) urn(side * (9.94 + 0.85 * i), 4.35)
    for (let i = 0; i < 7; i++) {
      // The two half rings are centred on the approach, leaving a walkable seam.
      const angle = 0.28 + i * 0.429
      urn(0.53 + side * (0.33 + 3.65 * Math.sin(angle)), 12.15 + 3.04 * Math.cos(angle))
      if (i % 2 === 0) {
        const inner = 0.32 + i * 0.417
        urn(0.53 + side * (0.38 + 2.27 * Math.sin(inner)), 12.15 + 1.91 * Math.cos(inner))
      }
    }
  }
  // Low lawn islands around the rotunda. Preserve the sightline to the skylight.
  bed(0, 403.08, 11.8, 1.21)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) bed(s * (13 + i * 3.7), 402 - i * 1.5, 3.4, 1.5, s * 0.32)
    for (let i = 0; i < 7; i++) tree(s * (39 + random() * 8), 419 + i * 9, 0.9 + random() * 0.39)
    for (let i = 0; i < 4; i++)
      plant('Palm', s * (19 + i * 4.32), 399 - i * 0.5, random() * TAU, 1.1 + random() * 0.32)
    // Two fan-shaped islands, with double rows and a radial opening in each.
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const angle = s * (Math.PI / 2 + sign * (0.11 + 0.177 * j))
        const [x, z] = polar(angle, 30.4)
        if (available(x, z, 1.12)) plant('Palm', x, z, 2.127 * j + s, 0.91 + 0.097 * Math.sin(7 * angle))
        if (j === 3) continue
        const [u, v] = polar(angle + s * sign * 0.046, 26.17)
        if (available(u, v, 1.12)) plant('Palm', u, v, 1.973 * j + sign, 0.78 + 0.062 * Math.cos(6 * angle))
      }
    }
    for (const angle of [0.228, 0.462, 0.69]) {
      const [x, z] = polar(s * angle, 29.25)
      if (available(x, z, 1.05)) {
        bed(x, z, 1.53, 1.53, s * angle)
        shrub(x, z, 1.72)
      }
    }
  }
  // A narrow service entrance and paired kerb-side bicycle parking, clear of crossings.
  for (const [x, z, a, n] of [
    [105, 103, -0.68, 18],
    [145, 213, -0.81, 15],
    [-111, -227, 0.76, 14],
    [228, -351, -0.13, 19],
    [186, 42, 0.12, 12],
    [-211, -362, 0.8, 12],
  ]) {
    for (let i = 0; i < n; i++) {
      const u = x + Math.cos(a) * i * 0.81,
        v = z - Math.sin(a) * i * 0.81
      if (available(u, v, 0.56)) placements.push(['Bike', u, v, a + 1.41 + random() * 0.17])
    }
  }
  for (const [key, x, z, a] of placements) if (key === 'Bike') grid.add(x, z, 1.78, 0.44, a)
  const roadClear = (r, x, z, d) => !hardscape.hit(x, z, d, r)
  for (const r of roads) {
    const main = r.kind === 'main',
      shade = r.kind === 'shade'
    if (!main && !shade && r.kind !== 'split') continue
    if (r.way === undefined) continue
    for (const d of crossingStations(r)) {
      const [x, z, a] = r.sample(d)
      if (d > 8 && d < r.length - 4 && elevation(x, z) === 0 && !grid.hit(x, z, 2) && !inLake(x, z, 3))
        crossings.push({ x, z, a, w: r.width, way: r.way, d, slow: shade || (main && d % 3 !== 0) })
    }
    if (shade)
      for (let d = 2; d < r.length - 3; d += 2.4) {
        const [x, z, a] = r.sample(d)
        if (
          (z < -474 && Math.abs(x + 90) < 14) ||
          !roadClear(r, x, z, 3.3) ||
          crossings.some((c) => Math.hypot(c.x - x, c.z - z) < 5)
        )
          continue
        barriers.push({ x, z, a })
        grid.add(x, z, 0.16, 2.39, a)
      }
    for (const side of [-1, 1]) {
      for (let i = 0, d = 6; d < r.length - 3; d += shade ? 8.5 : 10.7, i++) {
        const [x, z, a] = r.sample(d, side * (r.width * 0.5 + 1.68))
        if (
          !available(x, z, 1.23, r) ||
          Math.hypot(x, z) < 43 ||
          crossings.some((c) => c.way === r.way && Math.abs(c.d - d) < 3.1)
        )
          continue
        if (
          (main && r.way === 1494357513 && ((d > 183 && side === 1) || (side === -1 && d < 330))) ||
          r.kind === 'split'
        )
          plant('Palm', x, z, random() * TAU, 1.1 + random() * 0.42)
        else tree(x, z, (shade ? 1.35 : 1.01) + random() * 0.38, shade || i % 4 === 0, false, true)
        pits.push([x, z, a, shade ? 1.16 : 1])
        if (i % 3 === 1 && !crossings.some((c) => c.way === r.way && Math.abs(c.d - d - 4) < 3.1)) {
          const [u, v] = r.sample(d + 4, side * (r.width / 2 + 0.64))
          if (available(u, v, 0.61, r)) plant('Streetlight', u, v, a - (side * Math.PI) / 2)
        }
      }
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      const x = s * (11.9 + random() * 5),
        z = 154 + 22 * i
      if (available(x, z, 1.1)) plant('Lamp', x, z)
    }
  }
  for (let i = 0; i < 400; i++) {
    const x = random() * 60 - 24,
      z = 148 + random() * 246
    if (Math.abs(x) < 5.2 && z > 334) continue
    if (available(x, z, 3.2)) tree(x, z, 0.66 + random() * 0.62, i % 7 === 0)
  }
  // Low continuous edging with gaps at driveways and at bridge landings.
  for (const r of roads.filter((r) => r.kind === 'main' || r.kind === 'shade')) {
    for (let d = 3; d < r.length - 3; d += 1.04) {
      const [x, z] = r.sample(d, r.width / 2 + 4.65)
      if ((Math.abs(x - 7) < 14 && z < 145) || !available(x, z, 1.5)) continue
      if (Math.sin(d * 0.12) > 0.08) shrub(x, z, 0.98 + random() * 0.28)
    }
  }
  for (let i = 0; i < 145; i++) {
    const x = -17 + random() * 44,
      z = 155 + random() * 241
    if (available(x, z, 2))
      for (let k = 0; k < 4; k++) shrub(x + k * 0.7, z + random() * 0.72, 0.8 + random() * 0.45)
  }
  for (let i = 0; i < 160; i++) {
    const a = random() * TAU,
      r = 41 + random() * 18
    const [x, z] = polar(a, r)
    if (z > 13 && available(x, z, 2)) shrub(x, z, 1.16 + random() * 0.54)
  }
  // The upper bank has a continuous low hedge broken by the two landings.
  for (let j = -29; j <= 29; j++) {
    const [x, z] = polar(j * 0.02, 48.9)
    if (Math.abs(x) > 2 && available(x, z, 0.8)) shrub(x, z, 1.05 + 0.16 * Math.cos(j * 0.24))
  }
  for (const [x, z, a] of [
    [-90, 77, -0.42],
    [-84, 85, -0.15],
    [-71, 84, 0.44],
    [-190.9, 13.8, 0.82],
    [-186, 16.7, 0.82],
  ]) {
    if (
      grid.hit(x, z, 1.4) ||
      roads.some((r) =>
        r.segments.some(
          (l) =>
            l.along(x, z) > -1.3 &&
            l.along(x, z) < l.length + 1.3 &&
            Math.abs(l.across(x, z)) < r.width / 2 + 1.34,
        ),
      )
    )
      continue
    placements.push(['Bench', x, z, a + Math.PI])
    grid.add(x, z, 1.94, 0.68, a)
  }
  // Intermittent lake views. Leave an opening at the head of the main walk.
  for (let i = 0; i < 230; i++) {
    const x = random() * 212 - 92,
      z = 22 + random() * 109
    if ((x > -7 && x < 22 && z > 75) || Math.hypot(x, z) < 48 || edgeDistance(survey.lake, x, z) > 12)
      continue
    if (available(x, z, 2.1)) tree(x, z, 0.71 + random() * 0.45, i % 3 === 0)
  }
  for (const r of roads) {
    if (![1494936756, 1494936747, 1494387332].includes(r.way)) continue
    for (let d = 6; d < r.length - 2; d += 14.6) {
      const [x, z] = r.sample(d, 2.06)
      if (available(x, z, 0.49)) plant('Lamp', x, z)
    }
  }
  for (let i = 0; i < 7600; i++) {
    const x = random() * 880 - 370,
      z = random() * 950 - 510
    if (Math.hypot(x, z) < 66 || (z > 130 && Math.abs(x) < 50) || !available(x, z, 3.9)) continue
    if (!inside(survey.orchard, x, z) && random() < 0.57) continue
    tree(x, z, 0.74 + random() * 0.73, i % 9 === 0)
  }
  for (let i = 0; i < 2400; i++) {
    const x = random() * 560 - 245,
      z = random() * 768 - 373
    if (Math.hypot(x, z) < 48 || !available(x, z, 2.7)) continue
    if (!inside(survey.orchard, x, z) && random() < 0.61) continue
    for (let j = -2; j <= 2; j++) shrub(x + 0.72 * j, z + 0.18 * Math.cos(j), 0.68 + random() * 0.8)
  }
  for (let i = 0; i < 620; i++) {
    const a = random() * TAU,
      dist = 515 + random() * 132
    const [x, z] = polar(a, dist)
    if (!boundary(x, z) && !tunnelArea(x, z) && !(z < -470 && Math.abs(x + 90) < 100))
      tree(x, z, 1.2 + random(), false, true)
  }
  // A pair of garden strips breaks up the forecourt beyond the footbridge.
  for (const x of [-119, -79]) {
    for (let z = -643; z <= -600; z += 8.5) {
      if (available(x, z, 1.6)) tree(x, z, 0.87 + random() * 0.25, false, false, true)
      if (available(x + 3.7, z + 2, 0.7)) plant('Lamp', x + 3.7, z + 2)
      for (const side of [-1, 1])
        for (let k = 0; k < 7; k++) {
          const u = x + side * 3.4,
            v = z + k * 0.89
          if (available(u, v, 1.25)) shrub(u, v, 0.87 + random() * 0.34)
        }
    }
  }
  for (let i = 0; i < 130; i++) {
    const x = -170 + random() * 136,
      z = -679 + random() * 91
    if ((x < -147 || x > -61 || z < -653) && available(x, z, 3)) tree(x, z, 0.76 + random() * 0.45)
  }
  // Centre the four lower palms on the library front. Leave the two
  // approaches to the portico clear of the planted pots.
  for (const side of [-1, 1]) {
    for (const angle of [0.248, 0.46]) {
      const [x, z] = polar(Math.PI + side * angle, 30.85)
      if (available(x, z, 1.24)) plant('Palm', x, z, 2.3 * side + angle, 0.78 + angle * 0.28)
    }
    for (let j = 0; j < 16; j++) {
      const [x, z] = polar(side * (0.19 + 0.068 * j), 46.43)
      if (available(x, z, 1.54)) tree(x, z, 0.64 + 0.075 * Math.sin(j * 2.8), false, false, true)
    }
    for (let k = 0; k < 5; k++) {
      const x = 8 + side * (4.1 + 3.65 * k),
        z = 119.73 + 6.9 * ((x - 8) / 23) ** 2
      if (available(x, z, 1.1)) shrub(x, z, 1.29 + Math.sin(k * 2.21) * 0.21)
    }
  }
  // Narrow bands of mixed-height shrubs along the bank. Preserve open water
  // views from the boulevard, all bridge ramps and the inner lawn paths.
  for (let i = 0; i < survey.lake.length; i++) {
    const a = survey.lake[i],
      b = survey.lake[(i + 1) % survey.lake.length]
    const edge = segment(a, b)
    for (let d = 0.5; d < edge.length; d += 0.72) {
      for (const side of [-1, 1]) {
        const [x, z] = edge.at(d, side * (0.98 + random() * 0.57))
        if ((x > -8 && x < 24 && z > 82) || Math.sin(x * 0.36 + z * 0.19) < -0.51 || !available(x, z, 0.71))
          continue
        shrub(x, z, 0.51 + random() * 0.53)
        if (random() > 0.6) {
          const [u, v] = edge.at(d, side * 2.17)
          if (available(u, v, 0.86)) shrub(u, v, 0.78 + random() * 0.57)
        }
      }
    }
  }
  const roseWall = administrationWall()
  for (const span of roseWall) grid.line(span, 1.1)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 26; i++) {
      const [x, z] = polar(side * (0.058 + i * 0.018), 52.2)
      if (available(x, z, 0.66)) shrub(x, z, 1.04 + 0.23 * Math.sin(i * 0.34))
    }
  }
  // Low planting at both sides of door aprons. Leave the through axis free.
  for (const pad of pads) {
    for (const side of [-1, 1])
      for (let j = 0; j < 7; j++) {
        const u = side * (pad.w / 2 + 0.88 + random() * 0.43),
          v = pad.d / 2 - 1.2 - j * 0.86
        const x = pad.x + Math.cos(pad.a) * u + Math.sin(pad.a) * v,
          z = pad.z - Math.sin(pad.a) * u + Math.cos(pad.a) * v
        if (available(x, z, 0.76)) shrub(x, z, 0.74 + random() * 0.55)
      }
  }
  for (const road of roads) {
    if (!['garden', 'footway'].includes(road.kind)) continue
    for (let d = 10; d < road.length - 4; d += 39) {
      const side = random() > 0.5 ? 1 : -1
      const [x, z, a] = road.sample(d, side * (road.width / 2 + 1.14))
      if (!available(x, z, 1.04) || elevation(x, z) > 0.02 || Math.hypot(x, z) < 44) continue
      placements.push(['Bench', x, z, a - (side * Math.PI) / 2])
      grid.add(x, z, 0.6, 1.93, a)
      const [u, v] = road.sample(d + 1.75, side * (road.width / 2 + 1.15))
      if (available(u, v, 0.54) && elevation(u, v) < 0.02) {
        placements.push(['Bin', u, v, a - (side * Math.PI) / 2])
        grid.add(u, v, 0.53, 0.53)
      }
    }
  }
  for (const { goals } of tracks)
    for (const frame of goals) {
      grid.add(...frame.at(44.3), 7.5, 0.1, frame.a)
      for (const side of [-1, 1]) grid.add(...frame.at(43.4, side * 3.66), 0.14, 1.91, frame.a)
    }
  const blooms = floweringSites({ manifest, pads, beds, available })
  for (const { x, z, radius } of blooms) grid.add(x, z, radius * 2, radius * 2)
  // Keep the short western approach legible in both daylight and at night.
  for (const road of residencePaths) {
    for (let d = 6; d < road.length - 2; d += 11) {
      const side = d % 22 < 11 ? -1 : 1
      const [x, z] = road.sample(d, side * 4.4)
      if (Math.abs(x + 293) < 16 && z > -620) continue
      if (available(x, z, 1.75)) tree(x, z, 0.83 + random() * 0.28, false, false, true)
      const [u, v] = road.sample(d, -side * 3.3)
      if (available(u, v, 0.65)) plant('Lamp', u, v)
    }
  }
  // Use the existing camphor canopy model on both sides of the garden.
  for (const [x, z, size] of [
    [-58, -179, 0.84],
    [-70, -175, 0.9],
    [-71, -151, 0.85],
  ]) {
    if (!available(x, z, 2.34)) continue
    tree(x, z, size)
    trees.at(-1).species = 'camphor'
  }
  for (const site of hillGarden(available)) {
    blooms.push(site)
    grid.add(site.x, site.z, site.radius * 2, site.radius * 2)
  }
  const bankGrass = shoreGrass(available)
  function blocked(x, z) {
    const stop = tunnelBlocked(x, z)
    if (stop !== undefined) return stop
    if (!boundary(x, z)) return true
    if (treeStops.hit(x, z)) return true
    if (onDeck(x, z, 0.37) || onPromenade(x, z, 0.37)) return grid.hit(x, z)
    const d = overpass.along(x, z)
    if (d >= 0 && d <= overpass.length && Math.abs(overpass.across(x, z)) < 2.96)
      return Math.abs(overpass.across(x, z)) > 2.04
    for (const b of bridges) {
      const t = b.along(x, z)
      if (t >= 0 && t <= b.length && Math.abs(b.across(x, z)) < 2.99) return Math.abs(b.across(x, z)) > 2.03
    }
    return inLake(x, z, 0.43) || grid.hit(x, z)
  }
  // Match the landing height to the stepped sill. A short continuous rise
  // avoids a camera jolt on each tread when approaching the doors.
  function floorHeight(x, z) {
    const ground = walkHeight(x, z)
    for (const pad of pads) {
      const dx = x - pad.x,
        dz = z - pad.z
      if (Math.abs(dx) > 18 || Math.abs(dz) > 18) continue
      const u = dx * Math.cos(pad.a) - dz * Math.sin(pad.a)
      const v = dx * Math.sin(pad.a) + dz * Math.cos(pad.a) + pad.d / 2
      const run = pad.treadRun ?? 0.88
      const rise = Math.min(
        1,
        v / 0.88,
        (pad.stepDepth - v) / run,
        (pad.stepWidth / 2 - Math.abs(u)) / (pad.sideRun ?? 0.38),
      )
      if (rise > 0) return Math.max(ground, (pad.raised ? ground : 0.11) + rise * pad.rise)
    }
    return ground
  }
  // Break up the transition from the residence forecourt to the foothills.
  // Outside the walk boundary the trees use the existing distant tree batch.
  const fringe = randomSequence(416)
  for (let i = 0; i < 240; i++) {
    const u = -406 + fringe() * 524
    const v = -725 - 18 * Math.cos(u / 43) - fringe() * 84
    if (!boundary(u, v)) tree(u, v, 1.07 + 1.05 * fringe(), false, true)
  }
  // The camera may overhang open water. Solid obstructions use the same
  // plan as the walk, including walls, railings and the traversable gates.
  function cameraBlocked(x, z) {
    const stop = tunnelBlocked(x, z)
    return stop ?? (treeStops.hit(x, z) || grid.hit(x, z))
  }
  function cameraCeiling(x, z) {
    const y = tunnelHeight(x, z)
    if (y !== undefined && Math.abs(tunnel.along(x) - tunnel.length / 2) < tunnel.bore / 2 + 0.25)
      return y + tunnel.clear - 0.23
    const d = overpass.along(x, z)
    if (d >= 0 && d <= overpass.length && Math.abs(overpass.across(x, z)) < 2.69)
      return floorHeight(x, z) + 2.89
    return Infinity
  }
  return {
    cameraBlocked,
    cameraCeiling,
    floorHeight,
    roseWall,
    bankGrass,
    blooms,
    pads,
    links,
    urns,
    placements,
    roofBounds: manifest.roofBounds,
    trees,
    beds,
    bushes,
    pits,
    barriers,
    crossings,
    blocked,
  }
}
// Small steps prevent passing through narrow posts at low frame rates.
export function move(person, dx, dz, blocked) {
  const count = Math.ceil(Math.hypot(dx, dz) / 0.16)
  for (let i = 0; i < count; i++) {
    const x = person.x + dx / count,
      z = person.z + dz / count
    if (!blocked(x, person.z)) person.x = x
    if (!blocked(person.x, z)) person.z = z
  }
}
