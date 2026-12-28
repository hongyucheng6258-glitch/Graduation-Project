// Court geometry is shared by the Three.js surface batches and the Blender
// plan. Distances are fitted to the photo, relative to the 32.8 m kerb.
import { polar, promenadeEdges, TAU } from './grounds.mjs'

export function buildCourt(strip, paving, grass) {
  for (const [x, z, r] of [
    [2.18, 5.42, 16.34],
    [4.23, 1.32, 23.64],
  ]) {
    strip(paving, 0x4f5559, 3.8, 148, (t) =>
      [r - 0.29, r + 0.29].map((d) => [x + Math.sin(t * TAU) * d, z + Math.cos(t * TAU) * d, 0.101]),
    )
  }
  for (const side of [-1, 1])
    for (const half of [-1, 1]) {
      // Curved planting islands leave the middle of both crossing axes open.
      function patch(map, col, height, inset) {
        strip(map, col, 4, 48, (t) => {
          const u = 0.044 + inset / 26 + t * (0.718 - (2 * inset) / 26)
          const a = side * (Math.PI / 2 + u * half)
          return [23.58 + 1.94 * t * t + inset, 32.2 - inset].map((d) => [...polar(a, d), height])
        })
      }
      patch(paving, 0xd7ccb7, 0.121, 0)
      patch(grass, 0x8bb557, 0.13, 0.24)
    }
}

export function buildPromenade(strip, tile) {
  const n = 108
  strip(null, 0x755136, 1, n, (t) => promenadeEdges(t).map((p) => [...p, 0.196]))
  for (let i = 0; i < n; i++) {
    strip(tile, [0xe2af6f, 0xe4b87b, 0xd9a164, 0xd8ac70][i % 4], 6, 1, (t) =>
      promenadeEdges((i + t * 0.971) / n).map((p) => [...p, 0.218]),
    )
  }
  for (const side of [0, 1]) {
    strip(null, 0xa88761, 1, n, (t) => [-0.1, 0.218].map((h) => [...promenadeEdges(t)[side], h]))
    strip(tile, 0xebce9a, 4, n, (t) =>
      [0, 0.21].map((d) => {
        const [x, z] = promenadeEdges(t)[side]
        return [x, z + (side ? -d : d), 0.228]
      }),
    )
  }
  for (const t of [0, 1])
    strip(null, 0xa88761, 1, 1, (i) => [-0.1, 0.218].map((h) => [...promenadeEdges(t)[i], h]))
}
