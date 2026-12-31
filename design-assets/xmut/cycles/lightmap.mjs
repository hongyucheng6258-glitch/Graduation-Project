// Build a second, non-overlapping UV set against exactly the decoded web meshes.
// Each repeated building gets a separate strip, with a per-chart horizontal stride.
import { createRequire } from 'node:module'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { kitPart } from '../../../web/frontend/student/src/features/xmut/detail.mjs'
import { createLayout, elevation } from '../../../web/frontend/student/src/features/xmut/layout.mjs'

const web = new URL('../../../web/frontend/student/', import.meta.url)
const root = new URL('public/models/xmut/', web)
const student = createRequire(new URL('package.json', web))
const dep = (id) => import(pathToFileURL(student.resolve(id)))
const { GLTFLoader } = await dep('three/addons/loaders/GLTFLoader.js')
const { MeshoptDecoder } = await dep('three/addons/libs/meshopt_decoder.module.js')
const { Matrix4, Vector3 } = await dep('three')
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const manifest = JSON.parse(await readFile(new URL('layout.json', root)))
const { placements } = createLayout(manifest)
const single = process.env.XMUT_TEST_KIT
const dest = join(process.env.XMUT_ART, 'work', single ? 'test-light' : 'light')
await mkdir(dest, { recursive: true })
const size = single ? 1024 : 4096
const charts = [], parts = []
const border = 1

// GLB splits hard edges and shares the two triangles of each panel. Keep its
// original indices and position order, including the trim and the glass.
function unwrap(part) {
  const { pos, idx, uv, sites } = part
  const parent = pos.map((_, i) => i)
  function rootOf(i) {
    while (i !== parent[i]) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  for (let i = 0; i < idx.length; i += 3) {
    const r = rootOf(idx[i])
    parent[rootOf(idx[i + 1])] = r
    parent[rootOf(idx[i + 2])] = r
  }
  const groups = new Map()
  const e = new Vector3(), f = new Vector3()
  for (let i = 0; i < idx.length; i += 3) {
    const r = rootOf(idx[i])
    if (!groups.has(r)) groups.set(r, { ids: [], normal: new Vector3(), edge: new Vector3() })
    const g = groups.get(r)
    const a = pos[idx[i]], b = pos[idx[i + 1]], c = pos[idx[i + 2]]
    e.subVectors(b, a)
    f.subVectors(c, a)
    if (e.lengthSq() > g.edge.lengthSq()) g.edge.copy(e)
    g.normal.add(e.cross(f))
  }
  parent.forEach((_, i) => groups.get(rootOf(i)).ids.push(i))
  for (const { ids, normal, edge } of groups.values()) {
    // Prefer world vertical on facades. Fit horizontal faces to an edge.
    normal.normalize()
    const u = Math.abs(normal.y) < .97
      ? new Vector3(normal.z, 0, -normal.x).normalize() : edge.normalize()
    const v = new Vector3().crossVectors(normal, u).normalize()
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const i of ids) {
      const x = u.dot(pos[i]), y = v.dot(pos[i])
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
      uv[i] = [x, y]
    }
    const turn = y1 - y0 > x1 - x0
    for (const i of ids) {
      const a = (uv[i][0] - x0) / (x1 - x0 || 1)
      const b = (uv[i][1] - y0) / (y1 - y0 || 1)
      uv[i] = turn ? [b, a] : [a, b]
    }
    const high = ids.every((i) => pos[i].y > 22)
    const scale = part.name.includes('_Gate_') ? 2.3 : part.name.endsWith('_LOD1') ? .68 :
      high || Math.abs(normal.y) > .97 ? .69 : 1.12
    charts.push({ ids, uv, n: sites.length, w: scale * Math.max(x1-x0, y1-y0),
      h: scale * Math.min(x1-x0, y1-y0) })
  }
}

for (const key of new Set(manifest.places.map(([k]) => k))) {
  if (single && single !== key) continue
  const sites = placements.filter(([k]) => k === key)
  const data = await readFile(new URL(key + '.glb', root))
  const { scene } = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), '')
  scene.updateMatrixWorld()
  scene.traverse((mesh) => {
    if (!mesh.isMesh) return
    const { position, color } = mesh.geometry.attributes
    const pos = Array.from({ length: position.count }, (_, i) =>
      new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld))
    const part = { sites, name: kitPart(mesh), color, pos, uv: [], idx: mesh.geometry.index.array }
    unwrap(part)
    parts.push(part)
  })
}

function pack(density) {
  for (const c of charts) {
    c.dx = Math.max(2, Math.ceil(c.w * density)) + 2 * border
    c.dy = Math.max(2, Math.ceil(c.h * density)) + 2 * border
  }
  let y = 0, x = 0, row = 0
  for (const c of charts) {
    const w = c.dx * c.n
    if (w > size) return false
    if (x + w > size) {
      x = 0
      y += row
      row = 0
    }
    if (y + c.dy > size) return false
    row = Math.max(row, c.dy)
    c.x = x
    c.y = y
    x += w
  }
  return true
}

charts.sort((a, b) => b.h - a.h || b.w - a.w)
let density = 6
while (density > .5 && !pack(density)) density = Math.round((density - .05) * 100) / 100
if (!parts.length || !pack(density)) throw new Error('Atlas did not fit')
console.log({ size, density, charts: charts.length, parts: parts.length })
for (const c of charts) {
  for (const i of c.ids) {
    const [u, v] = c.uv[i]
    // Pixel centres, plus a small overshoot so the outer texel is always baked.
    c.uv[i] = [c.x + border + .2 + u * (c.dx - 2 * border - .4),
      c.y + border + .2 + v * (c.dy - 2 * border - .4), c.n === 1 ? 0 : c.dx]
  }
}

// Compact binary exchange with Blender, Y-up -> Z-up, +Z points south.
// Runtime only needs three uint16s per shared vertex, regardless of instance count.
const entries = {}
const raw = (typed) => Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength)
const vertices = [], faces = [], coords = []
let first = 0, start = 0, triangles = 0
for (const { name, sites, pos, idx, uv, color } of parts) {
  if (entries[name] || uv.length !== pos.length) throw new Error(name)
  entries[name] = { start, count: pos.length, sites }
  const values = new Uint16Array(pos.length * 3)
  uv.forEach(([u,v,d], i) => {
    values[3*i] = Math.round(65535 * u / size)
    values[3*i+1] = Math.round(65535 * v / size)
    values[3*i+2] = Math.round(65535 * d / size)
  })
  coords.push(raw(values))
  start += pos.length
  for (const [j, [key,x,z,a,s=1]] of sites.entries()) {
    const matrix = new Matrix4().makeRotationY(a).scale(new Vector3(s,s,s))
      .setPosition(x, manifest.radii[key] ? 0 : elevation(x,z), z)
    const packed = new Float32Array(pos.length * 8)
    for (let i = 0; i < pos.length; i++) {
      const p = pos[i].clone().applyMatrix4(matrix)
      packed.set([p.x,-p.z,p.y,color.getX(i),color.getY(i),color.getZ(i),
        (values[3*i] + j*values[3*i+2])/65535, values[3*i+1]/65535], i * 8)
    }
    vertices.push(raw(packed))
    faces.push(raw(Uint32Array.from(idx, (k) => k + first)))
    first += pos.length
    triangles += idx.length / 3
  }
}
const info = { size, density, entries, vertices: first, triangles }
console.log({ vertices: first, triangles, unique: start })
await writeFile(join(dest,'receivers.bin'),Buffer.concat([...vertices,...faces]))
await writeFile(join(dest,'receivers.json'),JSON.stringify(info))
const header = Buffer.from(JSON.stringify({ size, entries }))
const length = Buffer.alloc(4)
length.writeUInt32LE(header.length)
await writeFile(join(dest,'facades-uv.bin'),gzipSync(Buffer.concat([length,header,...coords]),{level:9}))
