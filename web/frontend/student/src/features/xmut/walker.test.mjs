import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { createLayout, spawn } from './layout.mjs'
import manifest from '../../../public/models/xmut/layout.json' with { type: 'json' }
import { createGait, followCamera, groundSpeed, motionAt } from './walkerMotion.js'
import clips from './strides.json' with { type: 'json' }
import { walkerTier } from './walkerModel.js'
import { walkerSplash, puddleAt } from './walkerSplash.js'
import { createWalker } from './walker.js'
import { makeLimb, poseRig } from './walkerPose.js'
import { createFootfalls } from './footfalls.js'
import { atmosphere } from './climateState.js'

const ground = () => 0.11
const dt = 1 / 60
const layout = createLayout(manifest)
test('planted steps alternate, follow the slope and stay stationary during a camera orbit', () => {
  const stride = createGait(),
    p = { x: 0, z: 0, yaw: 0 }
  const slope = (x, z) => x * 0.15 - z * 0.21
  const steps = []
  const g = stride.advance(dt, p, slope)
  for (let i = 0; i < 90; i++) {
    p.yaw += 0.08
    stride.advance(dt, p, slope)
    assert.equal(g.contact, null)
  }
  assert.equal(g.heading, Math.PI)
  for (let i = 0; i < 180; i++) {
    p.z -= 1.78 * dt
    stride.advance(dt, p, slope)
    for (const f of g.feet) assert.equal(f.height, slope(f.x, f.z))
    if (g.contact) steps.push(g.contact)
  }
  assert.ok(steps.length >= 6 && steps.length <= 7)
  for (let i = 1; i < steps.length; i++) {
    assert.ok(steps[i - 1].x * steps[i].x < 0)
    assert.ok(Math.abs(steps[i].z - steps[i - 1].z + 0.837) < 0.04)
  }
  p.z -= 12
  stride.advance(dt, p, slope)
  assert.ok(g.reset)
  assert.equal(g.weight, 0)
  assert.equal(g.contact, null)
})

test('jumps suppress footfalls in flight and land once on the actual surface', () => {
  const stride = createGait(),
    p = spawn()
  const u = atmosphere(new T.Scene()).uniforms
  const prints = createFootfalls(u)
  u.climateSurface.value.set(0, 0.67, 0.73, 0)
  const tick = () => {
    const gait = stride.advance(dt, p, ground)
    return prints.update(dt, p, false, false, false, gait.contact)
  }
  assert.equal(tick(), false)
  assert.equal(stride.jump(), true)
  assert.equal(stride.jump(), false)
  let max = 0
  for (let i = 0; i < 40; i++) {
    p.z -= 4.55 * dt
    assert.equal(tick(), false)
    assert.equal(u.soleWindow.value.w, 0)
    max = Math.max(max, stride.gait.jump)
  }
  assert.ok(max > 0.54 && max <= 0.55)
  assert.equal(tick(), true)
  assert.equal(stride.gait.jump, 0)
  assert.equal(stride.jump(), false)
  assert.equal(u.soleWindow.value.w, 1)
  const { x, z } = stride.gait.contact
  assert.deepEqual(u.stepWaves.value[0].toArray(), [x, z, 0])
  assert.ok(u.soleMap.value.image.data.some((n) => n > 0))
  for (let i = 0; i < 8; i++) assert.equal(tick(), false)
  assert.equal(stride.jump(), true)
  stride.advance(dt, p, ground, false)
  assert.equal(stride.gait.jump, 0)
  prints.dispose()
})

test('follow camera retracts before a thin wall and recovers without a snap', () => {
  const camera = new T.PerspectiveCamera(56, 1.8),
    base = spawn(),
    p = { ...base, yaw: 0, pitch: 0.227 }
  let wall = Infinity
  const world = {
    floorHeight: ground,
    cameraBlocked(x, z) {
      return z - p.z > wall && z - p.z < wall + 0.125
    },
  }
  const boom = {},
    stride = createGait()
  const update = () => followCamera(camera, p, world, stride.advance(dt, p, ground), dt, boom, 4, false)
  assert.equal(update(), true)
  assert.equal(boom.range, 4)
  wall = 2.33
  update()
  assert.ok(boom.range < 2.24 && boom.range > 2.11)
  wall = 0.49
  assert.equal(update(), false)
  assert.equal(camera.position.z, p.z)
  wall = Infinity
  update()
  assert.ok(boom.range < 1.1)
  for (let i = 0; i < 90; i++) update()
  assert.ok(Math.abs(boom.range - 4) < 0.001)
  p.yaw = Math.PI / 2
  update()
  assert.ok(Math.abs(camera.position.x - p.x - 4) < 0.001)
  assert.ok(Math.abs(camera.position.z - p.z) < 0.001)
})

test('the gate, tunnel, ceiling and walls share the campus walk geometry', () => {
  const camera = new T.PerspectiveCamera(56, 1.7)
  function follow(p) {
    const g = createGait().advance(dt, p, layout.floorHeight)
    return followCamera(camera, p, layout, g, dt, {}, 6.5, false)
  }
  assert.equal(follow(spawn()), true)
  assert.ok(camera.position.z - spawn().z > 5.6)
  const p = { x: -299, z: -507, yaw: Math.PI / 2, pitch: -1.2 }
  assert.equal(follow(p), true)
  const { x, y, z } = camera.position
  assert.ok(y > layout.floorHeight(x, z) + 1.6 && y < 0)
  assert.equal(y, layout.cameraCeiling(x, z))
  p.pitch = 0.227
  p.yaw = 0
  assert.equal(follow(p), true)
  assert.ok(camera.position.z - p.z < 2.65)
  assert.equal(layout.cameraBlocked(camera.position.x, camera.position.z), false)
})

test('two bone IK reaches world targets under a rotated shoulder and clamps unreachable targets', () => {
  const root = new T.Group(),
    upper = new T.Bone(),
    lower = new T.Bone(),
    end = new T.Bone()
  root.rotation.set(0.15, 1.2, -0.12)
  root.position.set(11, 4.2, 7)
  root.add(upper)
  upper.add(lower)
  lower.add(end)
  lower.position.y = -0.43
  end.position.y = -0.42
  const limb = makeLimb(upper, lower, end)
  const pole = new T.Vector3(0.31, 0, 1),
    target = new T.Vector3(11.3, 3.57, 6.92)
  const orientation = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), 0.43)
  limb.solve(target, pole, orientation)
  assert.ok(end.getWorldPosition(new T.Vector3()).distanceTo(target) < 1e-6)
  assert.ok(orientation.angleTo(end.getWorldQuaternion(new T.Quaternion())) < 1e-6)
  limb.solve(new T.Vector3(-13, 7, 8), pole, orientation)
  assert.ok(Math.abs(end.getWorldPosition(new T.Vector3()).distanceTo(root.position) - 0.85) < 0.0001)
})

test('changing character and leaving third person invalidate outdated asynchronous loads', async () => {
  const person = spawn(),
    calls = [],
    pending = {}
  let disposed = 0
  const ctx = {
    layout,
    person,
    signal: new AbortController().signal,
    ui: { notice: assert.fail },
    mql: { matches: false },
    camera: new T.PerspectiveCamera(),
    maps: { shelter: { heightAt: () => -Infinity } },
  }
  const library = {
    obtain: (kind) =>
      new Promise((resolve) => {
        pending[kind] = () => resolve({ root: {}, update: () => calls.push(kind), hide() {} })
      }),
    dispose() {
      disposed++
    },
  }
  const walker = createWalker(
    ctx,
    () => {},
    async () => ({ wardrobe: () => library }),
  )
  const first = walker.set({ third: true })
  await Promise.resolve()
  const next = walker.set({ kind: 'cream', look: 14, distance: 0.3 })
  await Promise.resolve()
  pending.cream()
  await next
  pending.student()
  await first
  assert.equal(walker.options.look, 3)
  assert.equal(walker.options.distance, 1.45)
  walker.update(dt, 1, null, false)
  assert.deepEqual(calls, ['cream'])
  const heading = walker.heading
  person.yaw += Math.PI / 2
  walker.update(dt, 1, null, true)
  assert.equal(walker.heading, heading)
  walker.reset()
  await walker.set({ ...walker.options, heading })
  walker.update(dt, 1, null, true)
  assert.equal(walker.heading, heading)
  const stale = walker.set({ kind: 'denim' })
  await Promise.resolve()
  await walker.set({ third: false })
  pending.denim()
  await stale
  assert.equal(walker.enabled, false)
  assert.equal(walker.options.loading, false)
  assert.equal(walker.jump(), false)
  assert.equal(walker.update(dt, 1, null, false), undefined)
  walker.dispose()
  assert.equal(disposed, 1)
})

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
async function load(path) {
  const data = await readFile(new URL('../../../public/models/' + path + '.glb', import.meta.url))
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
  const { scene } = await loader.parseAsync(buffer, '')
  scene.updateMatrixWorld(true)
  return scene
}
const bones = (mesh) => mesh.skeleton.bones.map((b) => b.name)
test('the packed rain and hand props share one file within their drawing budget', async () => {
  const equipment = await load('walker/gear')
  let faces = 0
  for (const name of ['Umbrella', 'Watch', 'Phone', 'Patch']) {
    const { geometry } = equipment.getObjectByName(name)
    faces += geometry.index.count / 3
    assert.ok(geometry.attributes.color)
  }
  assert.ok(faces > 3000 && faces <= 6000)
})
for (const kind of ['student', 'denim', 'cream']) {
  test(kind + ' wardrobe fits four high and four medium models with a common bind pose', async () => {
    const root = await load('campus/atelier-' + kind)
    const mid = await load('campus/atelier-' + kind + '-mid')
    const jacket = (await load('walker/' + kind)).getObjectByProperty('isSkinnedMesh', true)
    const detailed = root.getObjectsByProperty('isSkinnedMesh', true)
    assert.ok(jacket.geometry.index.count / 3 <= 9000)
    const weights = jacket.geometry.attributes.skinWeight
    for (let i = 0; i < weights.count; i++)
      assert.ok(Math.abs(weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i) - 1) < 0.005)
    for (const group of [root, mid]) {
      const layers = group.getObjectsByProperty('isSkinnedMesh', true)
      assert.deepEqual(layers.map((m) => m.userData.look).sort(), [0, 1, 2, 3])
      assert.equal(new Set(layers.map((m) => m.skeleton)).size, 1)
      for (const model of layers) {
        assert.deepEqual(bones(model), bones(jacket))
        const triangles = model.geometry.index.count / 3
        assert.ok(triangles <= (group === mid ? 14000 : 57000))
      }
    }
    const step = createGait(),
      p = spawn()
    const slope = (x, z) => 0.11 + 0.17 * x + 0.018 * (z - 461)
    root.position.set(p.x, slope(p.x, p.z) - 0.023, p.z)
    const v = new T.Vector3()
    const g = step.advance(dt, p, slope)
    for (const skin of detailed) {
      const rig = poseRig(skin, root)
      rig.animate(g, dt, 1, 'auto', false, 0.35, false, p.yaw)
      const left = rig.joints.Foot_L.getWorldPosition(v).y
      const right = rig.joints.Foot_R.getWorldPosition(v).y
      assert.ok(Math.abs(left - right - (g.feet[0].height - g.feet[1].height)) < 0.006)
      for (const pose of ['portrait', 'phone', 'wave']) {
        const b = rig.animate(g, dt, 2, pose, true, 0.5, false, p.yaw)
        assert.equal(b.grip, 1)
        assert.equal(b[pose], 1)
        assert.ok(skin.morphTargetInfluences.every(Number.isFinite))
        for (const joint of skin.skeleton.bones) {
          assert.ok(joint.matrixWorld.elements.every(Number.isFinite))
          assert.ok(Math.abs(joint.quaternion.length() - 1) < 1e-5)
        }
      }
    }
  })
}

test('three cyclic Blender tracks have separate foot arcs, continuous seams and stable cadence', () => {
  const profiles = [
    [1.32, 'walk'],
    [1.78, 'brisk'],
    [4.55, 'run'],
  ]
  assert.equal(groundSpeed(true, false, false, true), 1.32)
  const peaks = []
  for (const [speed, key] of profiles) {
    const clip = clips[key]
    assert.equal(Object.values(clip.controls).length, 10)
    for (const track of Object.values(clip.controls)) {
      assert.equal(track.length, 48)
      assert.ok(track.every(Number.isFinite))
    }
    const stride = createGait(),
      p = { x: 0, z: 0, yaw: 0 }
    let peak = 0,
      plants = 0,
      locked = 0
    let g = stride.advance(dt, p, ground)
    for (let frame = 0; frame < 280; frame++) {
      const prev = { ...g.feet[0] }
      p.z -= speed * dt
      g = stride.advance(dt, p, ground)
      if (frame < 55) continue
      if (g.contact) plants++
      const foot = g.feet[0]
      if (prev.locked && foot.locked) {
        assert.equal(foot.x, prev.x)
        assert.equal(foot.z, prev.z)
        locked++
      }
      peak = Math.max(peak, foot.lift)
    }
    peaks.push(peak)
    assert.ok(locked > 26)
    assert.ok(Math.abs(plants - (225 * dt * speed) / clip.step) < 1)
    assert.ok(Math.abs(motionAt(g, 'toe', 0.999999) - motionAt(g, 'toe', 0)) < 0.001)
  }
  assert.ok(peaks[0] < peaks[1] && peaks[1] < peaks[2])
})

test('shoulder follows the swept diagonal, avoids the outside corner and uses the shortest orbit', () => {
  const camera = new T.PerspectiveCamera(56, 1.68)
  const p = { x: 0, z: 0, yaw: 0, pitch: 0.227 }
  const state = {},
    stride = createGait()
  let obstacle = false
  const site = { floorHeight: ground, cameraBlocked: (x, z) => obstacle && z > 1.85 && x > 0.2 }
  const follow = (side) =>
    followCamera(camera, p, site, stride.advance(dt, p, ground), dt, state, 4, false, side)
  follow('right')
  assert.ok(camera.position.x > 0.46)
  obstacle = true
  follow('right')
  assert.ok(state.range < 1.85)
  obstacle = false
  for (let i = 0; i < 100; i++) follow('left')
  assert.ok(camera.position.x < -0.45)
  p.yaw = Math.PI - 0.05
  stride.reset()
  follow('center')
  p.yaw = -Math.PI + 0.05
  follow('center')
  assert.ok(camera.position.z < -3.95)
})

test('splash impulses require pooled ground water and clean up immediately under shelter', () => {
  const map = { image: { width: 2, data: new Uint8Array(4).fill(240) } }
  const scene = new T.Scene()
  const droplets = walkerSplash(scene, { floorHeight: ground }, map, (x) => x)
  const node = scene.children[0],
    contact = { x: 0, z: 461, dx: 0, dz: -1, run: 1 }
  assert.equal(puddleAt(map, 0, 461, 0), 0)
  assert.equal(puddleAt(map, -1, -100, 1), 1)
  droplets.tick(dt, contact, new T.Vector4(0, 0, 1, 0), 1, true)
  assert.ok(node.visible && node.geometry.drawRange.count <= 18)
  droplets.tick(dt, null, new T.Vector4(0, 0, 1, 0), 1, false)
  assert.ok(!node.visible)
  droplets.dispose()
  assert.equal(scene.children.length, 0)
})

test('screen coverage has four hysteretic tiers including a portrait override', () => {
  assert.deepEqual(
    [70, 170, 420, 610].map((px) => walkerTier(px, 2, false)),
    [0, 1, 2, 3],
  )
  assert.equal(walkerTier(514, 2, false, 3), 3)
  assert.equal(walkerTier(514, 2, false, 2), 2)
  assert.equal(walkerTier(650, 0, false), 1)
  assert.equal(walkerTier(650, 0, true), 3)
})

for (const kind of ['student', 'denim', 'cream']) {
  test(kind + ' close strands and distant silhouettes are finite and fit the same four looks', async () => {
    const [hair, far, mid] = await Promise.all([
      load('walker/groom-' + kind),
      load('walker/far-' + kind),
      load('campus/atelier-' + kind + '-mid'),
    ])
    for (const scene of [hair, far]) {
      const meshes = scene.getObjectsByProperty('isMesh', true)
      assert.deepEqual(meshes.map((m) => m.userData.look).sort(), [0, 1, 2, 3])
      for (const m of meshes) {
        const geom = m.geometry
        for (const a of Object.values(geom.attributes)) assert.ok(a.array.every(Number.isFinite))
        geom.computeBoundingBox()
        const size = geom.boundingBox.getSize(new T.Vector3())
        if (scene === hair) {
          assert.ok(size.y > 0.13 && size.y < 0.55 && size.x < 0.34)
          assert.ok(geom.index.count / 3 <= 21000)
        } else {
          assert.ok(geom.index.count / 3 <= 8300 && geom.index.count / 3 > 4500)
          assert.deepEqual(bones(m), bones(mid.getObjectByProperty('isSkinnedMesh', true)))
          const ref = mid
            .getObjectsByProperty('isSkinnedMesh', true)
            .find((x) => x.userData.look === m.userData.look)
          ref.geometry.computeBoundingBox()
          assert.ok(ref.geometry.boundingBox.getSize(new T.Vector3()).distanceTo(size) < 0.08)
        }
      }
    }
  })
}
