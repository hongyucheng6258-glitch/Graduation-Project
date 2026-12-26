// Distances are metres. South (+Z) is down on the map. Angles describe the outward facade normal.
export const places = [
  { id: 'hub', name: '梧桐广场', x: 0, z: 0, angle: 0, services: ['portal'], color: '#23776c' },
  {
    id: 'union',
    name: '学生活动中心',
    x: -33,
    z: -6,
    angle: 1.03,
    width: 32,
    floors: 2,
    services: ['activity', 'square', 'drawgame'],
    color: '#b75434',
  },
  {
    id: 'library',
    name: '图书馆',
    x: 34,
    z: -5,
    angle: -1.02,
    width: 42,
    floors: 4,
    services: ['partner', 'qa'],
    color: '#94672c',
  },
  {
    id: 'study',
    name: '教学楼',
    x: 0,
    z: -52,
    angle: 0,
    width: 46,
    floors: 5,
    services: ['aichat', 'code', 'wrong'],
    color: '#5265bf',
  },
  {
    id: 'life',
    name: '生活服务中心',
    x: 30,
    z: 39,
    angle: -1.84,
    width: 30,
    floors: 2,
    services: ['idle', 'lost'],
    color: '#23776c',
  },
  {
    id: 'office',
    name: '行政楼',
    x: 44,
    z: -46,
    angle: -0.35,
    width: 28,
    floors: 4,
    services: ['notice', 'message'],
    color: '#2a70b9',
  },
  { id: 'lake', name: '湖畔栈道', x: -34, z: 34, angle: 2.35, services: [] },
  { id: 'field', name: '运动场', x: -58, z: -54, angle: 0, services: [] },
]
export const buildings = places.filter((p) => p.width)
export const placeFor = (id) => places.find((p) => p.id === id || p.services.includes(id))
export const home = { x: 0.35, z: 16, yaw: 0.46, pitch: 0.092 }
export function offset(p, right, out) {
  const c = Math.cos(p.angle),
    s = Math.sin(p.angle)
  return { x: p.x + c * right + s * out, z: p.z - s * right + c * out }
}
export function approach(p) {
  return offset(p, 0, p.width ? 13 : p.id === 'lake' ? 18 : p.id === 'field' ? 17 : 6)
}
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export function locationAt(point) {
  const nearby = places.find((p) => p.width && distance(point, approach(p)) < 11)
  if (nearby) return nearby
  if (distance(point, placeFor('lake')) < 21) return placeFor('lake')
  if (point.x < -32 && point.z < -27) return placeFor('field')
  return places[0]
}

export function createGround() {
  const disks = [
    { x: 0, z: 0, r: 4.6 },
    { x: -34, z: 34, r: 16.7 },
  ]
  const blocks = buildings.map((b) => ({ ...b, c: Math.cos(b.angle), s: Math.sin(b.angle) }))
  function walkable(x, z) {
    if (x < -84 || x > 61 || z < -77 || z > 65) return false
    for (const b of blocks) {
      const dx = x - b.x,
        dz = z - b.z
      const across = Math.abs(dx * b.c - dz * b.s),
        front = dx * b.s + dz * b.c
      if (across < b.width / 2 + 0.85 && front > -8.7 && front < (across < 8.7 ? 11.8 : 9)) return false
    }
    for (const o of disks) if ((x - o.x) ** 2 + (z - o.z) ** 2 < o.r * o.r) return false
    return true
  }
  function clear(a, b) {
    const count = Math.ceil(distance(a, b) * 3)
    for (let k = 1; k < count; k++)
      if (!walkable(a.x + ((b.x - a.x) * k) / count, a.z + ((b.z - a.z) * k) / count)) return false
    return true
  }
  // Route on a coarse grid only when the direct path is blocked, then remove unnecessary turns.
  function path(start, end) {
    if (clear(start, end)) return [start, end]
    const queue = [{ ...start, cost: 0, score: 0 }],
      best = new Map()
    while (queue.length) {
      queue.sort((a, b) => b.score - a.score)
      const here = queue.pop()
      if (clear(here, end)) {
        const route = [end]
        for (let node = here; node; node = node.prev) {
          if (node.prev && clear(node.prev, route[0])) continue
          route.unshift(node)
        }
        return route
      }
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          if (!i && !j) continue
          const next = { x: Math.round(here.x / 2) * 2 + 2 * i, z: Math.round(here.z / 2) * 2 + 2 * j }
          const key = next.x * 1000 + next.z,
            cost = here.cost + distance(here, next)
          if (cost >= (best.get(key) ?? Infinity) || !walkable(next.x, next.z) || !clear(here, next)) continue
          best.set(key, cost)
          queue.push({ ...next, cost, score: cost + distance(next, end), prev: here })
        }
    }
    return null
  }
  return { walkable, path, disks }
}
