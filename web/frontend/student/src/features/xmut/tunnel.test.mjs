import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildTunnel, tunnel, groundRadius, tunnelGround, tunnelBlocked, tunnelHeight } from './tunnel.mjs'

test('Haixiang passage keeps published clearance, ramps and the terrain opening in sync', () => {
  const tile = {},
    surfaces = [],
    boxes = []
  buildTunnel({
    boxes,
    tile,
    maps: {},
    lane() {},
    strip(map, color, scale, n, pair) {
      const samples = Array.from({ length: n + 1 }, (_, i) => pair(i / n))
      assert.ok(samples.flat(2).every(Number.isFinite))
      surfaces.push({ map, samples })
    },
  })
  assert.ok(boxes.flat().every(Number.isFinite))
  const floor = surfaces.filter((s) => s.map === tile).flatMap((s) => s.samples)
  for (const [[x, z, h], [x2, z2, h2]] of floor) {
    assert.equal(x, x2)
    assert.equal(h, h2)
    assert.equal(z2 - z, 6)
    assert.ok(Math.abs(h - tunnelHeight(x, tunnel.z)) < 1e-8)
  }
  const ceiling = surfaces.find(({ samples }) => samples[0][1][1] - samples[0][0][1] === 5).samples
  const [x0, , top] = ceiling[0][0],
    [x1, , end] = ceiling.at(-1)[0]
  assert.equal(top, end)
  assert.ok(Math.abs(x0 - x1 - 56.6) < 1e-8)
  assert.ok(Math.abs(top - tunnelHeight(x0, tunnel.z) - 3.2) < 1e-8)
  const area = tunnelGround.reduce((sum, [w, d]) => sum + w * d, 0)
  assert.ok(Math.abs(area + tunnel.length * tunnel.width - 4 * groundRadius ** 2) < 1e-7)
  for (let i = 0.05; i < tunnel.length; i += 0.1) {
    const [x, z] = tunnel.at(i)
    assert.ok(
      tunnelGround.every(([w, d, , , cz, cx]) => Math.abs(x - cx) >= w / 2 || Math.abs(z - cz) >= d / 2),
    )
    assert.equal(tunnelBlocked(x, z), false)
    assert.ok(Math.abs(tunnelHeight(x, z) - tunnelHeight(...tunnel.at(tunnel.length - i))) < 1e-8)
    for (const side of [-1, 1]) {
      assert.equal(tunnelBlocked(x, z + side * 2.3), false)
      assert.equal(tunnelBlocked(x, z + side * 2.8), true)
    }
  }
})
