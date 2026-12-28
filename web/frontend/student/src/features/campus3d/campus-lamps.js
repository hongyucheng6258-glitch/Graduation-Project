import * as T from 'three'
import { buildings, offset, planters } from './campus-layout.js'

// Pools are projected on the receiving surfaces. A single additive draw for all
// lamp halos avoids a point-light shader for each post and every campus mesh.
export function createLamps(parent, art) {
  const batch = art.batch(parent, true)
  const lights = new T.Group()
  parent.add(lights)
  const glow = art.batch(lights)
  // Only two local sources need to respond to moving figures. They cast no
  // additional shadow maps, and are excluded from the daytime shader.
  const treeLight = new T.PointLight(0xffbc78, 0, 12, 1.45)
  treeLight.position.set(1.5, 3.45, 4.3)
  const pathLight = new T.PointLight(0xffd4a5, 0, 14, 1.55)
  pathLight.position.set(3.15, 4.2, 14.7)
  parent.add(treeLight, pathLight)
  const flat = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2)
  const falloff = art.paint(96, 96, (ctx, size) => {
    const r = size * 0.5
    const fill = ctx.createRadialGradient(r, r, 0, r, r, r)
    fill.addColorStop(0, '#fff')
    fill.addColorStop(0.375, '#ffffff96')
    fill.addColorStop(0.76, '#ffffff21')
    fill.addColorStop(1, '#ffffff00')
    ctx.fillStyle = fill
    ctx.fillRect(0, 0, size, size)
  })
  const pool = art.mat(
    0xffb25d,
    { map: falloff, transparent: true, depthWrite: false, blending: T.AdditiveBlending },
    true,
  )
  const halo = art.keep(
    new T.ShaderMaterial({
      uniforms: { amount: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      varying vec2 local;
      void main(){
        vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        local=position.xy*2.;
        p.xy+=position.xy*length(instanceMatrix[0].xyz);
        p.z+=.16;
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
      uniform float amount;
      varying vec2 local;
      void main(){
        float r=length(local);
        float falloff=pow(max(0.,1.-r),3.)*.46+exp(-r*r*160.)*.41;
        gl_FragColor=vec4(1.,.7,.31,falloff*amount);
      }`,
    }),
  )
  const diffuser = art.mat(0xffedbe, { emissive: 0xffbb62, emissiveIntensity: 0, roughness: 0.54 })
  function lamp(x, y, z, size = 2.76) {
    glow.put('plane', () => new T.PlaneGeometry(), halo, x, y, z, size, size, 1, 0, false)
  }
  function illuminate(x, y, z, width, length = width) {
    glow.put('plane', () => new T.PlaneGeometry(), pool, x, y, z, width, length, 1, flat, false)
  }

  // One in five railing posts lights the deck, spaced like the reflections on the lake.
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      s = Math.sin(a),
      c = Math.cos(a)
    const x = -34 + s * 16.6,
      z = 34 + c * 16.6
    batch.cylinder(diffuser, x, 0.968, z, 0.058, 0.117, 12, false)
    lamp(x, 0.972, z, 1.16)
    illuminate(-34 + s * 17.37, 0.141, 34 + c * 17.37, 3.8)
  }
  // Compact, downcast lights sit in existing planters, clear of the walkways.
  for (const [x, z] of planters) {
    batch.cylinder(0x293036, x, 1.27, z, 0.062, 2.55, 12)
    batch.cylinder(diffuser, x, 2.67, z, 0.11, 0.32, 12, false)
    batch.cylinder(0x293036, x, 2.86, z, 0.27, 0.073, 16)
    lamp(x, 2.66, z)
    illuminate(x, 0.074, z, 11)
  }
  for (const side of [-1, 1])
    for (let z = 24; z < 62; z += 10) {
      lamp(side * 5.75, 3.9, z)
      illuminate(side * 5.47, 0.045, z, 10)
    }
  for (const [x, z] of [
    [-79, -63],
    [-79, -44],
    [-36, -64],
    [-36, -44],
  ]) {
    lamp(x, 9.59, z + 0.25, 6)
    illuminate(x < -60 ? x + 5 : x - 5, 0.058, z, 21)
  }
  for (const p of buildings) {
    const step = offset(p, 0, 12.7)
    illuminate(step.x, 0.072, step.z, 15)
    for (const direction of [-1, 1]) {
      for (let i = 0; i < 7; i += 2) {
        const pos = offset(p, direction * 7.49, 11.858 - i * 0.365)
        batch.box(diffuser, pos.x, 0.131 + i * 0.14, pos.z, 0.34, 0.037, 0.027, p.angle, false)
      }
    }
    for (const side of [-1, 1]) {
      const pos = offset(p, side * 3.33, 9.66)
      batch.box(diffuser, pos.x, 4.24, pos.z, 1.52, 0.058, 0.11, p.angle, false)
      lamp(pos.x, 4.25, pos.z, 1.97)
    }
  }
  illuminate(0, 0.079, 0, 17)
  illuminate(5, 0.077, 10.2, 9.5)
  batch.flush()
  const particles = glow.flush()
  for (const obj of particles) obj.renderOrder = 2
  function setPower(amount) {
    lights.visible = amount > 0
    treeLight.visible = pathLight.visible = amount >= 1
    treeLight.intensity = 9.6 * amount
    pathLight.intensity = 13.8 * amount
    halo.uniforms.amount.value = amount
    pool.opacity = 0.35 * amount
    diffuser.emissiveIntensity = amount * 3.6
  }
  setPower(0)
  return { diffuser, setPower }
}
