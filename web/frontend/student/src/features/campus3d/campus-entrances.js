import * as T from 'three'
import { offset, buildings } from './campus-layout.js'

// All five entrances share one set of dynamic instance buffers. The tracks and
// transoms never move. Only the panel translation changes during a slide.
export function createEntrances(parent, art) {
  const fixed = art.batch(parent, true)
  const moving = art.batch(parent, true)
  const glass = art.glass(0.34, 0.92)
  const metal = 0x26343a
  const aluminium = 0xd1c1aa
  const doors = []
  for (const p of buildings) {
    for (const batch of [fixed, moving]) {
      batch.transform.position.set(p.x, 0, p.z)
      batch.transform.rotation.y = p.angle
    }
    const bay = p.id === 'library' ? 2.04 : 1.28
    const width = 2 * bay
    const z = p.id === 'library' ? 7.91 : 8.05
    const opening = 1.22
    fixed.box(metal, 0, 3.68, z, width * 2 + 0.14, 0.16, 0.21, 0, false)
    fixed.box(aluminium, 0, 1.044, z, width * 2, 0.035, 0.36, 0, false)
    fixed.box(glass, 0, 4.13, z - 0.14, width * 2, 0.8, 0.034, 0, false)
    for (const side of [-1, 1]) {
      fixed.box(metal, side * width, 2.37, z, 0.13, 2.79, 0.19, 0, false)
      fixed.box(metal, side * opening, 2.35, z - 0.092, 0.075, 2.57, 0.085, 0, false)
      fixed.box(glass, (side * (width + opening)) / 2, 2.34, z - 0.12, width - opening, 2.55, 0.035, 0, false)
      const x = (side * opening) / 2
      moving.box(glass, x, 2.34, z + 0.04, opening - 0.043, 2.54, 0.035, 0, false)
      for (const dx of [-1, 1])
        moving.box(metal, x + (dx * (opening - 0.049)) / 2, 2.34, z + 0.056, 0.053, 2.54, 0.086, 0, false)
      for (const y of [1.11, 3.56]) moving.box(metal, x, y, z + 0.056, opening, 0.071, 0.086, 0, false)
      moving.box(aluminium, x, 2.22, z + 0.078, opening - 0.059, 0.042, 0.016, 0, false)
      moving.box(aluminium, side * 0.145, 2.21, z + 0.136, 0.043, 0.7, 0.053, 0, false)
    }
    doors.push({ point: offset(p, 0, 11.5), angle: p.angle, progress: 0, target: 0 })
  }
  fixed.flush()
  const parts = moving.flush().map((mesh) => {
    mesh.computeBoundingSphere()
    mesh.boundingSphere.radius += 1.3
    return { mesh, closed: mesh.instanceMatrix.array.slice(), perPanel: mesh.count / (doors.length * 2) }
  })
  let changing = false
  function update(player, aerial, delta, comfort) {
    changing = false
    for (let index = 0; index < doors.length; index++) {
      const door = doors[index]
      const radius = Math.hypot(player.x - door.point.x, player.z - door.point.z)
      // Hysteresis keeps the motor still when the player hovers near the sensor.
      if (aerial || radius > 4.6) door.target = 0
      else if (radius < 3.7) door.target = 1
      if (door.progress === door.target) continue
      const step = comfort || aerial ? 1 : T.MathUtils.clamp(delta, 0, 0.15) / 0.77
      door.progress = T.MathUtils.clamp(door.progress + step * (door.target ? 1 : -1), 0, 1)
      changing ||= door.progress !== door.target
      const slide = 1.185 * T.MathUtils.smoothstep(door.progress, 0, 1)
      for (const { mesh, closed, perPanel } of parts) {
        const matrices = mesh.instanceMatrix.array
        for (let i = 0; i < 2 * perPanel; i++) {
          const offset = (index * perPanel * 2 + i) * 16
          const shift = i < perPanel ? -slide : slide
          matrices[offset + 12] = closed[offset + 12] + Math.cos(door.angle) * shift
          matrices[offset + 14] = closed[offset + 14] - Math.sin(door.angle) * shift
        }
        mesh.instanceMatrix.needsUpdate = true
      }
    }
  }
  return { update, isAnimating: () => changing }
}
