import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { SUN_POSITION } from './campus-rendering.js'

// Each lane is a closed walking circuit, measured in metres along the curve.
function circuit(points) {
  const path = new T.CatmullRomCurve3(
    points.map(([x, z]) => new T.Vector3(x, 0, z)),
    true,
  )
  const length = path.getLength()
  return (distance, lane, actor) => {
    const t = T.MathUtils.euclideanModulo(distance, length) / length
    const dir = path.getTangentAt(t)
    path.getPointAt(t, actor.position)
    actor.position.x += dir.z * lane
    actor.position.z -= dir.x * lane
    actor.rotation.y = Math.atan2(dir.x, dir.z)
  }
}
const library = circuit([
  [3.7, 9.3],
  [7.2, 5.4],
  [13, 2.5],
  [20.8, 1],
  [20, -1.5],
  [12, -0.9],
  [7, 1.8],
  [3, 6],
  [-0.8, 10.5],
  [-2, 13],
  [0.15, 14.25],
  [2.2, 12.4],
])
const classes = circuit([
  [2, -8],
  [2, -22],
  [2, -37],
  [-1, -38],
  [-2, -24],
  [-2, -9],
  [-0.1, -6],
])
const west = circuit([
  [-6, 1],
  [-11, -1],
  [-20, -2],
  [-22, 0.3],
  [-15, 2],
  [-7, 3],
])
const avenue = circuit([
  [-3, 53],
  [-3, 31],
  [-3.9, 19],
  [0, 17.9],
  [3.9, 20],
  [4, 32],
  [3, 54],
  [0, 58],
])

function backpack(art, chest, color) {
  const fabric = art.mat(color, { roughness: 0.97 })
  const strap = art.mat(0x34353b)
  function part(x, y, z, w, h, d, r, m) {
    const piece = new T.Mesh(art.keep(new RoundedBoxGeometry(w, h, d, 2, r)), m)
    piece.position.set(x, y, z)
    chest.add(piece)
    return piece
  }
  part(0, -0.032, -0.176, 0.304, 0.407, 0.168, 0.076, fabric)
  part(0, 0.178, -0.164, 0.092, 0.045, 0.024, 0.012, strap)
  for (const s of [-1, 1]) part(0.151 * s, -0.107, -0.172, 0.038, 0.154, 0.13, 0.018, fabric)
  part(0, -0.133, -0.259, 0.26, 0.146, 0.058, 0.028, fabric)
  part(0, -0.094, -0.289, 0.217, 0.009, 0.005, 0.002, strap)
  part(0, 0.031, -0.26, 0.052, 0.033, 0.006, 0.003, art.mat(0xbea277))
  for (const side of [-1, 1]) {
    const path = new T.CatmullRomCurve3(
      [
        [0.095, 0.096, -0.172],
        [0.131, 0.18, -0.047],
        [0.138, 0.157, 0.089],
        [0.15, 0.04, 0.139],
        [0.165, -0.102, 0.105],
        [0.16, -0.194, -0.132],
      ].map(([x, y, z]) => new T.Vector3(x * side, y, z)),
    )
    chest.add(new T.Mesh(art.keep(new T.TubeGeometry(path, 18, 0.018, 6, false)), fabric))
  }
}

function ponytail(art, head) {
  const strands = []
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4
    const dx = Math.cos(a),
      dz = Math.sin(a)
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(dx * 0.022, 0, dz * 0.018),
      new T.Vector3(dx * 0.037, -0.057, dz * 0.036 - 0.056),
      new T.Vector3(dx * 0.046, -0.155, dz * 0.025 - 0.082),
      new T.Vector3(dx * 0.031 + 0.01, -0.241 - Math.sin(i * 7) * 0.026, dz * 0.013 - 0.09),
    ])
    strands.push(new T.TubeGeometry(curve, 9, 0.015, 5, false))
  }
  const hair = new T.Mesh(art.keep(mergeGeometries(strands)), art.mat(0x302326, { roughness: 0.65 }))
  hair.position.set(0, 0.087, -0.086)
  head.add(hair)
  return hair
}

// Project the moving joints rather than re-rendering the whole campus shadow map on every step.
function footShadow(parent, art, actor) {
  const joints = {}
  const links = [
    ['hips', 'chest', 0.31],
    ['chest', 'head', 0.16],
    ['head', 'head', 0.23],
  ]
  for (const side of ['_L', '_R']) {
    for (const [from, to, width] of [
      ['hips', 'calf', 0.16],
      ['calf', 'foot', 0.106],
      ['chest', 'forearm', 0.103],
      ['forearm', 'hand', 0.076],
    ])
      links.push([from === 'chest' || from === 'hips' ? from : from + side, to + side, width])
  }
  actor.traverse((bone) => {
    if (!bone.isBone) return
    const key = bone.name
      .replace('LowerLeg', 'calf')
      .replace('LowerArm', 'forearm')
      .replace(/^[A-Z]/, (a) => a.toLowerCase())
    joints[key] = bone
  })
  const size = 96,
    span = 4
  const map = art.paint(size, size, () => {})
  map.generateMipmaps = false
  map.minFilter = T.LinearFilter
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  const ctx = map.image.getContext('2d')
  const shadow = art.mesh(
    parent,
    new T.PlaneGeometry(span, span),
    art.mat(0x201921, { transparent: true, depthWrite: false, map, opacity: 0.32 }, true),
    0,
    0,
    0,
  )
  shadow.castShadow = false
  shadow.rotation.x = -Math.PI / 2
  shadow.renderOrder = 1
  const point = new T.Vector3()
  const project = (bone) => {
    point.setFromMatrixPosition(bone.matrixWorld).sub(shadow.position)
    point.addScaledVector(SUN_POSITION, -point.y / SUN_POSITION.y)
    return [point.x, point.z]
  }
  let lastTime, lastContact
  return (visible, contactOnly, time) => {
    shadow.visible = visible
    if (!visible || (time === lastTime && contactOnly === lastContact)) return
    lastTime = time
    lastContact = contactOnly
    shadow.position.copy(actor.position).addScaledVector(SUN_POSITION, -0.84 / SUN_POSITION.y)
    shadow.position.y = actor.position.y + 0.012
    ctx.setTransform(size / span, 0, 0, size / span, size / 2, size / 2)
    ctx.clearRect(-2, -2, 4, 4)
    ctx.lineCap = 'round'
    ctx.strokeStyle = 'white'
    if (!contactOnly) {
      actor.updateMatrixWorld(true)
      for (const [from, to, width] of links) {
        if (!joints[from] || !joints[to]) continue
        ctx.beginPath()
        ctx.lineWidth = width
        const [x, z] = project(joints[from])
        ctx.moveTo(x, z)
        if (from === to) ctx.lineTo(x, z + 0.003)
        else ctx.lineTo(...project(joints[to]))
        ctx.stroke()
      }
    }
    ctx.beginPath()
    ctx.ellipse(
      actor.position.x - shadow.position.x,
      actor.position.z - shadow.position.z,
      0.32,
      0.21,
      0,
      0,
      Math.PI * 2,
    )
    ctx.fillStyle = 'rgba(255,255,255,.65)'
    ctx.fill()
    map.needsUpdate = true
  }
}

function readingPose(art, actor, phone) {
  const chest = actor.getObjectByName('Chest')
  const hips = actor.getObjectByName('Hips')
  const neck = actor.getObjectByName('Neck')
  const prop = new T.Group()
  actor.add(prop)
  prop.position.set(0, phone ? 0.887 : 0.704, phone ? 0.396 : 0.395)
  prop.rotation.x = phone ? -1.06 : -0.32
  const { box, flush } = art.batch(prop)
  if (phone) {
    box(0x20242e, 0, 0, 0, 0.086, 0.014, 0.16)
    box(0x86adcb, 0, 0.009, 0, 0.076, 0.003, 0.147)
  } else {
    for (const side of [-1, 1]) {
      const tilt = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), side * 0.17)
      box(0x49534d, side * 0.09, 0, 0, 0.18, 0.008, 0.24, tilt)
      box(0xffe9c0, side * 0.09, 0.016, 0, 0.172, 0.025, 0.232, tilt)
    }
  }
  flush()
  const joints = [-1, 1].map((side) => {
    const suffix = side === 1 ? '_L' : '_R'
    const arm = actor.getObjectByName('UpperArm' + suffix)
    const forearm = actor.getObjectByName('LowerArm' + suffix)
    const hand = actor.getObjectByName('Hand' + suffix)
    const thigh = actor.getObjectByName('UpperLeg' + suffix)
    const shin = actor.getObjectByName('LowerLeg' + suffix)
    // Rest bones are angled outwards. Aim each segment in chest space and
    // remove the parent rotation before converting to the bone's local frame.
    const upper = new T.Vector3(0, -0.24, 0.14).normalize().applyAxisAngle(new T.Vector3(1, 0, 0), -0.29)
    const lower = new T.Vector3(side * (phone ? -0.105 : -0.058), phone ? 0.122 : 0.009, 0.213)
      .normalize()
      .applyAxisAngle(new T.Vector3(1, 0, 0), -0.29)
    const shoulder = new T.Quaternion().setFromUnitVectors(forearm.position.clone().normalize(), upper)
    const elbow = new T.Quaternion().setFromUnitVectors(
      hand.position.clone().normalize(),
      lower.applyQuaternion(shoulder.clone().invert()),
    )
    return () => {
      thigh.rotation.set(-1.415, 0, side * 0.084)
      shin.rotation.set(1.46, 0, 0)
      arm.quaternion.copy(shoulder)
      forearm.quaternion.copy(elbow)
    }
  })
  return () => {
    hips.position.y = 0.576
    chest.rotation.x = 0.29
    neck.rotation.x = phone ? 0.18 : 0.35
    for (const pose of joints) pose()
  }
}

export function campusLife(parent, art, models) {
  const people = []
  const nearby = new T.Frustum(),
    projection = new T.Matrix4(),
    bounds = new T.Sphere(new T.Vector3(), 1.5)
  function person(kind, style, place, { speed = 0, phase = 0, scale = 1, bag, seat = false } = {}) {
    const source = models[kind]
    if (!source) return
    const actor = clone(source.scene)
    const clip = source.animations.find((c) => c.name.toLowerCase() === (speed ? 'walk' : 'idle'))
    const mixer = new T.AnimationMixer(actor)
    mixer.clipAction(clip).play()
    actor.scale.set(scale * 1.085, scale, scale * 1.08)
    // All primitives of these figures use the same bind pose and joints.
    // Share a single palette per person, never across independent walkers.
    let rig
    actor.traverse((mesh) => {
      if (!mesh.isMesh) return
      if (mesh.skeleton) {
        if (
          rig &&
          rig.bones.length === mesh.skeleton.bones.length &&
          mesh.skeleton.bones.every((bone, index) => rig.bones[index] === bone)
        )
          mesh.skeleton = rig
        else rig = art.keep(mesh.skeleton)
      }
      mesh.receiveShadow = true
      mesh.frustumCulled = false
      const name = mesh.material.name
      const tint = style[name] ?? (name.startsWith('Hair_') ? 0x33272a : name === 'Skin_1' ? 0xd9a488 : null)
      if (tint != null) {
        mesh.material = art.keep(mesh.material.clone())
        mesh.material.color.setHex(tint)
      }
    })
    const chest = actor.getObjectByName('Chest') || actor.getObjectByName('chest')
    if (bag && chest) backpack(art, chest, bag)
    parent.add(actor)
    const shade = footShadow(parent, art, actor)
    const hips = actor.getObjectByName('Hips')
    const head = actor.getObjectByName('Head')
    const left = actor.getObjectByName('UpperArm_L'),
      right = actor.getObjectByName('UpperArm_R')
    const neck = actor.getObjectByName('Neck')
    const tail = kind === 'cream' && bag && ponytail(art, head)
    const cadence = speed ? speed / (1.32 * scale) : 0.79
    const sit = seat && readingPose(art, actor, kind === 'cream')
    // Save the unmodified clip pose. Three skips writing identical keyframes, so
    // adding offsets directly each redraw would compound them when motion is paused.
    const offsets =
      speed && hips
        ? [hips, chest, left, right].map((bone) => ({
            bone,
            rotation: bone.quaternion.clone(),
            position: bone.position.clone(),
          }))
        : []
    let lastTime
    function animate(time) {
      if (time === lastTime) return
      lastTime = time
      for (const { bone, rotation, position } of offsets) {
        bone.quaternion.copy(rotation)
        bone.position.copy(position)
      }
      const t = T.MathUtils.euclideanModulo(phase + time * cadence, clip.duration)
      mixer.setTime(t)
      if (!hips) return
      if (seat) sit()
      if (speed) {
        for (const { bone, rotation, position } of offsets) {
          rotation.copy(bone.quaternion)
          position.copy(bone.position)
        }
        const stride = Math.sin((t * 2 * Math.PI) / clip.duration)
        hips.position.x += stride * 0.023
        chest.rotation.y += stride * 0.084
        left.rotation.x += 0.17 * stride - 0.055
        right.rotation.x -= 0.17 * stride + 0.055
        left.rotation.z += 0.04
        right.rotation.z -= 0.04
        if (tail) tail.rotation.z = 0.19 * stride
      }
      neck.rotation.y = 0.13 * Math.sin(time * 0.77 + phase * 6.1)
    }
    people.push((time, camera, aerial, quality) => {
      place(time * speed, actor)
      const { x, z } = actor.position
      actor.position.y = Math.hypot(x, z) < 21 ? 0.062 : 0.039
      bounds.center.set(x, 1, z)
      const d = camera.position.distanceTo(bounds.center)
      actor.visible =
        !aerial &&
        d > (seat ? 0.8 : 0.7) &&
        d < (quality === 'low' ? 29 : 54) &&
        nearby.intersectsSphere(bounds)
      if (actor.visible) {
        animate(time)
      }
      shade(actor.visible && d < 34, quality === 'low' || d > 23, time)
    })
  }
  const walk = (route, start, lane) => (distance, actor) => route(distance + start, lane, actor)
  const stay = (x, z, yaw) => (_, actor) => {
    actor.position.set(x, 0, z)
    actor.rotation.y = yaw
  }
  const navy = { Backpack_Orange: 0x495462, Denim_Dark: 0x425679 }
  const blue = { Jacket_Denim: 0x90a8b6, Jeans_Black: 0x282632 }
  const sand = {
    Sweater_Cream: 0xe8d6bd,
    Leggings_Grey: 0x5979a1,
    Sole_Coral: 0xc7bdb3,
    Sneaker_Grey: 0xe3ded2,
  }
  person('hoodie', {}, walk(library, 0.88, 0.8), { speed: 1.21, phase: 0.08, scale: 1.025, bag: 0x2a303a })
  person('cream', sand, walk(library, 0.62, 0), { speed: 1.21, phase: 0.74, bag: 0xc3ad90 })
  person('denim', blue, walk(library, 1.33, -0.79), { speed: 1.21, phase: 0.01, bag: 0x292938 })
  person('student', navy, walk(library, 11, 0), { speed: 1.21, phase: 0.17 })
  person('cream', { Sweater_Cream: 0x8c4a3c }, walk(library, 22, 0.1), { speed: 1.21, phase: 0.2 })
  person('denim', { Jacket_Denim: 0xbbad93 }, walk(classes, 1, 0.16), { speed: 1.17, phase: 0.4 })
  person('student', { Backpack_Orange: 0x464831 }, walk(classes, 1.45, -0.84), { speed: 1.17, phase: 0.75 })
  person('hoodie', {}, walk(classes, 46, 0), { speed: 1.17 })
  person('denim', blue, walk(west, 4, 0.2), { speed: 1.08, bag: 0x744030 })
  person('student', navy, walk(west, 24, 0), { speed: 1.08 })
  person('student', { Backpack_Orange: 0x915937 }, walk(avenue, 6, 0.24), { speed: 1.34 })
  person('hoodie', {}, walk(avenue, 7, 1.13), { speed: 1.34, phase: 0.5 })
  person('cream', sand, walk(avenue, 63, -0.16), { speed: 1.34 })
  person('denim', { Jacket_Denim: 0x99846a }, stay(20.3, 4.7, 2.9), { phase: 2 })
  person('hoodie', {}, stay(20.65, 3.4, -0.22))
  for (const [angle, kind, style] of [
    [-0.24, 'denim', blue],
    [-0.026, 'cream', sand],
    [1.06, 'denim', { Jacket_Denim: 0x975947 }],
  ]) {
    person(kind, style, stay(Math.sin(angle) * 4.14, Math.cos(angle) * 4.14, angle), {
      seat: true,
      phase: angle + 1,
    })
  }
  return (time, camera, aerial, quality) => {
    nearby.setFromProjectionMatrix(
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    for (const update of people) update(time, camera, aerial, quality)
  }
}
