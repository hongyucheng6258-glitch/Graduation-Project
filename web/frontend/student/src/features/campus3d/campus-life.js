import { contactShadows } from './campus-contact.js'
import { eyelidAt, welcome, reach } from './campus-performance.js'
import { makePortrait, wearPortrait } from './campus-portraits.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { lightPalette } from './campus-rendering.js'
import { soleLift, turn } from './campus-motion.js'
import { wardrobe, facialMaterial, clothMaterial } from './campus-appearance.js'
import { buildings, offset, placeFor, groundHeight, terrace } from './campus-layout.js'
import { controlAvatar, accessory } from './campus-avatar.js'
import { studyKit } from './campus-landmarks.js'
import { createCrowdLod, passingOffset } from './campus-crowd.js'

// Each lane is a closed walking circuit, measured in metres along the curve.
function circuit(points) {
  const path = new T.CatmullRomCurve3(
    points.map(([x, z]) => new T.Vector3(x, 0, z)),
    true,
  )
  const length = path.getLength(),
    dir = new T.Vector3()
  return (distance, lane, actor) => {
    const t = T.MathUtils.euclideanModulo(distance, length) / length
    path.getTangentAt(t, dir)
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
  const pack = accessory(art, (put) => {
    const fabric = color,
      strap = 0x34353b
    function part(x, y, z, w, h, d, r, m) {
      put(new RoundedBoxGeometry(w, h, d, 1, r), m, x, y, z)
    }
    part(0, -0.032, -0.176, 0.304, 0.407, 0.168, 0.076, fabric)
    part(0, 0.178, -0.164, 0.092, 0.045, 0.024, 0.012, strap)
    for (const s of [-1, 1]) part(0.151 * s, -0.107, -0.172, 0.038, 0.154, 0.13, 0.018, fabric)
    part(0, -0.133, -0.259, 0.26, 0.146, 0.058, 0.028, fabric)
    part(0, -0.094, -0.289, 0.217, 0.009, 0.005, 0.002, strap)
    part(0, 0.031, -0.26, 0.052, 0.033, 0.006, 0.003, 0xbea277)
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
      put(new T.TubeGeometry(path, 12, 0.018, 5, false), fabric, 0, 0, 0)
    }
  })
  chest.add(pack)
  return pack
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

// Keep props and wrist goals in one chest-local frame, also during a greeting.
function carryProp(art, actor, chest, cup) {
  const item = accessory(art, (put) => {
    if (cup) {
      put(new T.CylinderGeometry(0.042, 0.031, 0.128, 18), 0xf3e4c8, 0, 0, 0)
      put(new T.CylinderGeometry(0.045, 0.045, 0.012, 18), 0x403731, 0, 0.066, 0)
      put(new T.CylinderGeometry(0.041, 0.041, 0.008, 18), 0x292226, 0, 0.075, 0)
      put(new T.CylinderGeometry(0.039, 0.035, 0.046, 18), 0xa36e44, 0, 0.001, 0)
    } else {
      for (const z of [-0.014, 0.014])
        put(new RoundedBoxGeometry(0.177, 0.237, 0.004, 1, 0.002), 0x603339, 0, 0, z)
      put(new T.BoxGeometry(0.168, 0.226, 0.026), 0xeddcb9, 0, 0, 0)
      put(new RoundedBoxGeometry(0.012, 0.237, 0.031, 1, 0.004), 0x4b3134, -0.083, 0, 0)
      for (const y of [0.056, 0.071]) put(new T.BoxGeometry(0.103, 0.004, 0.001), 0xe8bb7b, 0, y, 0.016)
    }
  })
  chest.add(item)
  const aim = reach(actor, 1),
    target = new T.Vector3(),
    fingers = new T.Vector3()
  return {
    item,
    pose(t) {
      const breath = 0.006 * Math.sin(t * 1.86)
      if (cup) {
        const raise = Math.pow(Math.max(0, Math.cos(0.65 * t + 0.5)), 6)
        item.position.set(0.207 - 0.066 * raise, 0.02 + breath + 0.087 * raise, 0.326)
        aim(
          target.copy(item.position).add(fingers.set(0.059, -0.038, -0.034)),
          fingers.set(-0.06, 0.04, 0.092),
        )
      } else {
        item.position.set(0.116, -0.007 + breath, 0.191)
        item.rotation.set(-0.22, 0.12, -0.19)
        aim(
          target.copy(item.position).add(fingers.set(0.093, -0.066, 0.039)),
          fingers.set(-0.13, 0.018, 0.014),
        )
      }
    },
  }
}

function lakesidePhoto(art, actor, chest) {
  const phone = accessory(art, (put) => {
    put(new RoundedBoxGeometry(0.165, 0.082, 0.011, 2, 0.005), 0x292838, 0, 0, 0)
    put(new T.BoxGeometry(0.148, 0.069, 0.002), 0x9ac4d6, 0, 0, -0.006)
    for (const y of [-0.012, 0.012])
      put(
        new T.CylinderGeometry(0.008, 0.008, 0.006, 10),
        0x111824,
        0.064,
        y,
        0.007,
        new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2),
      )
  })
  chest.add(phone)
  const hands = [-1, 1].map((side) => ({ side, aim: reach(actor, side) }))
  const wrist = new T.Vector3(),
    tip = new T.Vector3()
  return (time) => {
    const lift = T.MathUtils.smoothstep(Math.sin(time * 0.76 + 0.78), -0.57, 0.32)
    phone.position.set(0.018 * Math.sin(time * 1.3), 0.043 + 0.268 * lift, 0.36 + 0.054 * lift)
    phone.rotation.x = -0.58 * (1 - lift)
    for (const { side, aim } of hands) {
      wrist
        .set(side * 0.098, -0.062, -0.047)
        .applyQuaternion(phone.quaternion)
        .add(phone.position)
      aim(wrist, tip.set(-side * 0.026, 0.078, 0.066).applyQuaternion(phone.quaternion))
    }
    return 0.48 - 0.46 * lift
  }
}

function turningPage(art, book) {
  const paper = art.paint(128, 168, (ctx, w, h) => {
    ctx.fillStyle = '#f9ecd0'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#786d62'
    for (let j = 0; j < 16; j++) ctx.fillRect(14, 13 + j * 9, j % 4 === 3 ? 70 : 98, 1.65)
  })
  const surface = new T.PlaneGeometry(0.164, 0.211, 12, 1)
  surface.rotateX(-Math.PI / 2)
  surface.translate(0.082, 0, 0)
  const page = art.mesh(book, surface, art.mat(0xffffff, { map: paper, side: T.DoubleSide }), 0, 0.018, 0)
  page.castShadow = false
  page.visible = false
  const xyz = surface.attributes.position
  const start = xyz.array.slice()
  return (progress) => {
    page.visible = progress > 0 && progress < 1
    if (!page.visible) return
    const f = T.MathUtils.smootherstep(progress, 0, 1)
    for (let i = 0; i < xyz.count; i++) {
      const r = start[i * 3],
        t = r / 0.164
      const angle = Math.PI * (1 - f) - 0.21 * (1 - 2 * f) + 0.43 * (1 - t) * Math.sin(Math.PI * f)
      xyz.setX(i, r * Math.cos(angle))
      xyz.setY(i, r * Math.sin(angle) + 0.006 * Math.sin(t * Math.PI))
    }
    xyz.needsUpdate = true
    surface.computeVertexNormals()
  }
}

function readingPose(art, actor, phone, kit, legAngle) {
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
  } else if (kit) {
    kit.book(prop)
  } else {
    for (const side of [-1, 1]) {
      const tilt = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), side * 0.17)
      box(0x49534d, side * 0.09, 0, 0, 0.18, 0.008, 0.24, tilt)
      box(0xffe9c0, side * 0.09, 0.016, 0, 0.172, 0.025, 0.232, tilt)
    }
  }
  flush()
  const flip = phone ? null : turningPage(art, prop)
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
    const lower = new T.Vector3(side * (phone ? -0.069 : -0.032), phone ? 0.122 : 0.009, 0.213)
      .normalize()
      .applyAxisAngle(new T.Vector3(1, 0, 0), -0.29)
    const shoulder = new T.Quaternion().setFromUnitVectors(forearm.position.clone().normalize(), upper)
    const elbow = new T.Quaternion().setFromUnitVectors(
      hand.position.clone().normalize(),
      lower.applyQuaternion(shoulder.clone().invert()),
    )
    const palm = hand.quaternion.clone()
    const aim = side < 0 && !phone && reach(actor, side)
    const fromArm = arm.quaternion.clone(),
      fromForearm = forearm.quaternion.clone(),
      fromHand = hand.quaternion.clone()
    const finger = new T.Vector3(),
      target = new T.Vector3()
    const spine = actor.getObjectByName('Spine')
    const local = new T.Matrix4(),
      rotation = new T.Quaternion()
    return (turn, scroll, f) => {
      thigh.rotation.set(-1.415 - legAngle, 0, side * 0.084)
      shin.rotation.set(1.48 + side * 0.116 + legAngle, 0, 0)
      arm.quaternion.copy(shoulder)
      forearm.quaternion.copy(elbow)
      hand.quaternion.copy(palm)
      if (side < 0 && phone) {
        forearm.rotation.x -= 0.056 * scroll
        hand.rotation.y = 0.13 * scroll
        hand.rotation.x = -0.16 * scroll
      }
      if (aim && turn > 0) {
        fromArm.copy(arm.quaternion)
        fromForearm.copy(forearm.quaternion)
        fromHand.copy(hand.quaternion)
        hips.updateMatrix()
        spine.updateMatrix()
        chest.updateMatrix()
        prop.updateMatrix()
        local.copy(hips.matrix).multiply(spine.matrix).multiply(chest.matrix).invert().multiply(prop.matrix)
        rotation.setFromRotationMatrix(local)
        const t = T.MathUtils.smootherstep(f, 0, 1) * Math.PI
        target.set(-0.106 * Math.cos(t) - 0.101, 0.024 + 0.105 * Math.sin(t), 0.049).applyMatrix4(local)
        finger.set(0.092, 0.035 * Math.sin(t), -0.027).applyQuaternion(rotation)
        aim(target, finger)
        arm.quaternion.slerp(fromArm, 1 - turn)
        forearm.quaternion.slerp(fromForearm, 1 - turn)
        hand.quaternion.slerp(fromHand, 1 - turn)
      }
    }
  })
  return (time, detailed) => {
    const phase = T.MathUtils.euclideanModulo(time, 9.7)
    const f = detailed ? T.MathUtils.clamp((phase - 6.56) / 1.45, 0, 1) : 0
    const scroll = phone ? Math.max(0, Math.sin(time * 2.5)) ** 6 : 0
    const turn = phone ? 0 : T.MathUtils.smoothstep(f, 0, 0.29) * (1 - T.MathUtils.smoothstep(f, 0.54, 0.88))
    flip?.(f)
    prop.rotation.x = phone ? -1.06 + 0.052 * scroll : -0.32 + 0.023 * turn
    hips.position.y = 0.556
    chest.rotation.x = 0.29
    neck.rotation.x = phone ? 0.18 : 0.35
    for (const pose of joints) pose(turn, scroll, f)
  }
}

// The guide holds a folded plan printed with the same building locations as the HUD.
// Aim the upper and lower arms in chest space so both wrists stay on the paper.
function guidePose(art, actor, chest) {
  const print = art.paint(384, 288, (ctx, w, h) => {
    ctx.fillStyle = '#fff7df'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#165562'
    ctx.fillRect(0, 0, w, 64)
    ctx.fillStyle = '#fff4db'
    ctx.font = 'bold 33px sans-serif'
    ctx.fillText('梧桐校园导览', 64, 45)
    ctx.fillStyle = '#cee4bf'
    ctx.fillRect(10, 74, w - 20, h - 84)
    ctx.save()
    ctx.translate(194, 181)
    ctx.scale(2.1, 1.58)
    ctx.fillStyle = '#77b6da'
    ctx.beginPath()
    ctx.arc(-34, 34, 18, 0, Math.PI * 2)
    ctx.fill()
    for (const b of buildings) {
      ctx.lineWidth = 7
      ctx.strokeStyle = '#fff'
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(b.x, b.z)
      ctx.stroke()
      ctx.save()
      ctx.translate(b.x, b.z)
      ctx.rotate(-b.angle)
      ctx.fillStyle = b.id === 'library' ? '#e29057' : '#729097'
      ctx.fillRect(-b.width * 0.42, -7, b.width * 0.84, 14)
      ctx.restore()
    }
    ctx.fillStyle = '#fbfcf2'
    ctx.beginPath()
    ctx.arc(0, 0, 14, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    ctx.fillStyle = '#103f571f'
    ctx.fillRect(128, 0, 128, h)
  })
  const paper = art.mesh(
    chest,
    new T.PlaneGeometry(0.355, 0.266, 6, 1),
    art.mat(0xffffff, { map: print, side: T.DoubleSide }),
    0,
    -0.03,
    0.3,
  )
  const verts = paper.geometry.attributes.position
  for (let i = 0; i < verts.count; i++) verts.setZ(i, i % 7 === 2 ? 0.012 : i % 7 === 4 ? -0.012 : 0)
  paper.geometry.computeVertexNormals()
  paper.rotation.x = -0.17
  const arms = [-1, 1].map((side) => {
    const suffix = side === 1 ? '_L' : '_R'
    const arm = actor.getObjectByName('UpperArm' + suffix)
    const elbow = actor.getObjectByName('LowerArm' + suffix)
    const hand = actor.getObjectByName('Hand' + suffix)
    const shoulder = new T.Quaternion().setFromUnitVectors(
      elbow.position.clone().normalize(),
      new T.Vector3(0.049 * side, -0.25, 0.107).normalize(),
    )
    const bent = new T.Quaternion().setFromUnitVectors(
      hand.position.clone().normalize(),
      new T.Vector3(-0.045 * side, 0.047, 0.216).normalize().applyQuaternion(shoulder.clone().invert()),
    )
    const palm = new T.Quaternion().setFromUnitVectors(
      hand.position.clone().normalize(),
      new T.Vector3(-0.08 * side, 0.05, 0.013)
        .normalize()
        .applyQuaternion(shoulder.clone().invert())
        .applyQuaternion(bent.clone().invert()),
    )
    return () => {
      arm.quaternion.copy(shoulder)
      elbow.quaternion.copy(bent)
      hand.quaternion.copy(palm)
    }
  })
  return () => {
    for (const pose of arms) pose()
  }
}

const hosts = [
  {
    id: 'guide',
    placeId: 'hub',
    name: '小梧',
    role: '校园向导',
    x: 5,
    z: 10.2,
    yaw: -0.59,
    kind: 'denim',
    style: { Jacket_Denim: 0x457e78, Jeans_Black: 0x40536c },
  },
  {
    id: 'library',
    name: '书宁',
    role: '图书管理员',
    right: 3,
    kind: 'cream',
    style: { Sweater_Cream: 0x769172 },
  },
  {
    id: 'study',
    name: '明远',
    role: '学习助教',
    right: 3,
    kind: 'student',
    style: { Backpack_Orange: 0x483b37 },
  },
  {
    id: 'union',
    name: '语桐',
    role: '活动志愿者',
    right: -3,
    kind: 'denim',
    style: { Jacket_Denim: 0x94626d },
  },
  {
    id: 'life',
    name: '安然',
    role: '生活服务员',
    right: -3,
    kind: 'student',
    style: { Stripe_Navy: 0x687766, Backpack_Orange: 0x3f3934 },
  },
  {
    id: 'office',
    name: '方老师',
    role: '行政老师',
    right: 3,
    kind: 'denim',
    style: { Jacket_Denim: 0x314453 },
  },
].map((entry) => {
  if (entry.id === 'guide') return entry
  const place = placeFor(entry.id)
  return { ...entry, placeId: entry.id, yaw: place.angle, ...offset(place, entry.right, 13.5) }
})

function dress(actor, art, style, blink) {
  let rig
  actor.traverse((mesh) => {
    if (!mesh.isMesh) return
    if (mesh.skeleton) {
      if (
        rig &&
        rig.bones.length === mesh.skeleton.bones.length &&
        mesh.skeleton.bones.every((bone, i) => bone === rig.bones[i])
      )
        mesh.skeleton = rig
      else rig = art.keep(mesh.skeleton)
    }
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    const name = mesh.material.name
    const tint = style[name] ?? (name.startsWith('Hair_') ? 0x33272a : name === 'Skin_1' ? 0xd9a488 : null)
    if (name.startsWith('Face_') && blink && mesh.material.map) {
      mesh.material = facialMaterial(art, mesh.material, blink)
    } else if (name === 'Jacket_Denim' && tint != null && mesh.material.map) {
      mesh.material = clothMaterial(art, mesh.material, tint)
    } else if (tint != null) {
      mesh.material = art.keep(mesh.material.clone())
      mesh.material.color.setHex(tint)
    }
  })
}

const crowdBudget = {
  low: { close: 3, near: 9, far: 27, shadow: 0, rate: 18 },
  balanced: { close: 4.2, near: 12, far: 41, shadow: 16, rate: 30 },
  high: { close: 4.6, near: 17, far: 54, shadow: 21, rate: 60 },
  ultra: { close: 5.5, near: 22, far: 68, shadow: 28, rate: 60 },
}

export function campusLife(parent, art, models, hasTerrace, ground) {
  const upgrades = new Map()
  function queuePortrait(kind, mesh, keepMid = true) {
    if (!mesh?.upgrade) return
    if (!upgrades.has(kind)) upgrades.set(kind, [])
    upgrades.get(kind).push({ mesh, keepMid })
  }
  const people = [],
    lanes = [],
    npcs = []
  const crowdLod = createCrowdLod(art)
  const kit = studyKit(models.kit, art)
  const fit = wardrobe(models.style)
  const lighting = { sun: lightPalette('day').position }
  const wardrobeIndex = { student: 0, denim: 0, cream: 0 }
  const hostLooks = { guide: 0, library: 0, study: 0, union: 1, life: 2, office: 3 }
  const hostTones = { guide: 0, library: 1, study: 2, union: 3, life: 4, office: 1 }
  const { attach: makeShadow, flush: flushShadows } = contactShadows(parent, art, lighting)
  const player = { x: 0, z: 0 }
  let talkingTo = null
  const nearby = new T.Frustum(),
    projection = new T.Matrix4(),
    bounds = new T.Sphere(new T.Vector3(), 1.12)
  function person(
    kind,
    style,
    place,
    {
      speed = 0,
      phase = 0,
      scale = 1,
      bag,
      seat = false,
      host,
      wear,
      patio = false,
      jog = false,
      deck = false,
      cameraPhone = false,
      companion = 0,
      carry,
    } = {},
  ) {
    if (kind === 'hoodie' && models.student && (models.studentDetail || models.studentMid)) {
      kind = 'student'
      style = {
        ...style,
        Stripe_Navy: bag ? 0xebe4d8 : 0x95938b,
        Denim_Dark: 0x353943,
        Backpack_Orange: bag || 0x3d3834,
      }
      bag = null
    }
    const source = models[kind]
    if (!source) return
    const actor = clone(source.scene)
    const clip = source.animations.find(
      (c) => c.name.toLowerCase() === (jog ? 'run' : speed ? 'walk' : 'idle'),
    )
    const mixer = new T.AnimationMixer(actor)
    if (!clip) return
    mixer.clipAction(clip).play()
    const ordinal = host || kind === 'hoodie' ? 0 : wardrobeIndex[kind]++
    const look = host ? hostLooks[host.id] : (ordinal + [2, 1, 3, 0][Math.floor(ordinal / 4) % 4]) % 4
    const tone = host ? hostTones[host.id] : (ordinal * 5 + people.length + look) % 6
    if (!seat && !host) scale *= [1, 0.967, 1.027, 0.987][look]
    const width = host ? 1.035 : [1.012, 0.983, 1.043, 1.09][look] + 0.016 * Math.cos(people.length * 3.83)
    actor.scale.set(scale * width, scale, scale * 1.035)
    const blink = { value: 0 }
    if (models[kind + 'Detail'] || models[kind + 'Mid']) {
      if (kind === 'student')
        style = { Stripe_Navy: [0xe6decf, 0x40566b, 0xa9ac9d, 0xe5e1d8][people.length % 4], ...style }
      if (kind === 'cream') style = { Sweater_Cream: 0xeee2cc, Leggings_Grey: 0x526479, ...style }
    }
    dress(actor, art, style, blink)
    const portrait = makePortrait(
      art,
      models[kind + 'Detail'],
      actor,
      kind,
      style,
      blink,
      tone,
      models[kind + 'Mid'],
      look,
    )
    const chest = actor.getObjectByName('Chest') || actor.getObjectByName('chest')
    const pack = bag && chest && (kit ? kit.backpack(chest, bag) : backpack(art, chest, bag))
    if (host && host.id !== 'guide' && chest) {
      const badge = accessory(art, (put, tube) => {
        for (const side of [-1, 1]) {
          const loop = [
            [side * 0.069, 0.239, 0.029],
            [side * 0.084, 0.205, 0.082],
            [side * 0.065, 0.134, 0.138],
            [side * 0.015, 0.009, 0.16],
          ]
          for (let j = 1; j < loop.length; j++) tube(loop[j - 1], loop[j], 0.0052, 0x225563)
        }
        put(new T.BoxGeometry(0.085, 0.097, 0.009), 0xf2e8d6, 0, -0.039, 0.157)
        put(new T.BoxGeometry(0.086, 0.018, 0.012), 0x277977, 0, -0.005, 0.158)
        put(new T.BoxGeometry(0.022, 0.029, 0.003), 0x719492, -0.021, -0.042, 0.163)
        for (let i = 0; i < 3; i++)
          put(new T.BoxGeometry(0.031, 0.002, 0.003), 0x6c7771, 0.015, -0.029 - 0.011 * i, 0.163)
      })
      chest.add(badge)
    }
    parent.add(actor)
    const shade = makeShadow(actor)
    const hips = actor.getObjectByName('Hips')
    const head = actor.getObjectByName('Head')
    const left = actor.getObjectByName('UpperArm_L'),
      right = actor.getObjectByName('UpperArm_R')
    const neck = actor.getObjectByName('Neck')
    const photo = cameraPhone && chest && lakesidePhoto(art, actor, chest)
    const tail = kind === 'cream' && !portrait && bag && ponytail(art, head)
    const guide = host?.id === 'guide' && left && guidePose(art, actor, chest)
    const frames =
      (guide ||
        host?.id === 'office' ||
        (!host && !jog && ordinal % 7 === 3) ||
        (seat && kind === 'denim')) &&
      head &&
      kit?.frames(head)
    const extra = fit(head, portrait ? (wear === 'Wave' ? null : wear) : wear || (guide ? 'Wave' : null))
    const prop = left && (carry || host?.id === 'library') && carryProp(art, actor, chest, carry === 'cup')
    queuePortrait(kind, portrait)
    const lod = crowdLod(actor, [pack, tail, frames, extra, prop?.item], portrait)
    let lift = 0
    const cadence = speed
      ? (speed * clip.duration) / ((jog ? 2.96 : kind === 'hoodie' ? 1.45 : 1.72) * scale)
      : 0.79
    const greet = host && welcome(actor, portrait, guide)
    const mood = { smile: 0, nod: 0, blink: 0, sway: 0, grip: 0 }
    const kneeOffset = (kind === 'cream' ? 0.012 : 0.045) + (patio ? 0.044 : 0)
    const sit = seat && readingPose(art, actor, patio || kind === 'cream', kit, kneeOffset)
    // Save the unmodified clip pose. Three skips writing identical keyframes, so
    // adding offsets directly each redraw would compound them when motion is paused.
    const offsets = hips
      ? [
          hips,
          chest,
          left,
          right,
          neck,
          actor.getObjectByName('LowerArm_R'),
          actor.getObjectByName('Hand_R'),
        ].map((bone) => ({
          bone,
          rotation: bone.quaternion.clone(),
          position: bone.position.clone(),
        }))
      : []
    let lastTime,
      lookYaw,
      lastTurn,
      idlePitch = 0,
      idleYaw = 0
    function animate(time) {
      if (time === lastTime) return
      lastTime = time
      for (const { bone, rotation, position } of offsets) {
        bone.quaternion.copy(rotation)
        bone.position.copy(position)
      }
      const t = T.MathUtils.euclideanModulo(phase + time * cadence, clip.duration)
      mixer.setTime(t)
      if (speed) lift = soleLift(t / clip.duration, kind === 'hoodie', jog) * scale
      for (const { bone, rotation, position } of offsets) {
        rotation.copy(bone.quaternion)
        position.copy(bone.position)
      }
      if (!hips) return
      blink.value = eyelidAt(time, phase)
      if (!speed && !seat) {
        chest.rotation.x += 0.013 * Math.sin(1.94 * time + phase * 4)
        chest.rotation.z += 0.023 * Math.sin(0.79 * time + phase * 6)
        hips.position.x += 0.015 * Math.sin(0.79 * time + phase * 6)
      }
      if (seat) {
        sit(time + phase * 1.7, detailed)
        const glance = (0.5 + 0.5 * Math.cos(time * 0.68 + phase * 6.5)) ** 12
        neck.rotation.x -= 0.245 * glance
        neck.rotation.z = 0.035 * Math.sin(time * 1.71 + phase * 7)
        chest.rotation.x += 0.017 * Math.sin(time * 1.96 + phase)
        if (patio) hips.position.y -= 0.018
      }
      if (photo) neck.rotation.x = photo(time)
      if (guide) {
        guide()
        neck.rotation.x = 0.035 + 0.025 * Math.sin(time * 1.8)
        neck.rotation.z = 0.065 * Math.sin(time * 0.9 + 0.7)
      }
      if (speed && !jog) {
        const stride = Math.sin((t * 2 * Math.PI) / clip.duration)
        hips.position.x += stride * 0.019
        chest.rotation.z -= stride * 0.021
        chest.rotation.y += stride * 0.084
        left.rotation.x += 0.17 * stride - 0.055
        right.rotation.x -= 0.17 * stride + 0.055
        left.rotation.z += 0.04
        right.rotation.z -= 0.04
        if (pack) {
          pack.rotation.z = 0.028 * stride
          pack.position.y = 0.009 * stride * stride
        }
        if (tail) tail.rotation.z = 0.19 * stride
      }
      const attention = photo
        ? -0.035
        : guide
          ? -0.04
          : jog
            ? 0.022
            : speed
              ? 0.145 * Math.sin(0.58 * time + phase * 9)
              : 0
      idleYaw = attention + (seat || jog || photo ? 0.044 : 0.108) * Math.sin(time * 0.77 + phase * 6.1)
      if (companion) {
        const turnToFriend = T.MathUtils.smoothstep(Math.sin(0.91 * time + phase), 0.34, 0.88)
        idleYaw += companion * 0.49 * turnToFriend
        neck.rotation.x += 0.045 * turnToFriend * Math.sin(time * 3.24)
        chest.rotation.y += 0.075 * companion * turnToFriend
      }
      if (prop) prop.pose(time + phase)
      neck.rotation.y = idleYaw
      idlePitch = neck.rotation.x
      mood.blink = blink.value
      mood.grip = prop ? 0.52 : jog ? 0.81 : photo ? 0.59 : seat ? 0.29 : guide ? 0.16 : 0.37
      mood.sway = 0.26 + (0.13 + 0.018 * speed) * Math.sin(time * (jog ? 6.2 : 3.6) + phase)
      mood.nod = 0
      mood.smile = host ? 0.47 : seat ? 0.11 : 0.21 + 0.14 * Math.sin(time * 0.79 + phase)
      if (greet) {
        const dx = player.x - host.x,
          dz = player.z - host.z
        const within = dx * dx + dz * dz < 12.25 && dx * Math.sin(host.yaw) + dz * Math.cos(host.yaw) > 0.2
        greet(time, within, mood)
      }
      if (extra && wear === 'Wave') extra.rotation.z = 0.045 * Math.sin(5.1 * time + phase)
    }
    let detailed = false,
      close = false
    place(0, actor)
    lanes.push({ actor, place, speed, deck, index: lanes.length, shift: 0 })
    people.push((time, camera, budget) => {
      const { x, z } = actor.position
      const active = host && host.id === talkingTo
      if (host) {
        const target = active ? Math.atan2(player.x - x, player.z - z) : host.yaw
        const dt = lastTurn === undefined ? 1 : time - lastTurn
        lastTurn = time
        if (lookYaw === undefined || dt <= 0 || dt > 0.25) lookYaw = target
        else lookYaw = turn(lookYaw, target, 1 - Math.exp(-10 * dt))
        actor.rotation.y = lookYaw
      }
      actor.position.y = deck
        ? 0.137
        : jog
          ? 0.043
          : patio
            ? 0.085
            : (x * x + z * z < 441 ? 0.058 : 0.034) + groundHeight(x, z)
      bounds.center.set(x, 1, z)
      const d = camera.position.distanceTo(bounds.center)
      actor.visible = d > (seat ? 0.8 : 0.7) && d < budget.far && nearby.intersectsSphere(bounds)
      if (!actor.visible) {
        actor.matrixWorldAutoUpdate = false
        shade(false)
        return
      }
      // A head narrower than about 12 pixels does not need the portrait mesh.
      const near = budget.near * (portrait && !pack && !frames && !extra ? 0.8 : 1)
      detailed = Boolean(active) || d < near * (seat ? 0.86 : 1) + (detailed ? 1.1 : 0)
      close = Boolean(active) || d < (budget.close || 0) + (close ? 0.55 : 0)
      lod(detailed, close)
      const rate = detailed ? budget.rate : d < 23 ? 16 : 9
      const tick = Math.floor(time * rate) / rate
      animate(tick)
      let smile = mood.smile,
        gazeX = 0.49 * Math.sin(phase * 7 + tick * 1.7),
        gazeY = seat ? -1.78 : -0.12
      // Let nearby hosts acknowledge the visitor without rotating their whole bodies.
      if (host && neck && hips) {
        const bearing = Math.atan2(player.x - x, player.z - z)
        const delta = turn(actor.rotation.y, bearing, 1) - actor.rotation.y
        const weight =
          (1 - T.MathUtils.smoothstep(d, 1.5, 5.2)) *
          (1 - T.MathUtils.smoothstep(Math.abs(delta), 0.85, 1.62))
        gazeX += weight * delta * 2.7
        gazeY += weight * (kind === 'student' ? 0.04 : 0.81)
        smile = Math.max(smile, weight * 0.82)
        neck.rotation.x =
          idlePitch +
          mood.nod +
          (active ? 0.044 * Math.sin(tick * 3.4) : 0) -
          weight * (kind === 'student' ? 0.015 : 0.07)
        if (companion) {
          const turnToFriend = T.MathUtils.smoothstep(Math.sin(0.91 * time + phase), 0.34, 0.88)
          idleYaw += companion * 0.49 * turnToFriend
          neck.rotation.x += 0.045 * turnToFriend * Math.sin(time * 3.24)
          chest.rotation.y += 0.075 * companion * turnToFriend
        }
        if (prop) prop.pose(time + phase)
        neck.rotation.y = idleYaw * (1 - weight) + delta * weight * 0.68
      }
      if (detailed && portrait?.expression)
        portrait.expression(mood.blink, smile, mood.sway, mood.grip, gazeX, gazeY)
      const surface = actor.position.y
      actor.position.y += lift
      // Detailed contact shadows have already evaluated this skeleton.
      actor.matrixWorldAutoUpdate = !shade(d < 30, d >= budget.shadow, surface)
    })
    return actor
  }
  const walk = (route, start, lane) => (distance, actor) => route(distance + start, lane, actor)
  const stay = (x, z, yaw) => (_, actor) => {
    actor.position.set(x, 0, z)
    actor.rotation.y = yaw
  }
  const navy = { Backpack_Orange: 0x495462, Denim_Dark: 0x425679 }
  const blue = { Jacket_Denim: 0x526681, Jeans_Black: 0x282632 }
  const sand = {
    Sweater_Cream: 0xe8d6bd,
    Leggings_Grey: 0x5979a1,
    Sole_Coral: 0xc7bdb3,
    Sneaker_Grey: 0xe3ded2,
  }
  person('hoodie', {}, walk(library, 0.88, 0.8), {
    speed: 1.21,
    phase: 0.08,
    companion: 1,
    scale: 1.025,
    bag: 0x2a303a,
  })
  person('cream', sand, walk(library, 0.62, 0), {
    speed: 1.21,
    phase: 0.74,
    companion: -1,
    bag: 0xc3ad90,
    wear: 'Scarf',
  })
  person('denim', blue, walk(library, 1.33, -0.79), { speed: 1.21, phase: 0.01, bag: 0x292938, wear: 'Wave' })
  person('student', navy, walk(library, 11, 0), { speed: 1.21, phase: 0.17, wear: 'Cans' })
  person('cream', { Sweater_Cream: 0x8c4a3c }, walk(library, 22, 0.1), { speed: 1.21, phase: 0.2 })
  person('denim', { Jacket_Denim: 0xbbad93 }, walk(classes, 1, 0.16), {
    speed: 1.17,
    phase: 0.4,
    carry: 'books',
  })
  person('student', { Backpack_Orange: 0x464831 }, walk(classes, 1.45, -0.84), {
    speed: 1.17,
    phase: 0.75,
    wear: 'Cap',
  })
  person('hoodie', {}, walk(classes, 46, 0), { speed: 1.17 })
  person('denim', blue, walk(west, 4, 0.2), { speed: 1.08, bag: 0x744030 })
  person('student', navy, walk(west, 24, 0), { speed: 1.08 })
  person('student', { Backpack_Orange: 0x915937 }, walk(avenue, 6, 0.24), { speed: 1.34 })
  person('hoodie', {}, walk(avenue, 7, 1.13), { speed: 1.34, phase: 0.5 })
  person('cream', sand, walk(avenue, 63, -0.16), { speed: 1.34 })
  person('denim', { Jacket_Denim: 0x917463 }, walk(avenue, 18.5, 1.53), {
    speed: 1.19,
    phase: 0.4,
    wear: 'Wave',
  })
  person('student', navy, walk(avenue, 18.03, 0.72), { speed: 1.19, phase: 0.75, wear: 'Cans' })
  person('cream', { Sweater_Cream: 0xb37350 }, walk(avenue, 51.85, -0.3), { speed: 1.32, phase: 0.36 })
  person('denim', { Jacket_Denim: 0x526778 }, walk(avenue, 54.68, 1.23), {
    speed: 1.17,
    phase: 0.18,
    bag: 0x7b5847,
  })
  person('denim', { Jacket_Denim: 0x99846a }, stay(20.3, 4.7, 2.9), {
    phase: 2,
    carry: 'cup',
    companion: 0.57,
  })
  person('hoodie', {}, stay(20.65, 3.4, -0.22))
  for (const [angle, kind, style] of [
    [-0.24, 'denim', blue],
    [-0.026, 'cream', sand],
    [1.06, 'denim', { Jacket_Denim: 0x975947 }],
  ]) {
    person(kind, style, stay(Math.sin(angle) * 4.14, Math.cos(angle) * 4.14, angle), {
      seat: true,
      phase: angle + 1,
      wear: angle > 0 ? 'Wave' : kind === 'cream' ? 'Scarf' : 'Cans',
    })
  }
  // The armchairs share the Blender table pivots. Keep the outer chair at each table free.
  if (hasTerrace) {
    for (const [i, table] of terrace.entries()) {
      const spot = table.chairs[1]
      person(
        i ? 'cream' : 'denim',
        i ? sand : { Jacket_Denim: 0x54736b },
        stay(spot.x, spot.z, Math.PI - spot.yaw),
        { seat: true, patio: true, phase: i * 0.53 + 0.27, wear: i ? 'Scarf' : 'Wave' },
      )
    }
  }
  // The small group by the library converses without blocking the approach.
  person('student', { Stripe_Navy: 0xc5b592, Denim_Dark: 0x424039 }, stay(19.61, 3.53, 0.91), {
    phase: 1.8,
    companion: 0.64,
  })
  const steps = circuit([
    [16.7, 1.2],
    [18.6, 1.7],
    [23.91, 0.7],
    [25.15, 0.32],
    [23.91, -0.6],
    [19.7, -0.2],
  ])
  person('student', { Backpack_Orange: 0x6b4230, Denim_Dark: 0x273447 }, walk(steps, 6.19, 0.08), {
    speed: 0.85,
    phase: 0.69,
    wear: 'Cap',
  })
  const north = circuit([
    [-3, -25],
    [-2, -33],
    [-1.6, -41],
    [0.7, -42],
    [2, -32],
    [3, -26],
    [1, -20],
    [-1, -20],
  ])
  person('denim', { Jacket_Denim: 0x7c5841 }, walk(north, 14.1, 0.36), {
    speed: 1.09,
    phase: 0.43,
    wear: 'Wave',
    bag: 0x654129,
  })
  person('student', navy, walk(north, 5.7, -0.2), { speed: 1.25, phase: 0.82, wear: 'Cap' })
  // Follow the painted inner and outer lanes, including the two straights.
  const oval = (x, z, r, stretch) =>
    circuit(
      Array.from({ length: 32 }, (_, i) => {
        const a = (i * Math.PI) / 16
        return [x + Math.sin(a) * r, z + Math.cos(a) * (r + stretch)]
      }),
    )
  const track = oval(-58, -54, 19, 3)
  person('cream', { Sweater_Cream: 0x398182, Leggings_Grey: 0x243246 }, walk(track, 0, 0), {
    speed: 2.65,
    jog: true,
    phase: 0.13,
  })
  person('denim', { Jacket_Denim: 0xb66c51 }, walk(track, 2.45, 1.22), {
    speed: 2.78,
    jog: true,
    phase: 0.47,
  })
  person('cream', sand, walk(track, 38, -1.3), { speed: 2.53, jog: true, phase: 0.27, scale: 0.97 })
  const deck = oval(-34, 34, 17.92, 0)
  person('student', navy, walk(deck, 39, 0.42), { speed: 1.04, phase: 0.8, companion: 1, deck: true })
  person('denim', { Jacket_Denim: 0x9d6846 }, walk(deck, 39.16, -0.42), {
    speed: 1.04,
    phase: 0.3,
    companion: -1,
    deck: true,
    bag: 0xb3a18b,
  })
  person('cream', sand, stay(-32.1, 51.13, Math.PI + 0.17), {
    phase: 0.37,
    deck: true,
    cameraPhone: true,
    wear: 'Scarf',
  })
  for (const host of hosts) {
    const { x, z, id, name, role, placeId, style, yaw } = host
    const kind = models[host.kind]
      ? host.kind
      : ['denim', 'cream', 'student', 'hoodie'].find((k) => models[k])
    let object = person(kind, style, stay(x, z, yaw), { host, phase: 1.1 + npcs.length * 0.45 })
    if (!object) {
      // The guide is still usable if a local model fails to decode.
      object = new T.Group()
      object.position.set(x, 0, z)
      const { box, flush } = art.batch(object)
      box(0x344e53, 0, 0.72, 0, 0.12, 1.45, 0.12)
      box(art.label(role), 0, 1.5, 0, 1.26, 0.38, 0.08)
      flush()
      parent.add(object)
      people.push((_, camera) => {
        object.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z)
        object.visible = true
      })
    }
    npcs.push({
      id,
      name,
      role,
      placeId,
      kind: id,
      x,
      z,
      eyes:
        (kind === 'student' ? 1.63 : kind === 'cream' ? 1.53 : 1.565) +
        (id === 'guide' ? 0.058 : 0.034) +
        groundHeight(x, z),
    })
  }
  const source = models.student || models.denim || models.cream || models.hoodie
  let avatar
  if (source) {
    const actor = clone(source.scene)
    dress(actor, art, { Backpack_Orange: 0x6c3828, Denim_Dark: 0x31435d })
    const kind = ['student', 'denim', 'cream'].find((id) => models[id] === source)
    const portrait =
      kind &&
      makePortrait(art, models[kind + 'Detail'] || models[kind + 'Mid'], actor, kind, {
        Backpack_Orange: 0x6c3828,
        Denim_Dark: 0x31435d,
      })
    if (portrait) wearPortrait(actor, portrait)
    queuePortrait(kind, portrait, false)
    fit(actor.getObjectByName('Head'), 'Cap')
    avatar = controlAvatar(parent, art, actor, source, makeShadow, portrait)
  }
  let lastWalk
  function advance(time, camera, aerial) {
    // Sample all routes before applying offsets so results don't depend on update order.
    for (const lane of lanes) {
      const { actor, place, speed } = lane
      place(time * speed, actor)
      lane.x = actor.position.x
      lane.z = actor.position.z
      lane.dx = Math.sin(actor.rotation.y)
      lane.dz = Math.cos(actor.rotation.y)
    }
    const dt = lastWalk == null ? 0 : T.MathUtils.clamp(time - lastWalk, 0, 0.12)
    lastWalk = time
    if (aerial) return
    const response = 1 - Math.exp(-7 * dt)
    for (const lane of lanes) {
      if (!lane.speed) continue
      const { x, z, dx, dz, actor } = lane
      if ((x - camera.position.x) ** 2 + (z - camera.position.z) ** 2 > 900) {
        lane.shift = 0
        continue
      }
      if (response > 0) {
        let target = passingOffset(lane, player)
        for (const other of lanes) if (other !== lane) target += passingOffset(lane, other)
        lane.shift += (T.MathUtils.clamp(target, -0.74, 0.74) - lane.shift) * response
      }
      if (Math.abs(lane.shift) < 0.001) continue
      const nx = x + lane.shift * dz,
        nz = z - lane.shift * dx
      if (lane.deck && Math.hypot(nx + 34, nz - 34) > 18.91) continue
      if (ground && !ground.walkable(nx, nz)) continue
      actor.position.set(nx, 0, nz)
    }
  }
  const update = (time, camera, aerial, quality = 'balanced', promenade = false) => {
    nearby.setFromProjectionMatrix(
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const budget = crowdBudget[quality] ?? crowdBudget.balanced
    const distant = promenade ? { far: 96, near: 0, rate: 12, shadow: 0 } : { far: 0 }
    advance(time, camera, aerial)
    for (const animate of people) animate(time, camera, aerial ? distant : budget)
    flushShadows()
  }
  update.player = (state, time) => {
    player.x = state.x
    player.z = state.z
    avatar?.(state, time)
  }
  update.upgrade = (kind, model) => {
    for (const { mesh, keepMid } of upgrades.get(kind) || []) mesh.upgrade?.(model, keepMid)
    upgrades.delete(kind)
  }
  update.npcs = npcs
  update.talk = (id) => {
    talkingTo = id
  }
  update.setTimeOfDay = (mode) => {
    lighting.sun = lightPalette(mode).position
    lighting.night = mode === 'night'
  }
  return update
}
