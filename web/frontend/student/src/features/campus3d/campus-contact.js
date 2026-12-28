import * as T from 'three'

// Project the animated skeleton onto the pavement. All joints use one shared
// dynamic buffer, including the player. No per-pedestrian canvas uploads.
const links = [
  ['hips', 'chest', 0.2],
  ['chest', 'head', 0.122],
  ['head', 'head', 0.155],
]
for (const side of ['_L', '_R']) {
  links.push(
    ['hips', 'calf' + side, 0.103],
    ['calf' + side, 'foot' + side, 0.077],
    ['chest', 'forearm' + side, 0.078],
    ['forearm' + side, 'hand' + side, 0.059],
  )
}

export function contactShadows(world, art, lighting) {
  const geometry = art.keep(new T.InstancedBufferGeometry())
  geometry.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3))
  geometry.setIndex([0, 1, 2, 2, 1, 3])
  // Two vec4s per capsule. Reserve space once after all actors have registered.
  let count = 0,
    actors = 0,
    data
  const material = art.keep(
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      vertexShader: `
      attribute vec4 origin;
      attribute vec4 shape;
      varying vec4 shadowUV;
      void main(){
        float len=length(shape.xy),radius=shape.z;
        vec2 axis=len<.00001?vec2(1.,0.):shape.xy/len;
        vec2 uv=position.xy*vec2(len*.5+radius,radius);
        vec2 p=origin.xz+.5*shape.xy+uv.x*axis+uv.y*vec2(axis.y,-axis.x);
        shadowUV=vec4(uv/radius,.5*len/radius,shape.w);
        gl_Position=projectionMatrix*viewMatrix*vec4(p.x,origin.y,p.y,1.);
      }`,
      fragmentShader: `
      varying vec4 shadowUV;
      void main(){
        vec2 p=vec2(max(0.,abs(shadowUV.x)-shadowUV.z),shadowUV.y);
        float shadow=1.-smoothstep(.02,1.,dot(p,p));
        gl_FragColor=vec4(.055,.046,.063,shadowUV.w*shadow);
      }`,
    }),
  )
  const pool = new T.Mesh(geometry, material)
  pool.frustumCulled = false
  pool.visible = false
  pool.renderOrder = 1
  world.add(pool)
  function capsule(x, y, z, dx, dz, r, alpha) {
    if (!data) {
      data = new T.InstancedInterleavedBuffer(new Float32Array((links.length + 3) * actors * 8), 8)
      data.setUsage(T.DynamicDrawUsage)
      geometry.setAttribute('origin', new T.InterleavedBufferAttribute(data, 4, 0))
      geometry.setAttribute('shape', new T.InterleavedBufferAttribute(data, 4, 4))
    }
    geometry.attributes.origin.setXYZW(count, x, y, z, 0)
    geometry.attributes.shape.setXYZW(count, dx, dz, r, alpha)
    count++
  }
  function attach(actor) {
    actors++
    const joints = {}
    actor.traverse((bone) => {
      if (!bone.isBone) return
      const key = bone.name
        .replace('LowerLeg', 'calf')
        .replace('LowerArm', 'forearm')
        .replace(/^[A-Z]/, (a) => a.toLowerCase())
      joints[key] = bone.matrixWorld.elements
    })
    const bones = links
      .filter(([a, b]) => joints[a] && joints[b])
      .map(([a, b, r]) => [joints[a], joints[b], r])
    const feet = [joints.foot_L, joints.foot_R].filter(Boolean)
    return (visible, contactOnly, surface = actor.position.y) => {
      if (!visible) return false
      const { x, z } = actor.position
      const y = surface + 0.016
      capsule(x - 0.071, y, z, 0.142, 0, contactOnly ? 0.34 : 0.38, contactOnly ? 0.33 : 0.21)
      if (contactOnly || !bones.length) return false
      actor.updateMatrixWorld(true)
      const sx = Math.sin(actor.rotation.y),
        sz = Math.cos(actor.rotation.y)
      for (const foot of feet) {
        const weight = 1 - T.MathUtils.smoothstep(foot[13] - surface, 0.095, 0.26)
        if (weight > 0)
          capsule(
            foot[12] - 0.028 * sx,
            y,
            foot[14] - 0.028 * sz,
            sx * 0.154,
            sz * 0.154,
            0.122,
            0.62 * weight,
          )
      }
      if (lighting.night) return true
      const sun = lighting.sun
      const h = Math.max(sun.y, Math.hypot(sun.x, sun.z) / 1.65)
      const dx = -sun.x / h,
        dz = -sun.z / h
      for (const [a, b, radius] of bones) {
        const high = Math.max(0, (a[13] + b[13]) * 0.5 - surface)
        const ax = a[12] + dx * (a[13] - surface),
          az = a[14] + dz * (a[13] - surface)
        capsule(
          ax,
          y,
          az,
          b[12] + dx * (b[13] - surface) - ax,
          b[14] + dz * (b[13] - surface) - az,
          radius + 0.044 * high,
          0.38 - 0.059 * high,
        )
      }
      return true
    }
  }
  function flush() {
    geometry.instanceCount = count
    pool.visible = count > 0
    if (count) {
      data.clearUpdateRanges()
      data.addUpdateRange(0, count * 8)
      data.needsUpdate = true
    }
    count = 0
  }
  return { attach, flush }
}
