import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { bridges, survey } from './grounds.mjs'
import { atmosphere } from './climateState.js'
import { createLake } from './lake.js'

function setup() {
  const scene = new T.Scene()
  const ground = new T.Group()
  const resources = new Set()
  const reflect = createLake(scene, ground, null, { value: 0 }, (r) => {
    resources.add(r)
    return r
  })
  const [water] = scene.children
  const camera = new T.PerspectiveCamera(56, 16 / 9, 0.12, 1630)
  camera.position.set(8, 1.79, 116)
  const renderer = {
    target: null,
    shadowMap: { needsUpdate: false },
    calls: 0,
    getRenderTarget() {
      return this.target
    },
    setRenderTarget(target) {
      this.target = target
    },
    render() {
      this.calls++
    },
  }
  return { water, resources, renderer, reflect, camera, ground, scene }
}

test('bathymetry follows both surveyed outlines with shaded channels under the bridges', () => {
  const { water, resources } = setup()
  const { slopes, shore, shoreUv } = water.material.uniforms
  const { x, z, y, w } = shoreUv.value
  const { width, height, data } = shore.value.image
  function sample(u, v) {
    const i = Math.floor((u - x) * z * width),
      j = Math.floor((v - y) * w * height)
    assert.ok(i >= 0 && i < width && j >= 0 && j < height)
    const k = (i + j * width) * 2
    return [data[k], data[k + 1]]
  }
  for (const ring of [survey.lake, survey.pool])
    for (const p of ring) assert.ok(sample(...p)[0] < 14, p.join())
  assert.deepEqual(sample(6, 90), [255, 255])
  for (const b of bridges) {
    assert.equal(sample(...b.at(b.length / 2))[1], 0)
    assert.equal(sample(...b.at(b.length / 2, 4.5))[1], 255)
  }
  assert.ok(resources.has(shore.value) && resources.has(slopes.value))
  assert.ok(slopes.value.generateMipmaps)
  assert.equal(slopes.value.wrapS, T.RepeatWrapping)
  assert.equal(slopes.value.wrapT, T.RepeatWrapping)
  assert.ok(data.byteLength + slopes.value.image.data.byteLength < 400000)
  for (const res of resources) res.dispose()
})

test('paused redraws refresh the reflection immediately without disabling normal throttling', () => {
  const { water, renderer, resources, reflect, camera } = setup()
  const target = [...resources].find((r) => r.isWebGLRenderTarget)
  reflect(renderer, camera, 2, 1)
  camera.aspect = 0.46
  camera.updateProjectionMatrix()
  reflect(renderer, camera, 1, 1.01)
  assert.equal(renderer.calls, 1)
  reflect(renderer, camera, 1, 1.02, true)
  assert.equal(renderer.calls, 2)
  assert.ok(target.height > target.width && target.width * target.height < 216000)
  reflect(renderer, camera, 0, 1.03, true)
  assert.equal(water.material.uniforms.reflection.value, 0)
  assert.equal(renderer.calls, 2)
  reflect(renderer, camera, 2, 1.04, true)
  assert.equal(renderer.calls, 3)
  assert.equal(water.material.uniforms.reflection.value, 1)
  assert.ok(target.width * target.height > 520000)
  for (const res of resources) res.dispose()
})

test('reflection target follows viewport and quality, skips a static camera and restores the previous pass', () => {
  const { water, renderer, resources, reflect, camera, ground } = setup()
  const target = [...resources].find((r) => r.isWebGLRenderTarget)
  const host = (renderer.target = {})
  reflect(renderer, camera, 2, 1)
  assert.equal(renderer.target, host)
  assert.ok(target.width > target.height && target.width * target.height < 532000)
  reflect(renderer, camera, 1, 1.3)
  assert.ok(target.width * target.height < 216000)
  reflect(renderer, camera, 1, 1.6)
  assert.equal(renderer.calls, 2)
  camera.aspect = 0.46
  camera.updateProjectionMatrix()
  reflect(renderer, camera, 1, 1.9)
  assert.ok(target.height > target.width && target.width * target.height < 216000)
  reflect(renderer, camera, 0, 2.2)
  assert.equal(renderer.calls, 3)
  assert.equal(water.material.uniforms.reflection.value, 0)
  // The tower pool must remain active beyond the main lake's radius.
  camera.position.set(177, 2, 3)
  reflect(renderer, camera, 2, 2.6)
  assert.equal(renderer.calls, 4)
  renderer.shadowMap.needsUpdate = true
  ground.visible = false
  renderer.render = () => {
    throw new Error('interrupted')
  }
  assert.throws(() => reflect(renderer, camera, 2, 3), /interrupted/)
  assert.ok(water.visible && !ground.visible && renderer.shadowMap.needsUpdate)
  assert.equal(renderer.target, host)
  for (const res of resources) res.dispose()
})

test('puddles borrow the lake mirror at street level and use only skylight at low quality', () => {
  const { water, renderer, resources, reflect, camera } = setup()
  const { pavementMirror, reflected, mirrorWeight, climateSurface } = water.material.uniforms
  assert.equal(pavementMirror.value, reflected.value)
  camera.position.set(0, 1.7, 461)
  reflect(renderer, camera, 2, 1)
  assert.equal(renderer.calls, 0)
  climateSurface.value.z = 0.82
  reflect(renderer, camera, 2, 1.5)
  assert.equal(renderer.calls, 1)
  assert.equal(mirrorWeight.value, 1)
  const target = [...resources].find((r) => r.isWebGLRenderTarget)
  assert.ok(target.width * target.height < 218000)
  reflect(renderer, camera, 2, 1.8)
  assert.equal(renderer.calls, 1)
  camera.position.z -= 2
  reflect(renderer, camera, 0, 2)
  assert.equal(mirrorWeight.value, 0)
  assert.equal(renderer.calls, 1)
  camera.position.y = 60
  reflect(renderer, camera, 2, 3)
  assert.equal(renderer.calls, 1)
  camera.position.set(8, 1.7, 116)
  reflect(renderer, camera, 2, 4)
  assert.equal(renderer.calls, 2)
  assert.equal(mirrorWeight.value, 1)
  assert.equal(water.material.uniforms.reflection.value, 1)
  for (const r of resources) r.dispose()
})

test('stationary water reflects gestures without rendering an extra pass every frame', () => {
  const { water, renderer, resources, reflect, camera, scene } = setup()
  camera.position.set(0, 1.8, 461)
  water.material.uniforms.climateSurface.value.z = 0.81
  atmosphere(scene).walkerVisible = true
  reflect(renderer, camera, 2, 1)
  reflect(renderer, camera, 2, 1.11)
  assert.equal(renderer.calls, 1)
  reflect(renderer, camera, 2, 1.2)
  assert.equal(renderer.calls, 2)
  reflect(renderer, camera, 2, 1.201, true)
  assert.equal(renderer.calls, 3)
  atmosphere(scene).walkerVisible = false
  reflect(renderer, camera, 2, 1.9)
  assert.equal(renderer.calls, 3)
  for (const res of resources) res.dispose()
})
