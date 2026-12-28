import { test } from 'node:test'
import assert from 'node:assert/strict'
import { places } from './places.mjs'
import { readFile, stat } from 'node:fs/promises'
import { areaName, createLayout, inLake, move, spawn, walkHeight } from './layout.mjs'

import {
  bridges,
  overpass,
  survey,
  roads,
  courts,
  tracks,
  inside,
  pitches,
  segment,
  deckEdges,
  onPromenade,
  promenadeEdges,
  onDeck,
  rails,
  stairGardens,
} from './grounds.mjs'

const root = new URL('../../../public/models/xmut/', import.meta.url)
const data = JSON.parse(await readFile(new URL('layout.json', root), 'utf8'))
const { blocked, placements } = createLayout(data)

test('both starts face the gate, with a clear route beside the motto to the actual shore', () => {
  for (const portrait of [false, true]) {
    const user = spawn(portrait)
    assert.ok(!blocked(user.x, user.z))
    const centre = { ...user }
    move(centre, 0, -130, blocked)
    assert.equal(areaName(centre), '校园大道')
    assert.ok(centre.z > 403.8 && centre.z < 404.22)
    move(user, 8.4, 0, blocked)
    move(user, 0, -90, blocked)
    assert.equal(areaName(user), '校园大道')
    move(user, 0, -330, blocked)
    assert.equal(areaName(user), '三鉴湖')
    assert.ok(user.z > 107.86 && user.z < 108.05, user.z)
    assert.ok(onPromenade(user.x, user.z) && inLake(user.x, user.z - 1) && blocked(user.x, user.z - 1))
  }
})

test('walk forward and back on both oblique lake bridges and the northeast overpass', () => {
  for (const span of [...bridges, overpass]) {
    const [x, z] = span.at(-3)
    const user = { x, z }
    const steps = Math.ceil((span.length + 6) / 0.12),
      pace = (span.length + 6) / steps
    let h = walkHeight(x, z)
    for (const dir of [1, -1]) {
      for (let i = 0; i < steps; i++) {
        move(user, dir * span.s * pace, dir * span.c * pace, blocked)
        const next = walkHeight(user.x, user.z)
        assert.ok(Math.abs(next - h) < 0.05)
        h = next
        if (i === Math.floor(steps / 2)) {
          for (const sign of [-1, 1]) {
            const p = { ...user }
            move(p, sign * span.c * 8, -sign * span.s * 8, blocked)
            const offset = sign * span.across(p.x, p.z)
            assert.ok(offset > 1.8 && offset < 2.1, offset)
          }
        }
      }
      const [u, v] = span.at(dir === 1 ? span.length + 3 : -3)
      assert.ok(Math.hypot(user.x - u, user.z - v) < 0.01)
    }
  }
})

test('entrance fittings, buildings, court fences and campus boundary stop boosted walks', () => {
  for (const [x, z] of [
    [12.17, 426.9],
    [-19, 424.8],
    [9.94, 431.1],
    [0, 401],
    [229, 14],
    [0, 489],
    [-90, -695],
    [420, 265],
    [-340, -480],
  ])
    assert.ok(blocked(x, z), [x, z].join())
  const p = { x: 9.94, z: 435 }
  move(p, 0, -25, blocked)
  assert.ok(p.z > 431.5 && p.z < 432.4, p.z)
  for (const c of courts) for (const l of c.fence) assert.ok(blocked(...l.at(l.length / 2)))
  for (const p of [
    [0, 426],
    [-8, -50],
    [-56, -169],
    [-159, 197],
    [0, 0],
  ])
    assert.ok(!blocked(...p), p.join())
  assert.ok(walkHeight(-56, -169) > 12)
})

test('mapped sites and roads retain their identities, and pedestrian links are walkable', () => {
  assert.equal(survey.sites.length, 58)
  for (const [name, total] of [
    ['明理园', 9],
    ['精工园', 12],
  ])
    for (let i = 1; i <= total; i++) assert.ok(survey.sites.some((s) => s.name === name + i + '号楼'))
  assert.equal(roads.filter((r) => r.way).length, 73)
  assert.equal(bridges.length, 2)
  assert.equal(tracks.length, 2)
  for (const r of roads) {
    // Outside the fence the road is scenery. For divided carriageways, follow
    // the two lanes rather than the white median fence.
    if (!r.way && r.kind === 'main') continue
    for (const offset of r.kind === 'shade' ? [-1.85, 1.85] : [0]) {
      for (let i = 0; i < r.length; i += 0.18) {
        const [x, z] = r.sample(i, offset)
        assert.ok(!blocked(x, z), [r.way, x, z].join())
      }
    }
  }
})

test('the walls on both sides of the two underpasses stay solid', () => {
  assert.equal(data.passages.length, 2)
  for (const [, x, z, a, w, d] of data.passages) {
    const p = { x: x - (Math.sin(a) * d) / 2, z: z - (Math.cos(a) * d) / 2 }
    move(p, Math.sin(a) * d, Math.cos(a) * d, blocked)
    assert.ok(Math.hypot(p.x - x - (Math.sin(a) * d) / 2, p.z - z - (Math.cos(a) * d) / 2) < 0.01)
    for (const s of [-1, 1]) assert.ok(blocked(x + (s * Math.cos(a) * w) / 2, z - (s * Math.sin(a) * w) / 2))
  }
})
test('all pitch corners remain inside the mapped enclosures', () => {
  for (const { kind, outline } of courts)
    for (const { axis, w, d } of pitches(kind, outline)) {
      for (const u of [w, -w]) for (const v of [d, -d]) assert.ok(inside(outline, ...axis.at(v, u)))
    }
})

test('outdoor zones remain reachable from the gate without teleporting', () => {
  const queue = [[0, 461]]
  const seen = new Set()
  const areas = new Set()
  for (let index = 0; index < queue.length; index++) {
    const [x, z] = queue[index]
    areas.add(areaName({ x, z }))
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const u = x + dx * 2,
        v = z + dz * 2,
        k = u * 2048 + v
      if (!seen.has(k) && !blocked(x + dx, z + dz) && !blocked(u, v)) {
        seen.add(k)
        queue.push([u, v])
      }
    }
  }
  for (const area of [
    '教学区',
    '三期生活区',
    '西鉴桥',
    '东鉴桥',
    '海翔大道地下通道',
    '集美苑方向',
    '三鉴湖观景台',
    '东北门天桥',
    '明理园北区',
    '精工园圆楼',
    '新宿舍区',
    '综合体育馆',
    '球场区',
    '实验教学区',
    '学生生活区',
    '三鉴湖',
    '蜂巢亭',
    '图文信息中心',
    '体育馆',
    '田径场',
    '行政楼',
    '艺术会堂',
    '综合楼',
  ])
    assert.ok(areas.has(area), area)
  for (const [x, z] of [
    [-56, -169],
    [-90, -607],
    [-158, 197],
    [-8, -51],
  ])
    assert.ok(seen.has(x * 2048 + z), [x, z].join())
  assert.ok(seen.has(1))
})

test('all placement kits are valid GLBs, and web assets stay below budget', async () => {
  const files = [...new Set(placements.map((p) => p[0] + '.glb'))]
  let bytes = (await stat(new URL('./survey.json', import.meta.url))).size
  assert.ok(Object.values(data.triangles).reduce((a, b) => a + b, 0) < 300000)
  for (const name of files) {
    const buf = await readFile(new URL(name, root))
    assert.equal(buf.toString('ascii', 0, 4), 'glTF')
    assert.equal(buf.readUInt32LE(8), buf.length)
    bytes += buf.length
  }
  for (const name of [
    'layout.json',
    'lettering.woff2',
    'road.webp',
    'sky.webp',
    'grass.webp',
    'hill.webp',
    'stone.webp',
    'mineral.ktx2',
    '../campus/tree-camphor.glb',
    '../campus/grove.webp',
    '../campus/camphor.webp',
  ])
    bytes += (await stat(new URL(name, root))).size
  for (const place of places) {
    const image = await readFile(new URL('../../atlas/' + place.id + '.webp', root))
    assert.equal(image.toString('ascii', 8, 12), 'WEBP', place.name)
    bytes += image.length
  }
  assert.ok(bytes < 5 * 1024 * 1024, 'Including map previews and survey data: ' + bytes)
})

test('walk across marked roads clear of lights, tree pits and median rails', () => {
  const { crossings } = createLayout(data)
  assert.ok(crossings.length >= 30)
  for (const c of crossings) {
    const road = roads.find((r) => r.way === c.way)
    for (let offset = -c.w / 2 - 1.3; offset <= c.w / 2 + 1.3; offset += 0.12) {
      const [x, z] = road.sample(c.d, offset)
      assert.equal(blocked(x, z), false, `crossing on ${c.way} at ${c.d}, offset ${offset}`)
    }
  }
})

test('entrance aprons and pedestrian links stay open up to the steps', () => {
  const { pads, links, floorHeight } = createLayout(data)
  for (const name of ['明理园3号楼', '图书馆', '校史馆', '行政楼'])
    assert.ok(pads.some((p) => p.name === name))
  for (const pad of pads) {
    assert.ok(!blocked(pad.x, pad.z), pad.name)
    const y = (d) => floorHeight(pad.x + d * Math.sin(pad.a), pad.z + d * Math.cos(pad.a))
    for (let d = 1.5 - pad.d / 2; d < pad.d / 2; d += 0.1)
      assert.ok(Math.abs(y(d) - y(d + 0.1)) < 0.06, pad.name)
  }
  assert.ok(links.length >= 20)
  for (const line of links)
    for (let d = 0; d <= line.length; d += 0.16) assert.ok(!blocked(...line.at(d)), line.at(d).join())
})

test('packed models resolve each detail layer and switch palms without gaps or overlap', async () => {
  const { kitPart, visibilityRange } = await import('./detail.mjs')
  for (const key of ['Palm', 'Class', 'Library']) {
    const file = await readFile(new URL(key + '.glb', root))
    const { nodes } = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString())
    for (const [index, node] of nodes.entries()) {
      if (node.mesh === undefined) continue
      const name = kitPart({ ...node, parent: nodes.find((n) => n.children?.includes(index)) })
      assert.ok(data.triangles[name], name)
    }
  }
  for (const quality of [0, 1, 2]) {
    const range = (key, name) => visibilityRange(key, name, data.radii[key] || 0, quality)
    assert.ok(range('Class', 'SM_Class_wall_LOD1')[1] < range('Class', 'SM_Class_wall_LOD0')[1])
    for (const material of ['wall', 'frond']) {
      const name = 'SM_Palm_' + material + '_LOD'
      assert.ok(data.triangles[name + '2'] < data.triangles[name + '0'] / 5)
      assert.equal(range('Palm', name + '0')[1], range('Palm', name + '2')[0])
    }
  }
})

test('the lake deck matches its published area and stops walkers at the water', () => {
  let area = 0
  for (let i = 0; i < 300; i++) {
    const [[, front], [, back]] = deckEdges((i + 0.5) / 300)
    area += 0.1 * (back - front)
  }
  assert.ok(Math.abs(area - 413) < 0.01)
  assert.ok(onDeck(-79, 76) && inLake(-79, 76))
  const p = { x: -79, z: 89 }
  move(p, 0, -26, blocked)
  assert.ok(p.z >= 69.37 && p.z < 69.54, p.z)
  assert.ok(blocked(0, 4.5))
  assert.ok(!blocked(0, 24))
  for (const { x, z } of stairGardens) assert.ok(blocked(x, z))
  for (const rail of rails) assert.ok(blocked(...rail.at(rail.length / 2)))
})
test('walk up and down the library steps, onto the deck and through both tunnel mouths', () => {
  const { floorHeight } = createLayout(data)
  for (const [from, to, height] of [
    [[-7, -37], [-8, -74], 2.55],
    [[-79, 89], [-79, 70], 0.21],
    [[-238.81, -494.92], [-242, -507], 0.1],
    [[-242, -507], [-358, -507], 4],
  ]) {
    const span = segment(from, to)
    const p = { x: from[0], z: from[1] }
    const n = Math.ceil(span.length / 0.09)
    let prev = floorHeight(p.x, p.z),
      peak = Math.abs(prev)
    for (const dir of [1, -1]) {
      for (let i = 0; i < n; i++) {
        move(p, (dir * span.s * span.length) / n, (dir * span.c * span.length) / n, blocked)
        const h = floorHeight(p.x, p.z)
        assert.ok(Math.abs(prev - h) < 0.06, [p.x, p.z, h, prev].join())
        peak = Math.max(peak, Math.abs(h))
        prev = h
      }
      const [x, z] = dir === 1 ? to : from
      assert.ok(Math.hypot(p.x - x, p.z - z) < 0.01, [p.x, p.z, x, z].join())
    }
    assert.ok(peak > height, peak)
  }
})

test('closed lobby doors and handles stop the walker while the portico remains open', () => {
  const origins = new Map(data.places.map(([key, x, z]) => [key, [x, z]]))
  let checked = 0
  for (const [key, name, u, , v, , , a, style] of data.signs) {
    if (style !== 'light' || !['Library', 'Museum', 'Office'].includes(key)) continue
    const [ox, oz] = origins.get(key)
    const x = ox + u,
      z = oz + v,
      s = Math.sin(a),
      c = Math.cos(a)
    const p = { x: x + 2.4 * s, z: z + 2.4 * c }
    assert.ok(!blocked(p.x, p.z), name)
    move(p, -4 * s, -4 * c, blocked)
    const distance = (p.x - x) * s + (p.z - z) * c
    assert.ok(distance > 0.3 && distance < 0.54, [name, distance].join())
    checked++
  }
  assert.equal(checked, 5)
})

test('the south crescent and flag court have walkable approaches and a solid waterfront', () => {
  for (const t of [0.25, 0.4, 0.5, 0.6, 0.75]) {
    const [[x, front], [, back]] = promenadeEdges(t)
    const p = { x, z: back - 0.5 }
    move(p, 0, -24, blocked)
    assert.ok(p.z > front + 0.36 && p.z < front + 0.54, [x, p.z, front].join())
    assert.ok(!blocked(p.x, p.z) && blocked(p.x, p.z - 0.26))
  }
  for (const x of [-5, 5]) {
    const p = { x, z: 27 }
    move(p, 0, -52, blocked)
    assert.ok(Math.abs(p.z + 25) < 0.01)
  }
})

test('west end of the south deck connects to the bank and parked bike frames are solid', () => {
  for (let x = -11.5; x <= -5.5; x += 0.125) {
    const [[, front], [, back]] = promenadeEdges((x + 15) / 46)
    const pos = { x, z: back + 0.25 }
    assert.ok(!blocked(pos.x, pos.z), String(x))
    move(pos, 0, -(back - front), blocked)
    assert.ok(pos.z < front + 0.55, [x, pos.z, front].join())
  }
  const bikes = placements.filter(([key]) => key === 'Bike')
  assert.ok(bikes.length > 0)
  for (const [, x, z, a] of bikes)
    for (const d of [-0.72, 0, 0.72]) assert.ok(blocked(x + d * Math.cos(a), z - d * Math.sin(a)))
})


test("scaled banyan trunks keep a camera clearance", () => {
  const { trees } = createLayout(data)
  const tree = trees.find((t) => {
    const clearance = Math.max(1, t.scale) * 0.42 + 0.9
    return t.banyan && !t.outer && t.scale > 1.3 && t.z > 150 && t.z < 400 && !blocked(t.x + 4, t.z) && !blocked(t.x + clearance + 0.3, t.z)
  })
  assert.ok(tree, "isolated scaled banyan")
  const clearance = Math.max(1, tree.scale) * 0.42 + 0.9
  assert.ok(blocked(tree.x + clearance, tree.z))
  const user = { x: tree.x + 4, z: tree.z }
  move(user, -8, 0, blocked)
  assert.ok(user.x > tree.x + clearance)
})


test("street trunks keep viewing distance", () => {
  const { trees } = createLayout(data)
  const tree = trees.find((t) => t.street && !t.banyan && !t.outer && t.z > 150 && t.z < 400 && !blocked(t.x + 4, t.z) && !blocked(t.x + 1.8, t.z))
  assert.ok(tree, "isolated avenue tree")
  assert.ok(blocked(tree.x + 1.1, tree.z))
  const user = { x: tree.x + 4, z: tree.z }
  move(user, -8, 0, blocked)
  assert.ok(user.x > tree.x + 1.1)
})
test('gate palm keeps viewing distance from the south', () => {
  const palm = placements.find(([key, x, z]) => key === 'Palm' && Math.abs(x - 23.32) < 0.01 && Math.abs(z - 398.5) < 0.01)
  assert.ok(palm, 'gate palm')
  const [, x, z] = palm
  assert.ok(!blocked(x, z + 3))
  assert.ok(blocked(x, z + 1.1))
  const user = { x, z: z + 3 }
  move(user, 0, -6, blocked)
  assert.ok(user.z > z + 1.1)
})
