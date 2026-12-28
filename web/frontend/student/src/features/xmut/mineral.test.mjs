import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { read } from 'three/addons/libs/ktx-parse.module.js'
import { loadMineral } from './mineral.js'

const bytes = await readFile(new URL('../../../public/models/xmut/mineral.ktx2', import.meta.url))
const supported = { extensions: { has: (name) => name === 'WEBGL_compressed_texture_s3tc' } }

test('facade texture contains all ten linear BC1 mipmaps in increasing file order from 1px to 512px', () => {
  const {
    levels,
    dataFormatDescriptor: [dfd],
  } = read(bytes)
  assert.equal(levels.length, 10)
  assert.deepEqual(dfd.texelBlockDimension, [3, 3, 0, 0])
  assert.equal(dfd.transferFunction, 1)
  assert.equal(dfd.colorModel, 128)
  assert.equal(dfd.samples[0].bitLength, 63)
  assert.equal(dfd.samples[0].channelType, 0)
  let end = bytes.byteLength
  for (const [i, { levelData }] of levels.entries()) {
    const offset = levelData.byteOffset - bytes.byteOffset
    assert.equal(offset % 8, 0)
    assert.equal(offset + levelData.byteLength, end)
    assert.equal(levelData.byteLength, 8 * Math.ceil((512 >> i) / 4) ** 2)
    end = offset
  }
  assert.ok(bytes.byteLength <= 175 * 1024)
})

test('stone grain preserves its tonal range and has no visible tile seam after BC1 compression', () => {
  const { levels } = read(bytes)
  const data = Buffer.from(levels[0].levelData)
  const pixels = new Float32Array(512 * 512)
  for (let block = 0; block < data.length / 8; block++) {
    const high = (data.readUInt16LE(8 * block) >> 11) / 31
    const low = (data.readUInt16LE(8 * block + 2) >> 11) / 31
    assert.ok(high > low)
    const grey = [high, low, (2 * high + low) / 3, (high + 2 * low) / 3]
    const indices = data.readUInt32LE(8 * block + 4)
    for (let k = 0; k < 16; k++) {
      const x = (block % 128) * 4 + (k % 4),
        y = (block >> 7) * 4 + (k >> 2)
      pixels[y * 512 + x] = grey[(indices >>> (2 * k)) & 3]
    }
  }
  const avg = pixels.reduce((a, b) => a + b, 0) / pixels.length
  const sd = Math.sqrt(pixels.reduce((a, b) => a + (b - avg) ** 2, 0) / pixels.length)
  assert.ok(Math.abs(avg - 0.5) < 0.005 && Math.abs(sd - 0.09) < 0.01)
  // Compare opposite edges with an interior pair across a block boundary.
  for (const stride of [1, 512]) {
    let seam = 0,
      inside = 0
    for (let i = 0; i < 512; i++) {
      const row = i * (512 / stride)
      seam += Math.abs(pixels[row] - pixels[row + 511 * stride])
      inside += Math.abs(pixels[row + 256 * stride] - pixels[row + 255 * stride])
    }
    assert.ok(seam < inside * 1.28)
  }
})

test('compressed channel uploads without an image decoder and registers for disposal', async (t) => {
  const signal = new AbortController().signal,
    kept = []
  const get = t.mock.method(globalThis, 'fetch', async () => new Response(bytes))
  const texture = await loadMineral(supported, signal, (x) => kept.push(x))
  assert.equal(get.mock.calls[0].arguments[1].signal, signal)
  assert.equal(kept[0], texture)
  assert.ok(texture.isCompressedTexture && !texture.generateMipmaps)
  assert.equal(texture.format, T.RGB_S3TC_DXT1_Format)
  assert.equal(texture.colorSpace, T.NoColorSpace)
  assert.equal(texture.wrapS, T.RepeatWrapping)
  assert.equal(texture.wrapT, T.RepeatWrapping)
  assert.equal(texture.mipmaps.length, 10)
  texture.dispose()
})

test('unsupported devices, aborts and bad mineral payloads do not allocate a texture', async (t) => {
  const controller = new AbortController()
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(bytes))
  const load = (renderer = supported) => loadMineral(renderer, controller.signal, assert.fail)
  assert.equal(await load({ extensions: { has: () => false } }), null)
  assert.equal(request.mock.callCount(), 0)
  const malformed = Buffer.from(bytes)
  malformed.writeUInt32LE(132, 12)
  for (const payload of [bytes.subarray(0, -8), malformed]) {
    request.mock.mockImplementationOnce(async () => new Response(payload))
    assert.equal(await load(), null)
  }
  request.mock.mockImplementationOnce(async () => new Response(null, { status: 404 }))
  assert.equal(await load(), null)
  request.mock.mockImplementationOnce(async () => {
    controller.abort()
    return new Response(bytes)
  })
  assert.equal(await load(), null)
  assert.equal(await load(), null)
  assert.equal(request.mock.callCount(), 4)
})
