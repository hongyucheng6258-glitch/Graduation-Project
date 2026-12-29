import * as T from 'three'
import { eyelidAt } from '../campus3d/campus-performance.js'
import { cycleAngle, motionAt } from './walkerMotion.js'

const { lerp, clamp } = T.MathUtils
const Y = new T.Vector3(0, 1, 0),
  X = new T.Vector3(1, 0, 0)

// Solve in the proximal joint's parent frame. The pole is anatomical, so
// elbows trail and knees lead regardless of the camera's azimuth.
export function makeLimb(upper, lower, end) {
  const u = lower.position.clone().normalize(),
    v = end.position.clone().normalize()
  const a = lower.position.length(),
    b = end.position.length()
  const axis = new T.Vector3(),
    bend = new T.Vector3(),
    segment = new T.Vector3()
  const inverse = new T.Quaternion(),
    rotation = new T.Quaternion()
  return {
    end,
    length: a + b,
    solve(target, pole, orientation, follow = 0) {
      upper.parent.updateWorldMatrix(true, false)
      upper.parent.getWorldQuaternion(inverse).invert()
      axis.copy(target).sub(upper.getWorldPosition(segment)).applyQuaternion(inverse)
      const d = clamp(axis.length(), Math.abs(a - b) + 0.0001, a + b - 0.00001)
      axis.normalize()
      bend.copy(pole).applyQuaternion(inverse)
      bend.addScaledVector(axis, -bend.dot(axis)).normalize()
      const along = (d * d + a * a - b * b) / (2 * d)
      const height = Math.sqrt(Math.max(0, a * a - along * along))
      segment.copy(axis).multiplyScalar(along).addScaledVector(bend, height)
      upper.quaternion.setFromUnitVectors(u, segment.normalize())
      rotation.copy(upper.quaternion).invert()
      segment
        .copy(axis)
        .multiplyScalar(d - along)
        .addScaledVector(bend, -height)
        .applyQuaternion(rotation)
      lower.quaternion.setFromUnitVectors(v, segment.normalize())
      end.quaternion
        .copy(upper.quaternion)
        .multiply(lower.quaternion)
        .invert()
        .multiply(inverse)
        .multiply(orientation)
      if (follow) end.quaternion.slerp(rotation.identity(), follow)
    },
  }
}

export function poseRig(mesh, root) {
  const joints = Object.fromEntries(mesh.skeleton.bones.map((b) => [b.name, b]))
  const { Hips: hips, Spine: spine, Chest: chest, Neck: neck, Head: head } = joints
  const standing = hips.position.clone()
  const limbs = ['_L', '_R'].map((suffix) => {
    const joint = (name) => joints[name + suffix]
    const chain = (name, end) => makeLimb(joint('Upper' + name), joint('Lower' + name), joint(end))
    const leg = chain('Leg', 'Foot')
    const ankle =
      standing.y + joint('UpperLeg').position.y + joint('LowerLeg').position.y + joint('Foot').position.y
    return {
      leg,
      arm: chain('Arm', 'Hand'),
      ankle,
      fingers: joint('Fingers'),
      shoulder: standing.y + spine.position.y + chest.position.y + joint('UpperArm').position.y,
      handAxis: joint('Fingers').position.clone().normalize(),
    }
  })
  const target = new T.Vector3(),
    pole = new T.Vector3(),
    dest = new T.Vector3()
  const orient = new T.Quaternion(),
    local = new T.Quaternion()
  const blend = { wave: 0, phone: 0, grip: 0, strap: 0, portrait: 0 }
  // All look variants share one skeleton. Only the selected mesh owns
  // the facial morphs, so changing hairstyle preserves in-flight gestures.
  function animate(g, dt, time, pose, raining, wind, reduced, faceAngle, selected = mesh) {
    const set = (name, value) => {
      const index = selected.morphTargetDictionary?.[name]
      if (index !== undefined) selected.morphTargetInfluences[index] = value
    }
    const swing = cycleAngle(g)
    const w = g.weight,
      run = g.run,
      jump = g.jump / 0.55
    const twist = motionAt(g, 'twist') * w
    const roll = motionAt(g, 'roll') * w
    const drive = motionAt(g, 'lean') * w
    const calm = 1 - w,
      relaxed = pose === 'auto' && !reduced
    const idle = g.rest % 24
    const phone = pose === 'phone' || (relaxed && idle > 10 && idle < 15)
    const adjust = (k, v) => {
      blend[k] = lerp(blend[k], v, g.reset || reduced ? 1 : 1 - Math.exp(-dt * 9))
    }
    adjust('grip', raining ? 1 : 0)
    adjust('wave', pose === 'wave' ? calm : 0)
    adjust('portrait', pose === 'portrait' ? calm : 0)
    adjust('phone', phone ? calm : 0)
    adjust('strap', relaxed && idle > 5.4 && idle < 7 ? calm : 0)
    const b = blend
    const breathe = reduced ? 0 : Math.sin(time * 2.26) * 0.004 * calm
    const angle =
      g.heading +
      Math.atan2(Math.sin(faceAngle - g.heading), Math.cos(faceAngle - g.heading)) *
        Math.max(b.portrait, b.wave)
    root.rotation.y = angle
    root.updateMatrixWorld()
    // Lower the pelvis just enough to reach the supporting foot. At the
    // limits a bent knee is preferable to a long straight or inverted leg.
    let squat = 0.012 * calm + motionAt(g, 'sink') * w + g.land * 0.11 + g.prepare * 0.076
    for (let i = 0; i < 2; i++) {
      const f = g.feet[i],
        length = limbs[i].leg.length
      const depth = f.along + twist * (i ? -0.094 : 0.094)
      const reach = Math.sqrt(Math.max(0, length * length - depth * depth))
      const rocker = (f.pitch > 0 ? 0.16 : 0.065) * Math.abs(Math.sin(f.pitch))
      squat = Math.max(squat, length - reach - (f.height - g.floor) - f.lift - rocker + 0.004)
    }
    hips.position.copy(standing)
    hips.position.y += g.jump - Math.min(0.19, squat) + breathe * 0.38
    const restShift = reduced ? 0 : 0.011 * calm * Math.sin(0.83 * time)
    hips.position.x = motionAt(g, 'lateral') * w + 0.026 * b.portrait + restShift
    hips.rotation.set(0.034 * w, twist, roll + 0.048 * b.portrait + restShift)
    spine.rotation.set(
      0.038 * calm + drive + 0.11 * jump + 0.19 * g.land + 0.12 * g.prepare + 0.069 * b.phone + breathe * 2,
      -twist + g.turn * 0.077,
      -0.72 * roll - 0.13 * g.turn * w,
    )
    chest.rotation.set(
      -0.025 + breathe * 1.8,
      motionAt(g, 'chest') * w * (1 - 0.26 * b.grip) + 0.115 * b.strap + 0.13 * b.wave,
      -0.036 * b.portrait,
    )
    neck.rotation.set(-0.57 * drive + 0.16 * b.phone, 0.09 * b.strap - 0.48 * motionAt(g, 'chest') * w, 0)
    head.rotation.set(
      -0.012 - 0.39 * drive + 0.224 * b.phone + (reduced ? 0 : 0.021 * Math.sin(time * 1.42)),
      (reduced ? 0 : 0.117 * calm * Math.sin(0.81 * time)) +
        0.15 * b.phone -
        0.15 * b.wave +
        0.22 * g.turn -
        0.39 * motionAt(g, 'chest') * w,
      -0.09 * b.portrait,
    )
    const sway = reduced
      ? 0
      : clamp(
          0.21 * wind * Math.sin(time * 3.5) + 0.23 * run * Math.sin(swing - 0.4) + 0.43 * g.turn,
          -0.78,
          0.78,
        )
    set('Blink', reduced ? 0 : eyelidAt(time, 0.47))
    set('Smile', 0.16 + 0.64 * Math.max(b.portrait, b.wave))
    set('Sway', sway)
    for (let i = 0; i < 2; i++) {
      const { leg, arm, ankle, fingers, shoulder, handAxis } = limbs[i]
      const s = i ? -1 : 1,
        f = g.feet[i]
      const footRise = f.height - g.floor
      const angleFoot = f.pitch + clamp(-footRise * 0.65, -0.24, 0.24)
      target.set(
        f.across,
        ankle +
          clamp(footRise, -0.19, 0.24) +
          f.lift +
          g.jump +
          (angleFoot > 0 ? 0.16 : 0.065) * Math.abs(Math.sin(angleFoot)),
        -0.025 + f.along,
      )
      root.localToWorld(target)
      orient.copy(root.quaternion).multiply(local.setFromAxisAngle(Y, s * 0.066))
      orient.multiply(local.setFromAxisAngle(X, angleFoot))
      pole.set(0.095 * s, 0, 1).applyQuaternion(root.quaternion)
      leg.solve(target, pole, orient)

      const recoil = g.prepare * 0.063 + g.land * 0.042
      // Carry some flex in the elbow even with hands down.
      target.set(
        s * (0.239 + 0.02 * run - 0.044 * run * Math.max(0, f.swing) * 2 + 0.115 * jump),
        shoulder - arm.length + lerp(0.04, f.rise, w) + 0.15 * jump + recoil,
        lerp(0.059, f.swing, w) + jump * (0.136 - 0.14 * s) - recoil,
      )
      const wave = 0.039 * Math.sin(9 * time)
      if (!i) {
        target.lerp(dest.set(0.34 + wave, shoulder + 0.25, 0.193), b.wave)
        target.lerp(dest.set(0.102, shoulder - 0.05, 0.375), b.phone)
        target.lerp(dest.set(0.141, shoulder - 0.118, 0.156), b.strap)
      } else {
        target.lerp(dest.set(-0.162, shoulder - 0.26, 0.072), b.portrait)
        target.lerp(dest.set(-0.187, shoulder - 0.156, 0.268), b.grip)
      }
      root.localToWorld(target)
      const raised = i ? b.grip : Math.max(b.phone, b.strap, b.wave)
      pole
        .set(s * (0.31 + 0.3 * raised), -0.38 - 0.65 * raised, -1 + 0.63 * raised)
        .applyQuaternion(root.quaternion)
      dest.set(-s * 0.064, -1 + 0.61 * run, 0.17 + run + 0.46 * f.swing * w)
      if (i) dest.lerp(targetHand.set(0.08, 0.15, 1), b.grip)
      else {
        dest.lerp(targetHand.set(-0.32, 0.52, 0.72), b.phone)
        dest.lerp(targetHand.set(-0.03, 1, -0.15), b.strap)
        dest.lerp(targetHand.set(wave * 6, 1, 0.1), b.wave)
      }
      orient.copy(root.quaternion).multiply(local.setFromUnitVectors(handAxis, dest.normalize()))
      arm.solve(target, pole, orient, (0.28 + 0.57 * run + 0.13 * w) * (1 - raised) * (1 - b.portrait))
      fingers.rotation.z = -s * (0.3 + 0.34 * run + 0.44 * raised) * (1 - b.wave)
      set(i ? 'Flex_R' : 'Flex_L', clamp(0.17 + 0.48 * run + 0.23 * w + 0.33 * raised + 0.25 * jump, 0, 1))
    }
    root.updateMatrixWorld(true)
    return blend
  }
  const targetHand = new T.Vector3()
  return { animate, joints }
}
