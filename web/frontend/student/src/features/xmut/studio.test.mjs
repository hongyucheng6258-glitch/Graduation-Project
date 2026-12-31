import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { raisedTitle } from './architecture.js'
import { useCascades } from './sunlight.js'

const directory = new URL('../../../public/models/xmut/cycles/', import.meta.url)

test('the raised bilingual sign is centred on the live gate plane with its original relief', async () => {
  const glb = await readFile(new URL('gate-title.glb', directory))
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '')
  const parts = []
  scene.updateMatrixWorld(true)
  scene.traverse((part) => { if (part.isMesh) parts.push(part) })
  const title = raisedTitle(parts, null)
  const environment = new T.Scene()
  environment.add(title)
  useCascades(environment)
  assert.equal(title.children.length, 2)
  let faces = 0
  for (const part of title.children) {
    const bounds = new T.Box3().setFromObject(part)
    const size = bounds.getSize(new T.Vector3())
    const centre = bounds.getCenter(new T.Vector3())
    const bronze = part.material.metalness < 0.5
    assert.ok(Math.abs(centre.x) < 0.015 && Math.abs(centre.z) < 0.015)
    assert.ok(Math.abs(size.x - (bronze ? 12.92 : 13.65)) < 0.05)
    assert.ok(Math.abs(centre.y - (bronze ? -0.757 : 0.21)) < 0.02)
    assert.ok(Math.abs(size.z - (bronze ? 0.082 : 0.154)) < 0.01)
    assert.ok(part.castShadow && part.receiveShadow)
    faces += part.geometry.index.count / 3
    const shader = { ...T.ShaderLib.standard, uniforms: {} }
    part.material.onBeforeCompile(shader)
    assert.ok(shader.uniforms.climateDay)
    assert.match(shader.fragmentShader, /climateDay\.w/)
  }
  assert.ok(faces < 20000)
})

test('the contact map fits the existing survey canvas and a missing title allows the fallback', async () => {
  const data = await readFile(new URL('ground-ao.png', directory))
  assert.equal(data.subarray(1, 4).toString(), 'PNG')
  assert.equal(data.readUInt32BE(16), 1024)
  assert.equal(data.readUInt32BE(20), 1536)
  assert.equal(raisedTitle([], null), null)
  assert.equal(raisedTitle(null, null), null)
})
