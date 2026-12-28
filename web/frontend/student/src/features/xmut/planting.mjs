import {
  stairGardens,
  randomSequence,
  bridges,
  elevation,
  onDeck,
  onPromenade,
  inside,
  segment,
  survey,
  TAU,
} from './grounds.mjs'

// Width, height and root line in each 256px grove tile, bottom row first.
// The wide crown's root is 57px from the bottom, the upright one's only 12px.
// Keeping the same pivot and projected size avoids floating trees at the LOD seam.
const atlas = [
  [128, 169, 49],
  [128, 224, 12],
  [146, 157, 57],
  [146, 207, 25],
]

export function canopy(tree) {
  const { x, z, a, scale, tint, banyan, street } = tree
  // Nearby trees share some of their colour and growth habit. Keep street
  // trees upright and the mature trees aligned to their separate root meshes.
  const grove = 0.5 + 0.28 * Math.sin(0.078 * x + 0.06 * z) + 0.22 * Math.sin(0.14 * z - 0.027 * x)
  const camphor = tree.species === 'camphor'
  const warmth = camphor ? 0.27 + 0.21 * tint : 0.62 * grove + 0.38 * tint
  const row = camphor ? 0 : banyan ? 2 : street ? 3 : grove < 0.35 ? 1 : grove > 0.67 ? 0 : 3
  const spread = [1.15, 0.81, 1.25, 1][row] * scale
  const width = spread * (0.92 + 0.16 * tint)
  const depth = spread * (1 + 0.14 * Math.sin(3 * a))
  const height = scale * [0.91, 1.18, 0.91, 1][row] * (banyan ? 1 : 1.08 - 0.16 * tint)
  const [w, h, root] = atlas[row]
  const cardHeight = (10.6 * height * 256) / h
  return {
    row,
    warmth,
    width,
    depth,
    height,
    lean: banyan || street ? 0 : 0.064 * Math.sin(a * 5),
    cardWidth: (8.95 * Math.sqrt(width * depth) * 256) / w,
    cardHeight,
    cardY: tree.y + cardHeight * (0.5 - root / 256),
  }
}

// Small drifts on the inside of the sloped bank, interspersed with clear
// patches. Keep the head of the central walk and both landings open.
export function waterline() {
  const rand = randomSequence(4197)
  const tufts = []
  const ring = survey.lake
  for (let i = 0; i < ring.length; i++) {
    const edge = segment(ring[i], ring[(i + 1) % ring.length])
    const side = inside(ring, ...edge.at(edge.length / 2, 0.25)) ? 1 : -1
    for (let d = 0.4 + rand() * 2; d < edge.length - 0.25; d += 1.1 + rand() * 4.5) {
      const count = 5 + Math.floor(rand() * 14)
      const height = 0.63 + rand() * 0.91
      for (let j = 0; j < count && d < edge.length - 0.2; j++, d += 0.14 + rand() * 0.19) {
        const [x, z] = edge.at(d, side * (0.12 + rand() * 0.39))
        if (
          (x > -5 && x < 22 && z > 103) ||
          (x < -66 && z > 76) ||
          onPromenade(x, z, -0.65) ||
          onDeck(x, z, -0.8)
        )
          continue
        if (
          bridges.some(
            (b) => Math.abs(b.across(x, z)) < 4.1 && b.along(x, z) > -1 && b.along(x, z) < b.length + 1,
          )
        )
          continue
        const w = 0.41 + rand() * 0.44
        const h = height * (0.58 + 0.42 * Math.sin((j * Math.PI) / count) + 0.22 * rand())
        tufts.push([x, 0.046, z, w, h, w, rand() * TAU, rand() < 0.25 ? 0xffdfaa : 0xb8ddc9])
      }
    }
  }
  return tufts
}

// Keep new ground cover within the clear soil around non-roadside trunks.
// The tree positions have already passed the road/building clearance test.
export function woodlandFloor(trees, pits = []) {
  const rand = randomSequence(315)
  const tufts = []
  for (const { x, z, a, outer, street, banyan } of trees) {
    if (outer || street || z > 408 || z < -480 || rand() > (banyan ? 0.82 : 0.28)) continue
    const size = banyan ? 1 : 0.73
    for (let j = 0; j < 5; j++) {
      const angle = a + j * 0.43 + rand() * 0.45
      const r = size * (0.82 + rand() * 0.41)
      const u = x + r * Math.sin(angle),
        v = z + r * Math.cos(angle)
      const w = 0.41 + rand() * 0.53
      tufts.push([u, elevation(u, v) - 0.054, v, w, size * (0.48 + rand() * 0.62), w, angle, 0xb1cfa9])
    }
  }
  // Small islands along the inside rim of selected tree pits. Both the
  // pivot and the outermost tip fit inside the narrowest soil square.
  const edgeRand = randomSequence(4371)
  for (const [x, z, a, size] of pits) {
    if (edgeRand() > 0.59) continue
    const start = a + TAU * edgeRand()
    for (let i = 0; i < 4; i++) {
      const angle = start + i * 0.47 + edgeRand() * 0.2
      const radius = (0.52 + 0.035 * edgeRand()) * size
      const scale = (0.17 + 0.058 * edgeRand()) * size
      tufts.push([
        x + radius * Math.sin(angle),
        elevation(x, z) + 0.24,
        z + radius * Math.cos(angle),
        scale,
        scale * (0.62 + 0.51 * edgeRand()),
        scale,
        angle,
        edgeRand() < 0.23 ? 0xbea469 : 0x98b98d,
      ])
    }
  }
  return tufts
}

// Place containers relative to the glass door itself, independent of the sign.
// Freestanding examples on the lawns have their own spacing and no container.
export function floweringSites({ manifest, pads, beds, available }) {
  const rand = randomSequence(763)
  const blooms = []
  function add(name, x, z, height, y = elevation(x, z), pot = false) {
    const a = TAU * rand()
    const radius = pot ? 0.49 : Math.min(0.66, 0.21 * height)
    blooms.push({ name, x, y, z, height, radius, pot, a })
  }
  // The white stone extends to ±6 m. Let the two crowns frame the inscription.
  for (const side of [-1, 1]) add('校训石', side * 5.58, 403.12, 1.47 + 0.18 * rand(), 0.5)
  for (const { x, z } of beds)
    if (z > 398 && Math.abs(x) > 9 && Math.abs(x) < 18)
      add('校训石', x, z, Math.abs(x) < 15 ? 2.14 : 1.62, 0.47)
  for (const [index, { x, z, y }] of stairGardens.entries()) {
    if (index % 3 === 1 && Math.abs(x) > 10) add('图文信息中心', x, z, 1.49 + rand() * 0.34, y)
  }
  for (const [key, x, z] of manifest.places) {
    if (key !== 'Gym' && key !== 'Arts') continue
    const [u, v, , , a] = manifest.solids[key][0]
    const gym = key === 'Gym'
    const offsets = gym ? [4.96, 7.38] : [10.22, 13.22]
    for (const side of [-1, 1])
      for (const offset of offsets) {
        const d = offset * side,
          front = gym ? 2.16 : 5.96
        add(
          gym ? '体育部' : '艺术会堂',
          x + u + Math.cos(a) * d + Math.sin(a) * front,
          z + v - Math.sin(a) * d + Math.cos(a) * front,
          1.77 + rand() * 0.42,
          0.035,
          true,
        )
      }
  }
  for (const p of pads) {
    if (!/精工园|逸夫楼|食堂|行政楼/.test(p.name)) continue
    for (const side of [-1, 1]) {
      for (const v of [p.d * 0.35, 0, -p.d * 0.2]) {
        const u = side * (p.w / 2 + 1.72)
        const x = p.x + Math.cos(p.a) * u + Math.sin(p.a) * v,
          z = p.z - Math.sin(p.a) * u + Math.cos(p.a) * v
        if (!available(x, z, 1.35)) continue
        add(p.name, x, z, 1.6 + rand() * 0.95)
        break
      }
    }
  }
  // Sporadic flowering trees; avoid a regularly spaced line of pink crowns.
  for (const [x, z] of [
    [-14, 340],
    [19, 313],
    [-8, 226],
    [24, 176],
    [42, 124],
    [-49, 109],
    [-106, -109],
    [101, -197],
    [-130, 129],
    [-107, 212],
    [-171, 225],
    [50, 189],
    [-188, -3],
  ]) {
    if (available(x, z, 2.15)) add('林缘', x, z, 2.38 + rand() * 0.62)
  }
  return blooms
}

// Groups of pale stone at the wet toe of the grass slope, not the retaining wall.
// The large stones remain half submerged and the fine gravel follows the bank.
export function shoreStones() {
  const rand = randomSequence(921),
    stones = []
  const ring = survey.lake
  const shades = [0x918370, 0xb8ab94, 0xc1b5a4, 0x908779, 0x84776a]
  for (let i = 6; i < ring.length; i++) {
    const edge = segment(ring[i], ring[(i + 1) % ring.length])
    const sign = inside(ring, ...edge.at(edge.length / 2, 0.25)) ? 1 : -1
    for (let d = 1 + rand() * 2; d < edge.length - 1; d += 3 + rand() * 6) {
      const size = 0.23 + rand() ** 2 * 0.61
      for (let j = 0; j < 10; j++) {
        const r = j === 0 ? size : 0.056 + rand() * 0.135
        const depth = j === 0 ? 0.47 + size * rand() : 0.18 + rand() * 0.32
        const [x, z] = edge.at(d + (j === 0 ? 0 : (rand() - 0.5) * 3.3), sign * depth)
        if (
          !inside(ring, x, z) ||
          onPromenade(x, z, -1) ||
          onDeck(x, z, -1.2) ||
          (x > -6 && x < 22 && z > 101) ||
          (x < -66 && z > 76)
        )
          continue
        if (
          bridges.some(
            (b) => Math.abs(b.across(x, z)) < 4.3 && b.along(x, z) > -2 && b.along(x, z) < b.length + 2,
          )
        )
          continue
        const h = r * (0.42 + rand() * 0.35)
        stones.push([
          x,
          Math.max(0.041, 0.148 - 0.274 * depth),
          z,
          r,
          h,
          r * (0.59 + rand() * 0.39),
          TAU * rand(),
          shades[Math.floor(rand() * shades.length)],
        ])
      }
    }
  }
  return stones
}
