import { createFrameBudget } from './campus-motion.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { createTour, landing, shotDuration, tourStops } from './campus-tour.js'
import { createGround } from './campus-layout.js'
import { contactShadows } from './campus-contact.js'
import { bindCast, castSource } from './campus-performance.js'
import { createCrowdLod } from './campus-crowd.js'
import { landmarkMeshes } from './campus-landmarks.js'

async function model(key) {
  const bytes = await readFile(new URL('../../../public/models/campus/' + key + '.glb', import.meta.url))
  return new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
}

test('tour frames finish once, replay and allow stepping backwards and forwards', () => {
  let state
  const tour = createTour(false, (v) => (state = v))
  assert.equal(state.playing, true)
  tour.select(-1)
  assert.equal(state.index, tourStops.length - 1)
  tour.advance(shotDuration)
  assert.equal(state.ended, true)
  assert.equal(tour.playing, false)
  tour.toggle()
  assert.equal(state.index, 0)
  assert.equal(state.progress, 0)
  tour.advance(shotDuration + 0.5)
  assert.equal(state.index, 1)
  tour.toggle()
  tour.advance(2)
  assert.equal(state.progress, 0.5 / shotDuration)
  tour.select(tourStops.length)
  assert.equal(state.index, 0)
  assert.equal(state.playing, false)
})

test('reduced motion locks the camera and every stop has a valid walking position', () => {
  const tour = createTour(true, () => {})
  assert.equal(tour.playing, false)
  const g = createGround()
  for (const [index, stop] of tourStops.entries()) {
    tour.select(index)
    const v = landing(stop, g.walkable)
    assert.ok(g.walkable(v.x, v.z))
    const other = landing(stop, (x, z) => !(x === v.x && z === v.z) && g.walkable(x, z))
    assert.notDeepEqual(v, other)
    for (const aspect of [0.46, 1.78]) {
      const camera = new T.PerspectiveCamera(56, aspect)
      tour.frame(camera)
      const pos = camera.position.clone()
      assert.ok(camera.projectionMatrix.elements.every(Number.isFinite))
      assert.ok(pos.y > 1)
      tour.advance(0.5)
      tour.frame(camera)
      assert.ok(camera.position.equals(pos))
    }
  }
})

test('Blender borders have a ground pivot, finite attributes and small geometry budgets', async () => {
  const source = await model('campus-borders')
  const plants = landmarkMeshes(source, ['Hydrangea', 'FountainGrass', 'Woodland'])
  assert.equal(plants.length, 3)
  let triangles = 0
  for (const plant of plants) {
    assert.ok(plant.position.length() < 0.0001)
    const g = plant.geometry
    triangles += g.index.count / 3
    g.computeBoundingBox()
    assert.ok(Math.abs(g.boundingBox.min.y) < 0.01)
    assert.ok(g.boundingBox.max.y < 1.3)
    for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite))
  }
  assert.ok(triangles < 2300)
})

test('crowd contact shadows update one geometry without retaining invisible poses', () => {
  const world = new T.Scene(),
    actor = new T.Group()
  const calf = new T.Bone()
  calf.name = 'LowerLeg_L'
  calf.position.y = 0.4
  actor.add(calf)
  const foot = new T.Bone()
  foot.name = 'Foot_L'
  foot.position.set(0.1, 0.065, 0.01)
  actor.add(foot)
  const lighting = { sun: new T.Vector3(1, 2, 1) }
  const { attach, flush } = contactShadows(world, { keep: (x) => x }, lighting)
  const draw = attach(actor)
  const pool = world.children[0]
  draw(true, false)
  flush()
  assert.equal(world.children.length, 1)
  assert.equal(pool.geometry.instanceCount, 3)
  draw(false)
  flush()
  assert.equal(pool.visible, false)
  assert.equal(pool.geometry.instanceCount, 0)
  const buffer = pool.geometry.attributes.shape.data
  draw(true, true)
  flush()
  assert.equal(pool.visible, true)
  assert.ok(buffer.array.every(Number.isFinite))
  assert.equal(pool.geometry.attributes.shape.data, buffer)
})

test('late portrait promotion preserves pose and switches between exactly one near/mid/far body', async () => {
  const [prior, mid, detail] = await Promise.all(
    ['people-denim', 'atelier-denim-mid', 'atelier-denim'].map(model),
  )
  const actor = prior.scene
  const base = actor.getObjectByProperty('isSkinnedMesh', true)
  const initial = castSource(mid, base.skeleton, 2)
  const art = { keep: (v) => v }
  const portrait = bindCast(art, base, initial, initial, new T.MeshStandardMaterial(), {
    value: new T.Vector2(),
  })
  const lod = createCrowdLod(art)(actor, [], portrait)
  lod(true, false)
  const skeleton = portrait.skeleton
  const wrist = skeleton.getBoneByName('Hand_R')
  wrist.rotation.y = 0.31
  assert.equal(portrait.upgrade(mid), false)
  assert.equal(portrait.upgrade(detail), true)
  assert.equal(portrait.skeleton, skeleton)
  assert.equal(portrait.middle.skeleton, skeleton)
  assert.equal(wrist.rotation.y, 0.31)
  assert.equal(portrait.middle.geometry, initial.geometry)
  assert.equal(portrait.geometry, castSource(detail, base.skeleton, 2).geometry)
  for (const mode of [1, 2, 0, 2, 1]) {
    lod(mode > 0, mode === 2)
    const visible = []
    actor.traverseVisible((n) => {
      if (n.isSkinnedMesh) visible.push(n)
    })
    assert.equal(visible.length, 1)
    assert.equal(portrait.visible, mode === 2)
    assert.equal(portrait.middle.visible, mode === 1)
  }
  lod(true, true)
  portrait.expression(0.5, 0.2, 0, 0)
  assert.equal(portrait.morphTargetInfluences[portrait.morphTargetDictionary.Blink], 0.5)
})

test('automatic resolution reacts to repeated frame skips, ignoring one-off shader stalls', () => {
  const b = createFrameBudget()
  let t = 2000
  for (let i = 0; i < 180; i++) b.sample((t += i === 16 ? 114 : 1000 / 60), true)
  assert.equal(b.scale, 1)
  for (let i = 0; i < 195; i++) b.sample((t += i % 8 === 0 ? 30 : 16.5), true)
  assert.ok(b.scale < 1 && b.scale >= 0.88)
  b.reset(true)
  for (let i = 0; i < 195; i++) b.sample((t += i % 8 === 0 ? 30 : 16.5), false)
  assert.equal(b.scale, 1)
})
