import { test } from 'node:test'
import assert from 'node:assert/strict'
import manifest from '../../../public/models/xmut/layout.json' with { type: 'json' }
import { createExpedition, makeClearance, flightDuration } from './expedition.js'
import { groundRadius } from './tunnel.mjs'
import { ridgeProfile } from './ridges.mjs'
import { placeById, searchPlaces } from './places.mjs'
import plan from './phaseSix.json' with { type: 'json' }

test('flight clearance includes all seven courtyard blocks and the top of Phase Six', () => {
  const { roofBounds } = manifest
  const clearance = makeClearance(roofBounds)
  assert.equal(roofBounds.filter(([key]) => key === 'Third').length, 7)
  assert.deepEqual(
    manifest.places.find(([key]) => key === 'PhaseSix'),
    ['PhaseSix', plan.x, plan.z, plan.a],
  )
  const tower = roofBounds.find(([key]) => key === 'PhaseSix')
  assert.ok(tower[5] > plan.fireHeight && tower[5] < plan.fireHeight + 6)
  for (const [kit, l, r, t, b, y] of roofBounds) {
    for (const x of [l, r]) for (const z of [t, b]) assert.ok(clearance(x, z) >= y + 5, kit)
  }
  const actor = { ...placeById('phaseSix') }
  const flight = createExpedition(actor, { roofBounds, floorHeight: () => 0 })
  assert.ok(flight.resume({ x: plan.x, z: plan.z, y: 24, pitch: 0, yaw: 0 }))
  assert.ok(flight.y >= tower[5] + 5)
  flight.tour()
  let third = false,
    sixth = false
  for (let i = 0; i < (flightDuration + 12) * 20; i++) {
    flight.update(0.05, {})
    if (flight.mode !== 'tour') break
    assert.ok(flight.y >= clearance(actor.x, actor.z) - 0.01)
    if (actor.z < -430 && actor.x < 0) third = true
    if (actor.x > 360 && actor.z < -220) sixth = true
  }
  assert.ok(third && sixth)
})

test('the ridge toe stays beyond the north courtyard and within the terrain skirt', () => {
  for (let i = 0; i <= 448; i++) {
    const [x, z, y] = ridgeProfile(0, 448)(i / 448, 0)
    assert.ok(Math.max(Math.abs(x), Math.abs(z)) < groundRadius - 40)
    if (Math.abs(x) < 350 && z < 0) assert.ok(z < -712)
    assert.ok(y < 0)
  }
})
test('new landmarks resolve without shadowing existing listings', () => {
  for (const [query, id] of Object.entries({
    六期: 'phaseSix',
    liuqi: 'phaseSix',
    学生公寓: 'residence',
    月季花墙: 'roseWall',
    蜂巢花苑: 'bee',
    集美苑: 'third',
  })) {
    assert.equal(searchPlaces(query)[0]?.id, id, query)
  }
})
