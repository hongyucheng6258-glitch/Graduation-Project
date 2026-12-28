// Generate the 2.4 m tile in linear space. From the repository root, run
// node design-assets/xmut/mineral.mjs after installing student dependencies.
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const student = new URL('../../web/frontend/student/', import.meta.url)
const requireStudent = createRequire(new URL('package.json', student))
const { KTX2Container, KHR_DF_TRANSFER_LINEAR, VK_FORMAT_BC1_RGB_UNORM_BLOCK, write } = await import(
  requireStudent.resolve('three/addons/libs/ktx-parse.module.js')
)

const size = 512
let state = 247356
function random() {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0
  return state / 4294967296
}
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
function noise(n) {
  const lattice = Float32Array.from({ length: n * n }, () => random() - 0.5)
  const sample = (x, y) => lattice[((y + n) % n) * n + ((x + n) % n)]
  const ease = (x) => x * x * (3 - 2 * x)
  return (x, y) => {
    const i = Math.floor(x * n),
      j = Math.floor(y * n)
    const u = ease(x * n - i),
      v = ease(y * n - j)
    return (
      (1 - v) * ((1 - u) * sample(i, j) + u * sample(i + 1, j)) +
      v * ((1 - u) * sample(i, j + 1) + u * sample(i + 1, j + 1))
    )
  }
}

// Wrap the warped domain as well as the noise lattices. A quartz inclusion
// straddling the repeat boundary remains one stone on the next wall panel.
function mineral() {
  const grain = new Float32Array(size * size)
  const [a, b, c, d, e, f] = [5, 9, 17, 43, 109, 248].map(noise)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size,
        s = u + 0.064 * b(u, v),
        t = v + 0.062 * c(v, u)
      const cloud = 0.16 * a(s, t) + 0.11 * c(s, t) + 0.12 * d(s, t)
      const grit = 0.13 * e(s, t) + 0.15 * f(u, v) + 0.17 * (random() - 0.5)
      grain[x + y * size] = 0.5 + cloud + grit
    }
  }
  for (let i = 0; i < 3800; i++) {
    const x = random() * size,
      y = random() * size
    const r = 0.42 + 1.28 * random() ** 3
    const value = (random() < 0.57 ? 1 : -1) * (0.11 + random() * 0.25)
    for (let j = -1; j <= 2; j++)
      for (let k = -1; k <= 2; k++) {
        const u = Math.floor(x) + j,
          v = Math.floor(y) + k
        const w = Math.max(0, 1 - ((x - u) ** 2 + 1.43 * (y - v) ** 2) / (r * r))
        grain[((u + size) % size) + size * ((v + size) % size)] += w * value
      }
  }
  const mean = grain.reduce((v, x) => v + x, 0) / grain.length
  const sigma = Math.sqrt(grain.reduce((v, x) => v + (x - mean) ** 2, 0) / grain.length)
  return grain.map((v) => clamp(0.5 + (0.092 * (v - mean)) / sigma, 0.025, 0.975))
}

// Fit four greys per block. Both endpoints stay on the RGB565 grey axis,
// with the larger first so every block selects opaque four-colour mode.
const grey = (v) => (v << 11) | (Math.round((v * 63) / 31) << 5) | v
function encode(pixels, n) {
  const out = Buffer.alloc(8 * Math.ceil(n / 4) ** 2),
    values = new Float32Array(16)
  let cursor = 0
  for (let y = 0; y < n; y += 4)
    for (let x = 0; x < n; x += 4) {
      let lo = 31,
        hi = 0
      for (let k = 0; k < 16; k++) {
        const v = 31 * pixels[((y + (k >> 2)) % n) * n + ((x + (k & 3)) % n)]
        values[k] = v
        lo = Math.min(lo, v)
        hi = Math.max(hi, v)
      }
      let best = Infinity
      for (let a = Math.max(1, Math.round(hi) - 2); a <= Math.min(31, Math.round(hi) + 1); a++) {
        for (let b = Math.max(0, Math.round(lo) - 1); b <= Math.min(a - 1, Math.round(lo) + 2); b++) {
          const step = (a - b) / 3
          let error = 0,
            bits = 0
          for (let k = 0; k < 16; k++) {
            const q = clamp(Math.round((a - values[k]) / step), 0, 3)
            error += (a - q * step - values[k]) ** 2
            // BC1 indexes: 0 = high, 1 = low, 2 and 3 interpolate.
            bits |= [0, 2, 3, 1][q] << (2 * k)
          }
          if (error >= best) continue
          best = error
          out.writeUInt16LE(grey(a), cursor)
          out.writeUInt16LE(grey(b), cursor + 2)
          out.writeUInt32LE(bits >>> 0, cursor + 4)
        }
      }
      cursor += 8
    }
  return out
}

const ktx = new KTX2Container()
ktx.vkFormat = VK_FORMAT_BC1_RGB_UNORM_BLOCK
ktx.pixelWidth = ktx.pixelHeight = size
Object.assign(ktx.dataFormatDescriptor[0], {
  colorModel: 128, // KHR_DF_MODEL_BC1A, channel zero = opaque RGB
  transferFunction: KHR_DF_TRANSFER_LINEAR,
  texelBlockDimension: [3, 3, 0, 0],
  bytesPlane: [8, 0, 0, 0, 0, 0, 0, 0],
  samples: [
    {
      bitOffset: 0,
      bitLength: 63,
      channelType: 0,
      samplePosition: [0, 0, 0, 0],
      sampleLower: 0,
      sampleUpper: 0xffffffff,
    },
  ],
})
let pixels = mineral()
for (let n = size; n >= 1; n >>= 1) {
  const levelData = encode(pixels, n)
  ktx.levels.push({ levelData, uncompressedByteLength: levelData.length })
  const smaller = new Float32Array((n * n) / 4)
  for (let j = 0; j < smaller.length; j++) {
    const i = (j % (n / 2)) * 2 + Math.floor(j / (n / 2)) * n * 2
    smaller[j] = 0.25 * (pixels[i] + pixels[i + 1] + pixels[i + n] + pixels[i + n + 1])
  }
  pixels = smaller
}

// The bundled ktx-parse writes levels largest first. Retain its descriptor
// and metadata, then store mips smallest first on 8-byte BC1 boundaries.
const raw = Buffer.from(write(ktx))
const end = raw.readUInt32LE(56) + raw.readUInt32LE(60)
const header = Buffer.alloc(Math.ceil(end / 8) * 8)
raw.copy(header, 0, 0, end)
let offset = header.length
const chunks = [header]
for (let i = ktx.levels.length - 1; i >= 0; i--) {
  header.writeBigUInt64LE(BigInt(offset), 80 + i * 24)
  chunks.push(ktx.levels[i].levelData)
  offset += ktx.levels[i].levelData.length
}
writeFileSync(new URL('public/models/xmut/mineral.ktx2', student), Buffer.concat(chunks))
