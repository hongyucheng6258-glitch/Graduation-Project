// The Education Department specifies 56.6 × 6 × 3.2 m for the passage itself.
// Portal locations, approaches and viaduct clearance are visual estimates at
// the south side of Tianma Road, independent of the existing footbridge.
const cx = -299,
  z = -507,
  bore = 56.6,
  width = 6,
  clear = 3.2
const ramp = 24,
  length = bore + 2 * ramp,
  east = cx + length / 2,
  west = east - length
const lip = 0.11,
  depth = 4.3,
  bottom = lip - depth
const half = width / 2
// Both the rail openings and the path endpoint use this landing centre.
// The onward walk is a schematic connection, not a surveyed street plan.
export const westLanding = { x: west - 10, z, w: 20, d: 24, opening: 6.2 }
const viaductAngle = -0.132
export const viaducts = [-1, 1].map((side) => {
  const x0 = cx + side * 6.65
  const at = (distance) => [x0 + Math.sin(viaductAngle) * distance, z + Math.cos(viaductAngle) * distance]
  return {
    angle: viaductAngle,
    ends: [at(-115.5), at(115.5)],
    supports: Array.from({ length: 7 }, (_, i) => at((i - 3) * 33)),
  }
})

export const tunnel = {
  x: east,
  z,
  s: -1,
  c: 0,
  a: -Math.PI / 2,
  length,
  bore,
  width,
  clear,
  ramp,
  at: (d, u = 0) => [east - d, z + u],
  along: (x) => east - x,
  across: (_, v) => v - z,
}

// Four rectangles instead of discarding fragments. The ramps have open sky,
// with a solid cap only over the enclosed section in between.
// Fill the valley all the way to the outer ridge, including the aerial view.
export const groundRadius = 1030
const r = groundRadius
export const tunnelGround = [
  [-r, r, -r, z - half],
  [-r, r, z + half, r],
  [-r, west, z - half, z + half],
  [east, r, z - half, z + half],
].map(([x0, x1, z0, z1]) => [x1 - x0, z1 - z0, 1, 1, (z1 + z0) / 2, (x1 + x0) / 2])

export function tunnelArea(x, v) {
  if (x < west - 21 || x > east + 6 || Math.abs(v - z) > 13) return ''
  if (x < west) return '集美苑方向'
  if (Math.abs(v - z) <= half + 0.5 && x <= east) return '海翔大道地下通道'
  return ''
}

export function reserveTunnel(hardscape) {
  hardscape.add(cx, z, length + 2, 9)
  hardscape.add(east + 3, z + 5, 9, 18)
  hardscape.add(west - 10, z, 22, 27)
}

// undefined delegates to the campus collision grid. The 34 cm clearance
// matches the rest of the walk. Prevent side entry from ground level.
export function tunnelBlocked(x, v) {
  if (x < west - 21 || x > east + 0.34) return
  const side = Math.abs(v - z)
  if (x < west - 0.34 && side < 12.34) {
    if (v < z && Math.abs(x - westLanding.x) < westLanding.opening / 2 - 0.4) return false
    return x < west - 19.35 || side > 11.4
  }
  if (side <= half + 0.76) return side > half - 0.36
}

// Ease over the first and last 2 m, with a constant gradient in the middle.
// Every breakpoint is shared with the floor and the rail mesh.
function profile(d) {
  const t = Math.max(0, Math.min(d, length - d))
  if (t >= ramp) return bottom
  const run = t < 2 ? (t * t) / 4 : t > ramp - 2 ? ramp - 2 - (ramp - t) ** 2 / 4 : t - 1
  return lip - (depth * run) / (ramp - 2)
}
export function tunnelHeight(x, v) {
  if (x >= west && x <= east && Math.abs(v - z) <= half) return profile(east - x)
}

export function buildTunnel({ strip, lane, boxes, tile, maps, lights = boxes }) {
  const amber = 0xffdb91,
    trim = 0xe8cb91,
    concrete = 0xc9c3b3
  const steel = 0x6f797b
  function part(x, y, dz, w, h, d, col, angle = 0) {
    boxes.push([x, y, z + dz, w, h, d, angle, col])
  }
  // Seamless floor, skirting boards and handrails following the exact slope.
  function path(from, to, divisions, colour, texture, pair) {
    // Vertex lighting bakes the warm pools below the 6 m spaced luminaires.
    const covered = from === ramp && to === ramp + bore
    strip(texture, colour, 3, covered ? 74 : divisions, (t) => {
      const d = from + (to - from) * t
      const glow = (0.5 + 0.5 * Math.cos(((length / 2 - d) * Math.PI) / 3)) ** 2
      return pair(profile(d)).map(([u, y]) => {
        const level = (y - bottom) / clear
        const falloff = Math.min(1, Math.max(0, (lip - y) * 0.7))
        const gain = covered ? 1.73 + level * 0.36 + glow * (0.61 + level * 1.24) : 1 + 0.54 * falloff
        return [east - d, z + u, y, gain]
      })
    })
  }
  for (const [a, b, n] of [
    [0, ramp, 48],
    [ramp, ramp + bore, 1],
    [ramp + bore, length, 48],
  ]) {
    path(a, b, n, 0xb8b5ae, tile, (y) => [
      [-half, y],
      [half, y],
    ])
    const covered = n === 1
    for (const s of [-1, 1]) {
      const edge = half * s
      path(a, b, n, concrete, null, (y) => [
        [edge, y - 0.06],
        [edge, y + 0.18],
      ])
      path(a, b, n, amber, null, (y) => [
        [edge, y + 0.18],
        [edge, covered ? bottom + clear - 0.34 : 0.43],
      ])
      if (covered) continue
      path(a, b, n, steel, null, (y) => [
        [edge * 0.963, y + 0.91],
        [edge * 0.963, y + 0.98],
      ])
      path(a, b, n, 0xaab5b8, null, (y) => [
        [edge * 0.963, y + 0.98],
        [edge * 0.99, y + 0.98],
      ])
      part(east - (a + b) / 2, 0.19, s * (half + 0.19), ramp, 0.53, 0.38, concrete)
      for (let i = 0; i <= 12; i++) {
        const d = a + i * 2
        part(east - d, profile(d) + 0.5, edge * 0.979, 0.059, 0.94, 0.052, steel)
        if (i % 2 === 0) part(east - d, 0.77, s * (half + 0.21), 0.08, 0.74, 0.08, steel)
      }
      part(east - (a + b) / 2, 1.14, s * (half + 0.21), ramp, 0.071, 0.079, steel)
      part(east - (a + b) / 2, 0.78, s * (half + 0.21), ramp, 0.045, 0.047, steel)
    }
  }
  const ceiling = bottom + clear
  // Flush wall cabinets and central inspection hatches in the public opening photographs.
  for (const i of [-1, 1]) {
    const x = cx + i * 15.4
    part(x, bottom + 1.22, i * 2.96, 1.52, 1.16, 0.08, 0x593c2f)
    part(x, bottom + 1.22, i * 2.91, 1.39, 1.04, 0.03, 0x9c3631)
    part(x, bottom + 1.22, i * 2.89, 0.046, 1.08, 0.025, 0x562d26)
  }
  for (const d of [-18, 0, 18]) {
    part(cx + d, ceiling - 0.009, 0, 1.42, 0.018, 1.02, 0xaf875a)
    part(cx + d, ceiling - 0.026, 0, 1.3, 0.018, 0.91, 0xd8ae71)
  }
  path(ramp, ramp + bore, 1, trim, null, () => [
    [-half + 0.5, ceiling],
    [half - 0.5, ceiling],
  ])
  for (const s of [-1, 1]) {
    path(ramp, ramp + bore, 1, amber, null, () => [
      [s * (half - 0.5), ceiling],
      [s * half, ceiling - 0.34],
    ])
    part(cx, ceiling - 0.027, s * 1.96, bore, 0.054, 0.04, 0xb19a7e)
    for (let k = -4; k <= 4; k++) {
      part(cx + k * 6, ceiling - 0.062, s * 1.96, 1.71, 0.085, 0.22, steel)
      lights.push([cx + k * 6, ceiling - 0.12, z + s * 1.96, 1.58, 0.046, 0.168, 0, 0xe8faff])
    }
    const portal = cx + (s * bore) / 2
    part(portal, (ceiling + 0.24) / 2, 0, 0.42, 0.24 - ceiling, 7.1, concrete)
    for (const j of [-1, 1]) {
      part(portal, bottom + 1.63, j * 3.21, 0.53, 3.32, 0.48, trim)
      part(portal, 0.75, j * 3.15, 0.09, 1.05, 0.08, steel)
    }
    part(portal, 1.15, 0, 0.09, 0.08, 6.4, steel)
  }
  lane(cx, z, bore, 6.02, 0, 0.008, maps.grass, 0xb3d994)
  // Both ramps connect to paths rendered from the shared road network.
  lane(east + 3, z + 0.01, 6, 7, 0, lip, tile, 0xcbc4b7)
  lane(westLanding.x, z, westLanding.w, westLanding.d, 0, lip, tile, 0xded3bf)
  // The northern side is interrupted for the path to Jimei Court.
  const opening = westLanding.opening / 2
  for (const [side, start, end] of [
    [1, 0, 20],
    [-1, 0, 10 - opening],
    [-1, 10 + opening, 20],
  ]) {
    const centre = west - (start + end) / 2
    part(centre, 0.28, side * 11.93, end - start, 0.59, 0.28, concrete)
    part(centre, 0.9, side * 11.93, end - start, 0.065, 0.066, steel)
    const posts = Math.ceil((end - start) / 2)
    for (let i = 0; i <= posts; i++)
      part(west - start - ((end - start) * i) / posts, 0.706, side * 11.93, 0.07, 0.44, 0.07, steel)
  }
  part(west - 19.9, 0.33, 0, 0.48, 0.7, 24, concrete)
  part(west - 19.9, 1.09, 0, 0.08, 0.09, 24, steel)
  for (let j = -6; j <= 6; j++) part(west - 19.9, 0.9, j * 2, 0.084, 0.53, 0.082, steel)
  // Bridge direction taken from the two mapped Haixiang viaducts.
  for (const { angle, supports } of viaducts) {
    for (const [x, supportZ] of supports) {
      const v = supportZ - z
      part(x, 5.86, v, 12.8, 0.94, 33.02, 0xadaea6, angle)
      part(x, 6.34, v, 12.76, 0.061, 33, 0x52585e, angle)
      part(x, 2.65, v, 2, 5.5, 1.8, 0xb6b4ab, angle)
      part(x, 5, v, 9.7, 0.86, 1.93, concrete, angle)
      for (const s of [-1, 1]) {
        part(
          x + s * 6.29 * Math.cos(angle),
          6.74,
          v - s * 6.29 * Math.sin(angle),
          0.23,
          0.88,
          33,
          concrete,
          angle,
        )
      }
    }
  }
}
