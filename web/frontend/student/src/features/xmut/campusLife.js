import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { pedestrianModel } from './walkerModel.js'
import { poseRig } from './walkerPose.js'
import { createGait } from './walkerMotion.js'
import { walkerShadow } from './walkerShadow.js'
import { useCascades } from './sunlight.js'
import { campusRoutes, routePose } from './campusRoutes.mjs'
import { bicycle, shuttle } from './campusTransport.js'

const shirts = [0xffefdf, 0xa64f3d, 0x39755c, 0x7cadd1, 0x34364c, 0xe3bf74, 0xd8d9db]
const empty = { visible: false }

function student(template, index, riding, ctx) {
  const { scene, layout, u, keep } = ctx
  const root = clone(template)
  const meshes = root.getObjectsByProperty('isSkinnedMesh', true)
  const actor = meshes.find((o) => o.userData.look === index % 4)
  for (const mesh of meshes) if (mesh !== actor) mesh.removeFromParent()
  keep(actor.skeleton)
  const mat = new T.MeshLambertMaterial({ vertexColors: true })
  const shirt = new T.Color(shirts[index % shirts.length])
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.shirt = { value: shirt }
    shader.vertexShader =
      'uniform vec3 shirt;\n' +
      shader.vertexShader.replace(
        '#include <color_vertex>',
        `#include <color_vertex>
        float region=floor(uv.x*8.+.5);
        if(region==2.) vColor.rgb*=shirt;
        if(region==3.) vColor.rgb*=vec3(.062,.083,.14);
        if(region==4.) vColor.rgb*=vec3(.19,.114,.076);`,
      )
  }
  actor.material = mat
  const rig = poseRig(actor, root)
  const ride = riding && bicycle(root, rig.joints)
  const stride = createGait()
  const shadow = walkerShadow(scene, layout, u, keep)
  return {
    root,
    shadow,
    animate(p, dt, time, distance) {
      const g = stride.advance(dt, p, layout.floorHeight)
      root.position.set(p.x, g.floor, p.z)
      if (ride) {
        root.rotation.y = p.yaw + Math.PI
        ride(distance)
      } else {
        rig.animate(g, dt, time, 'auto', false, u.climateWind.value.y, false, g.heading)
      }
      shadow.paint(root, rig.joints, time, 0.82, empty)
    },
  }
}

// Keep the simulation on the campus clock. Only people near the viewer own
// skinned meshes. Retaining assignments avoids changing outfits when passing.
export async function campusLife(ctx) {
  const { scene, u, signal, layout, keep } = ctx
  const templates = await Promise.all(
    ['student', 'denim', 'cream'].map((kind) => pedestrianModel(kind, signal)),
  )
  signal.throwIfAborted()
  for (const model of templates)
    model.traverse((obj) => {
      if (obj.geometry) keep(obj.geometry)
    })
  const group = new T.Group()
  group.name = 'Campus life'
  scene.add(group)
  const routes = campusRoutes(layout.blocked).map((route) => ({ ...route, delay: 0 }))
  const station = (path) => path.initial * path.length + (time - path.delay) * path.speed
  const pool = []
  const centre = new T.Vector3(Infinity, 0, 0)
  let sampled = -1,
    time = 0
  function create(type) {
    const index = pool.length
    const actor = type === 'bus' ? shuttle() : student(templates[index % 3], index, type === 'bike', ctx)
    actor.type = type
    actor.root.name = 'Campus ' + type
    actor.root.traverse((o) => {
      if (o.isMesh && !o.material.transparent) o.receiveShadow = true
    })
    useCascades(scene, actor.root)
    group.add(actor.root)
    pool.push(actor)
    return actor
  }
  function choose(eye) {
    const around = []
    const badWeather = u.climateWeather.value.y > 0.45 || u.climateSurface.value.x > 0.3
    for (const [id, path] of routes.entries()) {
      if (badWeather && path.kind !== 'bus') continue
      if (u.climateDay.value.z > 0.75 && path.kind !== 'bus' && (id % 3 || path.kind === 'run')) continue
      const { x, z } = routePose(path, station(path))
      const distance = (x - eye.x) ** 2 + (z - eye.z) ** 2
      if (distance < (path.kind === 'bus' ? 118 : 68) ** 2)
        around.push({ path, distance, type: path.kind === 'run' ? 'walk' : path.kind })
    }
    const quota = { walk: 12, bike: 2, bus: 2 }
    const chosen = around.sort((a, b) => a.distance - b.distance).filter(({ type }) => quota[type]-- > 0)
    for (const actor of pool) {
      if (chosen.some(({ path }) => actor.path === path)) continue
      actor.path = null
      actor.root.visible = false
      if (actor.shadow) actor.shadow.mesh.visible = false
    }
    for (const { path, type } of chosen) {
      if (pool.some((o) => o.path === path)) continue
      const actor = pool.find((o) => o.type === type && !o.path) ?? create(type)
      actor.path = path
      actor.root.visible = true
    }
  }
  return (eye, dt, enabled, photographing) => {
    const active = enabled && eye.y < 72
    if (!active) {
      if (group.visible) for (const o of pool) if (o.shadow) o.shadow.mesh.visible = false
      group.visible = false
      sampled = -1
      return
    }
    group.visible = true
    time += dt
    if (time - sampled > 0.35 || centre.distanceToSquared(eye) > 12 ** 2) {
      sampled = time
      centre.copy(eye)
      choose(eye)
    }
    for (const actor of pool) {
      const path = actor.path
      if (!path) continue
      const distance = station(path)
      const p = routePose(path, distance)
      // Keep passing students from clipping the lens or obscuring a photo.
      const gap = photographing ? 5 : actor.type === 'bus' ? 1.6 : 0.7
      const height = eye.y - layout.floorHeight(p.x, p.z)
      actor.root.visible = (eye.x - p.x) ** 2 + (eye.z - p.z) ** 2 + (height - 1.6) ** 2 > gap * gap
      if (!actor.root.visible) {
        if (actor.shadow) actor.shadow.mesh.visible = false
        continue
      }
      // Brake before a visitor standing in the lane. Preserve accumulated
      // delay when the actor leaves the near-field pool.
      if (actor.type !== 'walk' && height < 3.1) {
        const dx = p.x - eye.x,
          dz = p.z - eye.z
        const along = dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)
        const across = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)
        const bus = actor.type === 'bus'
        if (along >= 0 && Math.abs(across) < (bus ? 1.48 : 0.81))
          path.delay += dt * (1 - T.MathUtils.smoothstep(along, bus ? 3.2 : 1.65, bus ? 9 : 5))
      }
      if (actor.type === 'bus') {
        actor.root.position.set(p.x, layout.floorHeight(p.x, p.z), p.z)
        actor.root.rotation.y = p.yaw + Math.PI
        actor.move(distance, u.climateDay.value.w)
      } else actor.animate(p, dt, time, distance)
    }
  }
}
