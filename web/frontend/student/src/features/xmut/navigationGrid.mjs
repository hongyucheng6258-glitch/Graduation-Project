import { createLayout } from './layout.mjs'
import { bridges, clamp, entrances, inside, overpass, roads, survey } from './grounds.mjs'
import { tunnel } from './tunnel.mjs'

// One metre cells aligned to the integer axes of the overpass and tunnel.
// Leave a guard ring beyond the campus, the gate and the off-campus proxies.
const minX = -390,
  maxX = 700,
  minZ = -690,
  maxZ = 496
const width = maxX - minX + 1
const size = width * (maxZ - minZ + 1)
const cell = (x, z) => x - minX + (z - minZ) * width
const px = (id) => minX + (id % width)
const pz = (id) => minZ + Math.floor(id / width)
const point = (id) => ({ x: px(id), z: pz(id) })
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const directions = [1, -1, width, -width, width + 1, -width - 1, 1 - width, width - 1]

// Rasterise the rendered network just once. Terrain outside these strips
// remains reachable for landing, rerouting and walking to a building door.
function routeCosts(layout) {
  const direct = new Uint8Array(size).fill(38)
  const scenic = new Uint8Array(size).fill(58)
  function paint(x, z, base, view) {
    const id = cell(x, z)
    direct[id] = Math.min(direct[id], base)
    scenic[id] = Math.min(scenic[id], view)
  }
  function strip(line, w, base, view) {
    const { x, z, length, s, c } = line
    const endX = x + length * s,
      endZ = z + length * c
    const left = Math.floor(Math.min(x, endX) - w),
      right = Math.ceil(Math.max(x, endX) + w)
    const top = Math.floor(Math.min(z, endZ) - w),
      bottom = Math.ceil(Math.max(z, endZ) + w)
    for (let u = left; u <= right; u++) {
      for (let v = top; v <= bottom; v++) {
        const along = (u - x) * s + (v - z) * c
        const across = Math.abs((u - x) * c - (v - z) * s)
        if (along < -0.8 || along > length + 0.8 || across > w) continue
        const edge = across > w - 0.75 ? 3 : 0
        paint(u, v, base + edge, view + edge)
      }
    }
  }
  for (const r of roads) {
    const path = ['garden', 'footway', 'shade'].includes(r.kind)
    for (const line of r.segments) {
      const shore = line.x > -100 && line.x < 96 && line.z > 0 && line.z < 139
      strip(line, r.width / 2, 10, path || shore ? 10 : 18)
    }
  }
  for (const line of [...bridges, overpass, tunnel]) strip(line, 1.93, 10, 10)
  for (const line of layout.links) strip(line, 1.75, 10, 14)
  for (const c of layout.crossings) {
    const r = roads.find((r) => r.way === c.way)
    const [x, z, a] = r.sample(c.d, -c.w / 2 - 1.5)
    strip({ x, z, length: c.w + 3, s: Math.cos(a), c: -Math.sin(a) }, 2, 10, 10)
  }
  for (const p of [...layout.pads, ...entrances]) {
    const s = Math.sin(p.a),
      c = Math.cos(p.a)
    strip({ x: p.x - (p.d * s) / 2, z: p.z - (p.d * c) / 2, s, c, length: p.d }, p.w / 2, 10, 14)
  }
  for (const ring of survey.paved) {
    const xs = ring.map((p) => p[0]),
      zs = ring.map((p) => p[1])
    const left = Math.floor(Math.min(...xs)),
      right = Math.ceil(Math.max(...xs))
    const top = Math.floor(Math.min(...zs)),
      bottom = Math.ceil(Math.max(...zs))
    for (let x = left; x <= right; x++)
      for (let z = top; z <= bottom; z++) if (inside(ring, x, z)) paint(x, z, 11, 15)
  }
  for (let x = -48; x <= 48; x++) for (let z = 404; z < 486; z++) paint(x, z, 10, 11)
  for (let x = -65; x <= 65; x++)
    for (let z = -69; z <= 42; z++) if (Math.hypot(x, z) < (z > 0 ? 40 : 67)) paint(x, z, 10, 11)
  return { direct, scenic }
}

// A binary min-heap. On decrease-key the newer item wins; stale entries
// are ignored by the closed mask. Storage grows only with the open frontier.
function frontier() {
  const ids = [],
    keys = []
  function push(id, key) {
    let child = ids.length
    while (child > 0) {
      const parent = (child - 1) >> 1
      if (keys[parent] <= key) break
      ids[child] = ids[parent]
      keys[child] = keys[parent]
      child = parent
    }
    ids[child] = id
    keys[child] = key
  }
  function pop() {
    const id = ids[0]
    const end = ids.pop(),
      priority = keys.pop()
    if (ids.length) {
      let parent = 0
      for (;;) {
        let child = parent * 2 + 1
        if (child >= ids.length) break
        if (child + 1 < ids.length && keys[child + 1] < keys[child]) child++
        if (keys[child] >= priority) break
        ids[parent] = ids[child]
        keys[parent] = keys[child]
        parent = child
      }
      ids[parent] = end
      keys[parent] = priority
    }
    return id
  }
  return { push, pop, ids }
}

export function createPlanner(manifest) {
  const layout = createLayout(manifest)
  const { blocked } = layout
  const { direct, scenic } = routeCosts(layout)
  const open = new Uint8Array(size)
  const closed = new Uint8Array(size)
  const prev = new Int32Array(size)
  const cost = new Float32Array(size)
  const avoid = new Map()
  // A small clearance keeps smoothing and axis-separated manual steps off
  // fences. Only cells reached by the search touch the actual collision grid.
  function usable(id) {
    if (!open[id]) {
      const x = px(id),
        z = pz(id)
      open[id] =
        blocked(x, z) ||
        blocked(x - 0.19, z) ||
        blocked(x + 0.19, z) ||
        blocked(x, z - 0.19) ||
        blocked(x, z + 0.19)
          ? 2
          : 1
    }
    return open[id] === 1
  }

  // Always verify the final polyline using the exact collision callback.
  // Gaps through diagonal rails and chamfered corners can be sub-cell.
  function clear(a, b, margin = 0) {
    const length = dist(a, b)
    const n = Math.max(1, Math.ceil(length / 0.09))
    const dx = b.x - a.x,
      dz = b.z - a.z
    const u = (margin * dz) / (length || 1),
      v = (-margin * dx) / (length || 1)
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        x = a.x + t * dx,
        z = a.z + t * dz
      if (blocked(x, z) || (margin && (blocked(x + u, z + v) || blocked(x - u, z - v)))) return false
    }
    return true
  }

  // Spiral outward from a proposed aerial landing or an exact start point.
  // Route endpoints must see their connection to the grid without teleporting.
  function closest(target, connect) {
    const x = clamp(Math.round(target.x), minX, maxX),
      z = clamp(Math.round(target.z), minZ, maxZ)
    let found = null,
      best = Infinity
    function test(u, v) {
      if (u < minX || u > maxX || v < minZ || v > maxZ) return
      const distance = (u - target.x) ** 2 + (v - target.z) ** 2
      if (distance >= best) return
      const id = cell(u, v)
      if (!usable(id)) return
      if (connect && !clear(target, { x: u, z: v })) return
      best = distance
      found = id
    }
    const limit = connect ? 8 : Math.max(width, maxZ - minZ + 1)
    for (let r = 0; r <= limit; r++) {
      for (let h = -r; h <= r; h++) {
        test(x + h, z - r)
        if (r) test(x + h, z + r)
        if (Math.abs(h) < r) {
          test(x - r, z + h)
          test(x + r, z + h)
        }
      }
      if (found !== null && (r + 0.5) ** 2 >= best) return found
      if (
        found !== null &&
        (target.x !== clamp(target.x, minX, maxX) || target.z !== clamp(target.z, minZ, maxZ))
      )
        return found
    }
    return found
  }
  const valid = ({ x, z }) => Number.isFinite(x) && Number.isFinite(z)
  function nearest(target) {
    if (!valid(target)) return null
    const { x, z } = target
    if (
      !blocked(x, z) &&
      !blocked(x - 0.19, z) &&
      !blocked(x + 0.19, z) &&
      !blocked(x, z + 0.19) &&
      !blocked(x, z - 0.19)
    )
      return { x, z }
    const id = closest({ x: clamp(x, minX, maxX), z: clamp(z, minZ, maxZ) }, false)
    return id === null ? null : point(id)
  }

  function search(start, end, weights) {
    const gx = px(end),
      gz = pz(end)
    cost.fill(Infinity)
    closed.fill(0)
    const queue = frontier()
    cost[start] = 0
    prev[start] = -1
    queue.push(start, 0)
    while (queue.ids.length) {
      const u = queue.pop()
      if (u === end) {
        const raw = []
        for (let p = u; p !== -1; p = prev[p]) raw.push(p)
        return raw.reverse()
      }
      if (closed[u]) continue
      closed[u] = 1
      const forbidden = avoid.get(u) ?? 0
      for (let i = 0; i < 8; i++) {
        const v = u + directions[i]
        if (closed[v] || forbidden & (1 << i)) continue
        const step = (weights[u] + weights[v]) * (i >= 4 ? Math.SQRT1_2 : 0.5)
        const price = cost[u] + step
        if (price >= cost[v] || !usable(v)) continue
        // No corner-cutting through two obstacles touching on the diagonal.
        if (i >= 4 && (!usable(u + directions[i % 2]) || !usable(v - directions[i % 2]))) continue
        prev[v] = u
        cost[v] = price
        const dx = Math.abs(gx - px(v)),
          dz = Math.abs(gz - pz(v))
        const h = 10 * (Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz))
        queue.push(v, price + h)
      }
    }
    return null
  }
  function shortcut(a, b, maxPrice, weights) {
    const n = Math.ceil(dist(a, b) * 2)
    let price = 0
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n
      price += weights[cell(Math.round(a.x + (b.x - a.x) * t), Math.round(a.z + (b.z - a.z) * t))]
    }
    return price * dist(a, b) <= n * (maxPrice * 1.06 + 2)
  }
  function smooth(raw, start, end, weights) {
    const path = [start]
    const first = point(raw[0]),
      last = point(raw.at(-1))
    if (dist(start, first) > 1e-5) path.push(first)
    for (let i = 0; i < raw.length - 1;) {
      const a = point(raw[i])
      let j = Math.min(i + 56, raw.length - 1)
      for (; j > i + 1; j--) {
        const b = point(raw[j])
        if (shortcut(a, b, cost[raw[j]] - cost[raw[i]], weights) && clear(a, b, 0.15)) break
      }
      path.push(point(raw[j]))
      i = j
    }
    if (dist(last, end) > 1e-5) path.push(end)
    if (path.length > 2 && dist(start, path[1]) <= 0.8 && clear(start, path[2])) path.splice(1, 1)
    if (path.length > 2 && dist(end, path.at(-2)) <= 0.8 && clear(path.at(-3), end)) path.splice(-2, 1)
    return path
  }
  function route(from, to, mode = 'short') {
    if (!valid(from) || !valid(to) || blocked(from.x, from.z) || blocked(to.x, to.z)) return null
    const start = { x: from.x, z: from.z },
      end = { x: to.x, z: to.z }
    const metres = dist(start, end)
    if (metres <= 5 && clear(start, end)) return { points: [start, end], metres }
    const a = closest(start, true),
      b = closest(end, true)
    if (a === null || b === null) return null
    const weights = mode === 'scenic' ? scenic : direct
    // Refine only edges used by the solution instead of sweeping every
    // outgoing segment of over a million cells. Remember invalid edges.
    for (let retry = 0; retry < 10; retry++) {
      const raw = search(a, b, weights)
      if (!raw) return null
      let invalid = false
      for (let i = 1; i < raw.length; i++) {
        const u = raw[i - 1],
          v = raw[i]
        if (clear(point(u), point(v), 0.12)) continue
        const dir = directions.indexOf(v - u)
        avoid.set(u, (avoid.get(u) ?? 0) | (1 << dir))
        avoid.set(v, (avoid.get(v) ?? 0) | (1 << (dir ^ 1)))
        invalid = true
      }
      if (invalid) continue
      const points = smooth(raw, start, end, weights)
      return { points, metres: points.slice(1).reduce((sum, p, i) => sum + dist(p, points[i]), 0) }
    }
    return null
  }
  return { route, nearest }
}
