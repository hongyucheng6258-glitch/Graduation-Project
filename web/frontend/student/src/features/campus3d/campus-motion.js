import { approach, distance } from './campus-layout.js'

export const clamp = (n, min, max) => Math.min(max, Math.max(min, n))
export const turn = (a, b, f) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f
export const heading = (a, b) => Math.atan2(b.x - a.x, a.z - b.z)
export const smooth = (t) => t * t * (3 - 2 * t)

// Offline measurements of the lowest skinned shoe vertex, in millimetres.
// The two rigs repeat the contact curve once per half-stride.
const casualSole = [-12, -14, -18, -21, -22, -21, -12, -2, 0, 0, 0, 0, 0, 0, 0, 0, 0, -2, -5, -9]
const studentSole = [-14, -24, -30, -33, -33, -29, -25, -21, -16, -14, -10, -5, 7, 6, 4, 4, 3, 5, 7, -3]

// Only correct the stance phase. Positive heights during flight stay untouched.
const runningSole = [-37, -51, -56, -56, -49, -40, -29, -19, -9, -2, 0, 0, 0, 0, 0, 0, 0, 0, 0, -16]

export function soleLift(cycle, casual = false, running = false) {
  const sole = casual ? casualSole : running ? runningSole : studentSole
  const sample = 2 * cycle * sole.length
  const i = Math.floor(sample)
  const a = sole[i % sole.length],
    b = sole[(i + 1) % sole.length]
  return -(a + (b - a) * (sample - i)) * 0.001
}

// Small swept steps prevent a fast bike or a slow frame from tunnelling through railings.
export function sweep(position, dx, dz, walkable) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.16))
  for (let n = 0; n < steps; n++) {
    if (walkable(position.x + dx / steps, position.z)) position.x += dx / steps
    if (walkable(position.x, position.z + dz / steps)) position.z += dz / steps
  }
}

export function makeRoute(ground, start, place, serviceId, mode, speed) {
  const dest = approach(place)
  // Never keep a reference to the mutable camera position in a path.
  const points = ground.path({ x: start.x, z: start.z }, dest)
  if (!points) return null
  const lengths = points.slice(1).map((p, i) => distance(points[i], p))
  const total = lengths.reduce((v, n) => v + n, 0)
  return {
    points,
    lengths,
    next: 1,
    total,
    remaining: total,
    place,
    serviceId,
    mode,
    dest,
    speed,
    duration: clamp(total / speed, 1.35, 15),
    elapsed: 0,
    pitch: start.pitch,
  }
}

// Manual guidance follows the nearest segment and replans if the walker takes a different turn.
export function followRoute(plan, ground, position) {
  let nearest = Infinity,
    progress = 0,
    before = 0
  for (let i = 0; i < plan.lengths.length; i++) {
    const len = plan.lengths[i]
    const a = plan.points[i],
      b = plan.points[i + 1]
    const dx = b.x - a.x,
      dz = b.z - a.z
    const t = clamp(((position.x - a.x) * dx + (position.z - a.z) * dz) / (len * len || 1), 0, 1)
    const miss = Math.hypot(a.x + t * dx - position.x, a.z + t * dz - position.z)
    if (miss < nearest) {
      nearest = miss
      progress = before + t * len
      plan.next = i + 1
    }
    before += len
  }
  while (plan.next < plan.points.length - 1 && distance(position, plan.points[plan.next]) < 0.85) plan.next++
  plan.remaining = plan.total - progress + nearest
  if (nearest < 2.3) return false
  const rerouted = makeRoute(ground, position, plan.place, plan.serviceId, 'manual', plan.speed)
  if (!rerouted) return false
  Object.assign(plan, rerouted)
  return true
}

export function advanceRoute(plan, position, dt) {
  plan.elapsed += dt
  const t = Math.min(1, plan.elapsed / plan.duration)
  const f = smooth(t)
  let travel = f * plan.total
  plan.remaining = plan.total - travel
  for (let i = 0; i < plan.lengths.length; i++) {
    const a = plan.points[i],
      b = plan.points[i + 1],
      len = plan.lengths[i]
    if (!len || travel > len) {
      travel -= len
      continue
    }
    const k = travel / len
    position.x = a.x + (b.x - a.x) * k
    position.z = a.z + (b.z - a.z) * k
    const next = plan.points[i + 2]
    const headingOut = next ? heading(b, next) : -plan.place.angle
    const look = turn(heading(a, b), headingOut, smooth(clamp(1 - (len - travel) / Math.min(4, len), 0, 1)))
    position.yaw = turn(position.yaw, look, 1 - Math.exp(-dt * 8))
    position.pitch = plan.pitch * (1 - f) + 0.055 * f
    break
  }
  return t === 1
}

// Back the camera up only as far as the first wall or tree behind the avatar.
export function chaseDistance(position, requested, walkable) {
  const x = -Math.sin(position.yaw),
    z = Math.cos(position.yaw)
  for (let d = 0.32; d <= requested; d += 0.18)
    if (!walkable(position.x + x * d, position.z + z * d)) return Math.max(0, d - 0.22)
  return requested
}

export function deviceQuality({ cores, memory, coarse, maxTextureSize, software }) {
  if (software || cores <= 2 || memory <= 2 || maxTextureSize < 4096) return 'low'
  if (coarse || cores < 8 || memory < 8 || maxTextureSize < 8192) return 'balanced'
  return 'high'
}

// Only sustained frame pressure changes resolution. Single shader compilations and tab
// switches must not demote the quality level or repeatedly reallocate render buffers.
export function createFrameBudget() {
  let scale = 1,
    last = 0,
    elapsed = 0,
    frames = 0,
    stalls = 0,
    slow = 0,
    fast = 0
  function reset(clearScale = false) {
    last = elapsed = frames = stalls = slow = fast = 0
    if (clearScale) scale = 1
  }
  function sample(now, adaptive, target = 60) {
    const delta = last ? now - last : 0
    last = now
    if (delta > 400 || delta <= 0) {
      elapsed = frames = stalls = slow = fast = 0
      return
    }
    elapsed += delta
    if (delta > 1500 / target) stalls++
    frames++
    if (elapsed < 950) return
    const fps = (1000 * frames) / elapsed
    const uneven = target > 30 && stalls / frames > 0.085
    elapsed = frames = stalls = 0
    const prev = scale
    if (adaptive) {
      // A few long frames during a camera turn matter even when the mean
      // looks good. Only react to two consecutive busy windows.
      slow = fps < target * (target > 30 ? 0.89 : 0.73) || uneven ? slow + 1 : 0
      fast = fps > target * 0.954 && !uneven ? fast + 1 : 0
      if (slow >= 2) {
        scale = Math.max(0.64, scale - (fps < target * 0.73 ? 0.12 : 0.06))
        slow = 0
      }
      if (fast >= 5) {
        scale = Math.min(1, scale + 0.06)
        fast = 0
      }
    }
    return { fps: Math.round(fps), changed: prev !== scale }
  }
  return {
    sample,
    reset,
    get scale() {
      return scale
    },
  }
}
