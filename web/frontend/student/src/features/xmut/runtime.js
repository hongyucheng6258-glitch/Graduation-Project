import * as T from 'three'
import { createShelter } from './shelter.js'
import { atmosphere } from './climateState.js'
import { areaName, clamp, createLayout, move, spawn } from './layout.mjs'
import { construct, loadLettering, loadMaps, loadStudio, readLayout, readModel } from './architecture.js'
import { buildSite } from './site.js'
import { garden, woodland } from './plants.js'
import { sunlight, useCascades, horizon } from './sunlight.js'
import { createExplorer } from './explorer.js'
import { groundSpeed } from './walkerMotion.js'
import { buildingAt } from './guidance.js'
import { photographicPass, lensFov, savePhoto } from './photograph.js'
import { loadMineral } from './mineral.js'
import { captureCampus, localReflections } from './finishes.js'
import { createLake } from './lake.js'

export function startWalk(canvas, ui) {
  const abort = new AbortController()
  const { signal } = abort
  const scene = new T.Scene()
  const ground = new T.Group()
  scene.add(ground)
  const camera = new T.PerspectiveCamera(56, 1, 0.12, 1630)
  const resources = new Set()
  const keep = (value) => {
    if (signal.aborted) value.dispose()
    else resources.add(value)
    return value
  }
  const keys = new Set()
  const person = spawn(canvas.clientWidth < canvas.clientHeight)
  const clock = { value: 0 }
  const touch = matchMedia('(pointer: coarse)').matches
  let renderer,
    frame = 0,
    last = 0,
    paused = false,
    ready = false,
    area = ''
  let lastX = Infinity,
    lastZ = Infinity,
    level = touch && ui.initialQuality !== 'cinema' ? 1 : 2,
    mode = ui.initialQuality === 'cinema' ? 'cinema' : 'auto',
    density = 1,
    photo = null
  let elapsed = 0,
    count = 0,
    fast = 0,
    slow = 0,
    inputX = 0,
    inputZ = 0,
    vx = 0,
    vz = 0
  let explorer,
    baseFov = 56,
    extraFov = 0,
    lens,
    covered = false,
    saving = false,
    fitting = false
  let drag = null,
    layout,
    showTrees,
    reflections,
    reflect,
    removeFont
  const buildings = []
  const sun = sunlight(scene)
  const mql = matchMedia('(prefers-reduced-motion: reduce)')
  let streetLife, loadingLife = false, traffic = true
  function animateStreets(dt) {
    const active = mode === 'cinema' && traffic && !mql.matches
    if (streetLife) streetLife(camera.position, dt, active, !!lens)
    else if (active && !loadingLife) {
      loadingLife = true
      const u = atmosphere(scene).uniforms
      import('./campusLife.js')
        .then(({ campusLife }) => campusLife({ scene, u, layout, keep, signal }))
        .then((update) => { streetLife = update })
        .catch((error) => {
          if (!signal.aborted) console.warn('校园动态人物加载失败', error)
        })
    }
  }
  // Leave the upper half free for a live portrait over the phone drawer.
  // Only the frustum shifts. World coordinates and the orbit stay unchanged.
  function frameWalker() {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight)
    if (fitting && w <= 625 && h > w) camera.setViewOffset(w, h, 0, h * 0.226, w, h)
    else if (fitting && w < 980) camera.setViewOffset(w, h, Math.min(170, w * 0.24), 0, w, h)
    else camera.clearViewOffset()
  }
  const resize = () => {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight)
    const budget = mode === 'cinema' ? (touch ? 1150000 : 2800000)
      : mode === 'ultra' ? 3050000 : [580000, 1120000, 2350000][level]
    const dpr = Math.min(devicePixelRatio, touch ? 1.65 : 1.45, Math.sqrt(budget / (w * h))) * density
    renderer.setSize(Math.round(w * dpr), Math.round(h * dpr), false)
    camera.aspect = w / h
    baseFov = w < h ? Math.min(97, 56 + 62 * (1 - w / h)) : 56
    if (lens) extraFov = 0
    camera.fov = lens ? lensFov(lens.focal, camera.aspect) : baseFov + extraFov
    frameWalker()
  }
  const observer = new ResizeObserver(() => {
    if (renderer && !signal.aborted) {
      resize()
      drawPaused()
    }
  })
  // Resizing clears the drawing buffer even while the animation loop is paused.
  function drawPaused() {
    if ((!paused && !covered) || !ready || signal.aborted) return
    try {
      for (const updateBatch of buildings) updateBatch(person, level)
      showTrees(person, level)
      sun.follow(person.x, person.z)
      renderer.shadowMap.needsUpdate = true
      explorer.update(0, level)
      animateStreets(0)
      // A paused resize or quality switch has no next frame to refresh the lake.
      reflect(renderer, camera, level, performance.now() * 0.001, true)
      if (photo) photo.render(scene, camera, lens)
      else renderer.render(scene, camera)
    } catch (e) {
      fail(e)
    }
  }
  function release() {
    keys.clear()
    drag = null
    inputX = inputZ = vx = vz = 0
    explorer?.lift(0)
    ui.recenter()
  }
  function pause(wanted) {
    if (!ready || paused === wanted || signal.aborted) return
    paused = wanted
    release()
    cancelAnimationFrame(frame)
    explorer?.pauseSound(paused || covered)
    ui.paused(paused)
    if (!paused && !covered) {
      last = elapsed = count = 0
      frame = requestAnimationFrame(update)
    }
  }
  function fail(error) {
    if (signal.aborted) return
    ui.error(error)
    dispose()
  }
  function dispose() {
    if (signal.aborted) return
    abort.abort()
    ready = false
    cancelAnimationFrame(frame)
    observer.disconnect()
    release()
    explorer?.dispose()
    scene.traverse((obj) => {
      if (obj.isInstancedMesh) resources.add(obj)
      if (obj.geometry) resources.add(obj.geometry)
      if (obj.material) {
        resources.add(obj.material)
        if (obj.material.map) resources.add(obj.material.map)
      }
    })
    photo?.dispose()
    reflections?.dispose()
    sun.dispose()
    for (const value of resources) value.dispose()
    resources.clear()
    removeFont?.()
    renderer?.dispose()
    renderer?.forceContextLoss()
  }
  function setLevel(n) {
    level = n
    if (!renderer) return
    density = 1
    applyLens()
    sun.configure(level, mode === 'ultra' || mode === 'cinema')
    lastX = Infinity
    fast = slow = elapsed = count = 0
    drawPaused()
  }
  function applyLens() {
    const film = mode === 'cinema'
    const uniforms = atmosphere(scene).uniforms
    uniforms.cinema.value = Number(film)
    renderer.toneMapping = film ? T.AgXToneMapping : T.ACESFilmicToneMapping
    const needed = film || mode === 'ultra' || !!lens
    if (photo && (!needed || photo.cinema !== film)) {
      photo.dispose()
      photo = null
    }
    if (needed) photo ??= photographicPass(renderer, film ? { uniforms, lamps: sun.lamps } : null)
    resize()
  }
  function adjust(dt) {
    if (mode !== 'auto' && mode !== 'ultra' && mode !== 'cinema') return
    elapsed += dt
    count++
    if (elapsed < 1.7) return
    const fps = count / elapsed
    count = elapsed = 0
    slow = fps < (touch ? 32 : 51) ? slow + 1 : 0
    fast = fps > 56 ? fast + 1 : 0
    if (slow >= 2) {
      slow = 0
      if (density > 0.81) {
        density = Math.max(0.8, density - 0.1)
        resize()
      } else if (level > 0 && mode === 'auto') setLevel(level - 1)
    } else if (fast >= 6) {
      fast = 0
      if (density < 1) {
        density = Math.min(1, density + 0.1)
        resize()
      } else if (level < (touch ? 1 : 2) && mode === 'auto') setLevel(level + 1)
    }
  }
  function step(dt) {
    const key = (k) => Number(keys.has(k))
    const strafe = inputX + key('KeyD') - key('KeyA')
    const forward = -inputZ + key('KeyW') - key('KeyS') + key('ArrowUp') - key('ArrowDown')
    const turn = key('ArrowLeft') - key('ArrowRight')
    if (
      explorer.motion(
        dt,
        forward,
        strafe,
        turn,
        key('KeyE') - key('KeyQ'),
        key('ShiftLeft') || key('ShiftRight'),
      )
    ) {
      vx = vz = 0
      return
    }
    person.yaw += turn * dt * 1.64 * (explorer.walker.enabled ? explorer.walker.options.sensitivity : 1)
    const sprint = key('ShiftLeft') || key('ShiftRight')
    const third = explorer.walker.enabled
    const pace = groundSpeed(
      third,
      sprint || (third && explorer.walker.options.run),
      touch,
      explorer.walker.options.stroll,
    )
    const speed = pace / Math.max(1, Math.hypot(strafe, forward))
    const c = Math.cos(person.yaw),
      s = Math.sin(person.yaw)
    const smooth = 1 - Math.exp(-dt * 18)
    vx += ((c * strafe - s * forward) * speed - vx) * smooth
    vz += ((-s * strafe - c * forward) * speed - vz) * smooth
    if (Math.abs(vx) + Math.abs(vz) > 0.001) move(person, vx * dt, vz * dt, layout.blocked)
  }
  function update(time) {
    if (paused || covered || !ready || signal.aborted) return
    try {
      const delta = last ? (time - last) / 1000 : 0
      last = time
      const dt = Math.min(0.085, delta)
      if (!mql.matches) clock.value += dt
      step(dt)
      if (delta > 0 && delta < 0.6) adjust(delta)
      const { x, z, yaw, pitch } = person
      camera.position.set(x, explorer.flying ? explorer.altitude : 1.67 + layout.floorHeight(x, z), z)
      camera.rotation.set(pitch, yaw, 0, 'YXZ')
      if ((x - lastX) ** 2 + (z - lastZ) ** 2 > 36) {
        for (const updateBatch of buildings) updateBatch(person, level)
        showTrees(person, level)
        lastX = x
        lastZ = z
        sun.follow(x, z)
        renderer.shadowMap.needsUpdate = true
      }
      const location = areaName(person)
      if (location !== area) {
        area = location
        ui.area(area)
      }
      explorer.update(dt, level)
      animateStreets(dt)
      if (!lens) {
        const boost = explorer.flying ? 0 : explorer.walker.sprint * 2.45
        extraFov =
          !mql.matches && explorer.walker.enabled && !explorer.flying
            ? T.MathUtils.damp(extraFov, boost, 6, dt)
            : 0
        if (Math.abs(extraFov - boost) < 0.01) extraFov = boost
        if (camera.fov !== baseFov + extraFov) {
          camera.fov = baseFov + extraFov
          camera.updateProjectionMatrix()
        }
      }
      reflect(renderer, camera, level, time * 0.001)
      reflections.update(camera)
      if (photo) photo.render(scene, camera, lens)
      else renderer.render(scene, camera)
      frame = requestAnimationFrame(update)
    } catch (e) {
      fail(e)
    }
  }
  function listen(target, type, fn, options) {
    target.addEventListener(type, fn, { ...options, signal })
  }
  function bind() {
    const actions = [
      'KeyW',
      'KeyA',
      'KeyQ',
      'KeyE',
      'KeyS',
      'KeyD',
      'ShiftLeft',
      'ShiftRight',
      'ArrowUp',
      'ArrowLeft',
      'ArrowRight',
      'ArrowDown',
    ]
    listen(window, 'keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return
      if (e.isComposing) return
      if (!paused && !e.repeat && ui.shortcut(e)) {
        e.preventDefault()
        return
      }
      if (covered) {
        if (paused && e.code === 'Escape' && !e.repeat) pause(false)
        return
      }
      if (e.code === 'Escape' && !e.repeat) {
        pause(!paused)
        return
      }
      if (paused || e.target?.matches?.('input,select,textarea')) return
      if (e.code === 'KeyF' && !e.repeat) ui.fullscreen()
      if (actions.includes(e.code)) {
        e.preventDefault()
        keys.add(e.code)
        if (!e.code.startsWith('Shift') && e.code !== 'KeyE' && e.code !== 'KeyQ') explorer.takeover()
        ui.moving()
      }
    })
    listen(window, 'keyup', (e) => keys.delete(e.code))
    listen(window, 'blur', () => pause(true))
    listen(document, 'visibilitychange', () => {
      if (document.hidden) pause(true)
    })
    listen(
      canvas,
      'wheel',
      (e) => {
        if (!ready || covered || paused || !explorer.walker.enabled || explorer.flying) return
        e.preventDefault()
        const { walker } = explorer
        const scale = e.deltaMode === 1 ? 0.16 : e.deltaMode === 2 ? 1 : 0.004
        walker.set({ distance: walker.options.distance + clamp(e.deltaY * scale, -0.65, 0.65) })
      },
      { passive: false },
    )
    listen(canvas, 'pointerdown', (e) => {
      if (covered || paused || drag || e.button !== 0) return
      canvas.setPointerCapture(e.pointerId)
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, distance: 0 }
      ui.moving()
    })
    listen(canvas, 'pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return
      const rate = explorer.walker.enabled && !explorer.flying ? explorer.walker.options.sensitivity : 1
      const sensitivity = (e.pointerType === 'touch' ? 0.0043 : 0.0032) * rate
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y
      drag.distance += Math.hypot(dx, dy)
      explorer.look(-dx * sensitivity, -dy * sensitivity)
      drag.x = e.clientX
      drag.y = e.clientY
    })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      listen(canvas, type, (e) => {
        if (drag?.id !== e.pointerId) return
        const tap = drag.distance < 5 && type === 'pointerup' && !inputX && !inputZ
        drag = null
        if (tap && !ui.tap() && !lens) {
          const place = buildingAt(scene, camera, canvas, e)
          if (place) ui.place(place)
        }
      })
  }

  async function init() {
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    if (!gl) throw new Error('WebGL2')
    renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true })
    listen(canvas, 'webglcontextlost', (e) => {
      e.preventDefault()
      fail(new Error('context-lost'))
    })
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.975
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    renderer.shadowMap.autoUpdate = false
    scene.add(new T.HemisphereLight(0xd5e9ff, 0xb8b2aa, 1.68))
    scene.fog = new T.FogExp2(0xd1e0e7, 0.00192)
    setLevel(level)
    observer.observe(canvas)
    const manifest = await readLayout(signal)
    if (signal.aborted) return
    layout = createLayout(manifest)
    const kits = [...new Set(layout.placements.map((p) => p[0]))]
    const secondary = new Set([
      'Dorm',
      'NorthDorm',
      'Food',
      'Stand',
      'Pavilion',
      'Arts',
      'Gym',
      'Arena',
      'Service',
      'Stop',
      'NorthClass',
      'Third',
      'Boxue',
      'BoxueFood',
      'Apartments',
      'PhaseSix',
      'Residence',
    ])
    const initial = kits.filter((key) => !secondary.has(key))
    let loaded = 0
    const model = async (key) => {
      const parts = await readModel(key, signal, keep)
      if (!signal.aborted) ui.progress(Math.round(12 + (74 * ++loaded) / (initial.length + 1)))
      return [key, parts]
    }
    const [maps, tree, models, mineral, studio] = await Promise.all([
      loadMaps(keep),
      model('Tree'),
      Promise.all(initial.map(model)),
      loadMineral(renderer, signal, keep),
      loadStudio(signal, keep, renderer.capabilities.maxTextureSize, touch),
      loadLettering().then((release) => {
        if (signal.aborted) release()
        else removeFont = release
      }),
    ])
    if (signal.aborted) return
    maps.shelter = createShelter()
    atmosphere(scene).uniforms.shelterMap.value = keep(maps.shelter.texture)
    maps.mineral = mineral
    Object.assign(maps, studio)
    atmosphere(scene).lightmaps = studio.lightmaps
    horizon(scene, maps.sky)
    maps.probes = { shore: { value: null }, trees: { value: null }, ready: { value: 0 } }
    reflections = localReflections(scene, renderer, maps.probes, atmosphere(scene).uniforms)
    buildings.push(buildSite(ground, scene, maps, layout))
    buildings.push(garden(ground, layout, maps))
    showTrees = woodland(scene, layout.trees, tree[1], maps, clock)
    const mainBuildings = construct(scene, models, manifest, layout, maps)
    buildings.push(mainBuildings)
    bind()
    ui.progress(94)
    // Render the first reflection with the actual lakeside material set.
    // A gate-only warmup misses the opposite bank and the second palm LOD.
    // The offscreen pass excludes the ground. The first visible frame resets
    // visibility and the camera to the entrance before it touches the canvas.
    const shore = { x: 8, z: 115 }
    for (const updateBatch of buildings) updateBatch(shore, level)
    useCascades(scene)
    sun.follow(shore.x, shore.z)
    showTrees(shore, level)
    // Compile the ground's canvas variants while the probes are being built.
    // Close vegetation and lake stones are culled at the gate, and offscreen
    // captures alone only prepare their linear-colour shader variants.
    renderer.compile(ground, camera, scene)
    const photos = captureCampus(renderer, scene, keep, level)
    maps.probes.shore.value = photos.shore
    maps.probes.trees.value = photos.trees
    maps.probes.ready.value = 1
    reflect = createLake(scene, ground, maps.road, clock, keep)
    camera.position.set(shore.x, 1.78, shore.z)
    camera.rotation.set(0.076, 0.033, 0, 'YXZ')
    explorer = createExplorer({
      signal,
      person,
      scene,
      camera,
      renderer,
      sun,
      maps,
      clock,
      keep,
      ground,
      layout,
      manifest,
      ui,
      release,
      mql,
    })
    // Include the canopy, falling leaves and birds in the planar reflection
    // warm-up. Their linear output differs from the visible canvas shaders.
    camera.layers.enable(1)
    renderer.compile(scene.getObjectByName('Campus weather'), camera, scene)
    explorer.warmup(level)
    reflect(renderer, camera, level, performance.now() * 0.001)
    ready = true
    update(performance.now())
    if (!signal.aborted) {
      ui.loaded()
      if (document.hidden) pause(true)
      // Stream the far side after the first frame. Collision is already complete.
      const remaining = kits.filter((k) => secondary.has(k))
      for (let i = 0; i < remaining.length; i += 4) {
        // Spread decoding, sign rasterisation and GPU uploads across frames.
        const distant = await Promise.all(
          remaining.slice(i, i + 4).map(async (key) => [key, await readModel(key, signal, keep)]),
        )
        if (signal.aborted) return
        buildings.push(construct(scene, distant, manifest, layout, maps))
        useCascades(scene)
        sun.invalidate()
        lastX = Infinity
        await new Promise((resolve) => requestAnimationFrame(resolve))
        if (signal.aborted) return
      }
    }
  }
  init().catch(fail)
  return {
    dispose,
    pause,
    get explorer() {
      return explorer
    },
    cover(value) {
      if (covered === value || !ready) return
      covered = value
      release()
      cancelAnimationFrame(frame)
      explorer.pauseSound(covered || paused)
      if (!covered && !paused) {
        last = elapsed = count = 0
        frame = requestAnimationFrame(update)
      }
    },
    fitting(show) {
      fitting = show
      explorer.walker.preview(show)
      frameWalker()
    },
    lens(value) {
      const changed = !!lens !== !!value
      lens = value ? { ...value } : undefined
      explorer.camera(!!lens)
      if (changed || !lens) applyLens()
      else {
        camera.fov = lensFov(lens.focal, camera.aspect)
        camera.updateProjectionMatrix()
      }
    },
    async shoot(size, draft = false) {
      if (!lens || !photo || saving) return
      saving = true
      try {
        explorer.update(0, level)
        reflect(renderer, camera, level, performance.now() * 0.001, true)
        return await savePhoto(renderer, scene, camera, photo, lens, size, signal, draft)
      } finally {
        saving = false
      }
    },
    reset() {
      explorer.reset()
      ui.reset()
      Object.assign(person, spawn(canvas.clientWidth < canvas.clientHeight))
      pause(false)
    },
    traffic(value) {
      traffic = value
    },
    quality(value) {
      mode = value
      setLevel(value === 'auto' ? (touch ? 1 : 2) : value === 'low' ? 0 : 2)
    },
    joystick(x, z) {
      if (!paused && !covered) {
        if (x || z) explorer.takeover()
        inputX = x
        inputZ = z
        ui.moving()
      }
    },
  }
}
