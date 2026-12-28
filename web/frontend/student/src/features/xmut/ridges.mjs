import { randomSequence, TAU } from './grounds.mjs'

// Fit a broad saddle and overlapping crests to the campus panorama. This is a
// backdrop, not terrain data. Keep the toes outside the expanded walk area.
export function ridgeProfile(layer, segments) {
  const random = randomSequence(99 + layer)
  const samples = Array.from({ length: segments }, () => random() - 0.5)
  return (t, k) => {
    const a = TAU * t
    const north = Math.max(0, -Math.cos(a))
    const i = Math.round(t * segments)
    const noise =
      (samples[(i + segments - 1) % segments] + 2 * samples[i % segments] + samples[(i + 1) % segments]) / 4
    const d = a + layer * 0.19
    const r =
      744 +
      158 * north ** 3 +
      82 * layer +
      k * 26 +
      17 * Math.cos(5 * d) +
      5 * noise +
      9 * Math.sin(15 * d + k * 0.23)
    const hill = (angle, spread) => Math.exp(-(((a - angle) / spread) ** 2))
    const crest =
      113 * hill(2.52 + layer * 0.034, 0.29) +
      39 * hill(2.79, 0.15) +
      68 * hill(3.67, 0.32) +
      47 * hill(3.05, 0.45)
    const h =
      65 +
      layer * 28 +
      crest * (1 - 0.075 * layer) +
      16 * Math.cos(7 * d) +
      6 * Math.sin(22 * d) +
      3 * Math.cos(42 * d) +
      noise * 11
    const crease = Math.sin(38 * a + 0.49 * k + layer) * Math.cos(21 * a - 0.21 * k)
    const rise = Math.sin((k * Math.PI) / 16)
    return [
      Math.sin(a) * r,
      Math.cos(a) * r,
      -8 + (h + 14 * crease) * rise,
      0.92 + 0.37 * noise + 0.2 * crease,
    ]
  }
}
