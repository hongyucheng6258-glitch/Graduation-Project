import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { sunlight, useCascades, horizon } from './sunlight.js'
import { masonry, glazing } from './finishes.js'
import { photographicPass } from './photograph.js'

test('distant shadows stay cached during small movements but follow teleports and quality changes', () => {
  const scene = new T.Scene()
  const light = sunlight(scene)
  const [near, far] = light.lamps
  light.configure(2)
  light.follow(0, 461)
  assert.equal(far.intensity, 0)
  assert.ok(near.shadow.camera.right < far.shadow.camera.right)
  const target = far.target.position.clone()
  far.shadow.needsUpdate = false
  light.follow(4, 455)
  assert.ok(target.equals(far.target.position))
  assert.equal(far.shadow.needsUpdate, false)
  light.follow(4, 115)
  assert.equal(far.shadow.needsUpdate, true)
  assert.ok(far.target.position.distanceTo(new T.Vector3(4, 0, 115)) < 0.2)
  light.configure(2, true)
  assert.equal(near.shadow.mapSize.width, 3072)
  light.configure(0)
  assert.equal(near.shadow.mapSize.width, 1024)
  light.dispose()
})

test('CSM preserves the finish shaders, cold start and mobile fallback without mutating the engine', () => {
  const original = T.ShaderChunk.lights_fragment_begin
  const scene = new T.Scene()
  const maps = {
    road: new T.Texture(),
    stone: new T.Texture(),
    probes: { ready: { value: 0 }, shore: { value: null }, trees: { value: null } },
  }
  const wall = masonry(maps),
    glass = glazing(maps)
  for (const mat of [wall, glass]) scene.add(new T.Mesh(new T.BoxGeometry(), mat))
  horizon(scene, new T.Texture())
  useCascades(scene)
  const hook = wall.onBeforeCompile
  useCascades(scene)
  assert.equal(wall.onBeforeCompile, hook)
  for (const mat of [wall, glass]) {
    const shader = { ...T.ShaderLib.standard, uniforms: {} }
    mat.onBeforeCompile(shader)
    assert.match(shader.fragmentShader, /float fadeCascade/)
    if (mat === wall) {
      assert.equal(shader.uniforms.finishMap.value, maps.road)
      assert.equal(shader.uniforms.nativeGrain.value, 0)
    } else assert.equal(shader.uniforms.waterfront, maps.probes.shore)
  }
  assert.equal(original, T.ShaderChunk.lights_fragment_begin)
})

test('photo mode switches render targets, resizes and restores the canvas on failure', () => {
  let active = null,
    frames = 0
  const renderer = {
    extensions: { has: () => false },
    capabilities: { maxSamples: 2 },
    domElement: { width: 128, height: 82 },
    setRenderTarget: (x) => (active = x),
    render() {
      if (!frames) assert.equal(active.width, 128)
      frames++
    },
  }
  const fx = photographicPass(renderer)
  const camera = new T.PerspectiveCamera()
  fx.render(new T.Scene(), camera)
  assert.equal(frames, 2)
  assert.equal(active, null)
  renderer.domElement.width = 390
  renderer.render = () => {
    assert.equal(active.width, 390)
    throw new Error('interrupted')
  }
  assert.throws(() => fx.render(new T.Scene(), camera), /interrupted/)
  assert.equal(active, null)
  fx.dispose()
})


test("stone uses the sky for restrained environment light", () => {
  const sky = new T.Texture()
  const maps = { sky, road: new T.Texture(), stone: new T.Texture() }
  const wall = masonry(maps)
  const fallback = masonry({ ...maps, sky: null })
  assert.equal(wall.envMap, sky)
  assert.equal(wall.envMapIntensity, 0.35)
  assert.equal(fallback.envMap, null)
  wall.dispose()
  fallback.dispose()
  sky.dispose()
  maps.road.dispose()
  maps.stone.dispose()
})
