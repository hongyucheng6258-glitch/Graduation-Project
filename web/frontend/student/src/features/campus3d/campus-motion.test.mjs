import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createGround,
  groundHeight,
  home,
  offset,
  placeFor,
  distance,
  approach,
  buildings,
} from './campus-layout.js'
import {
  sweep,
  soleLift,
  makeRoute,
  advanceRoute,
  followRoute,
  deviceQuality,
  createFrameBudget,
  chaseDistance,
} from './campus-motion.js'

test('all staircases are walkable up to the door, with side rail collision', () => {
  const g = createGround()
  for (const p of buildings) {
    let prev = 0
    for (let f = 12.5; f >= 9; f -= 0.15) {
      const { x, z } = offset(p, 0, f)
      assert.ok(g.walkable(x, z))
      const height = groundHeight(x, z)
      assert.ok(height >= prev && height - prev < 0.06)
      prev = height
    }
    const post = offset(p, 8.58, 10)
    assert.ok(!g.walkable(post.x, post.z))
    assert.ok(prev > 0.9)
  }
})
test('fast movement cannot skip obstacles and chase view does not pass through the tree', () => {
  const g = createGround(),
    p = { x: 0, z: 6, yaw: Math.PI }
  assert.ok(chaseDistance(p, 4, g.walkable) < 1.5)
  sweep(p, 0, -15, g.walkable)
  assert.ok(p.z >= 4.6)
})
test('replan after leaving the trail and move to the same room without crossing obstacles', () => {
  const g = createGround(),
    p = placeFor('partner')
  const route = makeRoute(g, home, p, 'partner', 'manual', 4)
  const current = { x: -14, z: 6, pitch: 0.1, yaw: 0 }
  assert.equal(followRoute(route, g, current), true)
  assert.equal(route.serviceId, 'partner')
  assert.equal(followRoute(route, g, current), false)
  for (let i = 0; i < 1000; i++) {
    const done = advanceRoute(route, current, 1 / 60)
    assert.ok(g.walkable(current.x, current.z))
    if (done) break
  }
  assert.ok(distance(current, approach(p)) < 0.001)
})
test('automatic resolution needs sustained load and never changes a manually selected quality', () => {
  assert.equal(deviceQuality({ cores: 10, memory: 8, coarse: false, maxTextureSize: 8192 }), 'high')
  assert.equal(deviceQuality({ cores: 6, memory: 6, coarse: true, maxTextureSize: 8192 }), 'balanced')
  const budget = createFrameBudget()
  let clock = 2000
  const frames = (count, ms, auto) => {
    while (count--) budget.sample((clock += ms), auto)
  }
  frames(140, 40, false)
  assert.equal(budget.scale, 1)
  frames(60, 40, true)
  assert.ok(budget.scale < 1)
  frames(800, 40, true)
  assert.equal(budget.scale, 0.64)
  frames(400, 16, true)
  assert.ok(budget.scale > 0.64)
  budget.reset(true)
  assert.equal(budget.scale, 1)
})

test('an intentional 30 fps limit does not cause adaptive resolution to collapse', () => {
  const budget = createFrameBudget()
  let now = 5000
  for (let i = 0; i < 280; i++) budget.sample((now += 1000 / 30), true, 30)
  assert.equal(budget.scale, 1)
  for (let i = 0; i < 45; i++) budget.sample((now += 60), true, 30)
  assert.ok(budget.scale < 1)
  for (let i = 0; i < 420; i++) budget.sample((now += 1000 / 30), true, 30)
  assert.equal(budget.scale, 1)
})

test('manual bearing follows the next turn, then resets on a new path', () => {
  const point = (x, z) => ({ x, z })
  const a = point(0, 0),
    b = point(0, 6),
    c = point(9, 6)
  const path = { points: [a, b, c], lengths: [6, 9], total: 15, place: placeFor('library'), speed: 4 }
  const ground = { path: (start, dest) => [start, dest] }
  followRoute(path, ground, point(0.2, 2))
  assert.equal(path.next, 1)
  followRoute(path, ground, point(0, 5.9))
  assert.equal(path.next, 2)
  followRoute(path, ground, point(3, 6))
  assert.equal(path.next, 2)
  assert.equal(followRoute(path, ground, point(14, 8.5)), true)
  assert.equal(path.next, 1)
  assert.deepEqual(path.points[path.next], approach(path.place))
})

test('both walking rigs loop without jumps in the ground contact correction', () => {
  for (const casual of [false, true]) {
    let previous = soleLift(0, casual)
    for (let i = 1; i <= 100; i++) {
      const value = soleLift(i / 100, casual)
      assert.ok(Math.abs(value) < 0.037)
      assert.ok(Math.abs(previous - value) < 0.007)
      assert.ok(Math.abs(value - soleLift(i / 100 + 0.5, casual)) < 1e-8)
      previous = value
    }
  }
})

test('the avatar rides on the boardwalk and meets the upper landing', () => {
  const lake = placeFor('lake')
  assert.ok(Math.abs(groundHeight(lake.x + 18, lake.z) + 0.05 - 0.136) < 0.002)
  assert.equal(groundHeight(lake.x + 20, lake.z), 0)
  for (const b of buildings) {
    const { x, z } = offset(b, 0, 9.3)
    assert.ok(Math.abs(groundHeight(x, z) + 0.05 - 1.03) < 0.03)
  }
})
