import * as T from 'three'

// The two hand controls are children of the original animated wrists. Mesh order
// is Blender's joint order, which may differ from the locomotion skeleton.
export function castSource(model, rig, look = 0) {
  const options = model?.scene?.getObjectsByProperty('isSkinnedMesh', true)
  const mesh = options?.find((o) => o.userData.look === look) || options?.[0]
  if (!rig || mesh?.material?.name !== 'CampusCast') return null
  const attrs = mesh.geometry.attributes
  if (
    !attrs.position?.count ||
    !['position', 'normal', 'color', 'uv', 'skinIndex', 'skinWeight'].every(
      (key) => attrs[key]?.count === attrs.position?.count,
    )
  )
    return null
  if (
    mesh.morphTargetInfluences &&
    !['Blink', 'Smile', 'Sway'].every((name) => Number.isInteger(mesh.morphTargetDictionary?.[name]))
  )
    return null
  const wanted = new Set([...rig.bones.map((b) => b.name), 'Fingers_L', 'Fingers_R'])
  const joints = mesh.skeleton.bones
  if (joints.length !== wanted.size || !joints.every((b) => wanted.delete(b.name))) return null
  if (
    joints.some((b) => b.name.startsWith('Fingers_') && b.parent?.name !== b.name.replace('Fingers', 'Hand'))
  )
    return null
  return mesh
}

export function bindCast(art, base, source, medium, material, gaze) {
  const bones = new Map(base.skeleton.bones.map((b) => [b.name, b]))
  const order = source.skeleton.bones
  const joints = order.map((b) => {
    if (bones.has(b.name)) return bones.get(b.name)
    const grip = b.clone(false)
    bones.get(b.parent.name).add(grip)
    bones.set(b.name, grip)
    return grip
  })
  const skeleton = art.keep(new T.Skeleton(joints, source.skeleton.boneInverses))
  function bind(geo) {
    const mesh = new T.SkinnedMesh(geo, material)
    mesh.bind(skeleton, base.bindMatrix)
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    return mesh
  }
  const mesh = bind(source.geometry)
  // GLTFLoader assigns targetNames to the parsed mesh, not its geometry.
  // A fresh SkinnedMesh otherwise uses numeric keys for these same buffers.
  if (source.morphTargetDictionary) mesh.morphTargetDictionary = { ...source.morphTargetDictionary }
  if (medium && medium !== source && order.every((b, i) => medium.skeleton.bones[i]?.name === b.name)) {
    mesh.middle = bind(medium.geometry)
  }
  // A deferred upgrade reuses the exact same rig, material and current pose.
  // The near sibling is the original object so animation closures stay valid.
  if (!source.morphTargetInfluences) {
    mesh.upgrade = (model, keepMid = true) => {
      const detail = castSource(model, base.skeleton, source.userData.look)
      if (
        !detail?.morphTargetInfluences ||
        mesh.morphTargetInfluences ||
        detail.userData.look !== source.userData.look ||
        !order.every((b, i) => detail.skeleton.bones[i]?.name === b.name)
      )
        return false
      if (keepMid && mesh.parent) {
        mesh.middle = bind(mesh.geometry)
        mesh.middle.visible = false
        mesh.parent.add(mesh.middle)
      }
      mesh.geometry = detail.geometry
      mesh.updateMorphTargets()
      mesh.morphTargetDictionary = { ...detail.morphTargetDictionary }
      mesh.upgrade = null
      return true
    }
  }
  const left = bones.get('Fingers_L'),
    right = bones.get('Fingers_R')
  const elbows = ['LowerArm_L', 'LowerArm_R'].map((k) => bones.get(k))
  const knees = ['LowerLeg_L', 'LowerLeg_R'].map((k) => bones.get(k))
  function fold(side) {
    const elbow = 1 - Math.abs(elbows[side].quaternion.w)
    const knee = 1 - Math.abs(knees[side].quaternion.w)
    return T.MathUtils.smoothstep(Math.max(elbow, knee), 0.005, 0.28)
  }
  mesh.expression = (blink, smile, sway, grip, x = 0, y = 0) => {
    left.rotation.z = -grip
    right.rotation.z = grip
    gaze.value.set(x, y)
    if (mesh.visible && mesh.morphTargetInfluences) {
      const index = mesh.morphTargetDictionary
      mesh.morphTargetInfluences[index.Blink] = blink
      mesh.morphTargetInfluences[index.Smile] = smile
      mesh.morphTargetInfluences[index.Sway] = sway
      if (index.Flex_L !== undefined && index.Flex_R !== undefined) {
        mesh.morphTargetInfluences[index.Flex_L] = fold(0)
        mesh.morphTargetInfluences[index.Flex_R] = fold(1)
      }
    }
  }
  mesh.greeting = source.userData.greeting
  return mesh
}

// Local eye coordinates are in millimetres. Strand coordinates increase along
// each swept lock. The same shader and material serve both distance levels.
export function shadeCast(shader, gaze) {
  shader.uniforms.gaze = gaze
  shader.vertexShader =
    'varying vec2 portraitUV;\n' +
    shader.vertexShader.replace(
      '#include <morphtarget_vertex>',
      `
      #include <morphtarget_vertex>
      portraitUV=vec2((uv.x*8.-region)/.82+.5,1.-uv.y);
      if(region==5.)portraitUV.y+=(transformed.y-position.y)/.036;
    `,
    )
  shader.fragmentShader =
    'varying vec2 portraitUV;uniform vec2 gaze;\n' +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float part=floor(fabricCoord.z+.5);
      float sparkle=0.;
      if(part==5.){
        vec2 e=(portraitUV-.5)*36.-gaze;
        float r=length(e);
        float aa=clamp(fwidth(r)*.6,.22,2.);
        float iris=1.-smoothstep(5.8-aa,5.8+aa,r);
        float pupil=1.-smoothstep(2.75-aa,2.75+aa,r);
        float shade=.88-smoothstep(-.5,5.2,e.y)*.5;
        float rim=smoothstep(4.25,5.54,r);
        float fiber=sin(atan(e.y,e.x)*49.+r*2.)*.014;
        vec3 brown=mix(vec3(.139,.059,.029)+fiber,vec3(.023,.012,.011),rim);
        vec3 sclera=mix(vec3(.59,.537,.492),vec3(.31,.18,.15),smoothstep(6.,14.,r));
        diffuseColor.rgb=mix(mix(sclera,brown,iris),vec3(.011,.007,.008),pupil)*shade;
        sparkle=1.-smoothstep(.27,.95+aa*.29,distance(e,vec2(1.48,1.78)));
        sparkle+=.32*(1.-smoothstep(.1,.74,distance(e,vec2(-2.1,-1.7))));
      }
      if(part==6.){
        float w=portraitUV.x;
        float t=portraitUV.y;
        float u=w*119.+sin(t*13.+w*3.);
        float fine=1.-smoothstep(.6,3.7,fwidth(u));
        float strand=.18*sin(u)+.12*sin(2.71*u+2.*t);
        float silk=exp(-pow(abs(t-.41+.06*sin(w*3.+t*14.))*8.,2.));
        float bundle=1.-smoothstep(1.,5.,fwidth(u*.23));
        diffuseColor.rgb*=.98+bundle*.17*sin(u*.23)+fine*strand+.39*silk;
      }
      if(part==1.){
        vec2 p=fabricCoord.xy*2800.;
        float micro=1.-smoothstep(.6,2.8,length(fwidth(p)));
        diffuseColor.rgb*=1.+.027*micro*sin(p.y+sin(p.x))*cos(p.x*1.6);
      }
    `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
      #include <roughnessmap_fragment>
      if(part==5.)roughnessFactor=.34;
      if(part==7.)roughnessFactor=.51;
      if(part==6.)roughnessFactor=.71;
    `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      if(part==5.) outgoingLight+=vec3(1.,.95,.89)*sparkle*.81;
      if(part==6.) {
        // Limit flat plastic highlights; keep low-contrast highlights along the guides.
        float strandLight=pow(max(0.,1.-abs(portraitUV.y-.49)*2.),3.);
        outgoingLight-=reflectedLight.directSpecular*(.45-.24*strandLight);
      }
      if(part==1.||part==7.){
        // Warm reflected light at the edges of ears and cheeks.
        float edge=1.-max(0.,dot(normal,normalize(vViewPosition)));
        outgoingLight+=diffuseColor.rgb*vec3(.07,.035,.028)*(.32+edge);
      }
      #include <opaque_fragment>
    `,
      )
}

// A 24 fps Blender pose, sampled every other frame by cast_studio.py. Sampling
// is per encounter, never per rendered frame of an unrelated pedestrian.
export function greetingClip(text) {
  if (!text) return null
  let samples
  try {
    samples = JSON.parse(text)
  } catch {
    return null
  }
  if (
    !Array.isArray(samples) ||
    samples.length !== 36 ||
    !samples.every((row) => Array.isArray(row) && row.length === 16 && row.every(Number.isFinite))
  )
    return null
  return samples
}

export function eyelidAt(time, seed) {
  const t = T.MathUtils.euclideanModulo(time + seed * 2.47, 10.3)
  const peak = t < 3.1 ? 0.86 : t < 6.66 ? 5.28 : 8.47
  const phase = t - peak
  return 1 - T.MathUtils.smoothstep(Math.abs(phase), 0.011, phase < 0 ? 0.079 : 0.135)
}

export function welcome(actor, portrait, guide) {
  const samples = greetingClip(portrait?.greeting)
  if (!samples) return null
  const joints = ['UpperArm_R', 'LowerArm_R', 'Hand_R'].map((name) => actor.getObjectByName(name))
  const a = new T.Quaternion(),
    b = new T.Quaternion()
  let start = -Infinity,
    armed = true
  return (time, within, values) => {
    if (!within && time - start > 6.3) armed = true
    if (armed && within) {
      start = time
      armed = false
    }
    const frame = (time - start) * 12
    if (frame < 0 || frame >= samples.length - 1) return
    const i = Math.floor(frame),
      t = frame - i
    const left = samples[i],
      right = samples[i + 1]
    const weight = T.MathUtils.smoothstep(frame, 0, 6) * (1 - T.MathUtils.smoothstep(frame, 20, 28))
    // The guide already holds a map in both hands and greets with a nod.
    if (!guide && weight > 0) {
      for (let j = 0; j < 3; j++) {
        a.fromArray(left, j * 4).normalize()
        b.fromArray(right, j * 4).normalize()
        joints[j].quaternion.slerp(a.slerp(b, t), weight)
      }
      values.grip *= 1 - 0.91 * weight
    }
    values.nod += T.MathUtils.lerp(left[12], right[12], t) * (guide ? 1.75 : 1)
    values.blink = Math.max(values.blink, T.MathUtils.lerp(left[13], right[13], t))
    values.smile = Math.max(values.smile, T.MathUtils.lerp(left[14], right[14], t))
    values.sway += T.MathUtils.lerp(left[15], right[15], t) * 0.49
  }
}

// Preserve the previous visible pose while the next walk/run/idle clip starts.
// Always restore the raw mixer output first, even on repeated camera redraws.
export function poseTransition(actor) {
  const entries = []
  actor.traverse((bone) => {
    if (bone.isBone && !bone.name.startsWith('Fingers_'))
      entries.push({
        bone,
        from: bone.quaternion.clone(),
        to: bone.quaternion.clone(),
        origin: bone.position.clone(),
        target: bone.position.clone(),
      })
  })
  let start = -1,
    blending = false
  return {
    begin(time, change) {
      if (change === null) start = -1
      if (change) {
        for (const e of entries) {
          e.from.copy(e.bone.quaternion)
          e.origin.copy(e.bone.position)
        }
        start = time
      }
      if (blending)
        for (const e of entries) {
          e.bone.position.copy(e.target)
          e.bone.quaternion.copy(e.to)
        }
      blending = time >= start && time - start < 0.155
    },
    end(time) {
      if (!blending) return
      const weight = 1 - T.MathUtils.smoothstep(time - start, 0, 0.155)
      for (const e of entries) {
        e.to.copy(e.bone.quaternion)
        e.target.copy(e.bone.position)
        e.bone.quaternion.slerp(e.from, weight)
        e.bone.position.lerp(e.origin, weight)
      }
    },
  }
}

// Rotations are expressed in chest space. Resolve the arm's two segments
// analytically and bend the elbow downward, away from the ribs.
export function reach(actor, side) {
  const suffix = side === 1 ? '_L' : '_R'
  const arm = actor.getObjectByName('UpperArm' + suffix)
  const forearm = actor.getObjectByName('LowerArm' + suffix)
  const palm = actor.getObjectByName('Hand' + suffix)
  const elbow = forearm.position.clone().normalize(),
    wrist = palm.position.clone().normalize()
  const a = forearm.position.length(),
    b = palm.position.length()
  const down = new T.Vector3(),
    dir = new T.Vector3(),
    segment = new T.Vector3()
  const inverse = new T.Quaternion(),
    downQuat = new T.Quaternion()
  return (target, fingers) => {
    dir.subVectors(target, arm.position)
    const d = T.MathUtils.clamp(dir.length(), Math.abs(a - b) + 0.001, a + b - 0.001)
    dir.normalize()
    down.set(side * 0.38, -1, -0.14)
    down.addScaledVector(dir, -down.dot(dir)).normalize()
    const u = (d * d + a * a - b * b) / (2 * d)
    segment
      .copy(dir)
      .multiplyScalar(u)
      .addScaledVector(down, Math.sqrt(Math.max(0, a * a - u * u)))
    arm.quaternion.setFromUnitVectors(elbow, down.copy(segment).normalize())
    inverse.copy(arm.quaternion).invert()
    segment.negate().addScaledVector(dir, d).normalize().applyQuaternion(inverse)
    forearm.quaternion.setFromUnitVectors(wrist, segment)
    inverse.premultiply(downQuat.copy(forearm.quaternion).invert())
    palm.quaternion.setFromUnitVectors(wrist, segment.copy(fingers).normalize().applyQuaternion(inverse))
  }
}
