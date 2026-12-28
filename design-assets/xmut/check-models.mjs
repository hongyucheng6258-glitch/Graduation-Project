// Fresh, headless GLB reimport. Use the same loader and decoder as the client.
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { kitPart } from '../../web/frontend/student/src/features/xmut/detail.mjs'
import { createLayout } from '../../web/frontend/student/src/features/xmut/layout.mjs'

const root = new URL('../../web/frontend/student/public/models/xmut/', import.meta.url)
const student = createRequire(new URL('../../web/frontend/student/package.json', import.meta.url))
const dependency = (id) => import(pathToFileURL(student.resolve(id)))
const { GLTFLoader } = await dependency('three/addons/loaders/GLTFLoader.js')
const { MeshoptDecoder } = await dependency('three/addons/libs/meshopt_decoder.module.js')
const { Vector3, Box3, Matrix4 } = await dependency('three')
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const manifest = JSON.parse(await readFile(new URL('layout.json', root), 'utf8'))
const { placements, roofBounds } = createLayout(manifest)
const keys = [...new Set(placements.map(([key]) => key))].sort()
assert.deepEqual(
  (await readdir(root)).filter((s) => s.endsWith('.glb')).sort(),
  keys.map((k) => k + '.glb').sort(),
)
const vector = new Vector3()
let count = 0,
  faces = 0,
  maxError = 0,
  checked = 0
for (const key of keys) {
  const bytes = await readFile(new URL(key + '.glb', root))
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  )
  scene.updateMatrixWorld(true)
  const meshes = []
  scene.traverse((o) => {
    if (!o.isMesh) return
    const name = kitPart(o)
    assert.ok(name.startsWith('SM_' + key + '_') && manifest.triangles[name] > 0, name)
    const { position } = o.geometry.attributes
    assert.ok(position.count > 0)
    for (let i = 0; i < position.count; i++) {
      vector.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld)
      assert.ok(Number.isFinite(vector.lengthSq()), name)
    }
    meshes.push(o)
    faces += (o.geometry.index?.count ?? position.count) / 3
    count++
  })
  assert.ok(meshes.length, key)
  const bounds = roofBounds.filter(([k]) => k === key)
  if (!bounds.length) continue
  const sites = manifest.places.filter(([k]) => k === key)
  assert.equal(bounds.length, sites.length)
  for (const [idx, [, x, z, a]] of sites.entries()) {
    const placement = new Matrix4().makeRotationY(a).setPosition(x, 0, z)
    const box = new Box3()
    for (const mesh of meshes) {
      const model = placement.clone().multiply(mesh.matrixWorld)
      const attr = mesh.geometry.attributes.position
      for (let i = 0; i < attr.count; i++)
        box.expandByPoint(vector.fromBufferAttribute(attr, i).applyMatrix4(model))
    }
    const values = [box.min.x, box.max.x, box.min.z, box.max.z, box.max.y]
    const error = Math.max(...values.map((n, i) => Math.abs(n - bounds[idx][i + 1])))
    assert.ok(error < 0.03, key + ' ' + error)
    maxError = Math.max(maxError, error)
    checked++
  }
}
console.log(JSON.stringify({ kits: keys.length, meshes: count, faces, checked, maxError }))
