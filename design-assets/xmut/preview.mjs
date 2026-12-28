import { roseGarden } from '../../web/frontend/student/src/features/xmut/gardenAreas.mjs'
import { ridgeProfile } from '../../web/frontend/student/src/features/xmut/ridges.mjs'
import { buildPromenade, buildCourt } from '../../web/frontend/student/src/features/xmut/plaza.mjs'
import { buildTunnel, tunnelGround } from '../../web/frontend/student/src/features/xmut/tunnel.mjs'
// Send a lightweight, editable copy of the web plan to Blender. The website
// never needs a second copy of the layout, nor a Node service at run time.
import { readFileSync } from 'node:fs'
import { createLayout } from '../../web/frontend/student/src/features/xmut/layout.mjs'
import {
  roads,
  terrace,
  terraceEdges,
  deckEdges,
  polar,
  stairGardens,
  rails,
  bridges,
  overpass,
  entrances,
  elevation,
  walkHeight,
} from '../../web/frontend/student/src/features/xmut/grounds.mjs'

const { placements, trees, bushes, pads, links, blooms, roseWall } = createLayout(
  JSON.parse(readFileSync(0, 'utf8')),
)
const ribbons = roads.map(({ kind, width, segments, sample }) => {
  const rows = []
  for (const { start, length } of segments) {
    const n = Math.ceil(length / 3)
    for (let i = 0; i < n; i++) rows.push(start + (i * length) / n)
  }
  rows.push(segments.at(-1).start + segments.at(-1).length)
  return [
    kind,
    rows.map((d) =>
      [-0.5, 0.5].map((k) => {
        const [x, z] = sample(d, width * k)
        return [x, elevation(x, z) + 0.09, z]
      }),
    ),
  ]
})
for (const link of links)
  ribbons.push([
    'footway',
    [0, link.length].map((d) =>
      [-1.75, 1.75].map((v) => {
        const [x, z] = link.at(d, v)
        return [x, elevation(x, z) + 0.06, z]
      }),
    ),
  ])
for (const { x, z, a, w, d } of [...entrances, ...pads]) {
  ribbons.push([
    'footway',
    [-d / 2, d / 2].map((v) =>
      [-w / 2, w / 2].map((u) => [
        x + u * Math.cos(a) + v * Math.sin(a),
        0.043,
        z + v * Math.cos(a) - u * Math.sin(a),
      ]),
    ),
  ])
}
for (const span of [...bridges, overpass]) {
  ribbons.push([
    'bridge',
    Array.from({ length: 65 }, (_, i) =>
      [-2.6, 2.6].map((u) => {
        const [x, z] = span.at((i * span.length) / 64, u)
        return [
          x,
          walkHeight(...span.at(Math.max(0.001, Math.min(span.length - 0.001, (i * span.length) / 64)))),
          z,
        ]
      }),
    ),
  ])
}
// Reuse the measured passage, deck and steps in the editable Blender scene.
const walks = [],
  fittings = []
function strip(map, col, scale, n, pair) {
  const rows = Array.from({ length: n + 1 }, (_, i) => pair(i / n).map(([x, z, y]) => [x, y, z]))
  walks.push([rows, col])
}
function lane(x, z, w, d, a, y, map, col) {
  fittings.push([x, y - 0.04, z, w, 0.08, d, a, col])
}
buildTunnel({ strip, lane, boxes: fittings, tile: null, maps: {} })
buildPromenade(strip, null)
strip(null, 0xe1dbce, 1, 120, (t) => [0, 32.8].map((d) => [...polar(2 * Math.PI * t, d), 0.058]))
buildCourt(strip, null, null)
strip(null, 0xdddbd7, 1, 54, (t) => deckEdges(t).map((p) => [...p, 0.19]))
for (let j = 0; j < terrace.count; j++) {
  const [r, R, a, b] = terraceEdges((j + 0.5) / terrace.count)
  const path = (t, d) => polar(Math.PI - (a + (b - a) * t), d)
  const y = 0.075 + (terrace.rise * (j + 1)) / terrace.count
  strip(null, 0xd9d0c4, 1, 96, (t) => [r, R].map((d) => [...path(t, d), y]))
  for (const d of [r, R])
    strip(null, 0xaaa396, 1, 96, (t) => [y - terrace.rise / terrace.count, y].map((k) => [...path(t, d), k]))
}
for (const bridge of bridges) {
  for (const side of [-1, 1]) {
    const n = Math.ceil(bridge.length / 1.47)
    for (let j = 0; j <= n; j++) {
      const [x, z] = bridge.at((bridge.length * j) / n, side * 2.48)
      fittings.push([x, 0.46 + walkHeight(x, z), z, 0.19, 1.27, 0.19, bridge.a, 0xedece4])
    }
    for (const h of [0.26, 0.61, 0.99])
      strip(null, 0xe8e5dd, 1, n, (t) => {
        const [x, z] = bridge.at(bridge.length * t, side * 2.48)
        return [h, h + 0.085].map((k) => [x, z, k + walkHeight(x, z)])
      })
  }
}
for (const { x, z, w, d, a, y } of stairGardens)
  fittings.push([x, y / 2, z, w, y, d, a, 0xc7bfad], [x, y + 0.24, z, w - 0.15, 0.48, d - 0.15, a, 0x678637])
for (const axis of rails) {
  strip(null, 0x778481, 1, 1, (t) =>
    [0, 0.069].map((d) => [...axis.at(t * axis.length), 1 + terrace.rise * t + d]),
  )
  for (let j = 0; j <= 4; j++) {
    const [x, z] = axis.at((axis.length * j) / 4)
    fittings.push([x, 0.55 + (terrace.rise * j) / 4, z, 0.06, 0.96, 0.06, axis.a, 0x778481])
  }
}
const { blocks, roses } = roseGarden(roseWall)
const ridges = []
for (let j = 0; j < 3; j++) {
  const point = ridgeProfile(j, 448)
  for (let k = 0; k < 8; k++) {
    const rows = Array.from({ length: 449 }, (_, i) =>
      [k, k + 1].map((l) => {
        const [x, z, y] = point(i / 448, l)
        return [x, y, z]
      }),
    )
    ridges.push([rows, [0x657b62, 0x607774, 0x637e89][j]])
  }
}
const terrain = []
for (const [w, d, cz] of [
  [284, 176, -168],
  [220, 168, 272],
]) {
  const row = (x) =>
    Array.from({ length: d / 4 + 1 }, (_, i) => {
      const z = cz - d / 2 + 4 * i
      return [x, elevation(x, z), z]
    })
  for (let x = -w / 2; x < w / 2; x += 4) {
    const right = row(x + 4)
    terrain.push(row(x).map((v, i) => [v, right[i]]))
  }
}
process.stdout.write(
  JSON.stringify({
    ribbons,
    walks,
    fittings,
    ground: tunnelGround,
    terrain,
    ridges,
    blocks,
    flowers: [...blooms.filter((b) => b.species), ...roses],
    plants: placements.map(([key, x, z, a, s = 1]) => [key, x, z, a, s, elevation(x, z)]),
    trees,
    bushes: bushes.map((v) => v.slice(0, 7)),
  }),
)
