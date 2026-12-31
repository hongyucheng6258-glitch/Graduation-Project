import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { createLayout } from './layout.mjs'
import { kitPart, visibilityRange } from './detail.mjs'
import { construct } from './architecture.js'
import { bindCoordinates, decodeCoordinates, solarWeights } from './lightmaps.js'
import { dressSurface } from './groundMaterials.js'
import { atmosphere } from './climateState.js'
import { useCascades } from './sunlight.js'

const asset = (file) => readFile(new URL('../../../public/models/xmut/' + file, import.meta.url))
const bytes = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)
const manifest = JSON.parse(await asset('layout.json'))
const layout = createLayout(manifest)
const packed = bytes(gunzipSync(await asset('cycles/facades-uv.bin')))
const facades = { ...decodeCoordinates(packed), map: new T.Texture() }

async function model(key) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.parseAsync(bytes(await asset(key + '.glb')), '')
  scene.updateMatrixWorld()
  const parts = []
  scene.traverse((o) => {
    if (!o.isMesh) return
    o.name = kitPart(o)
    parts.push(o)
  })
  return parts
}

test('every surveyed building, glazing panel, trim mesh and repeated location fits the atlas', async () => {
  const names = new Set()
  for (const key of new Set(manifest.places.map(([key]) => key))) {
    const sites = layout.placements.filter(([k]) => k === key)
    for (const part of await model(key)) {
      assert.ok(bindCoordinates(part, sites, facades), part.name)
      names.add(part.name)
      const uv = part.geometry.attributes.campusUv
      const last = sites.length - 1
      for (let i = 0; i < uv.count; i++) {
        const x = uv.getX(i), y = uv.getY(i), stride = uv.getZ(i)
        assert.ok(x > 0 && x + stride * last < 1 && y > 0 && y < 1, part.name)
        assert.equal(stride > 0, last > 0)
      }
    }
  }
  assert.deepEqual(names, new Set(Object.keys(facades.entries)))
  // The extended eastern grounds lie outside the older 819.2-m contact field.
  for (const [, x, z] of layout.placements) assert.ok(x > -512 && x < 768 && z > -768 && z < 512)
})

test('culling a dormitory must move the lightmap index with the transform', async () => {
  const parts = await model('Third')
  const scene = new T.Scene()
  const lightmaps = { facades, facadeSun: new T.Texture() }
  atmosphere(scene).lightmaps = lightmaps
  const update = construct(scene, [['Third', parts]], { ...manifest, signs: [] }, layout, {
    lightmaps, probes: {}, road: new T.Texture(),
  })
  useCascades(scene)
  const sites = layout.placements.filter(([k]) => k === 'Third')
  const trim = scene.children.find((mesh) => mesh.name.endsWith('_LOD1'))
  const part = parts.find((p) => p.name === trim.name)
  const [, radius] = visibilityRange('Third', trim.name, manifest.radii.Third || 0, 0)
  for (const i of [0, 6, 1, 4, 0]) {
    update({ x: sites[i][1], z: sites[i][2] }, 0)
    const visible = sites.map((_, j) => j)
      .filter((j) => Math.hypot(sites[i][1] - sites[j][1], sites[i][2] - sites[j][2]) < radius)
    assert.equal(trim.count, visible.length)
    for (let slot = 0; slot < trim.count; slot++) {
      const index = trim.geometry.attributes.campusSite.getX(slot)
      assert.equal(index, visible[slot])
      const [, x, z, angle] = sites[index]
      const expected = new T.Matrix4().makeRotationY(angle).setPosition(x, 0, z).multiply(part.matrixWorld)
      const actual = new T.Matrix4()
      trim.getMatrixAt(slot, actual)
      assert.ok(actual.elements.every((v, n) => v === Math.fround(expected.elements[n])))
    }
  }
  const shader = { ...T.ShaderLib.standard, uniforms: {} }
  trim.material.onBeforeCompile(shader)
  assert.equal(shader.uniforms.campusBounce.value, facades.map)
  assert.equal(shader.uniforms.reflectedSun.value, lightmaps.facadeSun)
  assert.match(shader.vertexShader, /campusSite\*campusUv.z/)
  assert.match(shader.fragmentShader, /reflectedLight.indirectDiffuse\*=ambientGain/)
  assert.doesNotMatch(shader.fragmentShader, /reflectedLight.directDiffuse\*=ambientGain/)
})

test('stale layouts and incomplete buffers fall back before rendering', async () => {
  const [part] = await model('Gate')
  const sites = layout.placements.filter(([k]) => k === 'Gate')
  assert.throws(() => decodeCoordinates(packed.slice(0, -4)))
  assert.equal(bindCoordinates(part, sites, null), false)
  assert.equal(bindCoordinates(part, [['Gate', 0, 0, 0]], facades), false)
  assert.equal(part.geometry.attributes.campusUv, undefined)
})

test('the ground shares sun and rain uniforms and keeps independent live shadows', () => {
  const scene = new T.Scene()
  const state = atmosphere(scene)
  const groundSun = new T.Texture(), terrain = new T.Texture()
  state.lightmaps = { groundSun, terrain }
  for (const kind of ['lawn', 'road', 'plain', 'stone', 'planks', 'turf', 'ridge']) {
    const mat = new T.MeshLambertMaterial()
    dressSurface(mat, kind, new T.Texture(), new T.Texture())
    scene.add(new T.Mesh(new T.PlaneGeometry(), mat))
  }
  useCascades(scene)
  for (const { material } of scene.children) {
    const shader = { ...T.ShaderLib.lambert, uniforms: {} }
    material.onBeforeCompile(shader)
    if (material.customProgramCacheKey().includes('ridge')) {
      assert.equal(shader.uniforms.campusBounce, undefined)
      continue
    }
    assert.equal(shader.uniforms.campusBounce.value, terrain)
    assert.equal(shader.uniforms.reflectedSun.value, groundSun)
    assert.equal(shader.uniforms.solarMix, state.uniforms.solarMix)
    assert.match(shader.fragmentShader, /float groundY=/)
    assert.match(shader.fragmentShader, /float fadeCascade/)
    assert.match(shader.fragmentShader, /vec2\(512\.,768\.\)/)
  }
})

test('solar channels interpolate continuously and go dark after sunset', () => {
  const at = (hour, power = 1) => solarWeights(new T.Vector3(), hour, power).toArray()
  assert.deepEqual(at(10), [1, 0, 0])
  assert.deepEqual(at(12.25), [0, 1, 0])
  assert.deepEqual(at(13.375, 0.5), [0, 0.25, 0.25])
  assert.deepEqual(at(14.5), [0, 0, 1])
  assert.deepEqual(at(21, 0), [0, 0, 0])
})

test('the shipped linear texture sizes match their sampler conventions', async () => {
  for (const [name, size] of [['terrain', 3072], ['facades', 4096], ['terrain-sun', 1536], ['facades-sun', 2048]]) {
    const webp = await asset('cycles/' + name + '.webp')
    assert.equal(webp.toString('ascii', 8, 16), 'WEBPVP8 ')
    assert.equal(webp.readUInt16LE(26) & 16383, size)
    assert.equal(webp.readUInt16LE(28) & 16383, size)
  }
})
