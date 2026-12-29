import {
  bridges,
  clamp,
  courts,
  edgeDistance,
  inside,
  onPromenade,
  onDeck,
  overpass,
  randomSequence,
  roads,
  survey,
  terraceHeight,
  tracks,
} from './grounds.mjs'
import { weatherTypes } from './weather.js'
import { tunnelHeight } from './tunnel.mjs'

const unit = (v) => clamp(Number(v) || 0, 0, 1)
const mix = (v, from, to) => unit((v - from) / (to - from))
const basketball = courts
  .filter((c) => c.kind === 'basketball')
  .map(({ outline }) => {
    const mean = (i) => outline.reduce((s, p) => s + p[i], 0) / outline.length
    return { x: mean(0), z: mean(1) }
  })
function onSpan(s, x, z) {
  const d = s.along(x, z)
  return d >= 0 && d <= s.length && Math.abs(s.across(x, z)) <= 2.8
}

// The walk uses projected metres. A turn in place rotates a source without
// changing its attenuation. The fallback gain node keeps mono devices usable.
function bearing(x, z, yaw) {
  return (Math.cos(yaw) * x - Math.sin(yaw) * z) / Math.max(1, Math.hypot(x, z))
}
export function ambientField(
  { x, z, yaw = 0 },
  { weather = 'clear', hour = 14.5, wind = 0.35, airborne = false, conditions } = {},
) {
  const {
    rain = 0,
    snow = 0,
    pack = 0,
    wet = 0,
    storm = 0,
  } = conditions ?? weatherTypes[weather] ?? weatherTypes.clear
  const winter = Math.max(snow, pack)
  const covered = !airborne && (conditions?.covered ?? (tunnelHeight(x, z) ?? 0) < -2.4)
  const outdoors = covered ? 0.08 : airborne ? 0.24 : 1
  const day = mix(hour, 5.3, 7) * mix(hour, 19.5, 17.7)
  const lakeDistance = edgeDistance(survey.lake, x, z)
  const poolDistance = edgeDistance(survey.pool, x, z)
  const lake = poolDistance > lakeDistance
  const water = mix(Math.min(lakeDistance, poolDistance), 53, 0)
  let nearest = Infinity,
    pan = 0,
    hard = false
  for (const road of roads) {
    for (const s of road.segments) {
      const t = clamp(s.along(x, z), 0, s.length)
      const dx = s.x + s.s * t - x,
        dz = s.z + s.c * t - z
      const d = dx * dx + dz * dz
      if (d <= (road.width * 0.5 + 0.25) ** 2) hard = true
      if (d < nearest && road.width >= 8) {
        nearest = d
        pan = bearing(dx, dz, yaw)
      }
    }
  }
  const road = mix(Math.sqrt(nearest), 62, 0)
  let sport = 0,
    sportPan = 0
  for (const c of basketball) {
    const strength = mix(Math.hypot(c.x - x, c.z - z), 119, 18)
    if (strength > sport) {
      sport = strength
      sportPan = bearing(c.x - x, c.z - z, yaw)
    }
  }
  for (const f of tracks) {
    const strength = 0.55 * mix(Math.hypot(f.x - x, f.z - z), 155, 48)
    if (strength > sport) {
      sport = strength
      sportPan = bearing(f.x - x, f.z - z, yaw)
    }
  }
  const wood = onPromenade(x, z) || bridges.some((s) => onSpan(s, x, z))
  const paved =
    wood ||
    hard ||
    onDeck(x, z) ||
    tunnelHeight(x, z) !== undefined ||
    onSpan(overpass, x, z) ||
    (z > 390 && Math.abs(x) < 53) ||
    Math.hypot(x, z) < 44 ||
    terraceHeight(x, z) > 0 ||
    survey.paved.some((p) => inside(p, x, z)) ||
    courts.some((c) => inside(c.outline, x, z))
  return {
    floor: wood ? 'wood' : paved ? 'stone' : 'grass',
    rain: rain * outdoors * (1 + 0.53 * storm),
    pack: covered ? 0 : pack,
    wet: covered ? 0 : wet * (1 - pack),
    wind: unit(wind) * (airborne ? 1.3 : outdoors),
    water: water * outdoors,
    waterPan: bearing((lake ? 6 : 178) - x, (lake ? 73 : -5) - z, yaw),
    road: road * outdoors * (0.28 + 0.72 * day) * (1 - 0.58 * winter),
    roadPan: pan,
    sport: sport * outdoors * day * (1 - rain) * (1 - unit(winter * 2)),
    sportPan,
    birds: outdoors * day * (1 - 0.9 * rain) * (1 - unit(winter * 2)) * (0.72 - 0.22 * road + 0.28 * water),
    insects: outdoors * (1 - day) * (1 - 0.8 * rain) * (1 - unit(winter * 2)),
    covered,
  }
}

// One broadband source feeds independent filtered layers. Short chirps,
// transients and footfalls have bounded lifetimes, with no setInterval or
// hidden audio callbacks left behind after the scene is closed.
function makeEngine(ctx) {
  const random = randomSequence(5889)
  const active = new Set()
  const gain = (bus, value = 0) => {
    const node = ctx.createGain()
    node.gain.value = value
    node.connect(bus)
    return node
  }
  const output = gain(ctx.destination)
  const nature = gain(output),
    campus = gain(output),
    steps = gain(output)
  const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 3.71), ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1
  function panNode(bus, azimuth) {
    if (!ctx.createStereoPanner) return bus
    const pan = ctx.createStereoPanner()
    pan.pan.value = clamp(azimuth, -1, 1)
    pan.connect(bus)
    return pan
  }
  function send(source, bus, pan, filter, hz, resonance) {
    const speaker = panNode(bus, pan)
    const volume = gain(speaker)
    let eq
    if (filter) {
      eq = ctx.createBiquadFilter()
      eq.type = filter
      eq.frequency.value = hz
      eq.Q.value = resonance
      eq.connect(volume)
    }
    source.connect(eq || volume)
    active.add(source)
    source.onended = () => {
      active.delete(source)
      source.disconnect()
      eq?.disconnect()
      volume.disconnect()
      if (speaker !== bus) speaker.disconnect()
    }
    return { volume: volume.gain, pan: speaker.pan }
  }
  function hiss() {
    const source = ctx.createBufferSource()
    source.buffer = noise
    source.playbackRate.value = 0.85 + 0.31 * random()
    return source
  }
  function layer(bus, filter, hz, resonance, pan) {
    const s = hiss()
    const channel = send(s, bus, pan, filter, hz, resonance)
    s.loop = true
    s.start(0, random() * noise.duration)
    return channel
  }
  const breeze = layer(nature, 'lowpass', 510, 0.4, -0.25)
  const foliage = layer(nature, 'bandpass', 2800, 1.25, 0.4)
  const ripples = layer(nature, 'bandpass', 930, 0.68, 0)
  const rain = layer(nature, 'highpass', 2200, 0.7, -0.16)
  const traffic = layer(campus, 'lowpass', 164, 0.6, 0)
  function fade(param, to, lag = 0.12) {
    param?.setTargetAtTime(to, ctx.currentTime, lag)
  }
  function envelope(s, volume, strength, time, duration) {
    const peak = Math.max(0.0001, strength)
    volume.setValueAtTime(0.00001, time)
    volume.linearRampToValueAtTime(peak, time + Math.min(0.012, duration * 0.12))
    volume.exponentialRampToValueAtTime(0.00001, time + duration)
    s.start(time)
    s.stop(time + duration + 0.012)
  }
  function rustle(bus, time, hz, level, length, pan) {
    const s = hiss()
    const ch = send(s, bus, pan, 'bandpass', hz, 1.2)
    envelope(s, ch.volume, level, time, length)
  }
  function sweep(bus, time, from, to, level, length, pan) {
    const s = ctx.createOscillator()
    s.frequency.setValueAtTime(from, time)
    s.frequency.exponentialRampToValueAtTime(to, time + length * 0.88)
    const ch = send(s, bus, pan)
    envelope(s, ch.volume, level, time, length)
  }
  let nextBird = 0,
    nextSport = 0,
    nextBug = 0,
    nextRoad = 0,
    nextDrop = 0,
    foot = 1
  function field(f) {
    const now = ctx.currentTime
    const surge = 0.76 + 0.15 * Math.sin(now * 0.92) + 0.09 * Math.cos(now * 1.43)
    fade(breeze.volume, 0.166 * f.wind * surge)
    fade(foliage.volume, 0.04 * f.wind * surge * (1 - 0.7 * f.pack))
    fade(ripples.volume, 0.093 * f.water * (0.68 + 0.17 * Math.sin(now * 2.2) + 0.15 * Math.cos(now * 3.7)))
    fade(ripples.pan, f.waterPan)
    fade(rain.volume, 0.047 * f.rain)
    fade(traffic.volume, 0.14 * f.road * surge)
    fade(traffic.pan, f.roadPan)
    if (now > nextBird && f.birds > 0.1) {
      const pan = random() * 1.72 - 0.86
      const f0 = 1510 + random() * 1040
      sweep(nature, now, f0, f0 * 1.43, 0.03 * f.birds, 0.19, pan)
      sweep(nature, now + 0.123, f0 * 1.19, f0 * 0.87, 0.019 * f.birds, 0.155, pan)
      if (random() > 0.4) sweep(nature, now + 0.45, f0 * 1.35, f0 * 1.11, 0.018 * f.birds, 0.132, pan)
      nextBird = now + 2.8 + random() * 5.2
    }
    if (now > nextBug && f.insects > 0.05) {
      const pan = random() * 1.8 - 0.9
      const f0 = 3500 + random() * 950
      for (let i = 0; i < 4; i++) sweep(nature, now + i * 0.055, f0, f0 + 170, 0.007 * f.insects, 0.051, pan)
      nextBug = now + 0.73 + random() * 1.8
    }
    if (now > nextSport && f.sport > 0.04) {
      for (let i = 0; i < 3; i++) {
        const t = now + i * 0.47
        sweep(campus, t, 152, 61, 0.062 * f.sport, 0.19, f.sportPan)
        rustle(campus, t, 964, 0.081 * f.sport, 0.16, f.sportPan)
      }
      nextSport = now + 2.3 + random() * 3.8
    }
    if (now > nextRoad && f.road > 0.37) {
      const p = random() > 0.5 ? -0.58 : 0.58
      // A single distant bicycle bell and its short, inharmonic partial.
      sweep(campus, now, 1678, 1662, 0.013 * f.road, 0.7, p)
      sweep(campus, now, 3139, 3085, 0.006 * f.road, 0.3, p)
      nextRoad = now + 19 + random() * 35
    }
    if (now > nextDrop && f.rain + f.water > 0.25) {
      const pan = f.rain > f.water ? random() * 1.6 - 0.8 : f.waterPan
      const strength = 0.024 * Math.max(f.rain, f.water)
      rustle(nature, now, 1690 + random() * 1650, strength, 0.089, pan)
      const hz = 490 + random() * 620
      sweep(nature, now, hz, hz * 1.6, strength * 0.32, 0.085, pan)
      nextDrop = now + (f.rain > 0.5 ? 0.13 : 0.73) + random() * 0.69
    }
  }
  return {
    config(o) {
      fade(output.gain, o.enabled ? unit(o.volume) : 0, 0.03)
      fade(nature.gain, unit(o.nature))
      fade(campus.gain, unit(o.campus))
      fade(steps.gain, unit(o.steps))
    },
    field,
    step(f, footfall, backpack) {
      const t = ctx.currentTime
      const pan = 0.13 * (foot *= -1)
      const lawn = f.floor === 'grass',
        wood = f.floor === 'wood'
      const pitch = 0.94 + random() * 0.12
      if (footfall) {
        const drive = footfall.landing ? 1.36 : 0.42 + 0.58 * footfall.run
        // Fabric follows the arm swing and the pack settles after the heel.
        rustle(steps, t + 0.032, 2110 * pitch, 0.035 * drive, 0.152, -pan)
        if (backpack) rustle(steps, t + 0.077, 417 * pitch, 0.044 * drive, 0.1, pan * 0.55)
        if (footfall.landing) sweep(steps, t, 93, 46, 0.05, 0.18, 0)
      }
      if (f.pack > 0.23) {
        // A short, muffled compression followed by the shoe lifting.
        sweep(steps, t, 108 * pitch, 47, 0.044, 0.13, pan)
        rustle(steps, t, 880 * pitch, 0.132, 0.216, pan)
        rustle(steps, t + 0.061, 3150 * pitch, 0.094 * f.pack, 0.16, pan)
        return
      }
      sweep(steps, t, (wood ? 183 : 120) * pitch, 53 * pitch, lawn ? 0.045 : 0.083, wood ? 0.17 : 0.115, pan)
      rustle(steps, t, lawn ? 1750 : wood ? 695 : 1290, lawn ? 0.178 : 0.138, lawn ? 0.28 : 0.093, pan)
      rustle(steps, t + 0.043, lawn ? 2710 : 873, 0.064, 0.161, pan)
      if (f.wet > 0.2 && !lawn) {
        rustle(steps, t + 0.012, 3650 * pitch, 0.142 * f.wet, 0.176, pan)
        rustle(steps, t + 0.089, 2050 * pitch, 0.069 * f.wet, 0.111, -pan)
      }
      if (f.covered) rustle(steps, t + 0.064, 872, 0.055, 0.35, -pan)
    },
    dispose() {
      for (const source of active) source.stop()
      active.clear()
      output.disconnect()
    },
  }
}

export function createSoundscape() {
  const options = { enabled: false, volume: 0.52, nature: 0.76, campus: 0.47, steps: 0.55 }
  let context,
    engine,
    disposed = false,
    paused = false,
    field
  let elapsed = 0
  function sync() {
    if (!context || disposed) return
    const running = options.enabled && !paused
    if (!running) {
      field = null
      elapsed = 0
    }
    const action = running ? context.resume() : context.suspend()
    action?.catch(() => {})
  }
  return {
    async set(changes) {
      if (disposed) return false
      Object.assign(options, changes)
      if (!options.enabled && !context) return true
      try {
        if (!context) {
          const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
          if (!Audio) return false
          context = new Audio()
          engine = makeEngine(context)
        }
        engine.config(options)
        sync()
        return true
      } catch {
        context?.close().catch(() => {})
        context = engine = null
        return false
      }
    },
    pause(value) {
      paused = !!value
      sync()
    },
    update(dt, person, status = {}) {
      if (!engine || paused || !options.enabled || disposed || !(dt > 0)) return
      elapsed += dt
      if (!field || elapsed >= 0.123 || status.stepped) {
        field = ambientField(person, status)
        elapsed = 0
        engine.field(field)
      }
      if (status.stepped && !status.airborne && options.steps > 0)
        engine.step(field, status.foot, status.backpack)
    },
    dispose() {
      if (disposed) return
      disposed = true
      engine?.dispose()
      context?.close().catch(() => {})
      engine = context = null
    },
  }
}
