import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import manifest from '../../../public/models/xmut/layout.json' with { type: 'json' }
import { atmosphere } from './climateState.js'
import { sunlight } from './sunlight.js'
import { photographicPass } from './photograph.js'
import { localReflections } from './finishes.js'
import { createLayout } from './layout.mjs'
import { campusRoutes, routePose, runningLane } from './campusRoutes.mjs'
import { tracks } from './grounds.mjs'

function setup(hdr = true) {
  const scene = new T.Scene()
  const uniforms = atmosphere(scene).uniforms
  uniforms.cinema.value = 1
  const sun = sunlight(scene)
  const camera = new T.PerspectiveCamera(56, 1.6, 0.12, 1630)
  camera.position.set(0, 1.67, 461)
  camera.updateMatrixWorld()
  const targets = []
  const renderer = {
    target: null,
    shadowMap: { needsUpdate: true },
    coordinateSystem: T.WebGLCoordinateSystem,
    extensions: { has: () => hdr },
    capabilities: { maxSamples: 4 },
    toneMappingExposure: 0.975,
    domElement: { width: 1440, height: 900 },
    setRenderTarget(next) {
      this.target = next
    },
    getRenderTarget() {
      return this.target
    },
    render(root) {
      targets.push([this.target, root.material?.uniforms?.valid?.value])
    },
  }
  const pass = photographicPass(renderer, { uniforms, lamps: sun.lamps })
  return { scene, renderer, pass, camera, targets, uniforms, sun }
}

test('film resolves linear history, resets on cuts, and holds exposure across capture tiles', () => {
  const { scene, renderer, pass, camera, targets, sun } = setup()
  const original = camera.projectionMatrix.clone()
  const render = () => {
    targets.length = 0
    pass.render(scene, camera)
    assert.equal(renderer.target, null)
    assert.equal(targets.at(-1)[0], null)
  }
  render()
  assert.ok(camera.projectionMatrix.equals(original))
  assert.equal(targets[1][1], 0)
  assert.equal(targets.filter(([rt]) => rt?.width === 1).length, 1)
  const prev = targets[1][0]
  render()
  assert.equal(targets[1][1], 1)
  assert.notEqual(prev, targets[1][0])
  assert.equal(targets[1][0].texture.type, T.HalfFloatType)
  camera.position.z -= 90
  camera.updateMatrixWorld()
  render()
  assert.equal(targets[1][1], 0)
  camera.setViewOffset(3840, 2400, -40, -40, 1040, 880)
  const tile = camera.projectionMatrix.clone()
  renderer.domElement.width = 1040
  renderer.domElement.height = 880
  render()
  assert.ok(camera.projectionMatrix.equals(tile))
  assert.equal(targets.filter(([rt]) => rt?.width === 1).length, 0)
  assert.equal(targets.filter(([rt]) => rt?.width === 1040).length, 1)
  pass.dispose()
  sun.dispose()
})

test('film restores projection and exposure on render failure and supports an LDR device', () => {
  const { scene, renderer, pass, camera, sun } = setup()
  const before = camera.projectionMatrix.clone()
  renderer.render = () => {
    throw new Error('stopped')
  }
  assert.throws(() => pass.render(scene, camera, { ev: 1 }), /stopped/)
  assert.ok(before.equals(camera.projectionMatrix))
  assert.equal(renderer.toneMappingExposure, 0.975)
  assert.equal(renderer.target, null)
  pass.dispose()
  sun.dispose()
  const low = setup(false)
  low.pass.render(low.scene, low.camera)
  assert.equal(low.targets.length, 2)
  assert.equal(low.targets[0][0].texture.type, T.UnsignedByteType)
  low.pass.dispose()
  low.sun.dispose()
})

test('local cube publishes six faces atomically and never samples a face while writing it', () => {
  const { scene, camera, renderer, uniforms, pass, sun } = setup()
  const probes = {}
  const cube = localReflections(scene, renderer, probes, uniforms)
  let draws = 0
  renderer.render = () => {
    assert.notEqual(renderer.target.texture, probes.local.value)
    draws++
  }
  for (let i = 0; i < 5; i++) cube.update(camera)
  assert.equal(probes.local.value, null)
  cube.update(camera)
  const first = probes.local.value
  assert.ok(first.isCubeTexture)
  cube.update(camera)
  assert.equal(draws, 6)
  camera.position.x += 35
  for (let i = 0; i < 6; i++) cube.update(camera)
  assert.notEqual(probes.local.value, first)
  assert.equal(probes.anchor.value.x, 35)
  assert.equal(renderer.shadowMap.needsUpdate, true)
  assert.equal(renderer.target, null)
  uniforms.cinema.value = 0
  cube.update(camera)
  assert.equal(probes.local.value, null)
  cube.dispose()
  pass.dispose()
  sun.dispose()
})

test('campus traffic stays outside fixed obstacles and fits both athletic fields', () => {
  const { blocked } = createLayout(manifest)
  const paths = campusRoutes(blocked)
  assert.deepEqual(new Set(paths.map((p) => p.kind)), new Set(['walk', 'run', 'bus', 'bike']))
  for (const path of paths) {
    let previous = routePose(path, 0)
    for (let d = 0; d <= path.length; d += 0.25) {
      const here = routePose(path, d)
      assert.equal(blocked(here.x, here.z), false)
      assert.ok(Number.isFinite(here.yaw))
      assert.ok(Math.hypot(previous.x - here.x, previous.z - here.z) < 0.51)
      previous = here
    }
    assert.deepEqual(routePose(path, 0), routePose(path, path.length))
  }
  for (const track of tracks) {
    const lane = runningLane(track, 2)
    for (let d = 0; d < lane.length; d += 0.51) {
      const [x, z] = lane.at(d)
      const axis = track.goals[1]
      const radius = Math.hypot(axis.across(x, z), Math.max(0, Math.abs(axis.along(x, z)) - 40.5))
      assert.ok(Math.abs(radius - 36.05) < 0.001)
    }
  }
})
