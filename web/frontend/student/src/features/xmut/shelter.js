import * as T from 'three'
import { overpass, rampHeight } from './grounds.mjs'
import { tunnel, viaducts } from './tunnel.mjs'

// One texel per 0.8 m in plan, one byte per texel. Zero means open sky.
// Heights are measured from -2 m so the tunnel cap is representable too.
const width = 1408,
  height = 1536,
  density = 1.25
const left = -384,
  top = -710
const encode = (y) => Math.min(255, Math.max(1, Math.round((y + 2) * 2.5)))
export const coverShader = `
  uniform sampler2D shelterMap;
  float coverHeight(vec2 site) {
    vec2 uv=(site+vec2(384.,710.))/vec2(${width / density},${height / density});
    float code=textureLod(shelterMap,uv,0.).r;
    return code < .001 ? -12. : code*102.-2.;
  }
`

export function createShelter() {
  const data = new Uint8Array(width * height)
  const texture = new T.DataTexture(data, width, height, T.RedFormat)
  texture.name = 'XMUT precipitation shelter'
  texture.magFilter = texture.minFilter = T.LinearFilter
  let dirty = true
  function put(i, j, y) {
    const at = j * width + i
    data[at] = Math.max(data[at], encode(y))
  }
  function span(x, z, w, d, angle, y) {
    const r = Math.hypot(w, d) * 0.5
    const s = Math.sin(angle),
      c = Math.cos(angle)
    for (
      let j = Math.max(0, Math.floor((z - r - top) * density));
      j < Math.min(height, (z + r - top) * density);
      j++
    ) {
      const v = top + (j + 0.5) / density - z
      for (
        let i = Math.max(0, Math.floor((x - r - left) * density));
        i < Math.min(width, (x + r - left) * density);
        i++
      ) {
        const u = left + (i + 0.5) / density - x
        if (Math.abs(u * c - v * s) <= w * 0.5 && Math.abs(u * s + v * c) <= d * 0.5)
          put(i, j, typeof y === 'function' ? y(u, v) : y)
      }
    }
  }
  span(...tunnel.at(tunnel.length / 2), tunnel.bore, tunnel.width, 0, 0)
  span(
    ...overpass.at(overpass.length / 2),
    5.4,
    overpass.length,
    overpass.a,
    (_, v) => rampHeight(overpass.length / 2 - v) + 3.47,
  )
  for (const { angle, supports } of viaducts)
    for (const [x, z] of supports) span(x, z, 12.8, 33.02, angle, 6.37)

  // Rasterise the actual LOD0 triangles once, including canopies. An open
  // atrium stays open even when it lies inside the map's building outline.
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  function triangle(a, b, c) {
    if (Math.max(a.y, b.y, c.y) < 2.4) return
    const ux = b.x - a.x,
      uz = b.z - a.z,
      vx = c.x - a.x,
      vz = c.z - a.z
    const area = ux * vz - uz * vx
    if (Math.abs(area) < 0.036) return
    const i0 = Math.max(0, Math.ceil((Math.min(a.x, b.x, c.x) - left) * density - 0.5))
    const i1 = Math.min(width - 1, Math.floor((Math.max(a.x, b.x, c.x) - left) * density - 0.5))
    if (i0 > i1) return
    const j0 = Math.max(0, Math.ceil((Math.min(a.z, b.z, c.z) - top) * density - 0.5))
    const j1 = Math.min(height - 1, Math.floor((Math.max(a.z, b.z, c.z) - top) * density - 0.5))
    for (let j = j0; j <= j1; j++) {
      const z = top + (j + 0.5) / density - a.z
      for (let i = i0; i <= i1; i++) {
        const x = left + (i + 0.5) / density - a.x
        const u = (x * vz - z * vx) / area
        const v = (z * ux - x * uz) / area
        if (u >= -1e-6 && v >= -1e-6 && u + v <= 1.000001) put(i, j, a.y + u * (b.y - a.y) + v * (c.y - a.y))
      }
    }
  }
  return {
    texture,
    add(geometry, matrices) {
      const { position } = geometry.attributes
      const indices = geometry.index?.array
      const count = indices?.length ?? position.count
      for (const matrix of matrices) {
        for (let i = 0; i < count; i += 3) {
          a.fromBufferAttribute(position, indices ? indices[i] : i).applyMatrix4(matrix)
          b.fromBufferAttribute(position, indices ? indices[i + 1] : i + 1).applyMatrix4(matrix)
          c.fromBufferAttribute(position, indices ? indices[i + 2] : i + 2).applyMatrix4(matrix)
          triangle(a, b, c)
        }
      }
      dirty = true
    },
    flush() {
      if (dirty) texture.needsUpdate = true
      dirty = false
    },
    heightAt(x, z) {
      const i = Math.floor((x - left) * density),
        j = Math.floor((z - top) * density)
      if (i < 0 || j < 0 || i >= width || j >= height) return -Infinity
      const code = data[j * width + i]
      return code ? code / 2.5 - 2 : -Infinity
    },
  }
}
