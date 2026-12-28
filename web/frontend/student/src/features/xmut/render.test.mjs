import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createLake } from './lake.js'
import { nearby } from './site.js'

test('reflection redraw follows water visibility and leaves shadow refresh for the main view', () => {
  const scene = new T.Scene()
  const ground = new T.Group()
  const lake = createLake(scene, ground, null, { value: 0 }, (x) => x)
  const camera = new T.PerspectiveCamera(56, 16 / 9, 0.1, 850)
  camera.position.set(8, 1.74, 151)
  const renderer = {
    shadowMap: { needsUpdate: true },
    calls: 0,
    setRenderTarget(target) {
      this.target = target
    },
    render() {
      assert.ok(this.target && !this.shadowMap.needsUpdate && !ground.visible)
      this.calls++
    },
  }
  camera.rotation.y = Math.PI
  lake(renderer, camera, 2, 1)
  assert.equal(renderer.calls, 0)
  camera.rotation.y = 0
  lake(renderer, camera, 2, 1.1)
  assert.equal(renderer.calls, 1)
  assert.ok(ground.visible && renderer.shadowMap.needsUpdate && !renderer.target)
  renderer.shadowMap.needsUpdate = false
  lake(renderer, camera, 2, 1.3)
  camera.rotation.x = 1
  lake(renderer, camera, 2, 1.5)
  assert.equal(renderer.calls, 1)
  camera.rotation.x = -0.18
  lake(renderer, camera, 2, 1.6)
  assert.equal(renderer.calls, 2)
  camera.rotation.x = -0.2
  lake(renderer, camera, 2, 1.63)
  lake(renderer, camera, 0, 2)
  assert.equal(renderer.calls, 2)
})

test('foliage batches upload only changed spans, including after culling or changing quality', () => {
  const group = new T.Group()
  const cells = [16, 17, 48, 80, 81, 112]
  const rows = cells.map((x) => [x, 0, 16, 1, 1, 1, 0, 0x112200 + x])
  const move = nearby(group, new T.PlaneGeometry(), new T.MeshBasicMaterial(), rows, [1, 13])
  const [mesh] = group.children
  const sample = (x, q, expected) => {
    move({ x, z: 16 }, q)
    assert.equal(mesh.count, expected.length)
    assert.equal(mesh.visible, expected.length > 0)
    expected.forEach((x, i) => {
      assert.equal(mesh.instanceMatrix.array[16 * i + 12], x)
      const color = new T.Color()
      mesh.getColorAt(i, color)
      assert.equal(color.getHex(), 0x112200 + x)
    })
  }
  sample(16, 0, [16, 17])
  const version = mesh.instanceMatrix.version
  mesh.instanceMatrix.clearUpdateRanges()
  mesh.instanceColor.clearUpdateRanges()
  sample(17, 0, [16, 17])
  assert.equal(mesh.instanceMatrix.version, version)
  sample(16, 1, [16, 17, 48])
  assert.deepEqual(mesh.instanceMatrix.updateRanges, [{ start: 32, count: 16 }])
  assert.deepEqual(mesh.instanceColor.updateRanges, [{ start: 6, count: 3 }])
  sample(48, 1, [16, 17, 48, 80, 81])
  assert.deepEqual(mesh.instanceMatrix.updateRanges, [{ start: 32, count: 48 }])
  sample(80, 1, [48, 80, 81, 112])
  sample(48, 0, [48])
  sample(200, 1, [])
  sample(80, 1, [48, 80, 81, 112])
  sample(16, 1, [16, 17, 48])
})
