import * as T from 'three'
import { atmosphere } from './climateState.js'
import { climateScenery } from './climateScenery.js'
import { clamp } from './grounds.mjs'

// Approximate solar arc, anchored to the calibrated afternoon direction at
// 14:30. This is an art-directed local clock, not an astronomical ephemeris.
const reference = ((14.5 - 12.25) * Math.PI) / 12
const east = 78 / Math.sin(reference)
const zenith = 71 / Math.cos(reference)
const smooth = (x, a, b) => T.MathUtils.smoothstep(x, a, b)
const presets = {
  // cloud cover, precipitation, wet pavement, mist, rainbow
  clear: [0, 0, 0, 0, 0],
  cloudy: [0.5, 0, 0, 0.055, 0],
  overcast: [0.95, 0, 0, 0.14, 0],
  rain: [0.988, 1, 1, 0.35, 0],
  fog: [0.66, 0, 0.24, 1, 0],
  after: [0.19, 0, 0.89, 0.048, 1],
}

const colors = {
  solar: new T.Color(0xffebce),
  amber: new T.Color(0xff993f),
  overcast: new T.Color(0xf2f7ff),
  moon: new T.Color(0xa3c6ff),
  sky: new T.Color(0xd5e9ff),
  ground: new T.Color(0xb8b2aa),
  nightSky: new T.Color(0x8ba8eb),
  nightGround: new T.Color(0x584b55),
  hourSky: new T.Color(0xffc4a2),
  fog: new T.Color(0xd1e0e7),
  mist: new T.Color(0xb9c8cd),
  storm: new T.Color(0x8497a4),
  twilight: new T.Color(0xfba476),
  nightFog: new T.Color(0x243654),
  canopy: new T.Color(1, 1, 1),
  cloudCanopy: new T.Color(0.82, 0.88, 0.96),
  sunsetCanopy: new T.Color(0.86, 0.52, 0.29),
  nightCanopy: new T.Color(0.045, 0.076, 0.155),
  near: new T.Color(0.57, 0.704, 0.798),
}

export function solarDirection(hour, target = new T.Vector3()) {
  const a = ((hour - 12.25) * Math.PI) / 12
  return target.set(-east * Math.sin(a), zenith * Math.cos(a), 48).normalize()
}

export function createClimate({ scene, camera, renderer, sun, clock, layout }) {
  const state = atmosphere(scene)
  const u = state.uniforms
  const weather = u.climateWeather.value
  const motion = u.climateWind.value
  const bearing = u.towardSun.value
  const key = new T.Vector3()
  const direct = sun.lamps[0]
  const hemi = scene.children.find((o) => o.isHemisphereLight)
  const scenery = climateScenery(scene, u, layout)
  const options = { hour: 14.5, weather: 'clear', wind: 0.35, life: true }
  const moving = new T.Vector4(),
    target = new T.Vector4(),
    diff = new T.Vector4()
  let first = true,
    disposed = false
  let previousHour = NaN,
    lastAngle = -1,
    lastReflection = -1,
    dirty = true
  let rainbow = 0,
    lastTime = clock.value,
    elapsed = 0
  function set(settings, immediate = false) {
    if (!settings || disposed) return
    if (Number.isFinite(settings.hour)) options.hour = ((settings.hour % 24) + 24) % 24
    if (Object.hasOwn(presets, settings.weather)) options.weather = settings.weather
    if (Number.isFinite(settings.wind)) options.wind = clamp(settings.wind, 0, 1)
    if (typeof settings.life === 'boolean') options.life = settings.life
    if (immediate) first = true
  }
  function update(dt, level) {
    if (disposed) return
    dt = Math.max(0, dt)
    elapsed += dt
    const now = clock.value
    const delta = Math.max(0, now - lastTime)
    lastTime = now
    const preset = presets[options.weather]
    target.fromArray(preset)
    const snap = first || dt === 0
    const blend = snap ? 1 : 1 - Math.exp(-dt * 2.15)
    moving.copy(weather)
    weather.lerp(target, blend)
    if (diff.subVectors(weather, target).manhattanLength() < 0.0001) weather.copy(target)
    rainbow += (preset[4] - rainbow) * blend
    u.climateRainbow.value = rainbow
    const changing = !moving.equals(weather)
    const { hour, wind, life } = options
    const breeze = life ? wind : 0
    motion.x = now
    motion.y = breeze
    motion.z += delta * breeze * 0.00142
    motion.w = life ? 1 : 0
    if (first || changing || previousHour !== hour) {
      solarDirection(hour, bearing)
      const altitude = bearing.y
      const day = smooth(altitude, -0.34, 0.23)
      const glow = smooth(altitude, -0.28, 0.0) * (1 - smooth(altitude, 0.055, 0.51))
      const night = 1 - smooth(altitude, -0.34, -0.01)
      const lamps = 1 - smooth(altitude, -0.1, 0.115)
      const cloud = weather.x,
        rain = weather.y,
        haze = weather.w
      const gold = glow * (1 - cloud * 0.82)
      u.climateDay.value.set(day, gold, night, lamps)
      direct.color
        .copy(colors.solar)
        .lerp(colors.amber, gold)
        .lerp(colors.overcast, cloud)
        .lerp(colors.moon, night)
      const power = 3.36 * smooth(altitude, -0.055, 0.48) + night * 0.26
      direct.intensity = power * (1 - 0.927 * cloud) * (1 - 0.56 * haze)
      if (hemi) {
        hemi.color
          .copy(colors.sky)
          .lerp(colors.hourSky, gold * 0.73)
          .lerp(colors.nightSky, 1 - day)
        hemi.groundColor.copy(colors.ground).lerp(colors.nightGround, 1 - day)
        hemi.intensity = (0.36 + 1.32 * day - 0.18 * gold) * (1 + 0.16 * cloud - 0.37 * rain - 0.11 * haze)
      }
      u.climateTint.value
        .copy(colors.canopy)
        .lerp(colors.cloudCanopy, cloud)
        .lerp(colors.sunsetCanopy, gold)
        .lerp(colors.nightCanopy, 1 - day)
        .multiplyScalar(1 - 0.31 * rain)
      const fog = scene.fog
      if (fog) {
        fog.color
          .copy(colors.fog)
          .lerp(colors.mist, cloud)
          .lerp(colors.storm, rain)
          .lerp(colors.twilight, gold)
          .lerp(colors.nightFog, 1 - day)
        fog.density = 0.00192 + 0.019 * haze + 0.00098 * night
      }
      u.climateHorizon.value
        .copy(colors.near)
        .lerp(colors.mist, cloud)
        .lerp(colors.storm, rain)
        .lerp(colors.twilight, gold)
        .lerp(colors.nightFog, 1 - day)
      dirty = true
    }
    // The moon takes over at night. Never put the real shadow caster below
    // the ground or down the barrel of the orthographic camera.
    key.copy(bearing)
    if (bearing.y < -0.06) key.negate()
    key.y = Math.max(0.11, key.y)
    key.normalize()
    if (snap || Math.abs(hour - previousHour) > 0.025 || elapsed - lastAngle > 0.18) {
      if (sun.orient(key, camera.position.x, camera.position.z)) {
        renderer.shadowMap.needsUpdate = true
        lastAngle = elapsed
      }
    }
    if (
      snap ||
      (dirty && elapsed - lastReflection > 0.145) ||
      (delta && breeze && elapsed - lastReflection > 1.5)
    ) {
      state.revision++
      lastReflection = elapsed
      dirty = false
    }
    scenery.update(camera, level, now, life)
    first = false
    previousHour = hour
  }
  return {
    set,
    update,
    dispose() {
      if (disposed) return
      disposed = true
      scenery.dispose()
    },
  }
}
