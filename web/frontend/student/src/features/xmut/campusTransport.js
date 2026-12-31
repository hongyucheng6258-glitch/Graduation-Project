import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { makeLimb } from './walkerPose.js'

// Merge fixed parts by material. Only the wheels and rider need animation.
function assembly() {
  const parts = []
  function add(geometry, tint, x = 0, y = 0, z = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    const colour = new T.Color(tint)
    const array = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < array.length; i += 3) colour.toArray(array, i)
    g.setAttribute('color', new T.BufferAttribute(array, 3))
    parts.push(g.translate(x, y, z))
  }
  function box(x, y, z, w, h, d, tint, r = 0) {
    add(r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), tint, x, y, z)
  }
  return { add, box, mesh: (mat) => new T.Mesh(mergeGeometries(parts), mat) }
}

const tyre = 0x202329,
  rim = 0xadb7bc,
  teal = 0x108579
const paint = () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.53, metalness: 0.18 })

export function shuttle() {
  const root = new T.Group()
  const { box, mesh } = assembly(),
    mat = paint()
  const white = 0xf1f3e7,
    glass = 0x244658
  box(0, 0.72, 0, 1.82, 0.91, 4.45, white, 0.17)
  box(0, 1.6, -0.07, 1.78, 1.03, 4.17, glass, 0.12)
  box(0, 2.1, -0.07, 1.84, 0.19, 4.29, white, 0.09)
  box(0, 2.23, -0.54, 1.28, 0.15, 1.42, 0xc9d2d6, 0.06)
  box(0, 0.56, 0, 1.84, 0.24, 4.48, teal, 0.071)
  box(0, 0.39, 0, 1.8, 0.12, 4.43, tyre, 0.05)
  box(0, 0.72, 2.225, 0.47, 0.15, 0.026, 0x559772)
  box(0, 1.15, 2.061, 1.58, 0.083, 0.05, tyre)
  const lamps = assembly()
  const wheels = assembly()
  for (const side of [-1, 1]) {
    for (const z of [-2, -1.07, 0.02, 0.97, 1.92]) box(0.88 * side, 1.59, z, 0.05, 0.99, 0.072, tyre)
    box(0.92 * side, 0.86, 0, 0.014, 0.042, 4.11, teal)
    box(0.975 * side, 1.55, 1.84, 0.23, 0.14, 0.087, tyre, 0.034)
    box(0.72 * side, 0.84, -2.22, 0.19, 0.29, 0.042, 0xc63525, 0.022)
    lamps.box(0.65 * side, 0.86, 2.22, 0.32, 0.13, 0.048, 0xffebbc, 0.023)
    wheels.add(new T.CylinderGeometry(0.318, 0.318, 0.19, 22).rotateZ(Math.PI / 2), tyre, side * 0.846)
    wheels.add(new T.CylinderGeometry(0.204, 0.204, 0.2, 20).rotateZ(Math.PI / 2), rim, side * 0.846)
    for (let i = 0; i < 6; i++)
      wheels.add(
        new T.BoxGeometry(0.035, 0.068, 0.04).rotateX((i * Math.PI) / 3),
        tyre,
        side * 0.935,
        0.13 * Math.cos((i * Math.PI) / 3),
        0.13 * Math.sin((i * Math.PI) / 3),
      )
  }
  const front = wheels.mesh(mat),
    rear = front.clone()
  front.position.set(0, 0.32, 1.37)
  rear.position.set(0, 0.32, -1.37)
  const headlamps = new T.MeshStandardMaterial({ vertexColors: true, emissive: 0xffdda8 })
  const shade = new T.Mesh(
    new T.PlaneGeometry(2, 4.55).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x141818, transparent: true, opacity: 0.4, depthWrite: false }),
  )
  shade.position.y = 0.017
  root.add(mesh(mat), front, rear, lamps.mesh(headlamps), shade)
  return {
    root,
    move(distance, night) {
      front.rotation.x = rear.rotation.x = distance / 0.318
      headlamps.emissiveIntensity = 0.18 + night * 3
    },
  }
}

export function bicycle(root, joints) {
  const mat = paint()
  const wheel = assembly()
  wheel.add(new T.TorusGeometry(0.31, 0.025, 7, 36).rotateY(Math.PI / 2), tyre)
  wheel.add(new T.TorusGeometry(0.285, 0.012, 6, 36).rotateY(Math.PI / 2), rim)
  for (let i = 0; i < 10; i++)
    wheel.add(new T.BoxGeometry(0.006, 0.575, 0.006).rotateX((i * Math.PI) / 10), rim)
  const front = wheel.mesh(mat),
    rear = front.clone()
  front.position.set(0, 0.335, 0.62)
  rear.position.set(0, 0.335, -0.42)
  const frame = assembly()
  function tube(y, z, h, d, r, tint) {
    const len = Math.hypot(h - y, d - z)
    frame.add(
      new T.CylinderGeometry(r, r, len, 8).rotateX(Math.atan2(d - z, h - y)),
      tint,
      0,
      (h + y) * 0.5,
      (d + z) * 0.5,
    )
  }
  tube(0.335, -0.42, 0.76, 0.025, 0.017, teal)
  tube(0.335, -0.42, 0.32, 0.135, 0.02, teal)
  tube(0.32, 0.135, 0.89, 0, 0.024, rim)
  tube(0.32, 0.135, 0.74, 0.51, 0.032, teal)
  tube(0.76, 0.025, 0.79, 0.5, 0.021, teal)
  tube(0.335, 0.62, 1.055, 0.44, 0.024, tyre)
  frame.box(0, 0.881, 0, 0.165, 0.068, 0.251, tyre, 0.03)
  frame.box(0, 1.052, 0.435, 0.55, 0.036, 0.036, tyre)
  root.add(frame.mesh(mat), front, rear)
  const limbs = ['_L', '_R'].map((s) => ({
    leg: makeLimb(joints['UpperLeg' + s], joints['LowerLeg' + s], joints['Foot' + s]),
    arm: makeLimb(joints['UpperArm' + s], joints['LowerArm' + s], joints['Hand' + s]),
  }))
  const target = new T.Vector3(),
    pole = new T.Vector3()
  joints.Hips.position.y = 0.996
  joints.Spine.rotation.x = 0.36
  joints.Head.rotation.x = -0.32
  return (distance) => {
    front.rotation.x = rear.rotation.x = distance / 0.335
    const angle = distance * 1.26
    root.updateMatrixWorld(true)
    for (const [i, { leg, arm }] of limbs.entries()) {
      const s = i ? -1 : 1
      root.localToWorld(
        target.set(s * 0.126, 0.403 + s * 0.154 * Math.cos(angle), 0.084 + s * 0.154 * Math.sin(angle)),
      )
      leg.solve(target, pole.set(0.09 * s, 0, 1).applyQuaternion(root.quaternion), root.quaternion)
      root.localToWorld(target.set(s * 0.236, 1.082, 0.428))
      arm.solve(target, pole.set(0.58 * s, -0.65, -1).applyQuaternion(root.quaternion), root.quaternion, 0.54)
    }
  }
}
