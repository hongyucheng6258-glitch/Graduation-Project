import * as T from 'three'
import { SERVICES } from './campus-data.js'
import {
  home,
  places,
  approach,
  placeFor,
  locationAt,
  offset,
  createGround,
  distance,
} from './campus-layout.js'
import { createArt } from './campus-art.js'
import { buildWorld } from './campus-world.js'
import { loadCampusModels, plantTrees } from './campus-models.js'
import { campusLife } from './campus-life.js'
import { buildRoom } from './campus-room.js'
import { configureRendering, createSkyMaterial, qualityFor } from './campus-rendering.js'
import { routeVisual } from './campus-route-visual.js'

const clamp = T.MathUtils.clamp
const eye = 1.65
const angle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t
const face = (p, q) => Math.atan2(q.x - p.x, p.z - q.z)

export function createCampusScene({
  container,
  labels,
  services = SERVICES,
  onEnter,
  onRoomInteract,
  onRoomHover,
  onNavigate,
  onPosition,
  onPlace,
  onError,
}) {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  const canvas = renderer.domElement
  canvas.className = 'campus-canvas'
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none'
  container.append(canvas)
  const world = new T.Scene(),
    camera = new T.PerspectiveCamera(56, 1, 0.06, 360)
  const keys = new Set(),
    listeners = [],
    ground = createGround()
  const ray = new T.Raycaster(),
    pointer = new T.Vector2()
  const user = { ...home }
  let insideId = null,
    aerial = false,
    comfort = false,
    paused = true,
    disposed = false,
    dirty = true
  let quality = 'balanced'
  let hoveredStationId=null
  let drag = null,
    stick = null,
    plan = null,
    last = performance.now(),
    raf = 0,
    frameTime = 0
  const art = createArt((path) => {
    if (path.endsWith('/leaves.webp')) renderer.shadowMap.needsUpdate = true
    dirty = true
    schedule()
  })
  const loading = loadCampusModels(art)
  const rendering=configureRendering(renderer,world)
  const sky=art.mesh(world,new T.SphereGeometry(245,40,24),art.keep(createSkyMaterial()),0,0,0)
  const outdoors=buildWorld(world,art,ground)
  const {targets,water}=outdoors
  const routeGuide=routeVisual(world,art)
  let updateTrees, updatePeople, modelsLoaded, campusTime = 0
  const ready = loading.then(models => {
    if (disposed) return
    updateTrees = plantTrees(world, art, outdoors.trees, models)
    if (!updateTrees) outdoors.fallbackTrees()
    updatePeople = campusLife(world, art, models)
    modelsLoaded = Object.keys(models)
    renderer.shadowMap.needsUpdate = true
    dirty = true
    schedule()
  })
  const room = buildRoom(art)
  const pins = places.map((p) => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'place-pin'
    btn.hidden = true
    btn.textContent = p.name
    btn.onclick = () => visit(p)
    labels.append(btn)
    const point = p.width ? offset(p, 0, 9) : p
    return { p, btn, point: new T.Vector3(point.x, p.width ? 6.5 : p.id === 'hub' ? 2.65 : 3, point.z) }
  })
  function listen(el, event, handler) {
    el.addEventListener(event, handler)
    listeners.push(() => el.removeEventListener(event, handler))
  }
  function location() {
    return insideId ? placeFor(insideId) : locationAt(user)
  }
  let lastReport
  function report() {
    const signature = [insideId, user.x, user.z, user.yaw, aerial].join()
    if (lastReport === signature) return
    lastReport = signature
    const p = location()
    onPosition?.({
      zone: p.id,
      aerial,
      near: !insideId && !aerial && distance(user, approach(p)) < 5 ? p.id : null,
      x: insideId ? approach(p).x : user.x,
      z: insideId ? approach(p).z : user.z,
      yaw: user.yaw,
    })
  }
  function updateLabels() {
    const width = container.clientWidth,
      height = container.clientHeight
    const shown = []
    for (const { p, btn, point } of pins) {
      btn.hidden = true
      if (paused || insideId || plan) continue
      const q = point.clone().project(camera)
      const x = (q.x + 1) * width * 0.5,
        y = (1 - q.y) * height * 0.5
      if (q.z > 1 || q.z < -1 || x < 62 || x > width - 62 || y < 98 || y > height - 96) continue
      if (!aerial && (distance(p, user) > 49 || !p.services.length || (!p.width && distance(p, user) > 14)))
        continue
      if (shown.some((t) => Math.abs(t.x - x) < 122 && Math.abs(t.y - y) < 56)) continue
      shown.push({ x, y })
      btn.hidden = false
      btn.style.left = x + 'px'
      btn.style.top = y + 'px'
    }
  }
  let lastLabels
  function draw() {
    if (disposed) return
    if (aerial) {
      const tall = camera.aspect < 1
      camera.position.set(0, tall ? 110 : 63, tall ? 88 : 70)
      camera.lookAt(0, 0, tall ? 0 : -4)
    } else {
      camera.position.set(user.x, eye + (plan?.lift || 0), user.z)
      camera.rotation.set(user.pitch, -user.yaw, 0, 'YXZ')
    }
    const intendedFov=camera.aspect<1?(insideId&&insideId!=='partner'?79:76):(insideId&&insideId!=='partner'?62:56)
    if(camera.fov!==intendedFov){camera.fov=intendedFov;camera.updateProjectionMatrix()}
    sky.position.copy(camera.position)
    camera.updateMatrixWorld()
    if (!insideId) {
      outdoors.updateDetail(camera.position, aerial)
      if (updateTrees) updateTrees(campusTime)
      updatePeople?.(plan?.intro ? plan.elapsed - plan.duration : campusTime, camera, aerial, quality)
    }
    const displayed=insideId ? room.scene : world
    if (insideId && !displayed.environment) displayed.environment=world.environment
    renderer.render(displayed, camera)
    const signature = [
      camera.aspect,
      insideId,
      user.x,
      user.z,
      user.pitch,
      user.yaw,
      aerial,
      paused,
      !!plan,
    ].join()
    if (signature !== lastLabels) {
      updateLabels()
      lastLabels = signature
    }
    report()
    dirty = false
  }
  function cancelNavigation() {
    if (!plan) return
    if (plan.intro) Object.assign(user, home)
    plan = null
    routeGuide.hide()
    onNavigate?.({ phase: 'idle' })
    dirty = true
  }
  function setHover(station=null){
    const id=station?.id||null
    if(id===hoveredStationId)return
    hoveredStationId=id
    onRoomHover?.(station)
  }
  function resetInput() {
    setHover()
    keys.clear()
    drag = null
    stick = null
  }
  function goHall() {
    cancelNavigation()
    resetInput()
    insideId = null
    aerial = false
    Object.assign(user, home)
    renderer.shadowMap.needsUpdate=true
    dirty = true
    schedule()
  }
  function start() {
    goHall()
    if (!comfort) {
      plan = { intro: true, elapsed: 0, duration: 4.2, lift: 44 }
      Object.assign(user, { x: 0, z: 60, pitch: -0.59, yaw: 0 })
      onNavigate?.({ phase: 'intro', progress: 0 })
    }
  }
  function setAerial(value) {
    cancelNavigation()
    resetInput()
    if (insideId) exit()
    aerial = value
    dirty = true
    schedule()
  }
  function exit() {
    const p = placeFor(insideId)
    if (!p) return
    insideId = null
    Object.assign(user, approach(p), { pitch: 0.08, yaw: -p.angle })
    renderer.shadowMap.needsUpdate=true
    resetInput()
    dirty = true
    schedule()
  }
  function finish() {
    if (!plan) return
    const { intro, p, id } = plan
    plan = null
    routeGuide.hide()
    onNavigate?.({ phase: 'idle' })
    if (intro) Object.assign(user, home)
    else {
      Object.assign(user, approach(p), { pitch: 0.06, yaw: -p.angle })
      if (id) {
        insideId = id
        room.present(services.find((item) => item.id === id))
        renderer.shadowMap.needsUpdate=true
        art.setQuality(qualityFor(quality))
        room.setQuality(qualityFor(quality))
        Object.assign(user,room.entry())
        onEnter?.(id)
      } else if (p.services.length) onPlace?.(p.id)
    }
    dirty = true
    schedule()
  }
  function travel(p, id, instant) {
    cancelNavigation()
    resetInput()
    if (insideId) exit()
    aerial = false
    const dest = approach(p)
    const route = ground.path({ ...user }, dest)
    const pts = route || [dest]
    let total = 0
    for (let i = 1; i < pts.length; i++) total += distance(pts[i - 1], pts[i])
    plan = {
      p,
      id,
      pts,
      total,
      duration: clamp(total / 8, 1.5, 7),
      elapsed: 0,
      yaw: user.yaw,
      pitch: user.pitch,
    }
    if (comfort || instant || !route || total < 1) finish()
    else {
      routeGuide.show(pts)
      onNavigate?.({ phase: 'walking', id, name: p.name, progress: 0, distance: total })
    }
    dirty = true
    schedule()
    return true
  }
  function visit(p) {
    return travel(p, null, false)
  }
  function navigate(id, { instant = false } = {}) {
    return services.some((s) => s.id === id) && travel(placeFor(id), id, instant)
  }
  function advance(dt) {
    const m = plan
    m.elapsed += dt
    const t = Math.min(1, m.elapsed / m.duration),
      f = t * t * (3 - 2 * t)
    if (t >= 1) {
      finish()
      return
    }
    if (m.intro) {
      m.lift = 44 * (1 - f) ** 2
      Object.assign(user, { x: home.x * f, z: 60 + (home.z - 60) * f, pitch: -0.59 + (home.pitch + 0.59) * f, yaw: home.yaw * f })
    } else {
      let remaining = f * m.total
      for (let i = 1; i < m.pts.length; i++) {
        const a = m.pts[i - 1],
          b = m.pts[i],
          len = distance(a, b)
        if (!len || remaining > len) {
          remaining -= len
          continue
        }
        const k = remaining / len
        user.x = a.x + (b.x - a.x) * k
        user.z = a.z + (b.z - a.z) * k
        // Face the approaching waypoint, blend the turn near its end, and face the entrance last.
        const next=m.pts[i+1]
        const look=next ? angle(face(a,b),face(b,next),T.MathUtils.smoothstep(k,.74,1)) : angle(face(a,b),-m.p.angle,T.MathUtils.smoothstep(k,.66,1))
        user.yaw = angle(user.yaw,look,Math.min(1,dt*5.5))

        user.pitch = m.pitch * (1 - f) + 0.06 * f
        break
      }
    }
    onNavigate?.({ phase: m.intro ? 'intro' : 'walking', id: m.id, name: m.p?.name, progress: t, distance:m.total===undefined?undefined:m.total*(1-f) })
  }
  function move(dt) {
    if (aerial) return false
    const forward = Number(keys.has('w')) - Number(keys.has('s')) - (stick?.y || 0)
    const right = Number(keys.has('d')) - Number(keys.has('a')) + (stick?.x || 0)
    if (!forward && !right) return false
    cancelNavigation()
    const speed = ((keys.has('shift') ? 8 : 4) * dt) / Math.max(1, Math.hypot(right, forward))
    const c = Math.cos(user.yaw),
      s = Math.sin(user.yaw)
    const x = user.x + speed * (s * forward + c * right),
      z = user.z + speed * (s * right - c * forward)
    const valid = insideId ? room.walkable : ground.walkable
    if (valid(x, user.z)) user.x = x
    if (valid(user.x, z)) user.z = z
    return true
  }
  function active() {
    return !paused && !disposed && !document.hidden
  }
  function schedule(continuing = false) {
    if (!raf && !disposed && !document.hidden) {
      if (!continuing) last = performance.now()
      raf = requestAnimationFrame(tick)
    }
  }
  function tick(now) {
    raf = 0
    if (disposed) return
    const elapsed = Math.max(0, (now - last) / 1000)
    const dt = Math.min(0.12, elapsed)
    last = now
    if (active()) {
      if (move(dt)) dirty = true
      if (plan) {
        advance(elapsed)
        dirty = true
      }
      if (!comfort && !insideId && !aerial && now - frameTime > qualityFor(quality).interval) {
        if (!plan?.intro) campusTime += Math.min(.25, (now - frameTime) / 1000)
        water.uniforms.time.value = now / 1100
        dirty = true
        frameTime = now
      }
    }
    if (dirty && modelsLoaded) draw()
    if (active() && (keys.size || stick || plan || (!comfort && !insideId && !aerial))) schedule(true)
  }
  listen(window, 'keydown', (e) => {
    if (
      !active() ||
      e.target.closest?.('input,select,textarea,[contenteditable=true]') ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    )
      return
    const key = e.key.toLowerCase()
    if (['w', 'a', 's', 'd', 'shift'].includes(key)) {
      keys.add(key)
      schedule()
    }
    if (key === 'e' && !e.repeat) {
      if (insideId) onRoomInteract?.(insideId)
      else if (!aerial && distance(user, approach(location())) < 5) visit(location())
    }
  })
  listen(window, 'keyup', (e) => keys.delete(e.key.toLowerCase()))
  listen(window, 'blur', resetInput)
  listen(document, 'visibilitychange', () => {
    resetInput()
    last = performance.now()
    schedule()
  })
  function pick(e) {
    const rect = canvas.getBoundingClientRect()
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((e.clientY - rect.top) / rect.height) * 2)
    ray.setFromCamera(pointer, camera)
    return ray.intersectObjects(insideId ? room.targets : targets, false)[0]?.object
  }
  listen(canvas, 'pointerdown', (e) => {
    if (!active() || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false }
  })
  listen(canvas, 'pointermove', (e) => {
    if (!active()) return
    if (!drag) {
      const hit=pick(e)
      canvas.style.cursor=hit?'pointer':aerial?'default':'grab'
      if(insideId)setHover(hit?.userData.station||null)
      return
    }
    if (drag.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < 4) return
    Object.assign(drag, { x: e.clientX, y: e.clientY, moved: true })
    setHover()
    if (!aerial) {
      cancelNavigation()
      user.yaw -= dx * 0.004
      user.pitch = clamp(user.pitch + dy * 0.004, -1.18, 1.18)
      dirty = true
      schedule()
    }
  })
  listen(canvas, 'pointerup', (e) => {
    if (drag?.id !== e.pointerId) return
    if (active() && !drag.moved) {
      const hit = pick(e)
      if (hit) {
        if(insideId && hit.userData.station?.serviceId===insideId) onRoomInteract?.(insideId,hit.userData.station)
        else if(!insideId)visit(hit.userData.place)
      }
    }
    drag = null
  })
  listen(canvas, 'pointercancel', () => {
    drag = null
    setHover()
  })
  listen(canvas,'pointerleave',()=>{if(!drag)setHover()})
  listen(canvas, 'webglcontextlost', (e) => {
    e.preventDefault()
    paused = true
    onError?.(new Error('图形连接已中断，请重新加载校园。'))
  })
  function resize() {
    const w = container.clientWidth,
      h = container.clientHeight
    if (!w || !h || disposed) return
    lastLabels = null
    const profile=qualityFor(quality)
    const ratio=Math.min(devicePixelRatio||1,profile.dpr)
    renderer.setPixelRatio(Math.min(Math.sqrt(profile.pixels / (w * h)), ratio))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = w < h ? 76 : 56
    camera.updateProjectionMatrix()
    dirty = true
    schedule()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  resize()
  return {
    ready,
    start,
    goHall,
    navigate,
    exit,
    setAerial,
    cancelNavigation,
    skipNavigation(){if(plan)finish()},
    visit(id) {
      const p = placeFor(id)
      if (p) visit(p)
    },
    setStick(value) {
      stick = value
      schedule()
    },
    setQuality(value) {
      quality = ['low','balanced','high'].includes(value) ? value : 'balanced'
      const profile=qualityFor(quality)
      rendering.setQuality(profile)
      outdoors.setQuality(profile)
      art.setQuality(profile)
      room.setQuality(profile)
      resize()
    },
    setPaused(value) {
      paused = !!value
      resetInput()
      last = performance.now()
      if (paused)
        pins.forEach(({ btn }) => {
          btn.hidden = true
        })
      else if (!dirty) updateLabels()
      schedule()
    },
    setComfort(value) {
      comfort = !!value
      if (comfort && plan) finish()
      dirty = true
      schedule()
    },
    restoreState(state = {}) {
      goHall()
      if (state.insideId) navigate(state.insideId, { instant: true })
      const [x, , z] = state.pos || state.position || []
      if (Number.isFinite(x) && Number.isFinite(z) && (insideId?room.walkable(x,z):ground.walkable(x, z)))
        Object.assign(user, { x, z })
      if (Number.isFinite(state.yaw)) user.yaw = state.yaw
      if (Number.isFinite(state.pitch)) user.pitch = clamp(state.pitch, -1.18, 1.18)
      return !disposed
    },
    getDebug() {
      const rect=canvas.getBoundingClientRect()
      const roomStations=insideId?room.targets.flatMap(object=>{
        const station=object.userData.station
        if(!station)return []
        const q=object.getWorldPosition(new T.Vector3()).project(camera)
        return [{...station,x:rect.left+(q.x+1)*rect.width/2,y:rect.top+(1-q.y)*rect.height/2,
          visible:q.z>-1&&q.z<1&&Math.abs(q.x)<1&&Math.abs(q.y)<1}]
      }):[]
      return {
        insideId,
        roomLayout:insideId?room.layout:null,
        assets: modelsLoaded,
        loadedRooms:room.loadedCount,
        roomStations,
        hoveredStationId,
        pos: [user.x, eye, user.z],
        yaw: user.yaw,
        pitch: user.pitch,
        zone: location().id,
        aerial,
        comfort,
        paused,
        phase: plan ? 'walking' : 'idle',
        labels: pins.filter((pin) => !pin.btn.hidden).map((pin) => pin.p.id),
        quality,
        detailZones:outdoors.detailZones(),
        routeDistance: plan?.total || 0,
        pixelRatio:renderer.getPixelRatio(),
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        textures:renderer.info.memory.textures,
        geometries:renderer.info.memory.geometries,
      }
    },
    destroy() {
      if (disposed) return
      disposed = true
      cancelAnimationFrame(raf)
      observer.disconnect()
      listeners.forEach((remove) => remove())
      pins.forEach((pin) => pin.btn.remove())
      art.destroy()
      rendering.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
