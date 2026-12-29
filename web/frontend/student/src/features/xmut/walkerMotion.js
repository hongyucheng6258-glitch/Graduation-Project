import { clamp } from './grounds.mjs'
import clips from './strides.json' with { type: 'json' }

const TAU = 2 * Math.PI
const blend = (a, b, k) => a + (b - a) * k
const ease = (t) => t * t * (3 - 2 * t)
const delta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
const turn = (a, b, k) => a + delta(a, b) * k
const foot = () => ({
  x: 0,
  z: 0,
  lift: 0,
  along: 0,
  across: 0,
  pitch: 0,
  height: 0,
  locked: false,
  swing: 0,
  rise: 0,
})

export function groundSpeed(third, running, touch, stroll = false) {
  if (third) return running ? 4.55 : stroll ? 1.32 : 1.78
  if (running) return 9.4
  return touch ? 5.8 : 4.7
}

// Sample the periodic Blender control curves in millimetres/milliradians.
// A single normalized phase survives the transition between all three strides.
function sample(clip, key, t) {
  const values = clip.controls[key]
  const u = t * values.length,
    i = Math.floor(u)
  return blend(values[i], values[(i + 1) % values.length], u - i) * 0.001
}
export function motionAt(g, key, phase = g.phase) {
  const brisk = sample(clips.brisk, key, phase)
  return g.run > 0
    ? blend(brisk, sample(clips.run, key, phase), g.run)
    : blend(sample(clips.walk, key, phase), brisk, g.brisk)
}

export function createGait() {
  let lastX,
    lastZ,
    savedHeading,
    velocity = 0,
    airTime = 0
  const gait = {
    floor: 0,
    heading: 0,
    phase: 0.25,
    weight: 0,
    brisk: 0,
    run: 0,
    turn: 0,
    jump: 0,
    flight: 0,
    prepare: 0,
    land: 0,
    rest: 0,
    feet: [foot(), foot()],
    contact: null,
    reset: true,
  }
  return {
    gait,
    jump() {
      if (airTime > 0 || gait.land > 0.4) return false
      airTime = 0.001
      return true
    },
    reset(heading) {
      lastX = lastZ = undefined
      savedHeading = heading
      airTime = 0
    },
    advance(dt, p, floor, grounded = true) {
      const dx = p.x - lastX,
        dz = p.z - lastZ
      const travel = Math.hypot(dx, dz)
      lastX = p.x
      lastZ = p.z
      const reset = !Number.isFinite(travel) || travel > 2.4
      gait.floor = floor(p.x, p.z)
      gait.reset = reset
      gait.contact = null
      if (reset) {
        gait.heading = Number.isFinite(savedHeading) ? savedHeading : p.yaw + Math.PI
        savedHeading = undefined
        gait.phase = 0.25
        velocity = gait.turn = gait.weight = gait.run = gait.brisk = gait.rest = gait.land = airTime = 0
      }
      if (!grounded) airTime = 0
      const moved = !reset && dt > 0 && travel > 0.0001 && grounded
      const desired = moved ? Math.atan2(dx, dz) : gait.heading
      if (dt > 0) {
        const follow = 1 - Math.exp(-dt * 18)
        gait.turn = blend(gait.turn, clamp(delta(gait.heading, desired) * 2.3, -1, 1), 1 - Math.exp(-dt * 11))
        gait.heading = turn(gait.heading, desired, follow)
        velocity = blend(velocity, moved ? travel / dt : 0, follow)
        gait.weight = blend(gait.weight, clamp(velocity / 0.62, 0, 1), follow)
        gait.brisk = ease(clamp((velocity - 1.32) / 0.46, 0, 1))
        gait.run = ease(clamp((velocity - 1.92) / 1.65, 0, 1))
        gait.rest = moved || airTime ? 0 : gait.rest + dt
        gait.land *= Math.exp(-dt * 11)
      }
      let landing = false
      if (airTime && (airTime += dt) >= 0.68) {
        airTime = 0
        gait.land = 1
        landing = true
      }
      gait.prepare = airTime < 0.085 ? Math.sin((Math.PI * airTime) / 0.085) : 0
      gait.flight = clamp((airTime - 0.085) / 0.595, 0, 1)
      gait.jump = 4 * 0.55 * gait.flight * (1 - gait.flight)
      const stride =
        blend(blend(clips.walk.step, clips.brisk.step, gait.brisk), clips.run.step, gait.run) +
        clamp((velocity - 4.55) * 0.095, 0, 0.46)
      const prev = gait.phase
      if (moved && !airTime) gait.phase = (prev + travel / (stride * 2)) % 1
      const facingX = Math.sin(gait.heading),
        facingZ = Math.cos(gait.heading)
      const support = blend(
        blend(clips.walk.support, clips.brisk.support, gait.brisk),
        clips.run.support,
        gait.run,
      )
      const reach = stride * support
      for (let i = 0; i < 2; i++) {
        const f = gait.feet[i],
          side = 1 - 2 * i
        const phase = (gait.phase + i * 0.5) % 1
        const t = clamp((phase - support) / (1 - support), 0, 1)
        const swing = reach * (2 * ease(t) - 1) - stride * (1 - support) * t * (1 - t) * (1 - 2 * t)
        const along = phase < support ? reach - phase * stride * 2 : swing
        const spring = gait.jump / 0.55
        f.along = blend(along * gait.weight, 0.18 * side, spring)
        f.across = side * (0.097 - 0.022 * gait.run)
        f.lift = motionAt(gait, 'lift', phase) * gait.weight * (1 - spring) + spring * (0.155 + 0.062 * side)
        f.pitch = motionAt(gait, 'toe', phase) * gait.weight * (1 - spring) + 0.24 * spring
        f.swing = motionAt(gait, 'swing', phase)
        f.rise = motionAt(gait, 'rise', phase)
        let x = p.x + facingX * f.along + f.across * facingZ
        let z = p.z + facingZ * f.along - f.across * facingX
        const touched = moved && phase < (prev + i * 0.5) % 1 && !airTime
        // Keep the plant in world space. Release it on a pivot, teleport,
        // loss of support or braking before it can pull the knee inside out.
        const stance =
          grounded && !reset && !airTime && phase < support && gait.weight > 0.88 && velocity > 0.46
        if (stance && f.locked && !touched && (x - f.x) ** 2 + (z - f.z) ** 2 < 0.105 ** 2) {
          x = f.x
          z = f.z
          f.along = (x - p.x) * facingX + (z - p.z) * facingZ
          f.across = (x - p.x) * facingZ - (z - p.z) * facingX
        }
        f.locked = stance
        f.x = x
        f.z = z
        f.height = floor(x, z)
        if (touched || (landing && !i))
          gait.contact = { x, z, dx: facingX, dz: facingZ, run: gait.run, landing }
      }
      return gait
    },
  }
}

// Collisions contract the boom immediately; only unobstructed extension
// eases back out. Test the swept line, not just the final camera location.
export function followCamera(camera, p, layout, gait, dt, state, distance, reduced, shoulder) {
  const snap = gait.reset || reduced || state.range === undefined || shoulder === undefined || !dt
  const swivel = snap ? 1 : 1 - Math.exp(-dt * 26)
  state.yaw = snap ? p.yaw : turn(state.yaw, p.yaw, swivel)
  state.pitch = snap ? p.pitch : blend(state.pitch, p.pitch, swivel)
  const wanted = shoulder === 'left' ? -1 : shoulder === 'right' ? 1 : 0
  state.side = snap ? wanted : blend(state.side, wanted, 1 - Math.exp(-dt * 10))
  const pitch = clamp(state.pitch - 0.227, -1.14, 0.32)
  const sy = Math.sin(state.yaw),
    cy = Math.cos(state.yaw)
  const base = gait.floor
  const target = base + 1.24 + gait.jump * 0.6 + clamp(2.2 - distance, 0, 0.8) * 0.25
  const instant = gait.reset || reduced || state.range === undefined
  const smoothing = instant ? 1 : 1 - Math.exp(-dt * 9)
  state.height = instant ? target : blend(state.height, target, 1 - Math.exp(-dt * 16))
  const desired = distance * (camera.aspect < 0.75 ? 0.83 : 1)
  const limit = instant ? desired : blend(state.range, desired, smoothing)
  let radius = limit
  const c = Math.cos(pitch),
    s = Math.sin(pitch)
  // Retract the lateral offset together with the boom. Sweep the actual
  // diagonal path so a shoulder camera cannot cross a projecting corner.
  const offset = state.side * Math.min(0.51 / desired, camera.aspect * 0.178)
  const stepX = sy * c + cy * offset,
    stepZ = cy * c - sy * offset
  // The near plane needs some clearance on the outside of turns.
  const hit = layout.cameraBlocked ?? layout.blocked
  for (let r = 0.11; r <= limit + 0.18; r += 0.095) {
    const x = p.x + stepX * r,
      z = p.z + stepZ * r
    if (
      hit(x, z) ||
      (offset && (hit(x + cy * 0.095, z - sy * 0.095) || hit(x - cy * 0.095, z + sy * 0.095)))
    ) {
      radius = Math.max(0, r - 0.21)
      break
    }
  }
  state.range = radius
  if (radius < 0.69) {
    camera.position.set(p.x, base + 1.63 + gait.jump, p.z)
    camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ')
    return false
  }
  const x = p.x + stepX * radius,
    z = p.z + stepZ * radius
  let y = Math.max(state.height - s * radius, layout.floorHeight(x, z) + 0.34)
  if (layout.cameraCeiling) y = Math.min(y, layout.cameraCeiling(x, z))
  camera.position.set(x, y, z)
  camera.rotation.set(Math.atan2(state.height - y, radius * c), state.yaw, 0, 'YXZ')
  return true
}

export const cycleAngle = (gait) => gait.phase * TAU
