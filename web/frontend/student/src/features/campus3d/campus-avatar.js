import { poseTransition, eyelidAt } from './campus-performance.js'
import { soleLift } from './campus-motion.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Bake fixed accessory assemblies into a single vertex-coloured draw.
export function accessory(art, build) {
  const parts = []
  function put(shape, color, x, y, z, rotation) {
    const geo = shape.index ? shape.toNonIndexed() : shape
    if (rotation) geo.applyQuaternion(rotation)
    geo.translate(x, y, z)
    const tint = new T.Color(color)
    const colors = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(geo)
  }
  function tube(a, b, r, color) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b)
    const center = start.clone().lerp(end, 0.5)
    const rotation = new T.Quaternion().setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      end.clone().sub(start).normalize(),
    )
    put(new T.CylinderGeometry(r, r, start.distanceTo(end), 7), color, center.x, center.y, center.z, rotation)
  }
  build(put, tube)
  return new T.Mesh(
    art.keep(mergeGeometries(parts)),
    art.mat(0xffffff, { vertexColors: true, roughness: 0.66 }),
  )
}

function bicycle(art) {
  const root = new T.Group()
  const frame = 0x23675f,
    metal = 0x989894,
    dark = 0x2a3034
  const wheel = accessory(art, (put, tube) => {
    const turn = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2)
    put(new T.TorusGeometry(0.314, 0.023, 6, 32), dark, 0, 0, 0, turn)
    put(new T.TorusGeometry(0.29, 0.011, 5, 30), metal, 0, 0, 0, turn)
    for (let i = 0; i < 9; i++) {
      const y = Math.cos((i * Math.PI) / 9) * 0.29,
        z = Math.sin((i * Math.PI) / 9) * 0.29
      tube([0, -y, -z], [0, y, z], 0.0027, metal)
    }
    tube([-0.075, 0, 0], [0.075, 0, 0], 0.021, metal)
  })
  const rear = wheel.clone()
  wheel.position.set(0, 0.337, 0.535)
  rear.position.set(0, 0.337, -0.535)
  const body = accessory(art, (put, tube) => {
    const sprocket = [0, 0.292, 0.035],
      saddle = [0, 0.756, -0.13],
      forks = [0, 0.718, 0.377]
    tube(sprocket, saddle, 0.022, frame)
    tube(saddle, [0, 0.879, -0.164], 0.016, metal)
    tube(sprocket, forks, 0.028, frame)
    tube(saddle, forks, 0.019, frame)
    tube(forks, [0, 0.983, 0.351], 0.018, metal)
    tube([0, 0.983, 0.351], [0, 1.037, 0.446], 0.016, metal)
    tube([-0.245, 1.037, 0.446], [0.245, 1.037, 0.446], 0.013, metal)
    for (const side of [-1, 1]) {
      const back = [side * 0.053, 0.337, -0.535]
      tube(saddle, back, 0.013, frame)
      tube(sprocket, back, 0.015, frame)
      tube(forks, [side * 0.055, 0.337, 0.535], 0.017, frame)
      tube([side * 0.162, 1.037, 0.446], [side * 0.27, 1.037, 0.446], 0.021, dark)
      tube([side * 0.047, 0.66, -0.29], [side * 0.057, 0.66, -0.72], 0.009, metal)
      tube(back, [side * 0.057, 0.66, -0.65], 0.008, metal)
    }
    tube([-0.082, 0.292, 0.035], [0.082, 0.292, 0.035], 0.086, dark)
    tube([0.063, 0.357, 0.035], [0.063, 0.357, -0.534], 0.007, dark)
    tube([0.063, 0.218, 0.035], [0.063, 0.312, -0.534], 0.007, dark)
    put(new RoundedBoxGeometry(0.175, 0.057, 0.239, 2, 0.026), 0x56392c, 0, 0.887, -0.17)
    put(new T.BoxGeometry(0.11, 0.038, 0.032), 0xe64432, 0, 0.65, -0.73)
    put(new T.SphereGeometry(0.038, 8, 6), 0xffde92, 0, 0.84, 0.41)
  })
  const cranks = accessory(art, (_, tube) => {
    for (const side of [-1, 1]) {
      tube([side * 0.077, 0, 0], [side * 0.077, -side * 0.14, 0], 0.013, metal)
      tube([side * 0.077, -side * 0.14, 0], [side * 0.146, -side * 0.14, 0], 0.017, dark)
    }
  })
  cranks.position.set(0, 0.292, 0.035)
  root.add(body, wheel, rear, cranks)
  return {
    root,
    spin(distance) {
      wheel.rotation.x = rear.rotation.x = distance / 0.337
      cranks.rotation.x = distance * 1.25
      return cranks.rotation.x
    },
  }
}

function riderPose(actor) {
  const hips = actor.getObjectByName('Hips'),
    spine = actor.getObjectByName('Spine')
  const neck = actor.getObjectByName('Neck')
  const limbs = [-1, 1].map((side) => {
    const suffix = side === 1 ? '_L' : '_R'
    const bone = (name) => actor.getObjectByName(name + suffix)
    const arm = bone('UpperArm'),
      forearm = bone('LowerArm')
    const thigh = bone('UpperLeg'),
      calf = bone('LowerLeg'),
      foot = bone('Foot')
    const reach = new T.Vector3(0, -0.255, 0.147).normalize().applyAxisAngle(new T.Vector3(1, 0, 0), -0.49)
    const shoulder = new T.Quaternion().setFromUnitVectors(forearm.position.clone().normalize(), reach)
    const grip = new T.Vector3(side * 0.028, -0.04, 0.25)
      .normalize()
      .applyAxisAngle(new T.Vector3(1, 0, 0), -0.49)
    const elbow = new T.Quaternion().setFromUnitVectors(
      bone('Hand').position.clone().normalize(),
      grip.applyQuaternion(shoulder.clone().invert()),
    )
    const length = calf.position.length()
    return (phase, seated) => {
      if (seated) {
        thigh.rotation.x = -1.38
        calf.rotation.x = 1.43
        foot.rotation.x = -0.05
        arm.rotation.set(-0.48, 0, -0.73 * side)
        forearm.rotation.set(-1.05, 0, -0.19 * side)
        return
      }
      // A two-link leg tracks the moving pedal at constant femur length.
      const dz = 0.123 - side * 0.14 * Math.sin(phase)
      const dy = 0.554 + side * 0.14 * Math.cos(phase)
      const bend = Math.acos(Math.min(1, Math.hypot(dy, dz) / (2 * length)))
      const legAngle = Math.atan2(dz, dy)
      thigh.rotation.x = 0.024 - legAngle - bend
      calf.rotation.x = 2 * bend - 0.107
      foot.rotation.x = 0.083 + legAngle - bend
      arm.quaternion.copy(shoulder)
      forearm.quaternion.copy(elbow)
    }
  })
  return (phase, seated) => {
    hips.position.set(0, seated ? 0.568 : 0.944, seated ? 0 : -0.174)
    spine.rotation.x = seated ? 0.178 : 0.49
    neck.rotation.x = seated ? 0.1 : -0.36
    for (const limb of limbs) limb(phase, seated)
  }
}

export function controlAvatar(parent, art, actor, source, makeShadow, portrait) {
  const mixer = new T.AnimationMixer(actor)
  const actions = {}
  for (const clip of source.animations) actions[clip.name.toLowerCase()] = mixer.clipAction(clip)
  const pose = actor.getObjectByName('Hips') && riderPose(actor)
  const transition = poseTransition(actor)
  const bike = bicycle(art)
  const group = new T.Group()
  group.add(actor, bike.root)
  parent.add(group)
  const shade = makeShadow(group)
  group.visible = false
  actor.scale.set(1.065, 1, 1)
  let previous = '',
    distance = 0,
    lastTime,
    lean = 0,
    lastYaw,
    lastX,
    lastZ
  return (state, time) => {
    const { visible, x, z, yaw, speed = 0, riding, seated } = state
    group.visible = !!visible
    if (!visible) {
      lastX = lastTime = undefined
      shade(false)
      return
    }
    const travel = lastX === undefined ? 0 : Math.hypot(x - lastX, z - lastZ)
    if (travel < 2) distance += travel
    lastX = x
    lastZ = z
    group.position.set(x, state.y ?? (Math.hypot(x, z) < 21 ? 0.063 : 0.038), z)
    group.rotation.y = Math.PI - yaw
    bike.root.visible = !!riding
    const mode =
      pose && riding
        ? 'bike'
        : pose && seated
          ? 'seat'
          : speed > 5 && actions.run
            ? 'run'
            : speed > 0.04
              ? 'walk'
              : 'idle'
    const runningClock = lastTime !== undefined && time > lastTime && time - lastTime < 0.23
    // Roll the bicycle and rider together about the tyre contact line.
    if (!riding || previous !== 'bike' || travel >= 2 || (!runningClock && time !== lastTime)) lean = 0
    else if (runningClock) {
      const dt = time - lastTime
      const turnRate = Math.atan2(Math.sin(yaw - lastYaw), Math.cos(yaw - lastYaw)) / dt
      const target = T.MathUtils.clamp(turnRate * speed * 0.018, -0.14, 0.14)
      lean += (target - lean) * (1 - Math.exp(-9 * dt))
    }
    group.rotation.z = lean
    lastYaw = yaw
    const canBlend = actions[previous] && actions[mode] && travel < 2 && runningClock
    transition.begin(time, mode === previous && lastTime !== undefined ? false : canBlend ? true : null)
    lastTime = time
    if (mode !== previous) {
      mixer.stopAllAction()
      actor.traverse((node) => {
        if (node.isBone && pose) node.quaternion.identity()
      })
      actions[mode]?.reset().play()
      previous = mode
    }
    actor.position.y = 0
    if (mode === 'bike' || mode === 'seat') pose(bike.spin(distance), mode === 'seat')
    else if (actions[mode]) {
      const duration = actions[mode].getClip().duration
      const step = distance / (mode === 'run' ? 2.96 : 1.72)
      if (mode !== 'idle') actor.position.y = soleLift(step % 1, !pose, mode === 'run')
      mixer.setTime((mode === 'idle' ? time : step * duration) % duration)
    }
    transition.end(time)
    portrait?.expression?.(
      eyelidAt(time, 0.6),
      0.16,
      0.42 + 0.31 * Math.sin(time * 3.7),
      riding ? 0.98 : mode === 'run' ? 0.77 : 0.32,
    )
    group.updateMatrixWorld(true)
    shade(true, false)
  }
}
