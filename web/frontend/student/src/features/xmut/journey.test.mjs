import { test } from 'node:test'
import assert from 'node:assert/strict'
import manifest from '../../../public/models/xmut/layout.json' with { type: 'json' }
import { createLayout, spawn } from './layout.mjs'
import { places, placeById, searchPlaces } from './places.mjs'
import { createPlanner } from './navigationGrid.mjs'
import { createNavigator } from './navigation.mjs'
import { createJourney, track, itineraries } from './journey.mjs'
import { createExpedition } from './expedition.js'
import { lensFov } from './photograph.js'
import { ambientField } from './soundscape.js'
import { localHour, validPose } from './explorer.js'
import { solarDirection, createClimate } from './climate.js'
import { atmosphere } from './climateState.js'
import { sunlight } from './sunlight.js'
import * as T from 'three'
const layout = createLayout(manifest)
const grid = createPlanner(manifest)
test('labels, aliases and pinyin resolve to navigable arrival points', () => {
  assert.equal(new Set(places.map((p) => p.id)).size, places.length)
  for (const p of places) {
    assert.equal(layout.blocked(p.x, p.z), false, p.name)
    assert.equal(searchPlaces(p.name)[0], p, p.name)
    assert.ok(p.description.length >= 10)
    assert.ok(!p.photo || p.photo.startsWith('https://'))
  }
  for (const [word, id] of [
    ['mingli3', 'mingli3'],
    ['西南大门', 'gate'],
    ['图书馆', 'library'],
    ['sanjianhu', 'lake'],
    ['明理园三号楼', 'mingli3'],
  ])
    assert.equal(searchPlaces(word)[0]?.id, id, word)
  assert.equal(searchPlaces('图书馆', '餐饮').length, 0)
})
test('both route preferences reach every place from the gate without cutting obstacles', () => {
  for (const p of places) {
    for (const mode of ['short', 'scenic']) {
      const path = grid.route(spawn(), p, mode)
      assert.ok(path, p.name + ' ' + mode)
      const line = track(path.points)
      const end = line.at(line.length)
      assert.ok(Math.hypot(end.x - p.x, end.z - p.z) < 0.001)
      for (let m = 0; m < line.length; m += 0.12) {
        const t = line.at(m)
        assert.ok(!layout.blocked(t.x, t.z), p.name + ' ' + m)
      }
    }
  }
})
test('nearest point and off-worker planning recover valid positions and can be cancelled', async () => {
  const api = createNavigator(manifest)
  const target = await api.nearest({ x: 0, z: 87 })
  assert.ok(!layout.blocked(target.x, target.z))
  assert.equal(await api.route({ x: 0, z: 87 }, spawn()), null)
  const pending = api.route(spawn(), target)
  api.dispose()
  assert.equal(await pending, null)
  assert.equal(await api.nearest(target), null)
})
function guide() {
  const actor = spawn(),
    messages = []
  const guide = createJourney({
    actor,
    planner: grid,
    blocked: layout.blocked,
    paint() {},
    notify: (text) => messages.push(text),
    release() {},
    focus: (p) => Object.assign(actor, { x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch }),
    lookup: placeById,
  })
  return { actor, guide, messages }
}
test('four complete ground itineraries cross every leg and stop at the final destination', async () => {
  for (const t of itineraries.filter((t) => !t.air)) {
    const { actor, guide: g, messages } = guide()
    g.tour(t)
    const reached = new Set()
    for (let i = 0; g.busy && i < 14000; i++) {
      const s = g.instruction()
      if (s.pending) await Promise.resolve()
      if (s.atStop) reached.add(s.index)
      g.tick(0.0625, 2)
      if (i % 6 === 0) assert.ok(!layout.blocked(actor.x, actor.z))
    }
    assert.equal(g.busy, false, t.name)
    assert.equal(reached.size, t.stops.length, t.name + ' ' + messages)
    assert.equal(messages.at(-1), '已抵达' + placeById(t.stops.at(-1)).name)
  }
})
test('pause freezes the walker, manual input takes over, deviation triggers a new plan', async () => {
  const { actor, guide: g } = guide()
  await g.start(placeById('motto'), 'short', true)
  g.pause(true)
  g.tick(0.05, 1)
  assert.equal(actor.z, 461)
  g.pause(false)
  g.tick(0.05, 1)
  assert.ok(actor.z < 461)
  g.manual()
  assert.equal(g.autoWalking, false)
  actor.x = 20
  for (let i = 0; i < 10; i++) g.tick(0.05, 1)
  assert.ok(g.instruction().pending)
  g.stop()
  await Promise.resolve()
  assert.equal(g.busy, false)
})
test('fly, orbit, seek, pause and land restore the original ground location', () => {
  for (const place of [spawn(), placeById('deck'), { x: -299, z: -507, yaw: 0, pitch: 0.2 }]) {
    const actor = { ...place },
      flight = createExpedition(actor, layout)
    flight.start()
    for (let i = 0; i < 120; i++) flight.update(0.05, {})
    assert.ok(flight.y > 18)
    flight.orbit()
    flight.update(0.05, { forward: 1 })
    assert.equal(flight.mode, 'fly')
    flight.tour()
    flight.seek(1)
    const progress = flight.progress
    assert.ok(progress > 0)
    flight.update(0.05, { paused: true })
    assert.equal(flight.progress, progress)
    for (let i = 0; i < 1600; i++) {
      flight.update(0.05, { rate: 2 })
      assert.ok([actor.x, actor.z, actor.pitch, actor.yaw, flight.y].every(Number.isFinite))
    }
    assert.equal(flight.active, false)
    assert.equal(actor.x, place.x)
    assert.equal(actor.z, place.z)
  }
})
test('camera presets, sound regions and campus time are bounded', () => {
  assert.ok(lensFov(70, 1.7) < lensFov(25, 1.7))
  assert.ok(lensFov(25, 0.55) > lensFov(25, 1.7))
  assert.ok(validPose({ ...spawn(), y: 1.7 }))
  assert.ok(!validPose({ ...spawn(), y: Infinity }))
  assert.equal(localHour(new Date('2026-03-07T22:30:00Z')), 6.5)
  const lake = ambientField(placeById('lake'))
  const rain = ambientField(placeById('lake'), { hour: 22, weather: 'rain' })
  assert.ok(rain.insects > lake.insects && rain.birds < lake.birds)
  assert.ok(lake.water > ambientField(spawn()).water)
  assert.ok(ambientField({ x: -299, z: -507 }, { weather: 'rain' }).rain < rain.rain)
  assert.equal(ambientField(placeById('westBridge')).floor, 'wood')
})
test('weather and light share uniforms without leaking scenery between sessions', () => {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(),
    sun = sunlight(scene)
  sun.configure(2)
  scene.fog = new T.FogExp2()
  const clock = { value: 0 },
    renderer = { shadowMap: {} }
  const c = createClimate({ scene, camera, sun, clock, layout, renderer })
  const u = atmosphere(scene).uniforms
  assert.ok(solarDirection(14.5).distanceTo(new T.Vector3(-78, 71, 48).normalize()) < 1e-6)
  c.update(0, 2)
  const density = scene.fog.density
  c.set({ hour: 21, weather: 'rain', wind: 2 }, true)
  c.update(0.016, 2)
  assert.ok(u.climateDay.value.w > 0.9 && u.climateWeather.value.y > 0.99)
  assert.ok(u.climateWind.value.y <= 1)
  c.set({ hour: 9, weather: 'fog' })
  c.update(0.066, 1)
  assert.ok(u.climateWeather.value.y < 1 && u.climateWeather.value.y > 0)
  assert.ok(scene.fog.density > density)
  c.dispose()
  assert.equal(u.streetField.value, null)
  assert.equal(scene.getObjectByName('Campus weather'), undefined)
  sun.dispose()
})
