import * as T from 'three'
import { buildings, placeFor, offset, approach, distance, planters } from './campus-layout.js'
import { installArchitecture } from './campus-architecture.js'
import { installLandmarks } from './campus-landmarks.js'
import { buildLibraryFront } from './campus-library.js'
import { districtShell, buildDistrictFront } from './campus-districts.js'
import { createEntrances } from './campus-entrances.js'
import { createLamps } from './campus-lamps.js'
import { lightPalette } from './campus-rendering.js'
import {
  createLakeWater,
  setLakeTime,
  createTrackTexture,
  reedGeometry,
  ridgeline,
} from './campus-landscape.js'

const TAU = Math.PI * 2
const metal = 0x28353b,
  cream = 0xefe7d7,
  stone = 0xb5aca0
export function buildWorld(parent, art, ground) {
  const { random, tiled, mat, mesh, maps, label, paint, keep } = art
  const { box, cylinder, beam, put, flush, transform } = art.batch(parent, true)
  const detailGroup = new T.Group()
  parent.add(detailGroup)
  const detail = art.batch(detailGroup, true)
  const districtDetails = []
  let detailDistance = 55,
    detailEnabled = true
  const wood = tiled('wood'),
    bark = tiled('bark')
  const targets = []
  const steps = tiled('stone', 4, 0.85, 0xdad4cf)
  // Soft spill from the door and embedded tread lights. The distance across
  // the slab is independent of the dimensions of each individual step.
  const stairLight = { value: 0 }
  steps.onBeforeCompile = (shader) => {
    shader.uniforms.stairLight = stairLight
    shader.vertexShader =
      'varying float across;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      across=position.x;
    `,
      )
    shader.fragmentShader =
      'varying float across; uniform float stairLight;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float doorway=1.-smoothstep(.09,.46,abs(across));
      float riser=1.-smoothstep(0.,.059,abs(abs(across)-.441));
      outgoingLight+=stairLight*vec3(1.,.57,.29)*(.013+.12*doorway+.075*riser);
      #include <opaque_fragment>
    `,
      )
  }
  const flat = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0))
  function floor(x, z, w, d, y = 0.025, m = tiled('stone', w / 5, d / 5)) {
    put('plane', () => new T.PlaneGeometry(), m, x, y, z, w, d, 1, flat, false)
  }
  let roadIndex = 0
  function road(a, b, width, tactile = true) {
    const length = distance(a, b)
    transform.rotation.y = Math.atan2(b.x - a.x, b.z - a.z)
    transform.position.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2)
    floor(0, 0, width, length, 0.017 + 0.0015 * roadIndex++)
    for (const s of [-1, 1]) box(stone, (s * width) / 2, 0.01, 0, 0.18, 0.07, length, 0, false)
    if (length > 18 && tactile) {
      detail.transform.position.copy(transform.position)
      detail.transform.rotation.copy(transform.rotation)
      for (let z = -length / 2 + Math.min(20, length * 0.55); z < length / 2 - 2; z += 0.67) {
        detail.box(0xbda66f, width / 2 - 0.88, 0.059, z, 0.4, 0.018, 0.6, 0, false)
        for (let n = 0; n < 3; n++)
          detail.box(0xcbbc87, width / 2 - 0.988 + n * 0.109, 0.073, z, 0.027, 0.014, 0.49, 0, false)
      }
      detail.transform.position.set(0, 0, 0)
      detail.transform.rotation.set(0, 0, 0)
    }
    transform.rotation.y = 0
    transform.position.set(0, 0, 0)
  }
  const origin = { x: 0, z: 0 }
  floor(0, 0, 900, 900, -0.025, tiled('grass', 150, 150))
  for (const p of buildings) road(origin, offset(p, 0, 7), p.id === 'study' ? 12 : 9)
  road({ x: -11, z: -15 }, { x: -52, z: -48 }, 6, false)
  road({ x: 0, z: 32 }, { x: 32, z: 39 }, 6)
  road({ x: 0, z: 0 }, { x: 0, z: 76 }, 12)
  const plaza = new T.CircleGeometry(21, 112)
  mesh(parent, plaza, tiled('stone', 11.5, 11.5, 0xc4c2bb), 0, 0.055, 0).rotation.x = -Math.PI / 2
  function ring(x, z, y, inside, outside, m) {
    mesh(parent, new T.RingGeometry(inside, outside, 144), m, x, y, z).rotation.x = -Math.PI / 2
  }
  cylinder(0x33271e, 0, 0.24, 0, 4.12, 0.42, 96)
  cylinder(tiled('grass', 3, 3, 0x576748), 0, 0.475, 0, 3.76, 0.055, 96)
  let landmarks, finishLibrary, libraryDetail, architecture
  function install(models) {
    landmarks = installLandmarks(parent, art, models)
    finishLibrary(landmarks.hall)
    architecture = installArchitecture(parent, art, models, districtDetails, ground)
    if (landmarks.court) return
    const { box, flush } = art.batch(parent, true)
    for (const r of [5.5, 6, 13, 13.36, 20.45]) ring(0, 0, 0.066, r, r + 0.15, 0x928c83)
    const seat = tiled('wood', 0.27, 0.48, 0xdba87c)
    for (let i = 0; i < 176; i++) {
      const a = (i * TAU) / 176
      box(seat, Math.sin(a) * 4.06, 0.49, Math.cos(a) * 4.06, 0.13, 0.14, 0.74, a)
      box(seat, Math.sin(a) * 4.36, 0.294, Math.cos(a) * 4.36, 0.136, 0.38, 0.1, a)
    }

    flush()
  }

  function building(p) {
    const w = p.width,
      library = p.id === 'library'
    const h = p.floors * 3.6 + 1.9,
      facade = cream
    transform.position.set(p.x, 0, p.z)
    transform.rotation.y = p.angle
    if (library) box(facade, 0, h / 2, -0.8, w, h, 13.2)
    const facadeGroup = new T.Group(),
      nearGroup = new T.Group(),
      rearGroup = new T.Group()
    facadeGroup.position.set(p.x, 0, p.z)
    facadeGroup.rotation.y = p.angle
    parent.add(facadeGroup)
    facadeGroup.add(nearGroup, rearGroup)
    const facadeBatch = art.batch(facadeGroup, true)
    const detailBatch = art.batch(nearGroup, true)
    const rearBatch = art.batch(rearGroup, true)
    const district = { p, group: nearGroup, rearGroup, s: Math.sin(p.angle), c: Math.cos(p.angle) }
    districtDetails.push(district)
    function roofDeck(put, wall) {
      put(0x979690, 0, h + 0.12, 0, w + 0.5, 0.28, 15.5)
      put(wall, 0, h + 0.75, -2, w * 0.46, 1.35, 6)
      for (let i = 0; i < 4; i++) put(0x8f9390, w * 0.25 + i * 1.4, h + 0.48, 3, 1.1, 0.7, 1.3)
    }
    if (library) {
      roofDeck(box, facade)
      libraryDetail = nearGroup
      finishLibrary = (modelled) => {
        if (modelled) {
          facadeBatch.box(
            label('图 书 馆', '#252c30', '#fff0cf', 6.83),
            0,
            4.52,
            9.54,
            4.3,
            0.63,
            0.035,
            0,
            false,
          )
          facadeBatch.box(
            label('图书馆 · 服务大厅', '#413b31', '#fff0ce'),
            0,
            2.54,
            6.54,
            3.87,
            0.41,
            0.065,
            0,
            false,
          )
        } else buildLibraryFront(art, facadeBatch.box, p, facade, wood, detailBatch.box)
        facadeBatch.flush()
        detailBatch.flush()
      }
    } else {
      Object.assign(district, {
        anchor: facadeGroup,
        primary: facadeBatch,
        near: detailBatch,
        backup() {
          const wall = districtShell(art, p.id)
          facadeBatch.box(wall, 0, h / 2, -0.8, w, h, 13.2)
          roofDeck(facadeBatch.box, wall)
          buildDistrictFront(art, p, wall, facadeBatch, detailBatch, rearBatch.box)
          facadeBatch.flush()
          detailBatch.flush()
          rearBatch.flush()
        },
      })
    }
    if (library) {
      const glass = art.glass()
      for (let row = 0; row < p.floors; row++) {
        const y = row === 0 ? 2.7 : 3.55 + row * 3.6,
          height = row === 0 ? 4.2 : 2.85
        for (let i = -9; i < 9; i++)
          rearBatch.box(glass, (i + 0.5) * 2.24, y, -7.52, 2.1, height, 0.12, 0, false)
        for (const s of [-1, 1]) {
          for (let i = -3; i < 3; i++)
            rearBatch.box(glass, s * (w / 2 + 0.065), y, (i + 0.5) * 2.25, 0.15, height, 2.13, 0, false)
          rearBatch.box(facade, s * (w / 2 + 0.1), y - height / 2 - 0.09, 0, 0.32, 0.18, 13.6)
        }
      }
    }
    rearBatch.flush()
    // A paved landing connects the full width of each flight to the path.
    floor(0, 13.05, library ? 27 : 19, 10.7, 0.031)
    for (let i = 0; i < 7; i++) {
      const front = 11.82 - i * 0.365,
        top = 0.19 + i * 0.14
      box(steps, 0, top / 2, (front + 7.72) / 2, 17, top, front - 7.72)
      box(0x897f74, 0, top - 0.039, front + 0.012, 17, 0.028, 0.034, 0, false)
    }
    for (const s of [-1, 1]) {
      const incline = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.atan2(0.97, 2.55))
      box(steps, 8.66 * s, 0.42, 10.57, 0.34, 1.04, 2.82, incline)
      box(steps, 8.66 * s, 0.69, 8.53, 0.34, 1.38, 1.68)
    }
    const pick = mesh(parent, new T.BoxGeometry(w, h, 15.8), mat(0, { visible: false }), p.x, h / 2, p.z)
    pick.rotation.y = p.angle
    pick.userData.place = p
    targets.push(pick)
    transform.position.set(0, 0, 0)
    transform.rotation.y = 0
  }
  buildings.forEach(building)
  const doors = createEntrances(parent, art)
  const lights = createLamps(parent, art)
  // Entrance wall, lanterns and pedestrian furniture.
  for (const s of [-1, 1]) {
    box(cream, s * 12, 1.25, 62, 12, 2.5, 1.1)
    box(metal, s * 6.5, 2, 62, 1, 4, 1.4)
    box(wood, s * 11, 4, 62, 11, 0.28, 2)
    box(label('梧 桐 大 学', '#e5dccb', '#4c4138'), s * 12, 1.36, 61.42, 6, 1.1, 0.07, 0, false)
    ground.disks.push({ x: s * 6.5, z: 62, r: 1 })
    for (let n = 7; n <= 18; n++) ground.disks.push({ x: s * n, z: 62, r: 1 })
    for (let z = 24; z < 62; z += 10) {
      cylinder(metal, s * 5.75, 1.85, z, 0.061, 3.7, 10)
      cylinder(lights.diffuser, s * 5.75, 3.9, z, 0.125, 0.58, 10)
      cylinder(metal, s * 5.75, 4.22, z, 0.16, 0.08, 10)
      ground.disks.push({ x: s * 5.75, z, r: 0.45 })
    }
  }
  for (const [x, z] of [
    [-9, 18],
    [9, 18],
    [-10, -16],
    [10, -16],
    [7, 31],
    [7, 47],
  ]) {
    for (let n = 0; n < 4; n++) {
      box(wood, x, 0.52, z + n * 0.14, 2, 0.09, 0.12)
      if (n < 3) box(wood, x, 0.69 + n * 0.14, z + 0.48, 2, 0.115, 0.065)
    }
    for (const s of [-0.78, 0.78]) {
      box(metal, x + s, 0.265, z + 0.2, 0.09, 0.52, 0.55)
      box(metal, x + s, 0.74, z + 0.51, 0.065, 0.62, 0.07)
      ground.disks.push({ x: x + s, z: z + 0.2, r: 0.55 })
    }
    ground.disks.push({ x, z: z + 0.2, r: 0.6 })
  }
  // Volumetric-feeling shoreline, Fresnel water, and a finer timber boardwalk.
  const water = createLakeWater(art)
  mesh(parent, new T.CircleGeometry(16.6, 144), water, -34, 0.03, 34).rotation.x = -Math.PI / 2
  ring(-34, 34, 0.037, 16.23, 16.65, mat(0x7b8070, { roughness: 0.91 }))
  const board = tiled('wood', 1, 3, 0xdcc3a0)
  for (let i = 0; i < 240; i++) {
    const a = (i * TAU) / 240,
      s = Math.sin(a),
      c = Math.cos(a)
    box(board, -34 + s * 17.8, 0.066, 34 + c * 17.8, 0.453, 0.14, 2.7, a, false)
    if (i % 4 === 0) {
      const halfArc = Math.PI / 60
      const angle = a + halfArc
      const reach = 16.6 * Math.cos(halfArc)
      const span = 2 * 16.6 * Math.sin(halfArc)
      const x = -34 + Math.sin(angle) * reach,
        z = 34 + Math.cos(angle) * reach
      cylinder(metal, -34 + s * 16.6, 0.56, 34 + c * 16.6, 0.055, 1.1, 10)
      // Align both ends to the posts. The small sleeve hides the mitre at each joint.
      box(wood, x, 1.12, z, span - 0.008, 0.092, 0.115, angle)
      detail.box(metal, -34 + s * 16.6, 1.12, 34 + c * 16.6, 0.084, 0.096, 0.119, a, false)
      detail.box(metal, x, 0.53, z, span, 0.022, 0.027, angle, false)
    }
  }
  const rocks = [0x9a9988, 0xb2ad98, 0x737b70, 0x879182]
  const reed = mat(0x77864d, { roughness: 0.94, side: T.DoubleSide })
  for (let i = 0; i < 114; i++) {
    const a = i * 2.399963 + random() * 0.15,
      radius = 16.11 + random() * 0.32
    const x = -34 + Math.sin(a) * radius,
      z = 34 + Math.cos(a) * radius
    detail.put(
      'shoreRock',
      () => new T.IcosahedronGeometry(1, 1),
      rocks[i % 4],
      x,
      0.053,
      z,
      0.13 + random() * 0.22,
      0.065 + random() * 0.085,
      0.12 + random() * 0.16,
      a,
      false,
    )
    // Clumps are sparse and do not block the boardwalk or any destination.
    if (i % 5 !== 0) continue
    for (let j = 0; j < 9; j++) {
      detail.put(
        'reed',
        reedGeometry,
        reed,
        x + Math.sin(j * 2.4) * 0.36,
        0.04,
        z + Math.cos(j * 2.4) * 0.36,
        1.5 + random(),
        0.51 + random() * 0.58,
        1.15,
        j * 2.4,
        false,
      )
    }
  }
  const lily = mat(0x647d3b, { roughness: 0.77, side: T.DoubleSide })
  const blossom = mat(0xe2c3b0, { roughness: 0.82 })
  function lilyShape() {
    return new T.CircleGeometry(1, 20, 0.12, TAU - 0.48)
  }
  for (let i = 0; i < 15; i++) {
    const a = 1.3 + i * 0.26,
      r = 12.3 + random() * 2.9
    const x = -34 + Math.sin(a) * r,
      z = 34 + Math.cos(a) * r
    detail.put(
      'lily',
      lilyShape,
      lily,
      x,
      0.048,
      z,
      0.23 + random() * 0.2,
      0.21 + random() * 0.22,
      1,
      flat,
      false,
    )
    if (i % 3 === 0)
      for (let n = 0; n < 5; n++)
        detail.put(
          'petal',
          () => new T.SphereGeometry(1, 8, 5),
          blossom,
          x + 0.065 * Math.sin((n * TAU) / 5),
          0.088,
          z + 0.065 * Math.cos((n * TAU) / 5),
          0.075,
          0.045,
          0.1,
          (n * TAU) / 5,
          false,
        )
  }
  // Compact athletics field with individually marked rubber lanes, cross-cut turf and actual nets.
  const track = createTrackTexture(art)
  const trackBump = paint(128, 128, (c, w, h) => {
    const img = c.createImageData(w, h)
    for (let i = 0; i < img.data.length; i += 4) {
      const g = 115 + random() * 47
      img.data[i] = img.data[i + 1] = img.data[i + 2] = g
      img.data[i + 3] = 255
    }
    c.putImageData(img, 0, 0)
  })
  trackBump.colorSpace = T.NoColorSpace
  trackBump.repeat.set(36, 40)
  const trackMaterial = mat(0xffffff, {
    map: track,
    bumpMap: trackBump,
    bumpScale: 0.014,
    roughness: 0.93,
    envMapIntensity: 0.26,
  })
  floor(-58, -54, 48, 54, 0.042, trackMaterial)
  const goal = mat(0xf2eee0, { roughness: 0.43, metalness: 0.25 })
  const net = mat(0xd6ddd3, { roughness: 0.83, transparent: true, opacity: 0.68, depthWrite: false })
  for (const s of [-1, 1]) {
    const z = -54 + s * 16,
      back = z + s * 1.48
    for (const x of [-61, -55]) {
      box(goal, x, 1.15, z, 0.115, 2.3, 0.115)
      box(goal, x, 2.27, z + s * 0.64, 0.095, 0.095, 1.4)
      box(goal, x, 0.1, z + s * 0.72, 0.095, 0.095, 1.43)
      // Posts are outside the walking approach centre.
      ground.disks.push({ x, z, r: 0.24 })
    }
    box(goal, -58, 2.3, z, 6.1, 0.12, 0.12)
    box(goal, -58, 2.18, back, 6.02, 0.07, 0.07)
    box(goal, -58, 0.11, back, 6.02, 0.07, 0.07)
    for (let n = 0; n <= 20; n++) {
      const x = -61 + n * 0.3
      detail.beam(net, [x, 2.18, back], [x, 0.12, back], 0.008)
      detail.beam(net, [x, 2.27, z], [x, 2.18, back], 0.008)
    }
    for (let j = 0; j <= 8; j++) {
      const y = 0.12 + j * 0.2575
      detail.beam(net, [-61, y, back], [-55, y, back], 0.008)
      for (const x of [-61, -55]) detail.beam(net, [x, y, z], [x, y, back], 0.008)
    }
  }
  // West spectators' terrace is outside the playable track; small scoreboard gives orientation.
  const concrete = mat(0xb1b6b4, { roughness: 0.88 })
  const benchSeat = mat(0x537b83, { roughness: 0.64 })
  for (let row = 0; row < 4; row++) {
    const x = -83.9 - row * 0.73,
      y = 0.14 + row * 0.35
    box(concrete, x, y, -54, 0.74, y * 2 + 0.09, 18.6)
    box(benchSeat, x, y * 2 + 0.13, -54, 0.57, 0.1, 18.3, 0, false)
    for (let n = 0; n < 25; n++)
      detail.box(0x3c5457, x, y * 2 + 0.19, -62.75 + n * 0.72, 0.53, 0.018, 0.025, 0, false)
  }
  for (const z of [-63.8, -44.2]) box(concrete, -85.3, 0.95, z, 4.2, 1.9, 0.28)
  box(metal, -58, 2.75, -79, 7.7, 2.3, 0.22)
  box(label('梧桐运动场 · 训练与休闲', '#35494a', '#f4edd8'), -58, 2.9, -78.84, 7.0, 0.8, 0.025, 0, false)
  for (const x of [-61.3, -54.7]) cylinder(metal, x, 1.12, -79, 0.07, 2.3, 10)
  // Slender field-light standards and path-integrated wayfinding.
  for (const [x, z] of [
    [-79, -63],
    [-79, -44],
    [-36, -64],
    [-36, -44],
  ]) {
    cylinder(metal, x, 4.8, z, 0.075, 9.6, 12, false)
    box(metal, x, 9.62, z, 1.28, 0.22, 0.4, 0, false)
    box(lights.diffuser, x, 9.6, z + 0.2, 0.96, 0.089, 0.1, 0, false)
    ground.disks.push({ x, z, r: 0.26 })
  }
  const leaf = keep(
    new T.MeshLambertMaterial({
      color: 0xffffff,
      map: maps.leaves,
      alphaTest: 0.48,
      alphaToCoverage: true,
      side: T.DoubleSide,
      emissive: 0xd5d0a2,
      emissiveMap: maps.leaves,
      emissiveIntensity: 0.52,
    }),
  )
  const trees = []
  function cluster(x, y, z, r, h, angle, tint, tilt = 0, cast = true) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(tilt, angle, 0, 'YXZ'))
    put('plane', () => new T.PlaneGeometry(), leaf, x, y, z, r, h, 1, q, cast, new T.Color(tint))
  }
  // The perimeter beyond the walkable area only needs a silhouette.
  function distantTree(batch, x, z, size, twist) {
    batch.beam(bark, [x, 0, z], [x + 0.13 * size, 5.8 * size, z], size * 0.3, true)
    for (let i = 0; i < 4; i++) {
      const a = twist + 2.4 * i
      const q = new T.Quaternion().setFromEuler(new T.Euler(-0.36, a, 0, 'YXZ'))
      batch.put(
        'plane',
        () => new T.PlaneGeometry(),
        leaf,
        x + Math.sin(a) * size,
        (5.7 + Math.sin(a * 3) * 0.65) * size,
        z + Math.cos(a) * size,
        6 * size,
        5 * size,
        1,
        q,
        false,
        new T.Color(0xc4bb91),
      )
    }
  }
  function fallbackTrees() {
    const batch = art.batch(parent, true)
    trees.forEach((t) => distantTree(batch, t.x, t.z, t.size, t.angle))
    batch.flush()
  }
  function tree(x, z, size, main = false, far = false) {
    const angle = random() * TAU
    if (far) return distantTree({ beam, put }, x, z, size, angle)
    ground.disks.push({ x, z, r: size * 0.33 + 0.32 })
    trees.push({ x, z, size, main, angle })
  }
  tree(0, 0, 1.67, true)
  for (const s of [-1, 1]) {
    for (let z = 24; z < 62; z += 7) {
      tree((8.12 + 0.31 * Math.sin(z)) * s, z, 0.85 + random() * 0.31)
      trees.at(-1).species = z === 31 || z === 52 ? 'ginkgo' : 'camphor'
    }
    for (let z = -20; z >= -37; z -= 7) {
      tree(7.7 * s, z, 1.14)
      trees.at(-1).species = z === -27 ? 'ginkgo' : 'camphor'
    }
    for (let z = 25; z <= 60; z += 2) {
      for (let i = 0; i < 6; i++)
        cluster(
          s * (7 + random()),
          0.43 + random() * 0.13,
          z + random() * 1.75,
          1.7,
          0.88 + random() * 0.55,
          i * 1.2 + random(),
          i % 2 ? 0x789256 : 0x9c9a5f,
          -0.27 - random() * 0.63,
        )
    }
  }
  for (const [x, z] of [
    [-18, 12],
    [-22, 10],
    [-12, 20],
    [-14, 28],
    [17, 16],
    [21, 18],
    [25, 21],
    [14, 28],
    [11, 39],
    [12, 43],
    [16, -24],
    [10.8, -21.1],
    [12.5, -29.8],
    [-11.5, -26.9],
    [-21, -19],
    [27, -29],
    [-32, -24],
    [19, -33],
    [-14, -36],
    [-19, 49],
    [-46, 17],
    [-49, 48],
    [-11, 55],
    [18, 55],
  ]) {
    tree(x, z, 1 + random() * 0.55)
    if (Math.abs(x) > 13 && z !== 12) trees.at(-1).species = z === 28 || z === -24 ? 'ginkgo' : 'camphor'
    for (let i = 0; i < 9; i++)
      cluster(x + random() * 3 - 1.5, 0.4, z + random() * 3 - 1.5, 1.7, 1.2, i, 0x839468, -0.4)
  }
  for (let i = 0; i < 90; i++) {
    const a = (i * TAU) / 90
    tree(
      Math.sin(a) * (111 + random() * 12),
      Math.cos(a) * (105 + random() * 15),
      1.2 + random() * 1.8,
      false,
      true,
    )
  }
  // Tiny flowers are viewed primarily from the side. Share a cut-out petal
  // texture, retaining the distinct shapes without dense spherical buds.
  const petals = mat(0xffffff, {
    map: paint(96, 96, (ctx) => {
      ctx.translate(48, 48)
      for (let i = 0; i < 8; i++) {
        ctx.rotate(TAU / 8)
        ctx.fillStyle = i % 2 ? '#fff8da' : '#fffef0'
        ctx.beginPath()
        ctx.ellipse(0, -24, 10, 21, 0, 0, TAU)
        ctx.fill()
      }
      ctx.fillStyle = '#df902b'
      ctx.beginPath()
      ctx.arc(0, 0, 12, 0, TAU)
      ctx.fill()
    }),
    alphaTest: 0.45,
    side: T.DoubleSide,
    roughness: 0.88,
  })
  function flower(batch, x, y, z, r, a, colour) {
    const rotation = new T.Quaternion().setFromEuler(
      new T.Euler(-0.52 - 0.5 * Math.cos(a), a, a * 0.7, 'YXZ'),
    )
    batch.put(
      'plane',
      () => new T.PlaneGeometry(),
      petals,
      x,
      y,
      z,
      r,
      r,
      1,
      rotation,
      false,
      new T.Color(colour),
    )
  }
  const grassTips = mat(0x9a9d4a, { side: T.DoubleSide })
  for (let i = 0; i < 117; i++) {
    const a = i * 2.39996,
      r = 2.5 + Math.sin(i * 4) * 0.89
    detail.put(
      'grassTips',
      reedGeometry,
      grassTips,
      Math.cos(a) * r,
      0.49,
      Math.sin(a) * r,
      1.18,
      0.31 + Math.cos(a * 5) * 0.17,
      1.4,
      a,
      false,
    )
  }
  for (let i = 0; i < 277; i++) {
    const a = i * 2.39996,
      r = 1.1 + random() * 2.44
    cluster(
      Math.sin(a) * r,
      0.67 + random() * 0.12,
      Math.cos(a) * r,
      0.67 + random() * 0.48,
      0.45 + random() * 0.46,
      a + random() * 2,
      [0x6b8649, 0x978d4f, 0x738254][i % 3],
      -0.42 - random() * 0.74,
    )
    if (i % 3) continue
    for (let k = 0; k < 4; k++) {
      const rr = r + random() * 0.14
      const angle = a + random() * 0.078
      flower(
        detail,
        Math.sin(angle) * rr,
        0.86 + random() * 0.2,
        Math.cos(angle) * rr,
        0.082,
        a + k,
        i % 2 ? 0xffedbc : 0xf9c762,
      )
    }
  }
  function fallenLeaf() {
    const s = new T.Shape()
    s.moveTo(0, -0.45)
    s.lineTo(-0.12, -0.18)
    s.lineTo(-0.46, -0.2)
    s.lineTo(-0.34, 0.1)
    s.lineTo(-0.53, 0.32)
    s.lineTo(-0.13, 0.29)
    s.lineTo(0, 0.56)
    s.lineTo(0.13, 0.29)
    s.lineTo(0.51, 0.3)
    s.lineTo(0.32, 0.08)
    s.lineTo(0.42, -0.18)
    s.lineTo(0.1, -0.19)
    s.lineTo(0, -0.45)
    return new T.ShapeGeometry(s)
  }
  // A single dynamic batch shares the same lobed outline as the leaf litter.
  const drifting = keep(
    new T.InstancedMesh(keep(fallenLeaf()), keep(new T.MeshLambertMaterial({ side: T.DoubleSide })), 9),
  )
  drifting.visible = false
  drifting.frustumCulled = false
  drifting.instanceMatrix.setUsage(T.DynamicDrawUsage)
  for (let i = 0; i < drifting.count; i++)
    drifting.setColorAt(i, new T.Color([0xbe893d, 0xdbb362, 0xae7439][i % 3]))
  parent.add(drifting)
  const blade = new T.Object3D()
  function drift(time) {
    for (let i = 0; i < drifting.count; i++) {
      const f = T.MathUtils.euclideanModulo(time / (12 + (i % 4)) + i * 0.614, 1)
      const angle = 2.4 * i
      const gust = 0.46 * Math.sin(2.2 * time + angle) + 0.28 * Math.sin(3.8 * time - angle)
      const k = T.MathUtils.smoothstep(f, 0.02, 0.1) * (1 - T.MathUtils.smoothstep(f, 0.74, 0.8))
      blade.scale.setScalar(k * (0.104 + 0.023 * Math.cos(angle)))
      blade.position.set(
        Math.cos(angle) * 5.2 + f * 2.2 + gust,
        0.14 + Math.max(0, 6.1 - f * 8.6),
        Math.sin(angle) * 5.7 + Math.sin(time + angle) * 0.76,
      )
      blade.rotation.set(-Math.PI / 2 + gust, angle + time * 1.8, gust * 2)
      blade.updateMatrix()
      drifting.setMatrixAt(i, blade.matrix)
    }
    drifting.instanceMatrix.needsUpdate = true
  }
  for (let i = 0; i < 320; i++) {
    const a = random() * TAU,
      r = 4.6 + random() * 14
    const q = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, a * 3, 'XYZ'))
    detail.put(
      'fallenLeaf',
      fallenLeaf,
      [0xc79749, 0x986a36, 0xdcb561, 0xb8703b][i % 4],
      r * Math.cos(a),
      0.082,
      r * Math.sin(a),
      0.17 + 0.05 * Math.sin(i),
      0.195 + 0.04 * Math.sin(i),
      1,
      q,
      false,
    )
  }
  // Soft contact darkening anchors the planters even with the shadow map disabled.
  const shade = mat(
    0x281a10,
    {
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      map: paint(128, 128, (c) => {
        const g = c.createRadialGradient(64, 64, 4, 64, 64, 64)
        g.addColorStop(0, '#fff')
        g.addColorStop(0.68, '#fffe')
        g.addColorStop(1, '#fff0')
        c.fillStyle = g
        c.fillRect(0, 0, 128, 128)
      }),
    },
    true,
  )
  floor(0, 0, 10.8, 10.8, 0.071, shade)
  for (const o of ground.disks) if (o.r > 0.6 && o.r < 2) floor(o.x, o.z, 3.8, 3.8, 0.069, shade)
  // Low plantings, tree belts and a distant ridgeline keep the horizon continuous.
  for (let i = 0; i < 112; i++) {
    const a = i * 2.4,
      r = 101 + random() * 15
    cluster(
      Math.cos(a) * r,
      6 + random() * 7,
      Math.sin(a) * r,
      25,
      23,
      Math.PI / 2 - a,
      0x618068,
      -0.67,
      false,
    )
  }
  ridgeline(art, parent)
  // A short cross street connects the gate road to the neighbourhood.
  box(0x535a60, 0, 0.004, 81, 186, 0.026, 12, 0, false)
  for (const side of [-1, 1]) {
    box(0xa9a99f, 0, 0.004, 81 + side * 7.18, 186, 0.066, 2.28, 0, false)
    box(0xe1ddc9, side * 49, 0.032, 75.6, 86, 0.014, 0.13, 0, false)
    for (let x = 9; x < 92; x += 5) box(0xe9ca8a, side * x, 0.032, 81, 2.7, 0.014, 0.13, 0, false)
  }
  for (let x = -4.5; x < 5; x += 0.94) box(0xe7e6d7, x, 0.034, 81, 0.54, 0.014, 10.9, 0, false)
  for (let i = 0; i < 90; i++) {
    const a = i * 2.4,
      r = 20 + random() * 3
    const x = -34 + Math.cos(a) * r,
      z = 34 + Math.sin(a) * r
    if (i % 7 === 0 && distance({ x, z }, approach(placeFor('lake'))) > 3) {
      tree(x, z, 0.78 + random() * 0.6)
      trees.at(-1).willow = [14, 28, 42, 56, 77].includes(i)
    }
    for (let j = 0; j < 3; j++) cluster(x, 0.48, z, 2.6, 1.75, j * 1.4, 0x759060, -0.34)
  }
  for (const [x, z] of [
    [-50, -4],
    [-49, 2],
    [-50, 9],
    [-53, 15],
    [-46, 11],
    [-58, 27],
    [-57, 34],
    [-61, 40],
    [-63, 49],
    [-58, 50],
    [-52, 54],
    [-31, 57],
    [-25, 55],
    [20, 30],
    [22, 50],
    [21, 44],
    [48, 10],
    [51, 16],
    [52, 23],
    [50, 32],
    [53, 39],
    [54, 49],
    [60, 53],
    [50, 54],
    [53, -20],
    [52, -27],
    [34, -34],
    [57, -29],
    [-29, -45],
    [-31, -56],
    [-32, -64],
    [-38, 6],
  ]) {
    tree(x, z, 1.3 + random() * 0.5)
  }
  for (const s of [-1, 1]) {
    for (let n = 0; n < 20; n++) {
      const z = -18 - n * 1.2
      for (let k = 0; k < 4; k++)
        cluster(
          s * (7.2 + random() * 0.82),
          0.39 + random() * 0.19,
          z + random(),
          1.7,
          0.95 + random() * 0.55,
          k * 1.4 + random(),
          k % 2 ? 0x728f60 : 0x9b9b63,
          -0.22 - random() * 0.66,
        )
    }
  }
  for (const [x, z] of planters) {
    floor(x, z, 6.35, 6.35, 0.071, shade)
    cylinder(stone, x, 0.1, z, 2.5, 0.23, 36)
    cylinder(0x536328, x, 0.224, z, 2.39, 0.04, 36, false)
    ground.disks.push({ x, z, r: 2.63 })
    for (let i = 0; i < 24; i++) {
      const a = i * 2.4,
        r = random() * 1.9
      cluster(
        x + Math.cos(a) * r,
        0.54,
        z + Math.sin(a) * r,
        1.7,
        0.95 + random() * 0.43,
        a,
        i % 2 ? 0x88a467 : 0xb8b758,
        -0.44,
      )
    }
    for (let n = 0; n < 47; n++) {
      const a = n * 2.39996,
        r = 1.54 + random() * 0.46
      cluster(
        x + Math.cos(a) * r,
        0.46 + random() * 0.16,
        z + Math.sin(a) * r,
        0.76 + random() * 0.6,
        0.66 + random() * 0.44,
        a + random() * 2,
        n % 2 ? 0x849958 : 0xb6b965,
        -0.09 - random() * 0.8,
      )
    }
    for (let i = 0; i < 16; i++) {
      const a = i * 2.399963,
        r = 1.25 + random() * 0.65
      detail.put(
        'ornamentalGrass',
        reedGeometry,
        reed,
        x + Math.cos(a) * r,
        0.24,
        z + Math.sin(a) * r,
        1.6,
        0.48 + random() * 0.36,
        1.8,
        a,
        false,
      )
    }
    for (let n = 0; n < 58; n++) {
      const a = n * 2.4,
        r = 1.74 + random() * 0.26
      flower(
        detail,
        x + Math.cos(a) * r,
        0.68 + random() * 0.32,
        z + Math.sin(a) * r,
        0.145,
        a,
        n % 3 ? 0xffe6ac : 0xf6bc68,
      )
    }
  }
  // Small non-blocking accent gardens in the courtyard wings, tested against existing tree disks.
  // Building approach (centre) remains clear and route mapping is untouched.
  for (const p of buildings.filter((p) => p.id !== 'library')) {
    for (const side of [-1, 1]) {
      if (p.id === 'union' && side > 0) continue
      const point = offset(p, side * (p.width / 2 - 2.1), 13.1)
      if (!ground.walkable(point.x, point.z) || ground.disks.some((o) => distance(o, point) < o.r + 1.35))
        continue
      const { x, z } = point
      cylinder(stone, x, 0.13, z, 1.36, 0.26, 32)
      cylinder(tiled('grass', 1, 1), x, 0.269, z, 1.24, 0.045, 32, false)
      ground.disks.push({ x, z, r: 1.48 })
      for (let i = 0; i < 11; i++) {
        const a = i * 2.399963,
          r = 0.36 + random() * 0.55
        detail.put(
          'gardenGrass',
          reedGeometry,
          reed,
          x + Math.cos(a) * r,
          0.29,
          z + Math.sin(a) * r,
          1.7,
          0.57 + random() * 0.39,
          1.7,
          a,
          false,
        )
        flower(
          detail,
          x + Math.sin(a) * r,
          0.53 + random() * 0.11,
          z + Math.cos(a) * r,
          0.16,
          a,
          [0xe2c27a, 0xb97756, 0xede3bc][i % 3],
        )
      }
    }
  }
  // Bicycle racks close to the two busiest staircases.
  for (const p of buildings.filter((p) => p.id === 'library' || p.id === 'union')) {
    for (let i = 0; i < 5; i++) {
      const point = offset(p, p.id === 'library' ? 11 + i * 0.85 : -11 - i * 0.85, 10.5)
      transform.position.set(point.x, 0.06, point.z)
      transform.rotation.y = p.angle + 0.92
      detail.transform.position.copy(transform.position)
      detail.transform.rotation.copy(transform.rotation)
      const frame = [metal, 0x719698, 0xc2b4a0, 0x335e72, 0xcfa35e][i]
      for (const n of [-0.55, 0.55]) {
        put('tyre', () => new T.TorusGeometry(0.33, 0.027, 6, 24), metal, n, 0.34, 0, 1, 1, 1, 0, false)
        for (let j = 0; j < 6; j++) {
          const x = 0.31 * Math.cos((j * Math.PI) / 6),
            y = 0.31 * Math.sin((j * Math.PI) / 6)
          detail.beam(stone, [n - x, 0.34 - y, 0], [n + x, 0.34 + y, 0], 0.005)
        }
      }
      const a = [-0.55, 0.34, 0],
        b = [-0.09, 0.33, 0],
        c = [-0.2, 0.88, 0],
        d = [0.42, 0.83, 0]
      for (const [u, v] of [
        [a, b],
        [b, c],
        [c, a],
        [c, d],
        [b, d],
        [
          [0.55, 0.34, 0],
          [0.36, 1.1, 0],
        ],
      ])
        beam(frame, u, v, 0.024)
      box(metal, -0.2, 0.91, 0, 0.24, 0.06, 0.16)
      box(metal, 0.36, 1.1, 0, 0.045, 0.05, 0.58)
      ground.disks.push({ ...point, r: 0.85 })
    }
  }
  // Staggered shelter belts behind the halls and between the playing field and the lake.
  for (const [x, z] of [
    [-34, -30],
    [-39, -25],
    [-44, -22],
    [-51, -19],
    [-57, -20],
    [-70, -19],
    [-65, -15],
    [-72, -11],
    [-80, -16],
    [-67, 1],
    [-54, -8],
    [-40, -14],
    [-11, -65],
    [-23, -68],
    [8, -69],
    [14, -64],
    [25, -61],
    [31, -57],
    [52, -60],
    [55, -24],
    [42, -25],
    [50, -16],
    [50, -6],
    [44, 25],
    [52, 23],
    [43, 44],
    [40, 52],
    [31, 55],
    [28, 59],
    [-32, 61],
    [-42, 62],
    [-31, 19],
    [-42, 13],
  ]) {
    if (ground.walkable(x, z)) tree(x, z, 1.02 + random() * 0.49)
  }
  transform.position.set(0, 0, 0)
  transform.rotation.y = 0
  flush()
  detail.flush()
  return {
    targets,
    get hasTerrace() {
      return architecture?.hasTerrace
    },
    install,
    water,
    trees,
    fallbackTrees,
    isAnimating: doors.isAnimating,
    setTimeOfDay(value) {
      const palette = lightPalette(value)
      lights.setPower(palette.lamps)
      landmarks?.setPower(palette.lamps)
      architecture?.power(palette.lamps)
      stairLight.value = palette.lamps * palette.lamps
      art.glass.setTimeOfDay(value)
      setLakeTime(water, value)
      leaf.emissiveIntensity = 0.52 * palette.environment
    },
    setQuality(profile) {
      detailEnabled = profile.detail
      detailGroup.visible = profile.detail
      detailDistance = profile.detailDistance
      water.uniforms.quality.value = profile.detail ? 1 : 0
      if (Boolean(trackMaterial.bumpMap) !== profile.normals) {
        trackMaterial.bumpMap = profile.normals ? trackBump : null
        trackMaterial.needsUpdate = true
      }
      if (!profile.detail) districtDetails.forEach((d) => (d.group.visible = false))
    },
    detailZones() {
      return districtDetails.filter((d) => d.group.visible).map((d) => d.p.id)
    },
    updateDetail(camera, aerial, deltaSeconds = 1 / 60, userPosition = camera, comfort = false) {
      doors.update(userPosition, aerial, deltaSeconds, comfort)
      architecture?.tick?.()
      drifting.visible =
        detailEnabled && !comfort && !aerial && camera.x * camera.x + camera.z * camera.z < 33 * 33
      if (drifting.visible) drift(water.uniforms.time.value)
      detailGroup.visible = detailEnabled && !aerial
      for (const d of districtDetails) {
        const dx = camera.x - d.p.x,
          dz = camera.z - d.p.z
        const front = dx * d.s + dz * d.c,
          across = dx * d.c - dz * d.s
        // Hide only decorations entirely behind the opaque structural shell.
        d.rearGroup.visible =
          aerial || front < -7 || Math.abs(across) > d.p.width / 2 - 0.2 || camera.y > d.p.floors * 3.6
        d.group.visible =
          detailEnabled && !aerial && front > 5 && dx * dx + dz * dz < detailDistance * detailDistance
        d.update?.(d.group.visible, d.rearGroup.visible, aerial || camera.y > d.p.floors * 3.6 + 1.8)
      }
      landmarks?.update(libraryDetail.visible, aerial || camera.y > 15)
    },
  }
}
