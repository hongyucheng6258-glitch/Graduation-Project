import { CatmullRomCurve3, Vector3 } from 'three'
import { clamp, elevation, inside, survey } from './grounds.mjs'
import { tunnel, tunnelHeight } from './tunnel.mjs'

// Camera and target tracks use the campus's Y-up coordinates in metres. A
// separate aim spline lets the drone pan independently of its travel direction.
const shots = [
  ['西南大门 · 从校门启程', 0, 29, 476, 1, 6, 414],
  ['校园大道 · 沿中轴线向北', -31, 56, 339, 13, 5, 225],
  ['三鉴湖 · 湖岸与双桥', 48, 77, 196, 7, 2, 66],
  ['图文信息中心 · 弧形长廊', 12, 56, 96, -3, 15, -46],
  ['精工园 · 实验楼群', -84, 73, 123, -181, 10, 148],
  ['艺术会堂 · 林荫路', -259, 87, 100, -192, 9, -43],
  ['蜂巢花苑 · 蜂巢亭', -173, 85, -65, -35, 11, -191],
  ['田径场 · 运动区', -50, 109, -201, 22, 2, -373],
  ['集美苑 · 海翔大道两侧', -96, 149, -451, -164, 12, -636],
  ['体育馆 · 俯瞰操场', 150, 162, -476, 241, 7, -302],
  ['学生公寓六期 · 运动区东侧', 373, 134, -237, 281, 38, -319],
  ['明理园 · 教学楼群', 333, 189, 120, 126, 8, 132],
  ['集美校区 · 湖山全景', 168, 218, 343, 15, 1, 22],
  ['校园中轴线 · 回望三鉴湖', 8, 135, 465, 0, 0, 94],
]
const path = new CatmullRomCurve3(shots.map(([, x, y, z]) => new Vector3(x, y, z)))
const aim = new CatmullRomCurve3(shots.map(([, , , , x, y, z]) => new Vector3(x, y, z)))
export const flightDuration = 92
const ease = (t) => t * t * (3 - 2 * t)
const smooth = (n, target, k) => n + (target - n) * k
const angle = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
const unit = (n) => clamp(Number(n) || 0, -1, 1)
const maxPitch = 1.52

// Model bounds are in world metres, including the railings and roof equipment.
// Retain the survey-based estimate for buildings without a measured envelope.
export function makeClearance(bounds = []) {
  const measured = new Set(bounds.map(([kit]) => kit))
  const roofs = bounds.map(([, left, right, top, bottom, y]) => [left, right, top, bottom, y + 5])
  for (const { outline, floors, kit } of survey.sites) {
    if (measured.has(kit)) continue
    const xs = outline.map(([x]) => x)
    const zs = outline.map(([, z]) => z)
    roofs.push([Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), floors * 3.94 + 7])
  }
  return (x, z) => {
    let floor = 22 + elevation(x, z)
    for (const [left, right, top, bottom, y] of roofs) {
      if (y <= floor) continue
      const gap = Math.max(0, left - x, x - right, top - z, z - bottom)
      floor = Math.max(floor, y - Math.max(0, gap - 4) * 0.8)
    }
    return floor
  }
}

// Fly up through open sky. First leave the covered part of the pedestrian
// tunnel or the building passage, then reverse that move on landing.
function launchPoint(home, layout) {
  const { x, z } = home
  if (tunnelHeight(x, z) !== undefined) {
    const d = tunnel.along(x, z)
    const end = d < tunnel.length / 2 ? 0 : tunnel.length
    return { x: tunnel.at(end)[0], z }
  }
  const covered = (u, v) =>
    (Math.abs(u) < 32 && Math.abs(v - 426.12 + 0.066 * u) < 3) ||
    survey.sites.some((site) => inside(site.outline, u, v))
  if (covered(x, z) && layout.blocked) {
    // Reject a ray as soon as it meets a wall, including narrow columns.
    const rays = Array.from({ length: 48 }, (_, i) => [
      Math.sin((i * Math.PI) / 24),
      Math.cos((i * Math.PI) / 24),
    ])
    for (let d = 0.25; d <= 36 && rays.length; d += 0.25) {
      for (let i = rays.length - 1; i >= 0; i--) {
        const u = x + rays[i][0] * d
        const v = z + rays[i][1] * d
        if (layout.blocked(u, v)) rays.splice(i, 1)
        else if (!covered(u, v)) return { x: u, z: v }
      }
    }
  }
  return { x, z }
}

export function createExpedition(person, layout) {
  const clearance = makeClearance(layout.roofBounds)
  let mode = 'ground',
    altitude = 0,
    home,
    launch,
    transfer,
    orbit
  let yaw = 0,
    pitch = 0,
    flightTime = 0,
    speedX = 0,
    speedZ = 0,
    climb = 0
  const eye = new Vector3(),
    focus = new Vector3()
  const floor = (x, z) => 1.67 + layout.floorHeight(x, z)
  function pose() {
    return { x: person.x, z: person.z, y: altitude, yaw: person.yaw, pitch: person.pitch }
  }
  function resetVelocity() {
    speedX = speedZ = climb = 0
    yaw = person.yaw
    pitch = person.pitch
  }
  function place(x, z, y, azimuth, tilt) {
    person.x = x
    person.z = z
    altitude = y
    person.yaw = azimuth
    person.pitch = tilt
  }
  function begin(next) {
    const grounded = mode === 'ground'
    if (grounded) {
      altitude = floor(person.x, person.z)
      home = pose()
      launch = launchPoint(home, layout)
    }
    transfer = null
    resetVelocity()
    mode = next
    return grounded
  }
  function transition(to, seconds, entering = false, leaving = false) {
    const from = pose()
    const extra = entering || leaving ? Math.hypot(home.x - launch.x, home.z - launch.z) : 0
    transfer = {
      from,
      to,
      seconds,
      elapsed: 0,
      entering,
      leaving,
      walk: extra ? Math.min(3.2, extra / 10) : 0,
    }
  }
  function stop() {
    if (mode === 'ground') return
    place(home.x, home.z, home.y, home.yaw, home.pitch)
    mode = 'ground'
    transfer = null
    resetVelocity()
  }
  function start() {
    if (mode === 'fly') return
    if (begin('fly') || altitude < clearance(person.x, person.z)) {
      transition({ ...launch, y: Math.max(44, clearance(launch.x, launch.z)), yaw, pitch: -0.43 }, 2.15, true)
    }
  }
  function land() {
    if (mode === 'ground' || mode === 'land') return
    begin('land')
    const distance = Math.hypot(launch.x - person.x, launch.z - person.z)
    transition(home, clamp(1.9 + distance / 94, 2.1, 7.5), false, true)
  }
  function runTransfer(dt) {
    const t = transfer
    t.elapsed += dt
    const { from, to, walk, entering, leaving, seconds } = t
    if (walk && ((entering && t.elapsed < walk) || (leaving && t.elapsed >= seconds))) {
      const f = ease(clamp((entering ? t.elapsed : seconds + walk - t.elapsed) / walk, 0, 1))
      const x = smooth(home.x, launch.x, f),
        z = smooth(home.z, launch.z, f)
      place(x, z, floor(x, z), home.yaw, home.pitch)
    } else {
      const u = clamp((t.elapsed - (entering ? walk : 0)) / seconds, 0, 1)
      const k = ease(u)
      const source = entering ? launch : from
      const dest = leaving ? launch : to
      // Lift before lateral translation, then settle vertically at the end.
      const s = ease(clamp((u - (entering ? 0.38 : 0)) / (entering || leaving ? 0.62 : 1), 0, 1))
      const x = smooth(source.x, dest.x, s),
        z = smooth(source.z, dest.z, s)
      const top = Math.max(from.y, to.y, Math.min(105, Math.hypot(from.x - to.x, from.z - to.z) * 0.42))
      const f = ease(clamp((leaving ? 1 - u : u) / 0.38, 0, 1))
      let y = smooth(entering ? floor(x, z) : from.y, leaving ? floor(x, z) : to.y, k)
      if (entering || leaving) {
        const clearanceAtLaunch = Math.max(top, clearance(launch.x, launch.z))
        const raised = smooth(floor(launch.x, launch.z), clearanceAtLaunch, f)
        const across = leaving ? smooth(from.y, top, s) : smooth(top, to.y, s)
        y = f < 1 ? raised : Math.max(across, clearance(x, z))
      } else {
        y = Math.max(y, clearance(x, z))
      }
      place(x, z, y, from.yaw + angle(from.yaw, to.yaw) * k, smooth(from.pitch, to.pitch, k))
    }
    if (t.elapsed >= seconds + walk) {
      transfer = null
      if (leaving) stop()
      else resetVelocity()
    }
  }
  function shot() {
    const t = flightTime / flightDuration
    path.getPoint(t, eye)
    aim.getPoint(t, focus)
    const dx = eye.x - focus.x,
      dz = eye.z - focus.z
    return {
      x: eye.x,
      z: eye.z,
      y: Math.max(eye.y, clearance(eye.x, eye.z)),
      yaw: Math.atan2(dx, dz),
      pitch: Math.atan2(focus.y - eye.y, Math.hypot(dx, dz)),
    }
  }
  function tour() {
    const entering = begin('tour')
    flightTime = 0
    const first = shot()
    const distance = Math.hypot(first.x - person.x, first.z - person.z)
    transition(first, clamp(2.6 + distance / 120, 2.6, 8.6), entering)
  }
  function seek(delta) {
    if (mode !== 'tour' || !Number.isFinite(delta)) return
    const last = shots.length - 1
    const i = Math.round((flightTime / flightDuration) * last)
    flightTime = (clamp(i + Math.sign(delta), 0, last) / last) * flightDuration
    transition(shot(), 1.4)
  }
  function resume(saved) {
    if (!saved || !['x', 'z', 'y', 'yaw', 'pitch'].every((k) => Number.isFinite(saved[k]))) return false
    begin('fly')
    const x = clamp(saved.x, -440, 713),
      z = clamp(saved.z, -706, 552)
    place(x, z, clamp(saved.y, clearance(x, z), 250), saved.yaw, clamp(saved.pitch, -maxPitch, maxPitch))
    resetVelocity()
    return true
  }
  function orbitAround(target) {
    const entering = begin('orbit')
    const x = target?.x ?? person.x - 84 * Math.sin(yaw)
    const z = target?.z ?? person.z - 84 * Math.cos(yaw)
    const distance = Math.hypot(person.x - x, person.z - z)
    const radius = clamp(distance, 62, 138)
    const a = distance > 1 ? Math.atan2(person.x - x, person.z - z) : yaw
    const roof = layout.roofBounds?.find(([, l, r, t, b]) => x >= l && x <= r && z >= t && z <= b)
    const y = target?.y ?? (roof ? roof[5] * 0.48 : elevation(x, z) + 8)
    const h = clamp(Math.max(altitude, y + 45), 45, 211)
    orbit = { x, z, y, h, radius, a }
    const ox = x + Math.sin(a) * radius,
      oz = z + Math.cos(a) * radius
    const oy = Math.max(h, clearance(ox, oz))
    transition(
      { x: ox, z: oz, y: oy, yaw: a, pitch: Math.atan2(y - oy, radius) },
      clamp(1.4 + distance / 85, 1.6, 7),
      entering,
    )
  }
  function look(dx, dy) {
    if (mode === 'ground' || mode === 'land' || Math.abs(dx) + Math.abs(dy) < 1e-6) return
    if (mode !== 'fly') start()
    if (transfer) {
      transfer.to.yaw += dx
      transfer.to.pitch = clamp(transfer.to.pitch + dy, -maxPitch, maxPitch)
    } else {
      yaw += dx
      pitch = clamp(pitch + dy, -maxPitch, maxPitch)
    }
  }
  function update(dt, input = {}) {
    if (mode === 'ground' || input.paused || !(dt > 0)) return
    dt = Math.min(dt, 0.1)
    const strafe = unit(input.strafe),
      forward = unit(input.forward),
      lift = unit(input.lift),
      turn = unit(input.turn)
    if ((mode === 'tour' || mode === 'orbit') && Math.hypot(strafe, forward, lift, turn) > 0.05) start()
    const rate = clamp(Number(input.rate) || 1, 0.25, 3)
    if (transfer) {
      runTransfer(dt * (mode === 'tour' ? rate : 1))
      return
    }
    if (mode === 'tour') {
      flightTime = Math.min(flightDuration, flightTime + dt * rate)
      const p = shot()
      place(p.x, p.z, p.y, person.yaw + angle(person.yaw, p.yaw), p.pitch)
      if (flightTime >= flightDuration) land()
    } else if (mode === 'orbit') {
      const o = orbit
      o.a += dt * rate * 0.114
      const x = o.x + Math.sin(o.a) * o.radius,
        z = o.z + Math.cos(o.a) * o.radius
      const y = Math.max(clearance(x, z), smooth(altitude, o.h, 1 - Math.exp(-1.3 * dt)))
      place(x, z, y, person.yaw + angle(person.yaw, o.a), Math.atan2(o.y - y, o.radius))
    } else {
      yaw += turn * dt * 1.5
      person.yaw += angle(person.yaw, yaw) * (1 - Math.exp(-12 * dt))
      person.pitch = smooth(person.pitch, pitch, 1 - Math.exp(-12 * dt))
      const speed = (input.boost ? 56 : 23) / Math.max(1, Math.hypot(strafe, forward))
      const c = Math.cos(person.yaw),
        s = Math.sin(person.yaw),
        k = 1 - Math.exp(-5 * dt)
      speedX = smooth(speedX, (c * strafe - s * forward) * speed, k)
      speedZ = smooth(speedZ, (-s * strafe - c * forward) * speed, k)
      climb = smooth(climb, lift * (input.boost ? 34 : 15), k)
      person.x = clamp(person.x + speedX * dt, -440, 713)
      person.z = clamp(person.z + speedZ * dt, -706, 552)
      altitude = clamp(altitude + climb * dt, clearance(person.x, person.z), 250)
    }
  }
  return {
    start,
    stop,
    land,
    look,
    orbit: orbitAround,
    tour,
    seek,
    resume,
    update,
    get home() {
      return mode === 'ground' ? null : home
    },
    get active() {
      return mode !== 'ground'
    },
    get mode() {
      return mode
    },
    get y() {
      return altitude
    },
    get progress() {
      return flightTime / flightDuration
    },
    get caption() {
      return mode === 'tour' ? shots[Math.round((flightTime / flightDuration) * (shots.length - 1))][0] : ''
    },
  }
}
