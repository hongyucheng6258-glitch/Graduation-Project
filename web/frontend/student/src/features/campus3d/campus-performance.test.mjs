import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import {
  castSource,
  bindCast,
  greetingClip,
  welcome,
  eyelidAt,
  poseTransition,
  reach,
} from './campus-performance.js'
import { createCrowdLod } from './campus-crowd.js'
import { soleLift } from './campus-motion.js'

async function readModel(name) {
  const bytes = await readFile(new URL('../../../public/models/campus/' + name + '.glb', import.meta.url))
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '')
}

function validateMesh(mesh, limit) {
  const { skeleton, geometry } = mesh
  assert.equal(skeleton.bones.length, 19)
  assert.ok(geometry.index.count / 3 < limit)
  for (const matrix of [mesh.bindMatrix, ...skeleton.boneInverses]) {
    assert.ok(matrix.elements.every(Number.isFinite))
    assert.ok(Math.abs(matrix.determinant()) > 1e-6)
  }
  const { position, skinIndex, skinWeight } = geometry.attributes
  assert.ok(geometry.index.array.every((i) => i < position.count))
  for (const attr of [...Object.values(geometry.attributes), ...(geometry.morphAttributes.position || [])]) {
    assert.ok(attr.array.every(Number.isFinite))
  }
  const w = new T.Vector4()
  for (let i = 0; i < position.count; i++) {
    w.fromBufferAttribute(skinWeight, i)
    assert.ok(Math.abs(w.manhattanLength() - 1) < 0.005)
    for (let j = 0; j < 4; j++) {
      const index = skinIndex.getComponent(i, j)
      assert.ok(Number.isInteger(index) && index >= 0 && index < skeleton.bones.length)
    }
  }
  const clip = greetingClip(mesh.userData.greeting)
  assert.equal(clip.length, 36)
  const q = new T.Quaternion()
  for (const sample of clip)
    for (const offset of [0, 4, 8]) assert.ok(Math.abs(q.fromArray(sample, offset).length() - 1) < 0.0001)
}

for (const kind of ['student', 'denim', 'cream']) {
  test(
    kind + ' shares the original pose, intact skin weights and a lightweight middle distance mesh',
    async () => {
      const [prior, near, mid] = await Promise.all(
        ['people-' + kind, 'cast-' + kind, 'cast-' + kind + '-mid'].map(readModel),
      )
      const base = prior.scene.getObjectByProperty('isSkinnedMesh', true)
      const source = castSource(near, base.skeleton)
      const medium = castSource(mid, base.skeleton)
      assert.ok(source && medium)
      validateMesh(source, 53000)
      validateMesh(medium, 16000)
      assert.ok(medium.geometry.index.count < source.geometry.index.count * 0.32)
      assert.equal(medium.morphTargetInfluences, undefined)
      assert.equal(source.geometry.morphTargetsRelative, true)
      const delta = (name) =>
        new T.Box3().setFromBufferAttribute(
          source.geometry.morphAttributes.position[source.morphTargetDictionary[name]],
        )
      assert.ok(delta('Blink').min.y < -0.009)
      assert.ok(delta('Smile').max.y > 0.005)
      assert.ok(delta('Sway').max.x > 0.004)
      const gaze = { value: new T.Vector2() }
      const mesh = bindCast({ keep: (x) => x }, base, source, medium, new T.MeshStandardMaterial(), gaze)
      assert.equal(mesh.skeleton, mesh.middle.skeleton)
      assert.equal(mesh.material, mesh.middle.material)
      for (const bone of base.skeleton.bones) assert.equal(mesh.skeleton.getBoneByName(bone.name), bone)
      mesh.expression(1, 0.5, 0.25, 0.4, 1, -1)
      assert.deepEqual(
        ['Blink', 'Smile', 'Sway'].map((name) => mesh.morphTargetInfluences[mesh.morphTargetDictionary[name]]),
        [1, 0.5, 0.25],
      )
      assert.deepEqual(gaze.value.toArray(), [1, -1])
      assert.equal(mesh.skeleton.getBoneByName('Fingers_R').rotation.z, 0.4)
      assert.equal(mesh.skeleton.getBoneByName('Fingers_L').rotation.z, -0.4)
      delete source.morphTargetDictionary.Blink
      assert.equal(castSource(near, base.skeleton), null)
    },
  )
}

test('the map holder nods while other hosts wave once per approach', async () => {
  const { scene } = await readModel('cast-student')
  const portrait = scene.getObjectByProperty('isSkinnedMesh', true).userData
  const arm = scene.getObjectByName('UpperArm_R')
  const initial = arm.quaternion.clone()
  const mood = () => ({ blink: 0, smile: 0, sway: 0, nod: 0, grip: 0.5 })
  const nod = welcome(scene, portrait, true)
  const wave = welcome(scene, portrait, false)
  const guide = mood()
  nod(0, true, guide)
  nod(0.9, true, guide)
  assert.ok(Math.abs(guide.nod) > 0.001)
  assert.equal(guide.grip, 0.5)
  assert.ok(arm.quaternion.angleTo(initial) < 0.001)
  const host = mood()
  wave(1, true, host)
  wave(1.9, true, host)
  assert.ok(host.grip < 0.1 && host.smile > 0.4)
  assert.ok(arm.quaternion.angleTo(initial) > 0.2)
  const waiting = mood()
  wave(8, true, waiting)
  wave(8.9, true, waiting)
  assert.deepEqual(waiting, mood())
  wave(9, false, waiting)
  wave(10, true, waiting)
  wave(10.9, true, waiting)
  assert.ok(waiting.grip < 0.1)
  for (const bad of ['{', '[]', JSON.stringify(Array(36).fill([0]))]) assert.equal(greetingClip(bad), null)
})

test('the wrist reaches a book in chest coordinates, even when the elbow bends', async () => {
  const { scene } = await readModel('cast-cream')
  for (const side of [1, -1]) {
    const hand = scene.getObjectByName(side === 1 ? 'Hand_L' : 'Hand_R')
    const chest = hand.parent.parent.parent
    const target = new T.Vector3(0.17 * side, -0.13, 0.31)
    const solve = reach(scene, side)
    solve(target, new T.Vector3(0, 1, 0))
    const actual = chest.worldToLocal(hand.getWorldPosition(new T.Vector3()))
    assert.ok(actual.distanceTo(target) < 0.001)
  }
})

test('pose transitions do not drift on redraw and finish on the raw mixer pose', () => {
  const bone = new T.Bone()
  const blend = poseTransition(bone)
  blend.begin(1, true)
  bone.position.y = 1
  bone.rotation.x = 1
  blend.end(1)
  assert.equal(bone.position.y, 0)
  for (const time of [1.0775, 1.0775, 1.0775, 1.2]) {
    blend.begin(time, false)
    assert.ok(Math.abs(bone.position.y - 1) < 0.001)
    blend.end(time)
    const expected = time < 1.2 ? 0.5 : 1
    assert.ok(Math.abs(bone.position.y - expected) < 0.001)
    assert.ok(Math.abs(bone.rotation.x - expected) < 0.001)
  }
})

test('blink envelopes close fully and running feet retain their flight phase', () => {
  assert.equal(eyelidAt(0.86, 0), 1)
  assert.equal(eyelidAt(0, 0), 0)
  assert.ok(Math.abs(soleLift(3 / 40, false, true) - 0.056) < 1e-6)
  assert.ok(Math.abs(soleLift(12 / 40, false, true)) < 1e-6)
})

test('only one body is visible at each distance, including on the return trip', async () => {
  const [prior, near, mid] = await Promise.all(
    ['people-student', 'cast-student', 'cast-student-mid'].map(readModel),
  )
  const actor = prior.scene
  const base = actor.getObjectByProperty('isSkinnedMesh', true)
  const art = { keep: (x) => x }
  const mesh = bindCast(
    art,
    base,
    castSource(near, base.skeleton),
    castSource(mid, base.skeleton),
    new T.MeshStandardMaterial(),
    { value: new T.Vector2() },
  )
  const accessory = new T.Group()
  const lod = createCrowdLod(art)(actor, [accessory], mesh)
  for (const level of [2, 1, 0, 1, 2, 2]) {
    lod(level > 0, level === 2)
    const visible = []
    actor.traverseVisible((node) => {
      if (node.isSkinnedMesh) visible.push(node)
    })
    assert.equal(visible.length, 1)
    assert.equal(visible[0] === mesh, level === 2)
    assert.equal(visible[0] === mesh.middle, level === 1)
    assert.equal(accessory.visible, level > 0)
  }
})

for (const kind of ['denim', 'student', 'cream']) {
  test(
    kind + ' studio packs retain four distinct outfits, joint order and five working shape keys',
    async () => {
      const [prior, near, mid] = await Promise.all(
        ['people-' + kind, 'atelier-' + kind, 'atelier-' + kind + '-mid'].map(readModel),
      )
      const rig = prior.scene.getObjectByProperty('isSkinnedMesh', true).skeleton
      const seen = new Set()
      for (const look of [0, 1, 2, 3]) {
        const source = castSource(near, rig, look)
        const lite = castSource(mid, rig, look)
        assert.equal(source.userData.look, look)
        assert.equal(lite.userData.look, look)
        assert.equal(source.skeleton.bones.length, 19)
        validateMesh(source, 56000)
        validateMesh(lite, 13000)
        assert.deepEqual(
          lite.skeleton.bones.map((b) => b.name),
          source.skeleton.bones.map((b) => b.name),
        )
        assert.ok(lite.geometry.index.count < source.geometry.index.count * 0.25)
        assert.equal(lite.morphTargetInfluences, undefined)
        assert.equal(source.geometry.morphTargetsRelative, true)
        const shapes = source.geometry.morphAttributes.position
        for (const name of ['Blink', 'Smile', 'Sway', 'Flex_L', 'Flex_R']) {
          const disp = shapes[source.morphTargetDictionary[name]]
          const box = new T.Box3().setFromBufferAttribute(disp)
          const size = box.getSize(new T.Vector3()).length()
          assert.ok(size > 0.001 && size < 0.05, name + ' has a local displacement')
        }
        const base = prior.scene.getObjectByProperty('isSkinnedMesh', true)
        const body = bindCast({ keep: (x) => x }, base, source, lite, new T.MeshStandardMaterial(), {
          value: new T.Vector2(),
        })
        assert.equal(body.skeleton, body.middle.skeleton)
        body.skeleton.getBoneByName('LowerArm_L').rotation.x = 1.6
        body.expression(0, 0, 0.4, 0.3)
        assert.equal(body.morphTargetInfluences[body.morphTargetDictionary.Flex_L], 1)
        assert.equal(body.morphTargetInfluences[body.morphTargetDictionary.Flex_R], 0)
        seen.add(source.geometry)
      }
      assert.equal(seen.size, 4)
    },
  )
}

test('the relief atlas has a full mip chain and no profile needs a separate material file', async () => {
  const atlas = await readFile(new URL('../../../public/models/campus/relief.ktx2', import.meta.url))
  assert.equal(atlas.subarray(0, 12).toString('hex'), 'ab4b5458203230bb0d0a1a0a')
  assert.equal(atlas.readUInt32LE(20), 1024)
  assert.equal(atlas.readUInt32LE(24), 1024)
  assert.equal(atlas.readUInt32LE(40), 11)
  for (let level = 0; level < 11; level++) {
    const start = Number(atlas.readBigUInt64LE(80 + level * 24))
    const length = Number(atlas.readBigUInt64LE(88 + level * 24))
    assert.ok(start > 0 && length > 0 && start + length <= atlas.length)
  }
})
