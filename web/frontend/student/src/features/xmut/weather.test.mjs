import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { atmosphere } from './climateState.js'
import { advanceWeather, surfaceLabel, weatherTypes } from './weather.js'
import { createFootfalls } from './footfalls.js'
import { createShelter } from './shelter.js'
import { ambientField } from './soundscape.js'
import { climateScenery } from './climateScenery.js'
import { basinMap } from './precipitation.js'

function simulate(u, name, seconds, fps = 60) {
  for (let i = 0; i < seconds * fps; i++) advanceWeather(u, weatherTypes[name], 1 / fps)
}

test('snow falls before it settles, melts into wet stone, then dries without snapping on a paused redraw', () => {
  const u = atmosphere(new T.Scene()).uniforms
  const {
    climateWeather: { value: sky },
    climateSurface: { value: ground },
  } = u
  simulate(u, 'heavySnow', 1)
  assert.ok(ground.x > 0.8 && ground.y > 0.3 && ground.y < 0.5)
  assert.equal(surfaceLabel(u, weatherTypes.heavySnow), '正在积雪')
  simulate(u, 'heavySnow', 14)
  assert.equal(surfaceLabel(u, weatherTypes.heavySnow), '积雪较厚')
  const previous = ground.clone()
  advanceWeather(u, weatherTypes.clear, 0)
  assert.ok(ground.equals(previous))
  simulate(u, 'clear', 2)
  assert.ok(ground.x < 0.02 && ground.y > 0.3 && sky.z > 0.4 && ground.z > 0.14)
  assert.equal(surfaceLabel(u, weatherTypes.clear), '积雪融化中')
  simulate(u, 'clear', 25)
  assert.deepEqual([...ground, ...sky], Array(8).fill(0))
  assert.equal(surfaceLabel(u, weatherTypes.clear), '路面干燥')
})

test('a downpour floods more than drizzle, leaves pools after it stops and responds consistently at 30 and 90 fps', () => {
  for (const rate of [30, 90]) {
    const u = atmosphere(new T.Scene()).uniforms
    advanceWeather(u, weatherTypes.rain, 0, true)
    const level = u.climateSurface.value
    assert.equal(surfaceLabel(u, weatherTypes.rain), '局部积水')
    simulate(u, 'downpour', 3, rate)
    assert.ok(level.z > 0.96 && level.w > 0.98)
    simulate(u, 'clear', 1, rate)
    assert.ok(u.climateWeather.value.y < 0.09 && level.z > 0.64 && level.z < 0.69)
    assert.equal(surfaceLabel(u, weatherTypes.clear), '积水消退中')
    for (const value of Object.values(weatherTypes)) {
      advanceWeather(u, value, 0.01)
      assert.ok([...level, ...u.climateWeather.value].every((n) => n >= 0 && n <= 1))
    }
  }
  const a = basinMap(),
    b = basinMap()
  assert.deepEqual(a.image.data, b.image.data)
  assert.ok(a.image.data.some((x) => x > 170) && a.image.data.some((x) => x < 90))
  a.dispose()
  b.dispose()
})

test('rain and snow respect open courtyards, transformed upper surfaces, tunnel roofs and overpasses', () => {
  const s = createShelter()
  assert.equal(s.heightAt(0, 461), -Infinity)
  assert.equal(s.heightAt(-299, -507), 0)
  assert.ok(s.heightAt(-90, -533) > 9)
  assert.equal(s.heightAt(-83, -533), -Infinity)
  const roof = new T.PlaneGeometry(5, 8).rotateX(-Math.PI / 2)
  s.add(roof, [new T.Matrix4().makeTranslation(-6, 8, 461), new T.Matrix4().makeTranslation(6, 4, 461)])
  assert.equal(s.heightAt(-6, 461), 8)
  assert.equal(s.heightAt(6, 461), 4)
  assert.equal(s.heightAt(0, 461), -Infinity)
  const high = roof.toNonIndexed()
  s.add(high, [new T.Matrix4().makeRotationY(Math.PI / 2).setPosition(6, 13.2, 461)])
  assert.equal(s.heightAt(9, 461), 13.2)
  assert.ok(s.texture.image.data.byteLength < 2.1 * 1024 * 1024)
  s.flush()
  const version = s.texture.version
  s.flush()
  assert.equal(s.texture.version, version)
  high.dispose()
  roof.dispose()
  s.texture.dispose()
})

test('footfalls share a stride with audio, decay in place and do not draw paths after a teleport or flight', () => {
  const u = atmosphere(new T.Scene()).uniforms
  const walk = createFootfalls(u)
  const window = u.soleWindow.value
  const tick = (z, dt = 0.25, air = false, covered = false) => walk.update(dt, { x: 0, z }, air, covered)
  advanceWeather(u, weatherTypes.heavySnow, 0, true)
  assert.equal(tick(0), false)
  assert.equal(tick(1.6), true)
  assert.ok(window.w && u.soleMap.value.image.data.some((v) => v > 150))
  const version = u.soleMap.value.version
  tick(1.6, 0)
  assert.equal(u.soleMap.value.version, version)
  tick(1.6, 9)
  assert.equal(window.w, 0)
  tick(3.2, 0.25, false, true)
  assert.equal(window.w, 0)
  assert.equal(tick(45), false)
  assert.equal(tick(46.6, 0.25, true), false)
  assert.equal(window.w, 0)
  advanceWeather(u, weatherTypes.downpour, 0, true)
  tick(46.6)
  assert.equal(tick(48.2), true)
  assert.ok(u.stepWaves.value.some((v) => v.z === 0))
  tick(48.2, 2)
  assert.ok(u.stepWaves.value.every((v) => v.z >= 1))
  walk.dispose()
  assert.equal(u.soleMap.value, null)
})

test('only the active precipitation batch is drawn, scales by tier and is hidden in the tunnel', () => {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera()
  const u = atmosphere(scene).uniforms
  const fx = climateScenery(scene, u)
  const snow = scene.getObjectByName('Snow'),
    rain = scene.getObjectByName('Rain')
  for (const [preset, mesh, other] of [
    ['heavySnow', snow, rain],
    ['downpour', rain, snow],
  ]) {
    advanceWeather(u, weatherTypes[preset], 0, true)
    camera.position.set(0, 1.7, 461)
    let count = 0
    for (const tier of [0, 1, 2]) {
      fx.update(camera, tier, 1, true)
      assert.ok(mesh.visible && !other.visible)
      assert.ok(
        mesh.geometry.instanceCount > count &&
          mesh.geometry.instanceCount <= mesh.geometry.attributes.anchor.count,
      )
      count = mesh.geometry.instanceCount
    }
    camera.position.set(-299, -2.4, -507)
    fx.update(camera, 2, 1, true)
    assert.ok(!snow.visible && !rain.visible)
  }
  fx.dispose()
  assert.equal(scene.children.length, 0)
})

test('snow quiets the campus, shelter dampens rain and direct transitions use the actual ground state', () => {
  const p = { x: 0.6, z: 451 }
  const snow = ambientField(p, { weather: 'snow' })
  assert.ok(!snow.birds && !snow.sport && snow.pack && !snow.rain)
  assert.equal(ambientField(p, { weather: 'heavySnow', hour: 22 }).insects, 0)
  const rain = ambientField(p, { weather: 'rain' })
  const storm = ambientField(p, { weather: 'downpour' })
  const covered = ambientField(p, { conditions: { ...weatherTypes.downpour, covered: true } })
  assert.ok(storm.rain > rain.rain && rain.rain > covered.rain && !covered.wet)
  const melt = ambientField(p, { weather: 'clear', conditions: { wet: 0.74, pack: 0.1 } })
  assert.ok(!melt.rain && melt.wet > 0.6)
})
