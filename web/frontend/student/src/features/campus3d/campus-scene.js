import { createTour, landing } from './campus-tour.js'
import * as T from 'three'
import { SERVICES } from './campus-data.js'
import {
  home,
  approach,
  placeFor,
  locationAt,
  createGround,
  distance,
  groundHeight,
  terrace,
} from './campus-layout.js'
import { conversationCamera } from './campus-conversation.js'
import { createArt } from './campus-art.js'
import { buildWorld } from './campus-world.js'
import { loadTextiles } from './campus-textiles.js'
import { loadCampusModels, plantTrees } from './campus-models.js'
import { plantGardens } from './campus-planting.js'
import { campusLife } from './campus-life.js'
import { buildRoom } from './campus-room.js'
import {
  configureRendering,
  createSkyMaterial,
  qualityFor,
  QUALITY,
  lightPalette,
} from './campus-rendering.js'
import { routeVisual } from './campus-route-visual.js'
import { buildAmenities, campusPins } from './campus-pins.js'
import {
  clamp,
  turn,
  heading,
  smooth,
  sweep,
  advanceRoute,
  makeRoute,
  followRoute,
  chaseDistance,
  deviceQuality,
  createFrameBudget,
} from './campus-motion.js'

const eye = 1.65
export function createCampusScene({
  container,
  labels,
  services = SERVICES,
  onEnter,
  onRoomInteract,
  onRoomHover,
  onFocusStation,
  onNavigate,
  onPosition,
  onPlace,
  onAction,
  onError,
}) {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  const canvas = renderer.domElement
  canvas.className = 'campus-canvas'
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none'
  container.append(canvas)
  const world = new T.Scene(),
    camera = new T.PerspectiveCamera(56, 1, 0.06, 360)
  // The outdoor root never moves. Do not force the static sets and hidden
  // character rigs to recalculate their world matrices on each render.
  world.matrixAutoUpdate = false
  const ray = new T.Raycaster(),
    pointer = new T.Vector2()
  const user = { ...home },
    keys = new Set(),
    listeners = [],
    ground = createGround()
  const budget = createFrameBudget()
  let tour = null
  const conversation = conversationCamera()
  const suggested = deviceQuality({
    cores: navigator.hardwareConcurrency || 4,
    memory: navigator.deviceMemory || 8,
    coarse: matchMedia('(pointer: coarse)').matches,
    maxTextureSize: renderer.capabilities.maxTextureSize,
  })
  let quality = 'balanced',
    adaptive = false,
    daypart = 'day',
    fps = 0
  let disposed = false,
    paused = true,
    dirty = true,
    comfort = false,
    aerial = false,
    photo = false,
    zoom = 1
  let focus = null,
    insideId = null,
    hoveredStationId = null,
    plan = null,
    seat = null,
    riding = false,
    third = false
  let stick = null,
    drag = null,
    raf = 0,
    last = performance.now(),
    frameTime = 0,
    drawTime = 0,
    talking = false,
    campusTime = 0
  let updateGardens, updateTrees, updatePeople, modelsLoaded, lastReport, lastLabels
  let vx = 0,
    vz = 0,
    avatarYaw = home.yaw,
    pace = 0,
    camDistance = 0,
    followDistance = 3.6
  const orbit = { promenade: false, azimuth: 0, elevation: 0.88, scale: 1, x: -5, z: -5 }
  const art = createArt((path) => {
    if (path.endsWith('/leaves.webp') || path.includes('/models/campus/'))
      renderer.shadowMap.needsUpdate = true
    invalidate()
  })
  let refine
  const loading = loadCampusModels(art, (start) => (refine = start))
  const textiles = loadTextiles(art, renderer, invalidate)
  const rendering = configureRendering(renderer, world)
  const sky = art.mesh(world, new T.SphereGeometry(245, 40, 24), art.keep(createSkyMaterial()), 0, 0, 0)
  const outdoors = buildWorld(world, art, ground)
  const routeGuide = routeVisual(world, art)
  const amenities = buildAmenities(world, art, ground)
  const pins = campusPins(container, labels, amenities, interact, outdoors.targets)
  const room = buildRoom(art)
  const ready = loading.then((models) => {
    if (disposed) return
    outdoors.install(models)
    updateGardens = plantGardens(world, art, models, outdoors.trees)
    updateTrees = plantTrees(
      world,
      art,
      updateGardens ? outdoors.trees.filter((t) => !t.willow) : outdoors.trees,
      models,
    )
    if (!updateTrees) outdoors.fallbackTrees()
    if (outdoors.hasTerrace)
      for (const [i, table] of terrace.entries()) {
        amenities.push({
          ...table.chairs[0],
          id: 'terrace-' + i,
          type: 'seat',
          name: '露台小坐',
          icon: 'leaf',
          radius: 1.57,
          reach: 3.5,
          y: 1.16,
        })
      }
    updatePeople = campusLife(world, art, models, outdoors.hasTerrace, ground)
    // Fixed guides occupy space on both the walking surface and the route planner.
    for (const { x, z } of updatePeople.npcs) ground.disks.push({ x, z, r: 0.65 })
    pins.attachPeople(updatePeople.npcs)
    modelsLoaded = Object.keys(models)
    setTimeOfDay(daypart)
  })

  function listen(el, event, handler, options) {
    el.addEventListener(event, handler, options)
    listeners.push(() => el.removeEventListener(event, handler, options))
  }
  function location() {
    return insideId ? placeFor(insideId) : locationAt(user)
  }
  function nearby() {
    if (insideId || aerial || photo || plan) return null
    if (seat) return { id: 'stand', type: 'stand', name: '起身' }
    let nearest = null,
      best = Infinity
    for (const item of amenities) {
      if (riding) break
      const d = distance(user, item)
      if (d < item.radius && d < best) {
        nearest = item
        best = d
      }
    }
    const p = location()
    if (p.services.length && distance(user, approach(p)) < 4.85 && !nearest)
      return { id: p.id, type: 'place', name: '进入' + p.name }
    if (riding) return { id: 'park', type: 'bike', name: '下车' }
    return nearest
  }
  function report() {
    const signature = [
      insideId,
      user.x,
      user.z,
      user.yaw,
      aerial,
      orbit.promenade,
      third,
      !!seat,
      riding,
      !!plan,
      photo,
    ].join()
    if (lastReport === signature) return
    lastReport = signature
    const p = location(),
      action = nearby()
    const pos = insideId ? approach(p) : user
    onPosition?.({
      zone: p.id,
      aerial,
      panorama: aerial && orbit.promenade,
      third,
      riding,
      seated: !!seat,
      action,
      near: !insideId && !aerial && distance(user, approach(p)) < 4.85 ? p.id : null,
      x: pos.x,
      z: pos.z,
      yaw: user.yaw,
    })
  }
  function setTimeOfDay(value) {
    daypart = ['dawn', 'dusk', 'night'].includes(value) ? value : 'day'
    rendering.setTimeOfDay(daypart)
    outdoors.setTimeOfDay?.(daypart)
    updateTrees?.setTimeOfDay?.(daypart)
    updatePeople?.setTimeOfDay?.(daypart)
    invalidate()
  }
  function poseCamera(dt) {
    if (tour) {
      tour.frame(camera)
      sky.scale.setScalar(1.7)
      world.fog.density = lightPalette(daypart).haze * (tour.stop.air ? 0.65 : 1)
      return
    }
    const portrait = camera.aspect < 1
    const baseFov = portrait
      ? insideId && insideId !== 'partner'
        ? 79
        : 76
      : insideId && insideId !== 'partner'
        ? 62
        : 56
    const panorama = aerial && orbit.promenade
    const frame = panorama ? (portrait ? 54 : 43) : baseFov
    const fov = photo ? frame / zoom : frame
    const far = aerial ? 515 : 360
    if (camera.fov !== fov || camera.far !== far) {
      camera.fov = fov
      camera.far = far
      camera.updateProjectionMatrix()
      sky.scale.setScalar(aerial ? 2 : 1)
    }
    if (aerial) {
      // Reserve space for both the athletics field and the east facade on narrow screens.
      const span = 70
      const radius =
        (panorama ? 74 : clamp(span / (Math.tan((baseFov * Math.PI) / 360) * camera.aspect), 105, 208)) *
        orbit.scale
      world.fog.density = lightPalette(daypart).haze * Math.min(0.68, 52 / radius)
      const angle = portrait && !panorama ? Math.min(1.48, orbit.elevation + 0.19) : orbit.elevation
      const reach = radius * Math.cos(angle)
      camera.position.set(
        orbit.x - Math.sin(orbit.azimuth) * reach,
        radius * Math.sin(angle) + (panorama ? 2.1 : 0),
        orbit.z + Math.cos(orbit.azimuth) * reach,
      )
      camera.lookAt(orbit.x, panorama ? 2.1 : 0, orbit.z)
      return
    }
    world.fog.density = lightPalette(daypart).haze
    const elevation = insideId ? 0 : groundHeight(user.x, user.z)
    const follow = !insideId && !plan?.intro && (third || riding)
    const y = (seat ? 1.21 : eye) + elevation + (plan?.lift || 0)
    if (follow) {
      let target = seat ? followDistance : chaseDistance(user, followDistance, ground.walkable)
      if (seat?.circular) {
        // Keep a freely orbiting camera out of the trunk, including at maximum zoom.
        const toCentre = user.x * Math.sin(user.yaw) - user.z * Math.cos(user.yaw)
        const chord = 1.62 ** 2 - (user.x ** 2 + user.z ** 2 - toCentre ** 2)
        if (toCentre > 0 && chord > 0) target = Math.min(target, toCentre - Math.sqrt(chord))
      }
      camDistance = comfort || camDistance === 0 ? target : Math.min(target, camDistance + dt * 6)
      const pitch = clamp(user.pitch - 0.21, -1.03, 0.22)
      const offset = camDistance * Math.cos(pitch)
      camera.position.set(
        user.x - Math.sin(user.yaw) * offset,
        Math.max(0.64, y + 0.42 - Math.sin(pitch) * camDistance),
        user.z + Math.cos(user.yaw) * offset,
      )
      // Keep the rear wheel in frame and avoid cropping the avatar when zooming.
      const tilt = (riding ? 0.225 : 0.148) + Math.max(0, 3.6 - camDistance) * 0.08
      camera.rotation.set(pitch - tilt, -user.yaw, 0, 'YXZ')
    } else {
      camera.position.set(user.x, y, user.z)
      camera.rotation.set(user.pitch, -user.yaw, 0, 'YXZ')
    }
  }
  function draw(now = performance.now()) {
    if (disposed) return
    const dt = clamp((now - drawTime) / 1000, 0, 0.12)
    drawTime = now
    dirty = false
    conversation.update(dt, !insideId && !aerial && !seat && !photo && !riding && !plan && !comfort)
    poseCamera(dt)
    if (!tour && conversation.weight > 0) conversation.frame(camera, user, eye + groundHeight(user.x, user.z))
    camera.updateMatrixWorld()
    if (!insideId) {
      sky.position.copy(camera.position)
      sky.material.uniforms.time.value = campusTime
      const air = tour ? !!tour.stop.air : aerial
      outdoors.updateDetail(camera.position, air, dt, tour ? camera.position : user, comfort)
      updateGardens?.(campusTime, camera, air, quality)
      if (updateTrees) updateTrees(campusTime, camera, air, quality)
      updatePeople?.player?.(
        {
          visible:
            !tour &&
            !aerial &&
            !plan?.intro &&
            (third || riding) &&
            camDistance * (1 - conversation.weight) > 0.8,
          x: user.x,
          z: user.z,
          y: 0.05 + groundHeight(user.x, user.z),
          yaw: seat ? seat.yaw : avatarYaw,
          speed: pace,
          riding,
          seated: !!seat,
        },
        campusTime,
      )
      updatePeople?.(
        plan?.intro ? plan.elapsed - plan.duration : campusTime,
        camera,
        air,
        quality,
        air && (!!tour || orbit.promenade),
      )
    }
    const displayed = insideId ? room.scene : world
    if (insideId && !displayed.environment) displayed.environment = world.environment
    renderer.render(displayed, camera)
    if (refine) {
      const start = refine
      refine = null
      // Defer decoding until the initial frame has actually been submitted.
      setTimeout(() => {
        if (disposed) return
        textiles()
        start((key, model) => {
          if (disposed) return
          updatePeople.upgrade(key.replace('Detail', ''), model)
          modelsLoaded.push(key)
          invalidate()
        }).catch(() => {
          if (!disposed) console.warn('近景人物加载中断，已保留中景人物')
        })
      }, 0)
    }
    if (tour) return
    const blocked = paused || insideId || !!plan || photo || (aerial && orbit.promenade)
    const signature = [
      camera.aspect,
      insideId,
      user.x,
      user.z,
      user.pitch,
      user.yaw,
      aerial,
      !!blocked,
      third,
      riding,
      !!seat,
      camDistance,
      orbit.promenade,
      orbit.azimuth,
      orbit.elevation,
      orbit.scale,
      orbit.x,
      orbit.z,
    ].join()
    if (signature !== lastLabels) {
      pins.update(camera, user, aerial, { blocked, seated: !!seat, riding })
      lastLabels = signature
    }
    report()
  }
  function invalidate() {
    dirty = true
    schedule()
  }
  function setHover(station = null) {
    const id = station?.id || null
    if (hoveredStationId === id) return
    hoveredStationId = id
    onRoomHover?.(station)
  }
  function clearFocus() {
    if (!focus) return
    focus = null
    onFocusStation?.('')
  }
  function focusStation(label) {
    if (!insideId || !active()) return
    let point,
      best = Infinity
    for (const mesh of room.targets) {
      if (mesh.userData.station?.label !== label) continue
      const center = mesh.getWorldPosition(new T.Vector3())
      // Some facilities have both an invisible hit box and a visible sign.
      const cost = distance(user, center) + (mesh.material.visible ? 0 : 10)
      if (cost < best) {
        point = center
        best = cost
      }
    }
    if (!point) return
    turnTowards(point, clamp(Math.atan2(point.y - eye, distance(user, point)), -1.18, 1.18), label)
  }
  function alignRoute() {
    if (plan?.mode === 'manual' && active()) turnTowards(plan.points[plan.next], -0.08)
  }
  function turnTowards(point, pitch, label = '') {
    resetInput()
    focus = { yaw: heading(user, point), pitch, fromYaw: user.yaw, fromPitch: user.pitch, progress: 0, label }
    onFocusStation?.('')
    if (comfort) updateFocus(1)
    invalidate()
  }
  function updateFocus(dt) {
    const f = focus
    f.progress = Math.min(1, f.progress + dt / 0.42)
    const t = smooth(f.progress)
    user.yaw = turn(f.fromYaw, f.yaw, t)
    user.pitch = f.fromPitch + (f.pitch - f.fromPitch) * t
    if (!f.label) avatarYaw = user.yaw
    if (t === 1) onFocusStation?.(f.label)
    dirty = true
  }
  const touches = new Map()
  let lastPinch = 0
  function resetInput() {
    keys.clear()
    drag = null
    stick = null
    touches.clear()
    lastPinch = 0
    vx = vz = pace = 0
    setHover()
  }
  function stand() {
    if (!seat) return
    Object.assign(user, seat.returnTo)
    avatarYaw = user.yaw
    seat = null
    invalidate()
  }
  function toggleBike() {
    if (insideId || aerial || plan?.intro) return
    stand()
    riding = !riding
    avatarYaw = user.yaw
    resetInput()
    invalidate()
  }
  function setThird(value) {
    if (insideId) return
    if (aerial) setAerial(false)
    riding = false
    third = !!value
    if (seat) user.yaw = seat.yaw + (third ? seat.sideView : 0)
    avatarYaw = user.yaw
    camDistance = 0
    invalidate()
  }
  function interact(item = nearby()) {
    if (!item || paused || photo) return
    if (item.type === 'place') {
      const p = placeFor(item.id)
      if (!aerial && distance(user, approach(p)) < 4.85 && p.services.length) onPlace?.(p.id)
      else visit(p)
    } else if (item.type === 'seat') {
      seat = {
        returnTo: { ...user },
        yaw: item.yaw ?? 0,
        circular: item.id?.startsWith('grove-seat-'),
        sideView: item.yaw == null ? 0.93 : 1.96,
      }
      Object.assign(user, {
        x: item.x,
        z: item.z,
        pitch: third ? -0.09 : 0.04,
        yaw: seat.yaw + (third ? seat.sideView : 0),
      })
      resetInput()
    } else if (item.type === 'stand') stand()
    else if (item.type === 'bike') toggleBike()
    else if (item.type === 'npc' || item.type === 'board') onAction?.(item)
    invalidate()
  }
  function cancelNavigation() {
    if (!plan) return
    clearFocus()
    if (plan.intro) Object.assign(user, home)
    plan = null
    pace = 0
    routeGuide.hide()
    onNavigate?.({ phase: 'idle' })
    invalidate()
  }
  function goHall() {
    clearFocus()
    cancelNavigation()
    resetInput()
    seat = null
    riding = false
    insideId = null
    aerial = false
    Object.assign(user, home)
    avatarYaw = home.yaw
    renderer.shadowMap.needsUpdate = true
    invalidate()
  }
  function start() {
    goHall()
    if (!comfort) {
      plan = { intro: true, elapsed: 0, duration: 4.2, lift: 44 }
      Object.assign(user, { x: 0, z: 60, pitch: -0.59, yaw: 0 })
      onNavigate?.({ phase: 'intro', progress: 0 })
    }
  }
  function panorama() {
    if (!aerial) return
    if (orbit.promenade) return resetView()
    Object.assign(orbit, { promenade: true, azimuth: 0, elevation: 0.305, scale: 1.03, x: 0, z: 0 })
    invalidate()
  }
  function resetView() {
    if (aerial)
      Object.assign(orbit, { promenade: false, azimuth: 0, elevation: 0.88, scale: 1, x: -5, z: -5 })
    zoom = 1
    followDistance = 3.6
    invalidate()
  }
  function setAerial(value) {
    cancelNavigation()
    resetInput()
    if (insideId) exit()
    aerial = !!value
    resetView()
  }
  function exit() {
    if (!insideId) return
    clearFocus()
    const p = placeFor(insideId)
    insideId = null
    Object.assign(user, approach(p), { pitch: 0.08, yaw: -p.angle })
    avatarYaw = user.yaw
    renderer.shadowMap.needsUpdate = true
    resetInput()
    invalidate()
  }
  function finish() {
    if (!plan) return
    clearFocus()
    const { intro, place: p, serviceId: id } = plan
    plan = null
    pace = 0
    routeGuide.hide()
    resetInput()
    onNavigate?.({ phase: 'idle' })
    if (intro) Object.assign(user, home)
    else {
      Object.assign(user, approach(p), { pitch: 0.06, yaw: -p.angle })
      if (id) {
        riding = false
        insideId = id
        room.present(services.find((item) => item.id === id))
        renderer.shadowMap.needsUpdate = true
        art.setQuality(qualityFor(quality))
        room.setQuality(qualityFor(quality))
        Object.assign(user, room.entry())
        onEnter?.(id)
      } else if (p.services.length) onPlace?.(p.id)
    }
    avatarYaw = user.yaw
    invalidate()
  }
  function publishRoute(changed = false) {
    const m = plan
    if (!m) return
    if (m.intro) {
      onNavigate?.({ phase: 'intro', progress: m.elapsed / m.duration })
      return
    }
    if (changed) routeGuide.show(m.points)
    const manual = m.mode === 'manual'
    const eta = manual ? m.remaining / (riding ? 7 : 3.5) : m.duration - m.elapsed
    const progress = clamp(1 - m.remaining / Math.max(0.01, m.total), 0, 1)
    const key = [Math.round(progress * 100), Math.ceil(eta), Math.ceil(m.remaining), m.mode, m.next].join('/')
    if (changed || m.lastEvent !== key) {
      m.lastEvent = key
      onNavigate?.({
        phase: 'walking',
        mode: m.mode,
        id: m.serviceId,
        name: m.place.name,
        progress,
        eta,
        distance: m.remaining,
        waypoint: manual ? m.points[m.next] : null,
        points: changed ? m.points.map(({ x, z }) => [x, z]) : undefined,
      })
    }
  }
  function travel(p, id, instant = false, mode = comfort ? 'instant' : 'auto') {
    cancelNavigation()
    resetInput()
    stand()
    if (insideId) exit()
    aerial = false
    plan = makeRoute(ground, user, p, id, mode, riding ? 9 : 5.4)
    if (!plan || instant || mode === 'instant' || plan.total < 1) {
      plan = { place: p, serviceId: id }
      finish()
    } else publishRoute(true)
    invalidate()
    return true
  }
  function visit(p, options = {}) {
    return travel(p, null, options.instant, options.mode)
  }
  function navigate(id, options = {}) {
    return services.some((s) => s.id === id) && travel(placeFor(id), id, options.instant, options.mode)
  }
  function routeMode(mode) {
    if (!plan || plan.intro) return
    const next = makeRoute(ground, user, plan.place, plan.serviceId, mode, riding ? 9 : 5.4)
    if (!next) return
    clearFocus()
    plan = next
    vx = vz = pace = 0
    publishRoute(true)
    invalidate()
  }
  function advance(dt) {
    const m = plan
    if (m.intro) {
      m.elapsed += dt
      if (m.elapsed >= m.duration) {
        finish()
        return
      }
      const f = smooth(m.elapsed / m.duration)
      m.lift = 44 * (1 - f) ** 2
      Object.assign(user, {
        x: home.x * f,
        z: 60 + (home.z - 60) * f,
        pitch: -0.59 + (home.pitch + 0.59) * f,
        yaw: home.yaw * f,
      })
    } else if (m.mode === 'manual') {
      if (distance(user, m.dest) < 1.12) {
        finish()
        return
      }
      publishRoute(followRoute(m, ground, user))
      return
    } else {
      const prev = m.remaining
      if (advanceRoute(m, user, dt)) {
        finish()
        return
      }
      pace = (prev - m.remaining) / Math.max(dt, 0.001)
      avatarYaw = user.yaw
    }
    publishRoute()
  }
  function move(dt) {
    if (aerial || plan?.intro) return false
    const forward = Number(keys.has('w')) - Number(keys.has('s')) - (stick?.y || 0)
    const right = Number(keys.has('d')) - Number(keys.has('a')) + (stick?.x || 0)
    const input = Math.hypot(right, forward)
    if (!input && !vx && !vz) return false
    clearFocus()
    if (plan?.mode === 'auto') routeMode('manual')
    if (seat) stand()
    const speed =
      (insideId ? 2.6 : riding ? (keys.has('shift') ? 10 : 7) : keys.has('shift') ? 6.8 : 3.5) /
      Math.max(1, input)
    const c = Math.cos(user.yaw),
      s = Math.sin(user.yaw)
    const blend = comfort ? 1 : 1 - Math.exp(-(riding ? 7 : 16) * dt)
    vx += (speed * (s * forward + c * right) - vx) * blend
    vz += (speed * (s * right - c * forward) - vz) * blend
    if (!input && Math.hypot(vx, vz) < 0.06) vx = vz = 0
    const x = user.x,
      z = user.z
    sweep(user, dt * vx, dt * vz, insideId ? room.walkable : ground.walkable)
    pace = Math.hypot(user.x - x, user.z - z) / Math.max(0.001, dt)
    if (pace > 0.1) avatarYaw = turn(avatarYaw, Math.atan2(vx, -vz), comfort ? 1 : 1 - Math.exp(-16 * dt))
    return true
  }
  function active() {
    return !tour && !paused && !disposed && !document.hidden
  }
  function schedule(continuing = false) {
    if (raf || disposed || document.hidden) return
    if (!continuing) last = performance.now()
    raf = requestAnimationFrame(tick)
  }
  function tick(now) {
    raf = 0
    if (disposed) return
    const elapsed = Math.max(0, (now - last) / 1000),
      dt = Math.min(0.12, elapsed)
    last = now
    const live = active(),
      continuous = live && !insideId && (!aerial || orbit.promenade) && !comfort
    if (live) {
      const moved = move(dt)
      if (moved || conversation.moving) dirty = true
      if (focus?.progress < 1) updateFocus(comfort ? 1 : dt)
      if (plan && (plan.mode !== 'manual' || moved)) {
        advance(Math.min(0.25, elapsed))
        dirty = true
      }
      if (continuous && now - frameTime >= qualityFor(quality).interval - 0.5) {
        const delta = Math.min(0.2, (now - frameTime) / 1000)
        if (!plan?.intro) campusTime += delta
        outdoors.water.uniforms.time.value = campusTime
        frameTime = now
        dirty = true
      }
    }
    // Interaction stays locked while a dialogue owns the keyboard, but the
    // visible person can respond. Reduced motion and background tabs stay idle.
    const dialogue = paused && talking && !comfort && !document.hidden && !insideId && !aerial
    if (dialogue && now - frameTime >= 32) {
      campusTime += Math.min(0.1, (now - frameTime) / 1000)
      outdoors.water.uniforms.time.value = campusTime
      frameTime = now
      dirty = true
    }
    const touring = tour?.playing && !document.hidden
    if (touring && now - frameTime >= qualityFor(quality).interval - 0.5) {
      const delta = Math.min(0.12, (now - frameTime) / 1000)
      tour.advance(delta)
      if (!comfort) campusTime += delta
      outdoors.water.uniforms.time.value = campusTime
      frameTime = now
      dirty = true
    }
    if (modelsLoaded && dirty) {
      draw(now)
      if (live || touring) {
        const sample = budget.sample(now, adaptive && (continuous || touring), quality === 'low' ? 30 : 60)
        if (sample) {
          fps = sample.fps
          if (sample.changed) resize()
        }
      }
    }
    if (live && !insideId && outdoors.isAnimating?.()) dirty = true
    if (
      tour?.playing ||
      dialogue ||
      (live &&
        (dirty ||
          (conversation.moving && !comfort) ||
          focus?.progress < 1 ||
          keys.size ||
          stick ||
          vx ||
          vz ||
          (plan && plan.mode !== 'manual') ||
          continuous))
    )
      schedule(true)
  }

  listen(window, 'keydown', (e) => {
    if (
      !active() ||
      e.defaultPrevented ||
      e.target.closest?.('input,select,textarea,[contenteditable=true]') ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    )
      return
    const key = e.key.toLowerCase()
    if (['w', 'a', 's', 'd', 'shift'].includes(key)) {
      if (aerial) return
      keys.add(key)
      schedule()
    }
    if (key === 'e' && !e.repeat && !photo) {
      if (insideId) onRoomInteract?.(insideId)
      else interact()
    }
  })
  listen(window, 'keyup', (e) => keys.delete(e.key.toLowerCase()))
  listen(window, 'blur', resetInput)
  listen(document, 'visibilitychange', () => {
    resetInput()
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    frameTime = last = performance.now()
    budget.reset()
    schedule()
  })
  function pick(e) {
    const rect = canvas.getBoundingClientRect()
    pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((e.clientY - rect.top) / rect.height) * 2,
    )
    ray.setFromCamera(pointer, camera)
    if (!insideId && !aerial && !seat && !riding) {
      const action = pins.pick(ray.ray, user)
      if (action) return { action }
    }
    return ray.intersectObjects(insideId ? room.targets : outdoors.targets, false)[0]?.object?.userData
  }
  function changeZoom(factor) {
    if (photo) zoom = clamp(zoom * factor, 0.84, 2.8)
    else if (aerial) orbit.scale = clamp(orbit.scale / factor, orbit.promenade ? 0.63 : 0.33, 1.23)
    else if (third || riding) followDistance = clamp(followDistance / factor, 2.2, 6)
    invalidate()
  }
  listen(
    canvas,
    'wheel',
    (e) => {
      if (!active() || !(aerial || photo || third || riding)) return
      e.preventDefault()
      changeZoom(Math.exp(-clamp(e.deltaY, -125, 125) * 0.002))
    },
    { passive: false },
  )
  let tapped = false
  listen(canvas, 'pointerdown', (e) => {
    tapped = false
    if (!active() || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, [e.clientX, e.clientY])
    if (touches.size > 1) {
      if (drag) drag.moved = true
      return
    }
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false }
  })
  let lastHover = 0
  listen(canvas, 'pointermove', (e) => {
    if (!active()) return
    if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY])
    if (touches.size > 1) {
      const [a, b] = touches.values(),
        gap = Math.hypot(a[0] - b[0], a[1] - b[1])
      if (lastPinch > 5) changeZoom(gap / lastPinch)
      lastPinch = gap
      drag = null
      return
    }
    if (!drag) {
      if (photo || plan || e.timeStamp - lastHover < 45) return
      lastHover = e.timeStamp
      const hit = pick(e)
      canvas.style.cursor = hit ? 'pointer' : 'grab'
      if (insideId) setHover(hit?.station || null)
      return
    }
    if (drag.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < 4) return
    Object.assign(drag, { x: e.clientX, y: e.clientY, moved: true })
    clearFocus()
    setHover()
    if (aerial) {
      if (e.shiftKey) {
        const c = Math.cos(orbit.azimuth),
          s = Math.sin(orbit.azimuth)
        orbit.x = clamp(orbit.x - (dx * c - dy * s) * 0.13 * orbit.scale, -60, 50)
        orbit.z = clamp(orbit.z - (dx * s + dy * c) * 0.13 * orbit.scale, -55, 50)
      } else {
        orbit.azimuth -= dx * 0.005
        orbit.elevation = clamp(orbit.elevation + dy * 0.004, orbit.promenade ? 0.15 : 0.32, 1.48)
      }
    } else {
      if (plan?.intro) cancelNavigation()
      else if (plan?.mode === 'auto') routeMode('manual')
      const gain = (e.pointerType === 'touch' ? 0.0052 : 0.0039) / zoom
      user.yaw -= dx * gain
      user.pitch = clamp(user.pitch + dy * gain, -1.18, 1.18)
    }
    invalidate()
  })
  function endTouch(e) {
    touches.delete(e.pointerId)
    if (touches.size < 2) lastPinch = 0
    if (drag?.id === e.pointerId) drag = null
  }
  listen(canvas, 'pointerup', (e) => {
    tapped = drag?.id === e.pointerId && !drag.moved
    endTouch(e)
  })
  // A touch generates a compatibility click after pointerup. Open overlays on
  // that click so it cannot fall through to a newly mounted button or backdrop.
  listen(canvas, 'click', (e) => {
    if (!active() || !tapped || photo || plan) return
    tapped = false
    const hit = pick(e)
    if (!hit) return
    if (hit.action) interact(hit.action)
    else if (insideId && hit.station?.serviceId === insideId) onRoomInteract?.(insideId, hit.station)
    else if (!insideId) interact({ ...hit.place, type: 'place' })
  })
  listen(canvas, 'pointercancel', endTouch)
  listen(canvas, 'lostpointercapture', endTouch)
  listen(canvas, 'pointerleave', () => {
    if (!drag) setHover()
  })
  listen(canvas, 'webglcontextlost', (e) => {
    e.preventDefault()
    if (disposed) return
    paused = true
    tour = null
    onError?.(new Error('图形连接已中断，请重新加载校园。'))
  })
  function resize() {
    const w = container.clientWidth,
      h = container.clientHeight
    if (!w || !h || disposed) return
    lastLabels = null
    const profile = qualityFor(quality)
    const ratio = Math.min(devicePixelRatio || 1, profile.dpr, Math.sqrt(profile.pixels / (w * h)))
    renderer.setDrawingBufferSize(w, h, ratio * budget.scale)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    invalidate()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  resize()
  function metrics() {
    return {
      fps: performance.now() - drawTime > 500 ? 0 : fps,
      quality,
      adaptive,
      scale: budget.scale,
      width: canvas.width,
      height: canvas.height,
      pixelRatio: renderer.getPixelRatio(),
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      textures: renderer.info.memory.textures,
      geometries: renderer.info.memory.geometries,
    }
  }
  function capture() {
    if (disposed || !modelsLoaded) return Promise.reject(new Error('请等场景加载完成'))
    // Render synchronously for the capture. PreserveDrawingBuffer stays off for normal frames.
    draw()
    return new Promise((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('照片保存失败'))), 'image/png'),
    )
  }
  return {
    ready,
    startTour(notify) {
      if (!modelsLoaded || tour || insideId || photo || plan || disposed) return
      resetInput()
      pins.hide()
      lastLabels = null
      frameTime = performance.now()
      budget.reset()
      tour = createTour(comfort, notify)
      invalidate()
    },
    selectStop(i) {
      tour?.select(i)
      frameTime = performance.now()
      invalidate()
    },
    toggleTour() {
      tour?.toggle()
      frameTime = performance.now()
      invalidate()
    },
    endTour(explore = false) {
      if (!tour) return
      const stop = tour.stop
      tour = null
      frameTime = performance.now()
      lastLabels = null
      budget.reset()
      if (explore) {
        goHall()
        third = false
        Object.assign(user, landing(stop, ground.walkable))
        avatarYaw = user.yaw
      }
      invalidate()
    },
    start,
    goHall,
    focusStation,
    clearFocus,
    navigate,
    exit,
    setAerial,
    setThird,
    toggleBike,
    setTimeOfDay,
    changeZoom,
    resetView,
    panorama,
    capture,
    metrics,
    interact,
    cancelNavigation,
    routeMode,
    alignRoute,
    skipNavigation() {
      if (plan) finish()
    },
    visit(id, options) {
      const p = placeFor(id)
      if (p) visit(p, options)
    },
    setPhoto(enabled) {
      clearFocus()
      photo = enabled
      zoom = 1
      resetInput()
      invalidate()
    },
    talk(id) {
      talking = !!id
      conversation.set(id ? updatePeople?.npcs.find((npc) => npc.id === id) : null)
      updatePeople?.talk?.(id)
      invalidate()
    },
    setStick(value) {
      stick = value
      schedule()
    },
    setQuality(value) {
      adaptive = value === 'auto'
      quality = adaptive ? suggested : Object.hasOwn(QUALITY, value) ? value : 'balanced'
      const profile = qualityFor(quality)
      budget.reset(true)
      rendering.setQuality(profile)
      outdoors.setQuality(profile)
      art.setQuality(profile)
      room.setQuality(profile)
      resize()
    },
    setPaused(value) {
      paused = !!value
      resetInput()
      budget.reset()
      last = frameTime = performance.now()
      if (paused) pins.hide()
      lastLabels = null
      invalidate()
    },
    setComfort(value) {
      comfort = !!value
      if (comfort && plan && plan.mode !== 'manual') finish()
      invalidate()
    },
    restoreState(state = {}) {
      goHall()
      if (state.insideId) navigate(state.insideId, { instant: true })
      const [x, , z] = state.pos || state.position || []
      if (
        Number.isFinite(x) &&
        Number.isFinite(z) &&
        (insideId ? room.walkable(x, z) : ground.walkable(x, z))
      )
        Object.assign(user, { x, z })
      if (Number.isFinite(state.yaw)) user.yaw = state.yaw
      if (Number.isFinite(state.pitch)) user.pitch = clamp(state.pitch, -1.18, 1.18)
      avatarYaw = user.yaw
      return !disposed
    },
    getDebug() {
      const rect = canvas.getBoundingClientRect()
      const roomStations = insideId
        ? room.targets.flatMap((object) => {
            const station = object.userData.station
            if (!station) return []
            const q = object.getWorldPosition(new T.Vector3()).project(camera)
            return [
              {
                ...station,
                x: rect.left + ((q.x + 1) * rect.width) / 2,
                y: rect.top + ((1 - q.y) * rect.height) / 2,
                visible: q.z > -1 && q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1,
              },
            ]
          })
        : []
      return {
        insideId,
        roomLayout: insideId ? room.layout : null,
        assets: modelsLoaded,
        loadedRooms: room.loadedCount,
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
        routeMode: plan?.mode,
        remaining: plan?.remaining,
        labels: pins.visible(),
        daypart,
        tour: tour?.stop.name,
        third,
        riding,
        seated: !!seat,
        photo,
        zoom,
        cameraPos: camera.position.toArray(),
        cameraFov: camera.fov,
        conversation: conversation.weight,
        atlas: art.maps.textiles.value.image?.width,
        action: nearby()?.id,
        ...metrics(),
        detailZones: outdoors.detailZones(),
        routeDistance: plan?.total || 0,
      }
    },
    destroy() {
      if (disposed) return
      disposed = true
      cancelAnimationFrame(raf)
      observer.disconnect()
      listeners.forEach((remove) => remove())
      pins.dispose()
      art.destroy()
      rendering.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
