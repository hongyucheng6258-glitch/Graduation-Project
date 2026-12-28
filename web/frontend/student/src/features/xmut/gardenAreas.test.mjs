import test from 'node:test'
import assert from 'node:assert/strict'
import manifest from '../../../public/models/xmut/layout.json' with { type: 'json' }
import { bridges, edgeDistance, elevation, inLake, onDeck, onPromenade, roads, survey } from './grounds.mjs'
import { createLayout } from './layout.mjs'
import { canopy } from './planting.mjs'
import { roseGarden } from './gardenAreas.mjs'

const { bankGrass, blocked, blooms, roseWall, trees, urns } = createLayout(manifest)
function roadClearance(x, z) {
  let min = Infinity
  for (const road of roads) {
    for (const span of road.segments) {
      const d = span.along(x, z)
      const distance = Math.hypot(span.across(x, z), Math.max(-d, d - span.length, 0))
      min = Math.min(min, distance - road.width / 2)
    }
  }
  return min
}

test('gate retains two low planter arcs and an unobstructed view of the motto', () => {
  const pots = urns.filter(([x, z]) => Math.abs(x) < 5 && z > 434)
  assert.ok(pots.length >= 20)
  assert.ok(pots.every(([x, z]) => Math.abs(x) > 0.9 && blocked(x, z)))
  assert.ok(!blooms.some(({ x, z, height }) => Math.abs(x) < 5 && z > 423 && height > 1.45))
  for (let z = 434; z < 444; z += 0.08) assert.ok(!blocked(0, z))
})

test('rose wall stays continuous along the outer kerb and leaves a clear walk', () => {
  const length = roseWall.reduce((len, s) => len + s.length, 0)
  assert.ok(length >= 49 && length <= 51)
  let last
  for (const span of roseWall) {
    if (last) assert.ok(Math.hypot(last[0] - span.x, last[1] - span.z) < 1e-5)
    for (let d = 0; d < span.length; d += 0.3) {
      assert.ok(blocked(...span.at(d)))
      assert.ok(!blocked(...span.at(d, 1.55)))
      assert.ok(roadClearance(...span.at(d, 0.55)) > 1.32)
    }
    last = span.at(span.length)
  }
  const { blocks, roses } = roseGarden(roseWall)
  assert.ok(blocks.length > 175 && blocks.length < 320)
  assert.ok(roses.length > 74 && roses.length < 120)
  assert.ok(roses.every(({ x, z }) => blocked(x, z)))
  assert.ok(blocks.every(([, , , w, h, d]) => w > 0 && h > 0 && d > 0))
  assert.deepEqual(roseGarden(roseWall), { blocks, roses })
})

test('hill garden follows both paths without crowding the pavilion or obstructing turns', () => {
  const hill = blooms.filter((p) => p.name === '蜂巢花苑')
  const cherries = hill.filter((p) => p.species === 'cherry')
  const camellias = hill.filter((p) => p.species === 'camellia')
  const camphors = trees.filter((p) => p.species === 'camphor')
  assert.ok(cherries.length >= 5 && cherries.length < 16)
  assert.ok(camellias.length >= 40 && camellias.length < 150)
  assert.ok(camphors.length >= 2 && camphors.every((t) => canopy(t).row === 0))
  for (const { x, y, z, species } of [...hill, ...camphors]) {
    const radius = Math.hypot(x + 55.93, z + 168.96)
    assert.ok(radius > 9 && radius < 52)
    assert.equal(y, elevation(x, z))
    assert.ok(blocked(x, z))
    assert.ok(roadClearance(x, z) > (species === 'cherry' ? 2.85 : 1.48))
  }
})

test('low shoreline grasses stay on the bank outside landings, paths and platforms', () => {
  assert.ok(bankGrass.length > 150 && bankGrass.length < 640)
  for (const [x, y, z, w] of bankGrass) {
    const radius = w * 0.6
    assert.ok(y >= elevation(x, z))
    assert.ok(edgeDistance(survey.lake, x, z) < 2.7)
    assert.ok(!inLake(x, z, radius) && !onDeck(x, z, -radius) && !onPromenade(x, z, -radius))
    assert.ok(roadClearance(x, z) > radius)
    assert.ok(!(x > -8 && x < 24 && z > 82) && !(x < -66 && z > 76))
    for (const bridge of bridges)
      if (bridge.along(x, z) > -2 && bridge.along(x, z) < bridge.length + 2)
        assert.ok(Math.abs(bridge.across(x, z)) >= 5.6)
  }
})
