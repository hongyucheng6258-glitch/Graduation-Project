import { tunnelHeight, tunnel, westLanding } from './tunnel.mjs'
import survey from './survey.json' with { type: 'json' }

export { survey }
export function randomSequence(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export const TAU = Math.PI * 2
export const polar = (a, r) => [Math.sin(a) * r, Math.cos(a) * r]
export const clamp = (x, min, max) => Math.max(min, Math.min(x, max))

export function inside(ring, x, z) {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i],
      b = ring[j]
    if (a[1] > z !== b[1] > z && x < a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1])) hit = !hit
  }
  return hit
}

export function edgeDistance(ring, x, z) {
  let min = Infinity
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i],
      b = ring[j],
      u = b[0] - a[0],
      v = b[1] - a[1]
    const t = clamp(((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1), 0, 1)
    min = Math.min(min, (x - a[0] - t * u) ** 2 + (z - a[1] - t * v) ** 2)
  }
  return Math.sqrt(min)
}

function smooth(v) {
  const t = clamp(v, 0, 1)
  return t * t * (3 - 2 * t)
}
export function elevation(x, z) {
  const mound = (cx, cz, w, d) => smooth((1 - Math.hypot((x - cx) / w, (z - cz) / d)) * 1.28)
  return (
    12 * mound(-55.93, -168.96, 72, 68) +
    6.4 * mound(57, -190, 78, 48) +
    2.8 * mound(-61, 271, 31, 72) +
    1.7 * mound(75, 302, 24, 38) +
    1.2 * mound(25, 267, 9, 42)
  )
}

// Station along a centreline, lateral offset to the right, both in metres.
export function segment([x, z], [u, v]) {
  const length = Math.hypot(u - x, v - z)
  const a = Math.atan2(u - x, v - z),
    s = Math.sin(a),
    c = Math.cos(a)
  return {
    x,
    z,
    a,
    length,
    s,
    c,
    at: (d, b = 0) => [x + s * d + c * b, z + c * d - s * b],
    along: (X, Z) => (X - x) * s + (Z - z) * c,
    across: (X, Z) => (X - x) * c - (Z - z) * s,
  }
}

export const bridges = survey.bridges.map(([a, b]) => {
  const span = segment(a, b)
  return segment(span.at(-2.9), span.at(span.length + 3.8))
})
export const bridgeHeight = (t) => 0.14 + 0.56 * Math.sin(Math.PI * t)
export const overpass = segment([-90, -490], [-90, -579])
export function rampHeight(d) {
  return 0.1 + 5.7 * clamp(Math.min(d, overpass.length - d) / 28, 0, 1)
}
// South shore, facing the gate. Distinct from the newer marble deck on
// the west bank. The arc and its width are fitted to aerial proportions.
export function promenadeEdges(t) {
  const q = (2 * t - 1) ** 2,
    x = -15 + 46 * t
  // Extend the western landing over the indentation in the surveyed shoreline.
  const landing = 2.35 * Math.exp(-((x + 9.7) ** 2) / 17)
  return [
    [x, 107.5 + 13.2 * q],
    [x, 118.6 + 6.9 * q + landing],
  ]
}
export function onPromenade(x, z, margin = 0) {
  if (x < -15 + margin || x > 31 - margin || z < 106 || z > 127) return false
  const [[, front], [, back]] = promenadeEdges((x + 15) / 46)
  return z >= front + margin && z <= back - margin
}
export function walkHeight(x, z) {
  const y = tunnelHeight(x, z)
  if (y !== undefined) return y
  if (onPromenade(x, z)) {
    const [[, front], [, back]] = promenadeEdges((x + 15) / 46)
    return 0.11 + 0.13 * clamp(Math.min(z - front, back - z, x + 15, 31 - x) / 1.4, 0, 1)
  }
  if (onDeck(x, z)) {
    const [[, front], [, back]] = deckEdges((x + 94) / 30)
    const margin = Math.min(z - front, back - z, x + 94, -64 - x)
    return 0.11 + 0.108 * clamp(margin / 1.4, 0, 1)
  }
  const stair = terraceHeight(x, z)
  if (stair > 0) return 0.11 + stair
  for (const b of bridges) {
    const d = b.along(x, z)
    if (d >= 0 && d <= b.length && Math.abs(b.across(x, z)) <= 2.7) return bridgeHeight(d / b.length)
  }
  const d = overpass.along(x, z)
  if (d >= 0 && d <= overpass.length && Math.abs(overpass.across(x, z)) < 2.6) return rampHeight(d)
  return elevation(x, z) + 0.11
}
// The published area is 413 m². Fit a bowed marble apron between the
// shoreline and west walk. The end points and curvature are estimates.
export function deckEdges(t) {
  const f = 2 * t - 1,
    x = -79 + 15 * f
  const near = 69 + 3 * f - 4 * f * f
  return [
    [x, near],
    [x, near + 19.1 - 16 * f * f],
  ]
}
export function onDeck(x, z, margin = 0) {
  if (x < -94 + margin || x > -64 - margin || z < 61 || z > 90) return false
  const [[, front], [, back]] = deckEdges((x + 94) / 30)
  return z >= front + margin && z <= back - margin
}

// The plan is a stack of concentric, slightly narrower treads. A continuous
// envelope gives the camera a steady climb on both the front and return flights.
export const terrace = { a: -1.447, b: 1.016, count: 16, rise: 2.52, run: 5.98, lower: 40.48, rear: 66.4 }
export function terraceEdges(t) {
  const { a, b, run, lower, rear } = terrace
  return [lower + t * run, rear - t * 7.8, a + 0.142 * t, b - 0.142 * t]
}
export function terraceHeight(x, z) {
  if (z >= 0 || z < -67 || Math.abs(x) > 67) return 0
  const r = Math.hypot(x, z),
    angle = Math.atan2(x, -z)
  const { a, b, rise, run, lower, rear } = terrace
  return (
    Math.max(0, Math.min(1, (r - lower) / run, (rear - r) / 7.8, (angle - a) / 0.142, (b - angle) / 0.142)) *
    rise
  )
}

export const rails = [-1.02, -0.52, 0.35, 0.82].map((angle) =>
  segment(polar(Math.PI - angle, terrace.lower), polar(Math.PI - angle, terrace.lower + terrace.run)),
)
// Three retaining boxes step down on either side of the central portico.
export const stairGardens = [-0.458, -0.017, 0.417, -0.963].flatMap((angle) =>
  [0, 1, 2].map((i) => {
    const r = terrace.lower + 1.1 + i * 1.96
    const [x, z] = polar(Math.PI - angle, r)
    return { x, z, w: 2.41, d: 1.94, a: -angle, y: terraceHeight(x, z) + 0.69 }
  }),
)
export function inLake(x, z, margin = 0) {
  for (const poly of [survey.lake, survey.pool]) {
    if (x < -93 - margin || x > 196 + margin || z < -12 - margin || z > 125 + margin) return false
    if (inside(poly, x, z) || (margin > 0 && edgeDistance(poly, x, z) < margin)) return true
  }
  return false
}

// Keep the mapped junctions. Add missing pedestrian links and the garden walks seen from the gate.
const alignments = [
  [
    'garden',
    [
      [0, 428],
      [0, 415],
      [8.4, 408],
      [8.4, 391],
      [4, 373],
      [5, 351],
      [13, 318],
      [10, 283],
      [3, 260],
      [5, 235],
      [12, 208],
      [10, 171],
      [8, 138],
      [8, 114],
    ],
  ],
  [
    'garden',
    [
      [0, 415],
      [-8.4, 409],
      [-9, 401],
      [-7, 391],
      [4, 373],
    ],
  ],
  [
    'garden',
    [
      [-29, 342],
      [-15, 335],
      [11, 324],
      [29, 299],
      [42, 295],
    ],
  ],
  [
    'garden',
    [
      [-21, 265],
      [-10, 254],
      [4, 254],
      [22, 239],
      [39, 238],
    ],
  ],
  [
    'garden',
    [
      [-13, 191],
      [10, 186],
      [35, 192],
    ],
  ],
  [
    'garden',
    [
      [-134.4, 216.1],
      [-159, 197.2],
      [-184.4, 177.7],
    ],
  ],
  [
    'garden',
    [
      [-55.93, -168.96],
      [-63, -154],
      [-64, -144],
      [-55, -135],
      [-50, -118],
      [-47, -100],
    ],
  ],
  [
    'footway',
    [
      [10, 134],
      [12, 125],
      [29, 121],
      [36, 126],
      [59, 117],
      [82, 106],
    ],
  ],
  [
    'footway',
    [
      [0, 0],
      [-7, -46],
      [-8, -72],
      [-34, -105],
    ],
  ],

  [
    'garden',
    [
      [-90, -579],
      [-88, -589],
      [-93, -608],
      [-105, -629],
      [-109, -655],
    ],
  ],
  [
    'service',
    [
      [246, -350.65],
      [245, -335],
      [249, -303],
      [268, -290],
      [290, -281],
      [327, -280],
      [366, -261],
    ],
  ],
  [
    'footway',
    [
      [111, 92],
      [120, 106],
      [137, 106],
      [145, 101],
      [152, 89],
    ],
  ],
  [
    'footway',
    [
      [108, 94],
      [99, 117],
      [100, 132],
      [75, 158],
      [54, 170],
      [35, 169],
    ],
  ],
  [
    'footway',
    [
      [146, 26],
      [168, 31],
      [190, 32],
      [196, 34],
    ],
  ],
  [
    'footway',
    [
      [233, -341],
      [249, -342],
      [266, -341],
    ],
  ],
  [
    'footway',
    [
      [123, 160],
      [110, 174],
      [108, 178],
    ],
  ],
  [
    'footway',
    [
      [97, 189],
      [86, 202],
      [61, 184],
      [33, 183],
    ],
  ],
  [
    'footway',
    [
      [-201, 10],
      [-181, 28],
    ],
  ],
  [
    'footway',
    [
      [-155, -184],
      [-148, -176],
    ],
  ],
  [
    'footway',
    [
      [-135, 216],
      [-111, 233],
      [-94, 250],
    ],
  ],
  [
    'main',
    [
      [-207, -533],
      [-90, -535],
      [52, -534],
    ],
  ],
]
// Local infill where no paved polygon is available.
export const entrances = [
  [-188.9, 17.4, 12.5, 10, 0.823],
  [-196.52, 0.08, 48, 14, 0.8183],
  [186, -296, 38, 12, 0.754],
  [195, -286, 9, 20, 0.754],
  [253, -349.5, 62, 24, -0.1336],
  [187, 17, 14, 17, -1.717],
  [195, 12, 46, 11, -1.717],
  [111, 108, 20, 22, 0.78],
  [-201, 12, 23, 18, 0.823],
  [-89, -584, 18, 14, 0],
].map(([x, z, w, d, a]) => ({ x, z, w, d, a }))

function centreline(kind, path, way) {
  const width =
    { footway: 2.8, garden: 4.5, main: 9, shade: 9, circle: 6.4, split: 5.6, service: 5.2 }[kind] || 8
  const segments = []
  let length = 0
  for (let i = 1; i < path.length; i++) {
    const seg = segment(path[i - 1], path[i])
    if (seg.length < 0.01) continue
    seg.start = length
    segments.push(seg)
    length += seg.length
  }
  // Bisect adjacent normals for continuous kerbs at bends.
  const joined = path.map(([x, z], i) => {
    const prev = segments[i - 1] || segments[0],
      next = segments[i] || segments.at(-1)
    const m = Math.max(0.74, 1 + prev.s * next.s + prev.c * next.c)
    return [x, z, (prev.c + next.c) / m, -(prev.s + next.s) / m]
  })
  const sample = (d, b = 0) => {
    const i = segments.findIndex((s) => s.start + s.length >= d - 0.0001)
    const k = i < 0 ? segments.length - 1 : i
    const seg = segments[k],
      t = clamp((d - seg.start) / seg.length, 0, 1)
    const a = joined[k],
      v = joined[k + 1]
    return [
      a[0] + (v[0] - a[0]) * t + b * (a[2] + (v[2] - a[2]) * t),
      a[1] + (v[1] - a[1]) * t + b * (a[3] + (v[3] - a[3]) * t),
      seg.a,
    ]
  }
  return { kind, width, path, way, segments, length, sample }
}
// End the road at the ramp, not beneath it. Route the shore walk behind
// the two balustrades and the hill path between the pavilion columns.
function approach({ way, path }) {
  switch (way) {
    // The mapped straight segment cuts through the arena doors and stairs.
    case 1494927705:
      return [path[0], [211.21, -355.4], [293.49, -344.54], path.at(-1)]
    case 1494343259:
      return [[-90, -490], ...path.slice(1)]
    case 1494936747:
      return [...path.slice(0, -1), [-101, -495], [-95, -487], [-86, -487]]
    case 1494387337:
      return [[-34.23, 43.58], [-31, 45.4], [-30, 49.3], ...path.slice(1, -1), [42.35, 36.3]]
    case 1494365996:
      return [...path.slice(0, 9), [-49, -169], [-50, -164], ...path.slice(10)]
    case 1494927691:
      return [path[0], [-171.45, 441.1]]
    default:
      return path
  }
}
// The two entrances to Jimei Court are documented. Approximate the
// unsurveyed streets between them and keep to the gap between viaduct piers.
// Use the same lines for surfacing, map strokes, vegetation exclusion and A*.
const landingX = westLanding.x
export const residenceBounds = [
  [landingX - 8, westLanding.z - 12],
  [landingX - 8, -548],
  [-351, -565],
  [-319, -566],
  [-280, -566],
  [-272, -576],
  [-273, -647],
  [-300, -651],
  [-300, -685],
  [-33, -685],
  [-33, -579],
  [-103, -579],
  [-116, -563],
  [-152, -556],
  [-250, -555],
  [-269, -549],
  [-339, -549],
  [landingX + 8, -540],
  [landingX + 8, westLanding.z - 12],
]
export const residencePaths = [
  [
    [landingX, westLanding.z],
    [landingX, -539],
    [-358, -548],
    [-350, -554],
    [-339, -557],
    [-273, -557],
    [-252, -564],
    [-154, -565],
    [-122, -570],
    [-114, -574],
    [-106, -583],
    [-99, -586],
    [-88, -586],
  ],
  [[-253, -563.5], [-263, -572], [-265, -591], [-260, -634], [-256, -650]],
  [[-224, -564], [-226, -582], [-221, -617], [-215, -650]],
  [[-174, -565], [-178, -582], [-173, -615], [-168, -650]],
  [[-264, -650], [-217, -650], [-171, -650], [-134, -651], [-109, -651]],
  [[-133, -568], [-134, -579], [-133, -605], [-129, -629], [-134, -651]],
  // Connect the bridge landing to the cross-walk between the two garden strips.
  [overpass.at(overpass.length), [-90, -610], [-90, -641], [-95, -651], [-109, -651]],
  [[-90, -586], [-78, -586], [-71, -591], [-71, -628], [-71, -645], [-77, -651], [-95, -651]],
].map((points) => centreline('garden', points))

export const roads = [
  ...survey.roads.map((r) => centreline(r.kind, approach(r), r.way)),
  ...alignments.map((r) => centreline(...r)),
  // Tie both portals to the decorated perimeter footpath and the forecourt.
  centreline('footway', [tunnel.at(0), [-242, -507], [-238.81, -494.92]]),
  centreline('footway', [tunnel.at(tunnel.length), [landingX, westLanding.z]]),
  ...residencePaths,
]
// Estimated chainages along the mapped roads. Openings and painted marks use
// the same station, including the two ends of the court-side railings.
const crosswalks = {
  472355115: [25, 101, 165],
  1494343259: [26, 103, 179, 222],
  1494357511: [27, 82],
  1494357512: [31, 146, 231, 308, 386],
  1494357513: [23, 93, 144, 198, 266, 303, 363, 411],
  1494357514: [16, 75, 155, 204, 281, 314],
  1494357515: [19, 114, 191, 246],
  1494357516: [21, 89, 167, 230],
  1494387331: [25, 71],
  1494927681: [34, 112, 188],
}
export const crossingStations = (road) => crosswalks[road.way] ?? []

// Arrival paving is aligned to each Blender portico, even for oblique wings.
// Connect to the closest visible walk ahead of the doors, never through a wall.
export function approaches(manifest) {
  const pads = [],
    links = []
  const origins = new Map(manifest.places.map(([key, x, z]) => [key, [x, z]]))
  for (const [key, name, u, y, v, , , a, style] of manifest.signs) {
    if (style !== 'light' || !manifest.radii[key]) continue
    const plaza = key === 'Museum' || key === 'Library'
    if (y > (plaza ? 8 : 5)) continue
    const [ox, oz] = origins.get(key)
    const x = ox + u,
      z = oz + v,
      c = Math.cos(a),
      s = Math.sin(a)
    const depth = plaza ? Math.max(7, Math.hypot(x, z) - 41) : 6.6
    const w = plaza && Math.abs(x) < 39 && Math.abs(x - 32) > 2 ? 8.5 : 13.4
    const lobby = plaza || key === 'Office'
    const steps = lobby || (/^(Class|NorthClass|Lab|Dorm|Boxue)/.test(key) && key !== 'BoxueFood')
    const pad = {
      x: x + s * (depth / 2 - 1.4),
      z: z + c * (depth / 2 - 1.4),
      a,
      w,
      d: depth + 2.8,
      name,
      stepWidth: lobby ? w - 1.34 : 12.45,
      stepDepth: lobby ? 6.63 : 4.37,
      raised: plaza,
      rise: steps ? (lobby ? 0.33 : 0.18) : 0,
    }
    pads.push(pad)
    if (plaza) continue
    const start = [x + 3 * s, z + 3 * c]
    let best,
      score = 48
    for (const road of roads)
      for (const line of road.segments) {
        const end = line.at(clamp(line.along(...start), 0, line.length))
        const link = segment(start, end)
        const cost = link.length + Math.abs(link.across(x, z)) * 0.75
        if (cost >= score || link.along(x, z) > 0.4) continue
        let valid = true
        for (let d = 0; d < link.length; d += 1.5) {
          const [X, Z] = link.at(d)
          if (
            inLake(X, Z, 1.65) ||
            survey.sites.some((t) => inside(t.outline, X, Z) && !t.holes.some((h) => inside(h, X, Z)))
          ) {
            valid = false
            break
          }
        }
        if (valid) {
          best = link
          score = cost
        }
      }
    if (best && best.length > 1.3) links.push(best)
  }
  // The Arts portico is oblique to the road. Its six 158 mm treads are
  // referenced to the door collider in the exported Blender manifest.
  const [ox, oz] = origins.get('Arts')
  const [u, v, , , a] = manifest.solids.Arts[0]
  pads.push({
    name: '艺术会堂',
    x: ox + u + Math.sin(a) * 4.51,
    z: oz + v + Math.cos(a) * 4.51,
    a,
    w: 31,
    d: 10,
    stepWidth: 29.75,
    stepDepth: 5.02,
    rise: 0.94,
    treadRun: 2.46,
    sideRun: 1.72,
    raised: false,
  })
  return { pads, links }
}

export const tracks = survey.fields
  .filter((f) => f.kind === 'track')
  .map(({ outline }, i) => {
    const [x, z] = i ? [263.48, -200.29] : [9.39, -370.14]
    const a = i ? 0.756 : 0.773
    const goals = [-1, 1].map((s) => segment([x, z], [x + s * Math.sin(a), z + s * Math.cos(a)]))
    return { x, z, a, outline, goals }
  })
// Fence runs have separate openings for each court.
export const courts = survey.fields
  .filter((f) => f.kind !== 'track')
  .map(({ outline, kind }) => {
    const lines = outline.map((p, i) => segment(p, outline[(i + 1) % outline.length]))
    const fence = lines
      .flatMap((l) =>
        [0, 1].map((side) =>
          segment(l.at(side ? l.length / 2 + 1 : 0), l.at(side ? l.length : l.length / 2 - 1)),
        ),
      )
      .filter((l) => l.length > 0.1)
    return { kind, outline, fence }
  })

// Fit regulation-sized markings into the mapped enclosures. Offsets are
// measured from the first boundary segment of each irregular court block.
export function pitches(kind, outline) {
  const base = segment(outline[0], outline[1])
  const at = (u, v, parallel = false) => {
    const axis = segment(base.at(u, -v), parallel ? base.at(u + 1, -v) : base.at(u, -v - 1))
    const [w, d] = { basketball: [7.5, 14], badminton: [3.05, 6.7], tennis: [5.49, 11.88], soccer: [10, 19] }[
      kind
    ]
    return { axis, w, d }
  }
  if (kind === 'basketball') {
    if (outline.length === 6)
      return [
        at(19, 9, true),
        at(55.8, 9, true),
        at(92, 9, true),
        at(38, 26, true),
        at(72, 26, true),
        at(54, 43, true),
      ]
    return [at(9.8, 19), at(9.8, 56), at(-9.8, 44.7)]
  }
  if (kind === 'badminton') return [4.5, 13.5, 22.5, 31.5].flatMap((u) => [9, 27, 45].map((v) => at(u, v)))
  return [at(base.length / 2, -base.across(...outline[2]) / 2)]
}
