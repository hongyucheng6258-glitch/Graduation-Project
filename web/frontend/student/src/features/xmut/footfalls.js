import * as T from 'three'

// Keep only the last few metres at boot-sole resolution. Recentring on
// whole texels keeps old prints motionless while the walker turns around.
const size = 256
const scale = 32
const half = size / (2 * scale)

export function createFootfalls(u) {
  const data = new Uint8Array(size * size)
  const texture = new T.DataTexture(data, size, size, T.RedFormat)
  texture.magFilter = texture.minFilter = T.LinearFilter
  texture.name = 'XMUT local footsteps'
  u.soleMap.value = texture
  const bounds = u.soleWindow.value
  const ripples = u.stepWaves.value
  const prints = []
  let x,
    z,
    flying = false,
    distance = 0,
    side = 1,
    elapsed = 0,
    refresh = 0,
    wave = 0
  function stamp(p) {
    const cx = (p.x - bounds.x) * scale - 0.5,
      cz = (p.z - bounds.y) * scale - 0.5
    const weight = 255 * Math.min(1, (p.expires - elapsed) / 5)
    for (let j = Math.max(0, Math.ceil(cz - 6)); j <= Math.min(size - 1, cz + 6); j++) {
      for (let i = Math.max(0, Math.ceil(cx - 6)); i <= Math.min(size - 1, cx + 6); i++) {
        const along = (i - cx) * p.dx + (j - cz) * p.dz
        const across = (i - cx) * p.dz - (j - cz) * p.dx
        const toe = (along - 1.7) ** 2 * 0.12 + across ** 2 * 0.31
        const heel = (along + 2.98) ** 2 * 0.52 + across ** 2 * 0.43
        const coverage = T.MathUtils.clamp(1.5 - Math.min(toe, heel), 0, 1)
        const index = j * size + i
        data[index] = Math.max(data[index], Math.round(weight * coverage))
      }
    }
  }
  function redraw() {
    while (prints.length && prints[0].expires <= elapsed) prints.shift()
    bounds.w = prints.length ? 1 : 0
    if (!prints.length) return
    const last = prints.at(-1)
    bounds.set(
      Math.round(last.x * scale) / scale - half,
      Math.round(last.z * scale) / scale - half,
      1 / (2 * half),
      1,
    )
    data.fill(0)
    for (const p of prints) stamp(p)
    texture.needsUpdate = true
    refresh = elapsed + 0.22
  }
  return {
    update(dt, position, airborne, covered, reduced, contact) {
      if (!(dt > 0)) return false
      elapsed += dt
      for (const ripple of ripples) if (ripple.z < 1) ripple.z += dt
      const dx = position.x - x,
        dz = position.z - z
      const travel = Math.hypot(dx, dz)
      x = position.x
      z = position.z
      const reset = !Number.isFinite(travel) || travel > 2.4 || airborne !== flying
      flying = airborne
      if (reset || flying || contact !== undefined) distance = 0
      else distance += travel
      const stride = 0.75 + Math.min(1, travel / dt / 9) * 0.84
      // null is an animated frame without contact. Undefined uses the
      // original first-person cadence, which has no visible skeleton.
      const step = contact === undefined ? travel > 0 && distance >= stride : !!contact && !flying && !reset
      const pack = u.climateSurface.value.y
      if (pack < 0.06 || reset) {
        prints.length = 0
        bounds.w = 0
      }
      if (reset || reduced) for (const ripple of ripples) ripple.z = 1
      if (step) {
        distance %= stride
        side *= -1
        if (!covered) {
          const vx = contact?.dx ?? dx / travel,
            vz = contact?.dz ?? dz / travel
          const fx = contact?.x ?? x + side * 0.107 * vz,
            fz = contact?.z ?? z - side * 0.107 * vx
          if (pack > 0.13) {
            if (prints.length >= 14) prints.shift()
            prints.push({ x: fx, z: fz, dx: vx, dz: vz, expires: elapsed + 8 })
          }
          if (!reduced && u.climateSurface.value.z > 0.05) {
            ripples[wave].set(fx, fz, 0)
            wave = (wave + 1) % ripples.length
          }
        }
      }
      if (prints.length && (step || elapsed >= refresh)) redraw()
      return step
    },
    dispose() {
      texture.dispose()
      u.soleMap.value = null
    },
  }
}
