import * as T from 'three'
import { ambientField } from './soundscape.js'

// CPU equivalent of the two broad height samples in the paving shader.
// Fine aggregate and edge occlusion remain in the fragment shader only.
export function puddleAt(map, x, z, level) {
  if (!map || level <= 0.015) return 0
  const { width: n, data } = map.image
  function sample(u, v) {
    const i = Math.floor((u - Math.floor(u)) * n)
    const j = Math.floor((v - Math.floor(v)) * n)
    return data[i + j * n] / 255
  }
  const hollow = sample(0.031 * x, 0.043 * z)
  const detail = sample(0.043 * x - 0.109 * z, 0.109 * x + 0.043 * z)
  return (
    T.MathUtils.smoothstep(0.68 * hollow + 0.32 * detail + 0.288 * level, 0.763, 0.816) *
    T.MathUtils.smoothstep(level, 0.015, 0.44)
  )
}

// Two short, overlapping impulse bursts. No emitters or timers survive
// switching characters, entering a roofed space, or leaving third person.
export function walkerSplash(scene, layout, basins, keep) {
  const size = 18
  const positions = new T.Float32BufferAttribute(new Float32Array(2 * size * 3), 3)
  positions.setUsage(T.DynamicDrawUsage)
  const geometry = keep(new T.BufferGeometry())
  geometry.setAttribute('position', positions)
  const mat = keep(
    new T.PointsMaterial({
      color: 0xc6e4f2,
      opacity: 0.68,
      transparent: true,
      depthWrite: false,
      size: 0.016,
      sizeAttenuation: true,
    }),
  )
  const drops = new T.Points(geometry, mat)
  drops.name = 'Foot splashes'
  drops.frustumCulled = false
  drops.layers.set(1)
  scene.add(drops)
  const bursts = [{ age: 1 }, { age: 1 }]
  let next = 0
  function hide() {
    for (const b of bursts) b.age = 1
    drops.visible = false
  }
  hide()
  function tick(dt, contact, surface, day, enabled) {
    if (!enabled || surface.z < 0.05 || surface.y > 0.16) {
      hide()
      return
    }
    if (contact) {
      const { x, z, dx, dz, run, landing } = contact
      const depth = puddleAt(basins, x, z, surface.z)
      if (depth > 0.04 && ambientField({ x, z }).floor === 'stone') {
        const height = layout.floorHeight(x, z)
        const strength = depth * (landing ? 1.48 : 0.67 + 0.45 * run)
        Object.assign(bursts[next], { x, z, dx, dz, height, strength, age: 0 })
        next = 1 - next
      }
    }
    let count = 0
    for (const b of bursts) {
      b.age += dt
      if (b.age > 0.44) continue
      for (let j = 0; j < size; j++) {
        const t = b.age - (j % 3) * 0.009
        const speed = 0.56 + 0.15 * (j % 6)
        const rise = t * ((0.83 + 0.24 * (j % 5)) * b.strength - 4.91 * t)
        if (t < 0 || rise < 0) continue
        const distance = 0.049 + speed * t
        const x = Math.cos(j * 2.4) * distance,
          z = Math.sin(j * 2.4) * distance * 0.81 + 0.042
        positions.setXYZ(
          count++,
          b.x + x + b.dx * t * 0.35,
          b.height + 0.014 + rise,
          b.z + z + b.dz * t * 0.35,
        )
      }
    }
    drops.visible = count > 0
    if (count) {
      mat.opacity = 0.28 + 0.46 * day
      geometry.setDrawRange(0, count)
      positions.needsUpdate = true
    }
  }
  return { tick, hide, dispose: () => drops.removeFromParent() }
}
