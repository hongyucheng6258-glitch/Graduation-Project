import assert from 'node:assert/strict'
import test from 'node:test'
import { approach, createGround, distance, home, locationAt, places } from './campus-layout.js'
import { SERVICES } from './campus-data.js'
import { SERVICE_PATHS } from './room-router.mjs'

test('each existing service has exactly one physical destination', () => {
  const ids = places.flatMap((p) => p.services).sort()
  assert.deepEqual(ids, SERVICES.map((s) => s.id).sort())
  assert.deepEqual(ids, Object.keys(SERVICE_PATHS).sort())
})

test('all campus destinations are walkable and map to the correct place', () => {
  const ground = createGround()
  for (const place of places) {
    const point = approach(place)
    assert.equal(ground.walkable(point.x, point.z), true, place.name)
    assert.equal(locationAt(point).id, place.id)
  }
})

test('automatic routes avoid the tree, lake and building footprints in both directions', () => {
  const ground = createGround()
  const endpoints = [home, ...places.map(approach)]
  for (const a of endpoints)
    for (const b of endpoints) {
      const path = ground.path(a, b)
      assert.ok(path)
      assert.equal(distance(path[0], a), 0)
      assert.equal(distance(path.at(-1), b), 0)
      for (let k = 1; k < path.length; k++) {
        const u = path[k - 1],
          v = path[k]
        const count = Math.ceil(distance(u, v) * 3)
        for (let i = 1; i < count; i++)
          assert.ok(ground.walkable(u.x + ((v.x - u.x) * i) / count, u.z + ((v.z - u.z) * i) / count))
      }
    }
  assert.equal(ground.walkable(0, 0), false)
  assert.equal(ground.walkable(-34, 34), false)
})
