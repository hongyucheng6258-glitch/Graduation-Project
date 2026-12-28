import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { installLandmarks, landmarkMeshes, studyKit } from './campus-landmarks.js'
import { passingOffset } from './campus-crowd.js'
import { compatiblePortrait } from './campus-portraits.js'
import { buildAmenities } from './campus-pins.js'
import { clockHands } from './campus-architecture.js'
import { createGround, placeFor, offset, home, terrace, planters } from './campus-layout.js'

async function readModel(name) {
  const bytes = await readFile(new URL('../../../public/models/campus/' + name + '.glb', import.meta.url))
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '')
}

test('the tree crown shares the atlas and sits over the seat, including after compression', async () => {
  const tree = await readModel('wutong')
  const parts = landmarkMeshes(tree, ['Crown', 'Platanus'])
  assert.ok(parts)
  const crown = parts.find((node) => node.material.name === 'Crown')
  const uv = crown.geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    assert.ok(uv.getX(i) >= 0 && uv.getX(i) <= 1 && uv.getY(i) >= 0 && uv.getY(i) <= 1)
  }
  const box = new T.Box3().setFromObject(tree.scene)
  assert.ok(box.max.y > 10 && box.min.y < 0.5)
  assert.ok(box.min.x < -5 && box.max.x > 5)
  crown.geometry.deleteAttribute('uv')
  assert.equal(landmarkMeshes(tree, ['Crown', 'Platanus']), null)
})

test('the library origin and opening stay aligned with the sliding doors and detail levels switch', async () => {
  const libraryHall = await readModel('library-hall')
  const p = placeFor('library')
  const glass = libraryHall.scene.getObjectByName('library-hall-LobbyGlass')
  const pt = glass.localToWorld(new T.Vector3(0, 0, 7.91))
  const door = offset(p, 0, 7.91)
  assert.ok(Math.hypot(pt.x - door.x, pt.z - door.z) < 0.01)
  const pos = glass.geometry.attributes.position
  for (let i = 0; i < pos.count; i++) assert.ok(Math.abs(pos.getX(i)) >= 4.075)
  const art = {
    maps: { wood: new T.Texture() },
    keep: (x) => x,
    glass: () => new T.ShaderMaterial(),
    mat: () => new T.MeshBasicMaterial(),
  }
  const world = new T.Scene()
  const setup = installLandmarks(world, art, { libraryHall })
  assert.ok(setup.hall)
  assert.ok(!setup.court)
  assert.equal(glass.geometry.attributes.occupancy, glass.geometry.attributes.color)
  for (const close of [true, false, true]) {
    setup.update(close, !close)
    assert.equal(libraryHall.scene.getObjectByName('library-hall-Joinery-detail').visible, close)
    assert.equal(libraryHall.scene.getObjectByName('library-hall-Skylight-roof').visible, !close)
  }
  const lamp = libraryHall.scene.getObjectByName('library-hall-Luminaire').material
  setup.setPower(0)
  const day = lamp.emissiveIntensity
  setup.setPower(1)
  assert.ok(lamp.emissiveIntensity > day)
})

test('the five free seats are on the ring and face a walkable approach', async () => {
  const court = await readModel('tree-court')
  const art = {
    maps: { wood: new T.Texture() },
    batch: () => ({ box() {}, flush() {} }),
    tiled() {},
    label() {},
    image() {},
    mat() {},
  }
  const setup = installLandmarks(new T.Scene(), art, { court })
  assert.ok(setup.court)
  assert.ok(!setup.hall)
  const ground = createGround()
  const seats = buildAmenities(new T.Scene(), art, ground).filter((item) => item.id.startsWith('grove-seat-'))
  assert.equal(seats.length, 5)
  for (const { x, z, yaw, radius } of seats) {
    const front = new T.Vector3(Math.sin(yaw), 0, -Math.cos(yaw))
    const pt = new T.Vector3(x, 0, z)
    assert.ok(front.dot(pt.clone().normalize()) > 0.99)
    const ray = new T.Raycaster(new T.Vector3(x, 2, z), new T.Vector3(0, -1, 0))
    const hit = ray.intersectObject(court.scene.getObjectByName('tree-court-Teak'))[0]
    assert.ok(hit && Math.abs(hit.point.y - 0.581) < 0.01)
    pt.addScaledVector(front, radius * 0.75)
    assert.ok(ground.walkable(pt.x, pt.z))
    for (const a of [-0.24, -0.026, 1.06])
      assert.ok(Math.hypot(x - 4.14 * Math.sin(a), z - 4.14 * Math.cos(a)) > 1)
  }
})

test('kit clones share geometry, keep independent fabric colours and reset the staging transform', async () => {
  const kit = studyKit(await readModel('study-kit'), { keep: (obj) => obj })
  const a = kit.backpack(new T.Group(), 0x142d44)
  const b = kit.backpack(new T.Group(), 0xefe4b1)
  assert.equal(a.geometry, b.geometry)
  assert.notEqual(a.material.color.getHex(), b.material.color.getHex())
  assert.equal(a.position.length() + a.children[0].position.length(), 0)
  assert.equal(studyKit(undefined, {}), null)
})

test('district exports keep the openings clear and all detail groups accessible', async () => {
  for (const id of ['union', 'study', 'life', 'office']) {
    const model = await readModel('campus-' + id)
    const nodes = landmarkMeshes(model, ['Facing', 'Envelope', 'Alloy', 'Lobby', 'Pane', 'Return', 'Lit'])
    assert.ok(nodes, id)
    const p = placeFor(id)
    for (const suffix of ['-back', '-near', '-roof'])
      assert.ok(
        nodes.some((n) => n.name.endsWith(suffix)),
        id + suffix,
      )
    const lobby = nodes.find((node) => node.material.name === 'Lobby')
    const pt = lobby.localToWorld(new T.Vector3(0, 0, 8.05))
    const door = offset(p, 0, 8.05)
    assert.ok(Math.hypot(pt.x - door.x, pt.z - door.z) < 0.02, id)
    const pos = lobby.geometry.attributes.position
    for (let i = 0; i < pos.count; i++) assert.ok(Math.abs(pos.getX(i)) >= 2.556, id)
    assert.ok(new T.Box3().setFromObject(model.scene).max.y > p.floors * 3.6 + 1.9, id)
  }
})

test('the two terrace seats match actual chair surfaces and have reachable approaches', async () => {
  const union = await readModel('campus-union')
  union.scene.updateMatrixWorld(true)
  const ground = createGround()
  for (const [x, z] of planters) ground.disks.push({ x, z, r: 2.63 })
  for (const { x, z } of terrace) ground.disks.push({ x, z, r: 1.41 })
  for (const { chairs } of terrace) {
    const { x, z, yaw } = chairs[0]
    const stand = { x: x - Math.sin(yaw) * 1.14, z: z + Math.cos(yaw) * 1.14 }
    assert.ok(ground.walkable(stand.x, stand.z))
    assert.ok(ground.path(home, stand))
    const ray = new T.Raycaster(new T.Vector3(x, 1.4, z), new T.Vector3(0, -1, 0))
    const hit = ray.intersectObject(union.scene.getObjectByName('campus-union-Envelope'))[0]
    assert.ok(hit && Math.abs(hit.point.y - 0.572) < 0.01, 'seat y=' + hit?.point.y)
  }
})

test('the planting and clothing prototypes survive compression', async () => {
  assert.ok(
    landmarkMeshes(await readModel('campus-garden'), [
      'Streamers',
      'WillowWood',
      'Sedge',
      'BayLaurel',
      'Panicle',
    ]),
  )
  assert.ok(landmarkMeshes(await readModel('campus-style'), ['Wave', 'Cans', 'Scarf', 'Cap']))
})

test('weeping willow strands leave headroom over the timber deck', async () => {
  const { scene } = await readModel('campus-garden')
  const drape = scene.getObjectByName('campus-garden-Streamers')
  drape.geometry.computeBoundingBox()
  // Smallest scale and vertical offset in plantGardens. The deck is 0.136 m above datum.
  assert.ok(drape.geometry.boundingBox.min.y * 0.87 - 0.08 - 0.136 >= 1.9)
})

test('office clock includes the fractional hour and wraps at noon', () => {
  const group = new T.Group()
  const tick = clockHands(
    {
      mat: () => new T.MeshStandardMaterial(),
      mesh(parent, geo, mat, x, y, z) {
        const hand = new T.Mesh(geo, mat)
        parent.add(hand)
        hand.position.set(x, y, z)
        return hand
      },
    },
    group,
  )
  tick(new Date(2026, 0, 1, 15, 30).getTime())
  const [hour, minute] = group.children
  assert.ok(Math.abs(hour.rotation.z + (3.5 * Math.PI) / 6) < 1e-6)
  assert.ok(Math.abs(minute.rotation.z + Math.PI) < 1e-6)
  tick(new Date(2026, 0, 2, 12, 0).getTime())
  assert.ok(Math.abs(hour.rotation.z) + Math.abs(minute.rotation.z) < 1e-6)
})

test('compressed portraits fit the original animation skeletons and retain normalized skin weights', async () => {
  for (const [kind, rigName] of Object.entries({
    denim: 'woman-in-denim-jacket',
    cream: 'woman-in-oversized-sweater',
    student: 'man-with-backpack',
  })) {
    const data = await readFile(new URL('../../../public/models/campus/' + rigName + '.glb', import.meta.url))
    const gltf = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
    const bones = gltf.skins[0].joints.map((i) => gltf.nodes[i])
    const model = await readModel('people-' + kind)
    const geo = compatiblePortrait(model, { bones })
    assert.ok(geo, kind)
    assert.equal(bones.length, 17)
    assert.equal(compatiblePortrait(model, { bones: [...bones].reverse() }), null)
    assert.equal(compatiblePortrait(undefined, { bones }), null)
    assert.ok(geo.index.count / 3 < 24000)
    geo.computeBoundingBox()
    const { min, max } = geo.boundingBox
    assert.ok(max.y > 1.64 && max.y < 1.84 && Math.abs(min.y) < 0.035, kind)
    assert.ok(min.x > -0.69 && max.x < 0.69)
    const skin = model.scene.getObjectByProperty('isSkinnedMesh', true)
    for (const matrix of skin.skeleton.boneInverses) {
      assert.ok(matrix.elements.every(Number.isFinite))
      assert.ok(Math.abs(matrix.determinant()) > 0.99)
    }
    for (const attr of Object.values(geo.attributes)) assert.ok(attr.array.every(Number.isFinite))
    const { skinWeight, skinIndex, uv } = geo.attributes
    const zones = new Set()
    const v = new T.Vector4()
    for (let i = 0; i < skinWeight.count; i++) {
      v.fromBufferAttribute(skinWeight, i)
      assert.ok(Math.abs(v.x + v.y + v.z + v.w - 1) < 0.005)
      zones.add(Math.round(uv.getX(i) * 8))
    }
    assert.ok(skinIndex.array.every((j) => j >= 0 && j < bones.length))
    for (const zone of [1, 2, 3, 5, 6]) assert.ok(zones.has(zone))
  }
})
test('plaza, camphor and ginkgo meshes keep their crown UVs in the atlas and fit tree budgets', async () => {
  for (const species of ['plane', 'camphor', 'ginkgo']) {
    const tree = await readModel('tree-' + species)
    const parts = landmarkMeshes(tree, ['Platanus', 'Crown' + species])
    assert.ok(parts)
    const count = parts.reduce((total, m) => total + m.geometry.index.count / 3, 0)
    assert.ok(count < (species === 'plane' ? 41000 : 4000))
    const { uv } = parts.find((m) => m.material.name === 'Crown' + species).geometry.attributes
    for (let i = 0; i < uv.count; i++) {
      assert.ok(uv.getX(i) >= 0 && uv.getX(i) <= 1 && uv.getY(i) >= 0 && uv.getY(i) <= 1)
    }
    const box = new T.Box3().setFromObject(tree.scene)
    assert.ok(box.min.y < 0.5 && box.max.y > 10)
    assert.ok(box.min.x < 0 && box.max.x > 0)
  }
})
test('passing keeps the visitor in control and clears walkers in both directions', () => {
  const walker = { x: 0, z: 0, dx: 0, dz: 1, speed: 1.1, index: 1 }
  const visitor = { x: 0, z: 0.8 }
  const other = { ...walker, ...visitor, dz: -1, index: 2 }
  const gap = passingOffset(walker, visitor)
  assert.ok(gap > 0.65)
  assert.equal(passingOffset(walker, other), gap * 0.5)
  assert.equal(passingOffset(other, walker), gap * 0.5)
  assert.equal(passingOffset(walker, { x: 0, z: -1 }), 0)
  assert.equal(passingOffset(walker, { x: 0, z: 3 }), 0)
  assert.equal(passingOffset(walker, { x: 0.8, z: 0.9 }), 0)
  assert.ok(passingOffset(walker, { x: 0.4, z: 0.9 }) < 0)
})
