import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createVisibilityTest } from './campus-pins.js'
import { createGlazing } from './campus-glazing.js'
import { createLakeWater, setLakeTime } from './campus-landscape.js'
import { lightPalette, qualityFor } from './campus-rendering.js'
import { createEntrances } from './campus-entrances.js'
import { approach, buildings, offset } from './campus-layout.js'

test('quality budgets increase in order, unknown values select balanced', () => {
  const profiles = ['low', 'balanced', 'high', 'ultra'].map(qualityFor)
  for (let i = 1; i < profiles.length; i++) {
    for (const field of ['pixels', 'dpr', 'shadow', 'detailDistance'])
      assert.ok(profiles[i][field] > profiles[i - 1][field])
    assert.ok(profiles[i].interval < profiles[i - 1].interval)
  }
  assert.equal(qualityFor('toString'), profiles[1])
})

test('glazing and pool share daypart colours, with a reversible switch and no new materials', () => {
  assert.ok(lightPalette('dawn').position.x * lightPalette('dusk').position.x < 0)
  const texture = new T.Texture()
  const art = { image: () => texture, keep: (x) => x }
  const glass = createGlazing(art)
  const water = createLakeWater(art)
  const facade = glass(0.4),
    window = glass()
  for (const name of ['day', 'dusk', 'night', 'dawn', 'day']) {
    const palette = lightPalette(name)
    glass.setTimeOfDay(name)
    setLakeTime(water, name)
    assert.equal(facade, glass(0.4))
    assert.equal(facade.uniforms.lamps.value, palette.lamps)
    assert.equal(window.uniforms.lamps.value, palette.lamps)
    assert.equal(water.uniforms.lamps.value, palette.lamps)
    assert.ok(water.uniforms.fogTint.value.equals(window.uniforms.hazeTint.value))
    assert.ok(water.uniforms.sun.value.equals(palette.position.clone().normalize()))
  }
  for (const resource of [facade, window, water, texture]) resource.dispose()
})

// A single batch of translated boxes stands in for the real glass and aluminium
// draw groups. The local right axis differs at each of the five entrances.
test('each entrance slides on its own track, stays open on the top step and resets in aerial mode', () => {
  const parts = []
  const art = {
    glass: () => 0,
    batch() {
      const transforms = []
      return {
        transform: new T.Object3D(),
        box() {
          transforms.push(new T.Matrix4())
        },
        flush() {
          const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), transforms.length)
          transforms.forEach((matrix, index) => mesh.setMatrixAt(index, matrix))
          parts.push(mesh)
          return [mesh]
        },
      }
    },
  }
  const doors = createEntrances(new T.Scene(), art)
  const moving = parts.at(-1)
  const panelSize = moving.count / (2 * buildings.length)
  const shift = (i) =>
    new T.Vector3().setFromMatrixPosition(new T.Matrix4().fromArray(moving.instanceMatrix.array, i * 16))
  for (const [i, p] of buildings.entries()) {
    const start = i * 2 * panelSize
    doors.update(approach(p), false, 0.075, false)
    assert.equal(doors.isAnimating(), true)
    const first = shift(start)
    assert.ok(first.length() > 0 && first.length() < 1)
    doors.update(offset(p, 0, 9.01), false, 0.016, true)
    assert.equal(doors.isAnimating(), false)
    const a = shift(start),
      b = shift(start + panelSize)
    assert.ok(a.length() > 1)
    assert.ok(a.clone().add(b).length() < 1e-6)
    assert.ok(Math.abs(a.dot(new T.Vector3(Math.sin(p.angle), 0, Math.cos(p.angle)))) < 1e-5)
    doors.update(approach(p), true, 0.01, false)
    assert.equal(shift(start).length(), 0)
  }
  for (const mesh of parts) {
    mesh.material.dispose()
    mesh.geometry.dispose()
    mesh.dispose()
  }
})

test('the building in front of a visitor hides distant pins but keeps its own entrance visible', () => {
  const building = buildings.find((b) => b.id === 'library')
  const box = new T.Mesh(new T.BoxGeometry(building.width, 16, 15.8))
  box.position.set(building.x, 8, building.z)
  box.rotation.y = building.angle
  const sight = createVisibilityTest([box])
  const eye = approach(building)
  const from = new T.Vector3(eye.x, 1.65, eye.z)
  const pin = (b) => {
    const pos = offset(b, 0, 9)
    return new T.Vector3(pos.x, 6.65, pos.z)
  }
  assert.ok(sight(from, pin(building)))
  assert.equal(sight(from, pin(buildings.find((b) => b.id === 'office'))), false)
  box.geometry.dispose()
  box.material.dispose()
})

test('the lake starts with procedural reflections until its local shoreline is ready', () => {
  const texture = new T.Texture()
  let complete
  const lake = createLakeWater({
    keep: (x) => x,
    image(url, aspect, callback) {
      assert.equal(url, '/models/campus/shore.webp')
      complete = callback
      return texture
    },
  })
  assert.equal(lake.uniforms.shoreReady.value, false)
  assert.equal(lake.uniforms.shoreMap.value, texture)
  assert.equal(texture.wrapT, T.ClampToEdgeWrapping)
  complete()
  setLakeTime(lake, 'night')
  assert.equal(lake.uniforms.shoreReady.value, true)
  assert.equal(lake.uniforms.shoreMap.value, texture)
  lake.dispose()
  texture.dispose()
})
