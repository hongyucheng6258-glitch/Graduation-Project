import { placeById } from './places.mjs'
import { createNavigator } from './navigation.mjs'
import { createJourney } from './journey.mjs'
import { guidance } from './guidance.js'
import { createExpedition } from './expedition.js'
import { createSoundscape } from './soundscape.js'
import { createWalker } from './walker.js'
import { createClimate } from './climate.js'
import { clamp } from './grounds.mjs'

export const defaults = { hour: 14.5, weather: 'clear', wind: 0.35, life: true, clockMode: 'fixed' }
export const audioDefaults = { enabled: false, volume: 0.52, nature: 0.76, campus: 0.47, steps: 0.55 }
export function localHour(date = new Date()) {
  return (date.getUTCHours() + 8 + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600) % 24
}

export function createExplorer(ctx) {
  const { person, layout, manifest, ground, ui, release, clock, mql } = ctx
  const flight = createExpedition(person, layout)
  const planner = createNavigator(manifest)
  const ribbon = guidance(ground, layout.floorHeight)
  const climate = createClimate(ctx)
  const weather = { ...defaults }
  const options = { ...audioDefaults }
  let sound = null,
    rate = 1,
    held = false,
    vertical = 0,
    elapsed = 0,
    dirty = true,
    live = true
  let trail = [],
    route = [],
    lastSample,
    cameraMode = false,
    soundPaused = false
  const walker = createWalker(ctx, () => {
    dirty = true
  })
  const notify = (text) => {
    if (live) ui.notice(text)
  }
  function focus(place) {
    if (!place || layout.blocked(place.x, place.z)) return false
    walker.reset()
    Object.assign(person, { x: place.x, z: place.z, yaw: place.yaw ?? 0, pitch: place.pitch ?? 0 })
    release()
    trail = []
    dirty = true
    return true
  }
  const journey = createJourney({
    actor: person,
    planner,
    lookup: placeById,
    blocked: layout.blocked,
    focus,
    notify,
    release,
    paint(value) {
      route = value?.samples || []
      ribbon.paint(value)
      dirty = true
    },
  })
  function reset() {
    walker.reset()
    journey.stop()
    flight.stop()
    vertical = 0
    held = false
    rate = 1
    trail = []
    release()
    dirty = true
  }
  function startFlight(mode, place) {
    journey.stop()
    release()
    held = false
    dirty = true
    vertical = 0
    rate = 1
    if (!flight.active) trail = []
    if (mode === 'land') flight.land()
    else if (mode === 'tour') flight.tour()
    else if (mode === 'orbit')
      flight.orbit(place ? { x: place.buildingX ?? place.x, z: place.buildingZ ?? place.z } : undefined)
    else flight.start()
  }
  function navigate(place, preference, auto) {
    reset()
    journey.start(place, preference, auto)
  }
  function teleport(place) {
    reset()
    if (!focus(place)) notify('这里没有安全落脚点，请重新选择')
    else notify('已前往' + place.name)
  }
  function restore(pose) {
    if (!validPose(pose) || (!pose.air && layout.blocked(pose.x, pose.z))) return false
    reset()
    if (pose.air) flight.resume(pose)
    else focus(pose)
    if (pose.walker) walker.set(pose.walker)
    return true
  }
  function setWeather(settings) {
    const sameClock = weather.clockMode === settings.clockMode && settings.clockMode !== 'fixed'
    const before = weather.hour
    Object.assign(weather, settings)
    if (sameClock) weather.hour = before
    if (weather.clockMode === 'local') weather.hour = localHour()
    climate.set({ ...weather, life: weather.life && !mql.matches })
    dirty = true
  }
  function autoHour(dt) {
    if (weather.clockMode === 'fixed') return
    const hour = weather.clockMode === 'local' ? localHour() : (weather.hour + dt * 0.05) % 24
    if (weather.hour !== hour) {
      weather.hour = hour
      climate.set({ hour })
    }
  }
  function setSound(changes) {
    Object.assign(options, changes)
    if (!sound && !options.enabled) return
    sound ??= createSoundscape()
    Promise.resolve(sound.set(options))
      .then((ok) => {
        if (!live) return
        if (options.enabled && ok === false) ui.audioError()
        if (soundPaused) sound.pause(true)
      })
      .catch(() => {
        if (live) ui.audioError()
      })
  }
  function motion(dt, forward, strafe, turn, lift, boost) {
    const input = !!(forward || strafe || turn)
    if (flight.active) {
      if (input || lift || vertical) held = false
      const was = flight.mode
      flight.update(dt, { forward, strafe, turn, lift: lift || vertical, boost, rate, paused: held })
      if (!flight.active) {
        release()
        vertical = 0
        held = false
        trail = []
        dirty = true
        notify('已返回起飞点')
      } else if (flight.mode !== was) {
        held = false
        dirty = true
      }
      return true
    }
    if (input) journey.manual()
    return journey.tick(dt, rate)
  }
  function pose() {
    return {
      x: person.x,
      z: person.z,
      yaw: person.yaw,
      pitch: person.pitch,
      air: flight.active,
      walker: { ...walker.options, heading: walker.heading },
      y: flight.active ? flight.y : 1.67 + layout.floorHeight(person.x, person.z),
    }
  }
  function sample() {
    elapsed = 0
    const value = pose(),
      surface = climate.surface,
      prev = lastSample
    if (
      !dirty &&
      !flight.active &&
      !journey.busy &&
      prev &&
      prev.x === value.x &&
      prev.z === value.z &&
      prev.yaw === value.yaw &&
      prev.pitch === value.pitch &&
      prev.surface === surface &&
      prev.minute === Math.floor(weather.hour * 60)
    )
      return
    const point = trail.at(-1)
    if (point && Math.hypot(point.x - value.x, point.z - value.z) > 42) trail = []
    if (!point || Math.hypot(point.x - value.x, point.z - value.z) > 3.8)
      trail = [...trail.slice(-159), { x: value.x, z: value.z }]
    dirty = false
    const guide = journey.instruction()
    lastSample = {
      ...value,
      surface,
      minute: Math.floor(weather.hour * 60),
      hour: weather.hour,
      route,
      trail,
      guide,
      rate,
      flight: flight.mode,
      progress: flight.progress,
      caption: flight.caption,
      held: guide?.paused ?? held,
    }
    ui.sample(lastSample)
  }
  function update(dt, level) {
    autoHour(dt)
    const body = walker.update(dt, level, flight.home, cameraMode)
    const stepped = climate.update(dt, level, flight.active, body)
    ribbon.update(journey.cursor, clock.value, !cameraMode)
    if (sound && options.enabled)
      sound.update(dt, person, {
        ...weather,
        conditions: climate.conditions,
        airborne: flight.active,
        stepped,
        foot: body?.contact,
        backpack: body?.bag,
      })
    elapsed += dt
    if (elapsed >= 0.105 || dirty) sample()
  }
  return {
    update,
    motion,
    walker,
    jump() {
      if (flight.active || journey.autoWalking) return false
      return walker.jump()
    },
    reset,
    navigate,
    teleport,
    pose,
    restore,
    setWeather,
    setSound,
    startFlight,
    warmup(level) {
      climate.set({ life: !mql.matches })
      climate.update(0, level)
    },
    takeover() {
      journey.manual()
    },
    get flying() {
      return flight.active
    },
    get altitude() {
      return flight.y
    },
    camera(value) {
      cameraMode = value
      dirty = true
    },
    pauseSound(value) {
      soundPaused = value
      sound?.pause(value)
    },
    look(dx, dy) {
      if (flight.active) {
        const mode = flight.mode
        flight.look(dx, dy)
        if (mode !== flight.mode) {
          held = false
          dirty = true
        }
      } else {
        person.yaw += dx
        person.pitch = clamp(person.pitch + dy, -1.27, 1.34)
        journey.peek()
      }
    },
    stop() {
      if (flight.active) startFlight('land')
      else journey.stop()
    },
    tour(t) {
      reset()
      if (t.air) startFlight('tour')
      else journey.tour(t)
    },
    next(delta) {
      if (flight.mode === 'tour') flight.seek(delta)
      else {
        const guide = journey.instruction()
        if (guide?.tour) journey.seek(guide.index + delta)
      }
      held = false
      dirty = true
    },
    hold(value) {
      held = value
      journey.pause(value)
      dirty = true
    },
    auto(value) {
      journey.auto(value)
      dirty = true
    },
    lift(value) {
      vertical = value
    },
    speed(value) {
      rate = value
      dirty = true
    },
    dispose() {
      live = false
      journey.stop()
      planner.dispose()
      sound?.dispose()
      walker.dispose()
      climate.dispose()
      ribbon.dispose()
    },
  }
}

export function validPose(p) {
  return (
    p &&
    [p.x, p.z, p.yaw, p.pitch, p.y].every(Number.isFinite) &&
    Math.abs(p.x) < 1200 &&
    Math.abs(p.z) < 1200 &&
    Math.abs(p.pitch) <= Math.PI / 2 &&
    p.y >= -6 &&
    p.y <= 860
  )
}
