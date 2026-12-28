import { bridges, elevation, inside, randomSequence, roads, segment, survey, TAU } from './grounds.mjs'

// The grounds office reports a roughly 50 m rose wall behind the administration
// building. Fit its alignment to the OUTSIDE of the service road, following
// each kerb bend. The endpoints and planting positions are estimates.
export function administrationWall() {
  const road = roads.find((r) => r.way === 1494365991)
  const bend = road.segments.find((s) => Math.hypot(s.x + 88.78, s.z + 64.23) < 1)
  const start = bend.start + 2.64
  const end = start + 48
  const stations = [start, ...road.segments.map((s) => s.start).filter((d) => d > start && d < end), end]
  const kerb = stations.map((d) => road.sample(d, -road.width / 2 - 2.08))
  return kerb.slice(1).map((point, i) => segment(kerb[i], point))
}

// Staggered split-face blocks, recessed mortar, dark soil and rose thickets.
// All stones use the same instance batch. Backing spans overlap at bends.
export function roseGarden(spans) {
  const blocks = [],
    roses = []
  const rand = randomSequence(202510)
  const granite = [0xcfc6af, 0xb8b6a9, 0xd1ccc1, 0xbbada2, 0x99988a]
  for (const span of spans) {
    const { length, a } = span
    const [x, z] = span.at(length / 2, -0.026)
    blocks.push([x, 0.316, z, 1.01, 0.652, length + 0.13, a, 0x817972])
    blocks.push([x, 0.647, z, 0.79, 0.035, length, a, 0x66523f])
    for (let row = 0; row < 3; row++) {
      let d = 0
      while (d < length) {
        const size = d === 0 && row === 1 ? 0.27 : 0.45 + rand() * 0.34
        const run = length - d < size + 0.24 ? length - d : size
        const [u, v] = span.at(d + run / 2, 0.421 + rand() * 0.018)
        blocks.push([
          u,
          0.108 + 0.225 * row,
          v,
          0.222,
          0.212,
          run - 0.014,
          a,
          granite[Math.floor(rand() * granite.length)],
        ])
        d += run
      }
    }
    for (let d = 0.21; d < length; d += 0.42 + rand() * 0.24) {
      const [u, v] = span.at(d, rand() * 0.31 - 0.19)
      roses.push({
        species: 'rose',
        x: u,
        z: v,
        y: 0.655,
        height: 0.68 + 0.18 * Math.sin(d * 1.13) + rand() * 0.22,
        a: rand() * TAU,
      })
    }
  }
  return { blocks, roses }
}

// Camellia drifts below taller, more widely spaced flowering cherries.
// Use the hill path itself as a guide. Keep the pavilion plaza, stair edges,
// lamps and tree roots clear, including the inside of tight bends.
export function hillGarden(available) {
  const plants = []
  const rand = randomSequence(617)
  const paths = roads.filter(
    (r) =>
      r.way === 1494365996 ||
      (r.kind === 'garden' && Math.hypot(r.path[0][0] + 55.93, r.path[0][1] + 168.96) < 2),
  )
  for (const cherry of [true, false]) {
    for (const path of paths) {
      for (let d = 1.5; d < path.length; d += cherry ? 6.4 + rand() * 4.8 : 1.13 + rand() * 0.66) {
        const side = rand() < 0.5 ? -1 : 1
        const dist = path.width / 2 + (cherry ? 4.4 + 2.6 * rand() : 1.75 + 1.47 * rand())
        const [x, z] = path.sample(d, side * dist)
        const radius = Math.hypot(x + 55.93, z + 168.96)
        if (radius < 9.3 || radius > 51 || !available(x, z, cherry ? 2.95 : 1.53)) continue
        if (
          plants.some(
            (p) => Math.hypot(x - p.x, z - p.z) < (cherry ? 7.6 : p.species === 'cherry' ? 1.83 : 1.04),
          )
        )
          continue
        plants.push({
          name: '蜂巢花苑',
          species: cherry ? 'cherry' : 'camellia',
          x,
          z,
          y: elevation(x, z),
          height: cherry ? 3.7 + 1.09 * rand() : 0.82 + 0.61 * rand(),
          radius: cherry ? 0.44 : 0.31,
          a: rand() * TAU,
        })
      }
    }
  }
  return plants
}

// A discontinuous low layer above the reeds. Avoid blocking views from the
// bridge approaches, the western deck and the head of the axial walk.
export function shoreGrass(available) {
  const blades = [],
    ring = survey.lake
  const rand = randomSequence(1814)
  for (let i = 0; i < ring.length; i++) {
    const edge = segment(ring[i], ring[(i + 1) % ring.length])
    const side = inside(ring, ...edge.at(edge.length / 2, 0.25)) ? -1 : 1
    for (let d = 0.42; d < edge.length; d += 1.52 + rand() * 4.6) {
      const count = 4 + Math.floor(7 * rand())
      for (let j = 0; j < count && d < edge.length; j++, d += 0.23 + rand() * 0.26) {
        const [x, z] = edge.at(d, side * (0.84 + rand() * 1.82))
        if ((x > -8 && x < 24 && z > 82) || (x < -66 && z > 76) || !available(x, z, 0.69)) continue
        if (
          bridges.some(
            (b) => Math.abs(b.across(x, z)) < 5.6 && b.along(x, z) > -2 && b.along(x, z) < b.length + 2,
          )
        )
          continue
        const w = 0.48 + rand() * 0.55
        blades.push([
          x,
          elevation(x, z) + 0.016,
          z,
          w,
          0.52 + rand() * 0.75,
          w,
          rand() * TAU,
          rand() < 0.29 ? 0xffdeb3 : 0xc0e4ab,
        ])
      }
    }
  }
  return blades
}
