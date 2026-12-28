import { test } from 'node:test'
import assert from 'node:assert/strict'
import manifest from '../../../public/models/xmut/layout.json' with { type: 'json' }
import residence from './residence.json' with { type: 'json' }
import { residencePaths } from './grounds.mjs'
import { buildTunnel, tunnel, westLanding, viaducts } from './tunnel.mjs'
import { createLayout, areaName } from './layout.mjs'
import { createPlanner } from './navigationGrid.mjs'
import { placeById } from './places.mjs'
import { track } from './journey.mjs'

const layout = createLayout(manifest)
const planner = createPlanner(manifest)

test('the west landing has a physical opening aligned with its walkable path', () => {
  const { x, z, opening, d } = westLanding
  const boxes = []
  buildTunnel({ boxes, tile: {}, maps: {}, lane() {}, strip() {} })
  function guardAt(u, v) {
    return boxes.some(
      ([cx, y, cz, w, h, depth]) =>
        Math.abs(cx - u) <= w / 2 && Math.abs(cz - v) <= depth / 2 && y + h / 2 > 0.4 && y - h / 2 < 1,
    )
  }
  for (const side of [1, -1]) {
    const at = z + side * (d / 2 - 0.07)
    for (const offset of [-opening / 2 - 1, -2, 0, 2, opening / 2 + 1]) {
      const closed = side > 0 || Math.abs(offset) > opening / 2
      assert.equal(guardAt(x + offset, at), closed)
      assert.equal(layout.blocked(x + offset, at), closed)
    }
  }
  for (const { supports } of viaducts) {
    for (const [u, v] of supports) {
      if (v === tunnel.z) assert.equal(layout.blocked(u, v), false, 'below the piers')
      else assert.equal(layout.blocked(u, v), true, 'at ground level')
    }
  }
})

test('the mapped seven Third residences leave the approach and the internal paths clear', () => {
  assert.equal(residence.length, 7)
  assert.deepEqual(
    manifest.places.filter(([key]) => key === 'Third'),
    residence,
  )
  const approach = residencePaths[0]
  assert.deepEqual(approach.path[0], [westLanding.x, westLanding.z])
  assert.equal(areaName({ x: -299, z: -557 }), '集美苑接驳步道')
  for (const road of residencePaths) {
    for (let d = 0; d < road.length; d += 0.18) {
      for (const offset of [-1.4, 0, 1.4]) {
        const [x, z] = road.sample(d, offset)
        assert.equal(layout.blocked(x, z), false, 'path obstructed at ' + x + ', ' + z)
      }
    }
  }
})

test('the west portal and northeast gate each keep a direct two-way route to Jimei Court', () => {
  const court = placeById('third')
  for (const id of ['tunnel', 'northeast']) {
    const entrance = placeById(id)
    const west = id === 'tunnel'
    for (const [start, finish] of [
      [entrance, court],
      [court, entrance],
    ]) {
      for (const mode of ['short', 'scenic']) {
        const route = planner.route(start, finish, mode)
        assert.ok(route)
        const line = track(route.points)
        assert.ok(line.length < (west ? 360 : 135))
        let crossed = false
        for (let d = 0; d < line.length; d += 0.16) {
          const { x, z } = line.at(d)
          assert.equal(layout.blocked(x, z), false)
          if (west) {
            // Crossing the viaduct must happen on the outdoor approach, not back through the bore.
            if (Math.abs(x + 299) < 1) {
              assert.ok(Math.abs(z + 557) < 4)
              crossed = true
            }
          } else if (Math.abs(z + 533) < 1) {
            assert.ok(Math.abs(x + 90) < 2.05)
            crossed = true
          }
        }
        assert.ok(crossed)
      }
    }
  }
})
