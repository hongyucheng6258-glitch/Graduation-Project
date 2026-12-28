import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { bridges, edgeDistance, inLake, inside, survey, onDeck, onPromenade, roads } from './grounds.mjs'
import { createLayout } from './layout.mjs'
import { canopy, waterline, woodlandFloor, shoreStones } from './planting.mjs'
import { woodland, smoothStemNormals } from './plants.js'
import manifest from '../../../public/models/xmut/layout.json' with { type: 'json' }

const { trees } = createLayout(manifest)

test('reeds stay inside the bank, clear of both bridges and open lookouts', () => {
  const reeds = waterline()
  assert.ok(reeds.length)
  assert.deepEqual(reeds, waterline())
  for (const [x, , z] of reeds) {
    assert.ok(inside(survey.lake, x, z))
    assert.ok(!onPromenade(x, z, -0.6) && !onDeck(x, z, -0.6))
    assert.ok(edgeDistance(survey.lake, x, z) <= 0.52)
    assert.ok(!(x > -5 && x < 22 && z > 103))
    assert.ok(!(x < -66 && z > 76))
    for (const span of bridges) {
      const d = span.along(x, z)
      if (d > -1 && d < span.length + 1) assert.ok(Math.abs(span.across(x, z)) >= 4.1)
    }
  }
  for (const [x, , z] of woodlandFloor(trees)) assert.ok(!inLake(x, z))
})

test('all four distant tree profiles retain the source root elevation and height', () => {
  const seen = new Set()
  for (const tree of trees) {
    const { row, cardHeight, cardY, height, lean } = canopy(tree)
    seen.add(row)
    const root = cardY - cardHeight * (0.5 - [49, 12, 57, 25][row] / 256)
    assert.ok(Math.abs(root - tree.y) < 1e-5)
    assert.ok(Math.abs((cardHeight * [169, 224, 157, 207][row]) / 256 - 10.6 * height) < 1e-5)
    if (tree.street || tree.banyan) assert.equal(lean, 0)
  }
  assert.equal(seen.size, 4)
})

test('tree batches avoid stationary uploads and never duplicate or drop a tree during LOD switches', () => {
  const group = new T.Group()
  const models = ['Platanus', 'Crowncamphor'].map((name) => ({
    material: { name },
    geometry: new T.BoxGeometry(),
  }))
  const maps = { grove: new T.Texture(), hill: new T.Texture(), camphor: new T.Texture() }
  const refresh = woodland(group, trees, models, maps, { value: 0 })
  const [trunk, crown, far] = group.children
  const key = (x, z) => Math.fround(x) + ',' + Math.fround(z)
  const point = new T.Matrix4()
  for (const [x, z] of [
    [8, 331],
    [-160, -78],
    [21, 55],
    [255, -340],
    [8, 331],
  ]) {
    for (const level of [0, 1, 2]) {
      refresh({ x, z }, level)
      const versions = group.children.map((m) => m.instanceMatrix.version)
      refresh({ x, z }, level)
      assert.deepEqual(
        group.children.map((m) => m.instanceMatrix.version),
        versions,
      )
      assert.equal(trunk.count, crown.count)
      const expected = new Set(
        trees.filter((t) => (x - t.x) ** 2 + (z - t.z) ** 2 <= 430 ** 2).map((t) => key(t.x, t.z)),
      )
      for (const mesh of [trunk, far]) {
        for (let j = 0; j < mesh.count; j++) {
          mesh.getMatrixAt(j, point)
          assert.ok(expected.delete(key(point.elements[12], point.elements[14])))
        }
      }
      assert.equal(expected.size, 0)
    }
  }
})

test('flowering plant roots are solid, clear of through paths, grid lights and the motto sightline', () => {
  const { blooms, placements, blocked } = createLayout(manifest)
  for (const name of ['校训石', '体育部', '艺术会堂', '图文信息中心', '精工园1号楼', '林缘'])
    assert.ok(
      blooms.some((p) => p.name === name),
      name,
    )
  for (const name of ['体育部', '艺术会堂'])
    assert.equal(blooms.filter((b) => b.name === name && b.pot).length, 4)
  for (const { x, z, name, height } of blooms) {
    assert.ok(blocked(x, z), name)
    assert.ok(!inLake(x, z))
    if (name === '校训石') assert.ok(Math.abs(x) > 4.5 + height * 0.6)
    for (const [key, u, v] of placements)
      if (['Lamp', 'Palm', 'Banyan', 'Streetlight'].includes(key))
        assert.ok(Math.hypot(x - u, z - v) > 1.25, name)
    for (const r of roads)
      for (const a of r.segments) {
        const margin =
          Math.hypot(a.across(x, z), Math.max(-a.along(x, z), a.along(x, z) - a.length, 0)) - r.width / 2
        assert.ok(margin > 0.42, [name, x, z, r.way].join())
      }
  }
})
test('bank stones stay in shallow water away from both platforms and bridge approaches', () => {
  const stones = shoreStones()
  assert.ok(stones.length > 100 && stones.length < 900)
  assert.deepEqual(stones, shoreStones())
  for (const [x, y, z, r, h] of stones) {
    assert.ok(inside(survey.lake, x, z) && edgeDistance(survey.lake, x, z) < 1.4)
    assert.ok(!onDeck(x, z, -r) && !onPromenade(x, z, -r))
    assert.ok(y - h < 0.15 && h < r && r < 0.87)
    for (const span of bridges) {
      const d = span.along(x, z)
      if (d > -2 && d < span.length + 2) assert.ok(Math.abs(span.across(x, z)) >= 4.3)
    }
  }
})

test('coincident bark normals blend without welding vertex colors or UV seams', () => {
  const trunk = new T.BufferGeometry()
  trunk.setAttribute('position', new T.Float32BufferAttribute([2, 1, -3, 2, 1, -3, 2, 1, 0], 3))
  trunk.setAttribute('normal', new T.Int8BufferAttribute([0, 0, 127, 127, 0, 0, 0, 127, 0], 3, true))
  trunk.setAttribute('color', new T.Uint8BufferAttribute([99, 76, 55, 109, 85, 72, 86, 65, 31], 3, true))
  trunk.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0.5, 0.7], 2))
  const before = trunk.clone()
  smoothStemNormals(trunk)
  for (const key of ['position', 'color', 'uv'])
    assert.deepEqual(trunk.attributes[key].array, before.attributes[key].array)
  const n = trunk.attributes.normal
  for (const i of [0, 1]) {
    assert.ok(Math.abs(n.getX(i) - Math.SQRT1_2) < 0.009)
    assert.ok(Math.abs(n.getZ(i) - Math.SQRT1_2) < 0.009)
  }
  assert.equal(n.getY(2), 1)
})

test('groundcover tips and roots stay inside the tree pits', () => {
  const { pits } = createLayout(manifest)
  const shrubs = woodlandFloor([], pits)
  assert.ok(shrubs.length > 200 && shrubs.length < pits.length * 4)
  assert.deepEqual(woodlandFloor(trees, pits), [...woodlandFloor(trees), ...shrubs])
  for (const [u, , v, w] of shrubs)
    assert.ok(pits.some(([x, z, , size]) => Math.hypot(x - u, z - v) + 0.6 * w < 0.715 * size))
})
