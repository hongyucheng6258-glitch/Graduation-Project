import { roads, tracks, segment, randomSequence } from './grounds.mjs'

// Two straights with semicircular turns. The same geometry in local road
// coordinates lets a vehicle turn around inside its lane pair at either end.
function loop(span, radius, point) {
  const bend = Math.PI * radius,
    half = span + bend
  return {
    length: 2 * half,
    at(distance) {
      const sign = distance < half ? 1 : -1
      const d = distance % half
      if (d <= span) return point(sign * (d - span / 2), sign * radius)
      const angle = (d - span) / radius
      return point(sign * (span / 2 + radius * Math.sin(angle)), sign * radius * Math.cos(angle))
    },
  }
}

export function runningLane(track, lane) {
  return loop(81, 33 + 1.22 * (lane + 0.5), track.goals[1].at)
}

// Avoid planting beds, fences, isolated trees and street furniture. Keep
// margins at the turnaround points for the length of the vehicle.
function clearRuns(road, offsets, blocked, minimum) {
  const runs = []
  let start = 1
  for (let d = 1; d <= road.length; d += 0.25) {
    if (d + 0.25 <= road.length && offsets.every((b) => !blocked(...road.sample(d, b)))) continue
    if (d - start >= minimum) runs.push([start + 1, d - 1])
    start = d + 0.25
  }
  return runs
}

export function campusRoutes(blocked) {
  const paths = []
  const random = randomSequence(3658)
  function walk(at, start, end, offset = 0, initial = random()) {
    const span = end - start
    paths.push({
      kind: 'walk',
      length: span * 2,
      speed: 1.08 + random() * 0.48,
      initial,
      at: (d) => at(start + Math.min(d, span * 2 - d), offset),
    })
  }
  const gate = segment([0, 395], [0, 484])
  walk(gate.at, 1, 87, -7.15, 0.69)
  walk(gate.at, 1, 87, 7.7, 0.18)
  walk(gate.at, 1, 87, -8.42, 0.27)
  for (const track of tracks) {
    for (const lane of [0, 1, 3, 5]) {
      paths.push({
        ...runningLane(track, lane),
        kind: 'run',
        speed: 2.9 + 0.84 * random(),
        initial: lane * 0.16,
      })
    }
  }
  for (const road of roads) {
    const avenue = road.kind === 'main' || road.kind === 'shade'
    if (!avenue && road.kind !== 'garden' && road.kind !== 'footway') continue
    if (road.length < 23) continue
    for (const side of [-1, 1]) {
      const offset = side * (avenue ? 5.21 : road.width * 0.22)
      const runs = clearRuns(road, [offset], blocked, avenue ? 16 : 23)
      let next = random() * 15
      for (const [a, b] of runs) {
        if (b < next) continue
        walk(road.sample, a, b, offset)
        next = b + 37
      }
    }
    if (!avenue || !road.way || road.length < 175) continue
    const bus = [1494357512, 1494357513, 1494357516].includes(road.way)
    const r = bus ? 2.17 : 3.14
    const offsets = bus ? [-3.2, -2.17, -1.14, 1.14, 2.17, 3.2] : [-r, r]
    const longest = clearRuns(road, offsets, blocked, 80).sort(([a, b], [c, d]) => d - c - (b - a))[0]
    if (!longest) continue
    const [a, b] = longest
    const centre = (a + b) / 2
    const path = loop(b - a - 28, r, (d, side) => road.sample(centre + d, -side))
    paths.push({ ...path, kind: bus ? 'bus' : 'bike', speed: bus ? 5.2 : 3.9, initial: 0.17 })
    if (!bus) paths.push({ ...path, kind: 'bike', speed: 3.9, initial: 0.67 })
  }
  // Include the curved ends and gaps between the initial lane samples.
  return paths.filter((path) => {
    const span = path.kind === 'walk' ? path.length / 2 : path.length
    for (let d = 0; d <= span; d += 0.125) {
      if (blocked(...path.at(d))) return false
    }
    return true
  })
}

export function routePose(route, distance) {
  const d = ((distance % route.length) + route.length) % route.length
  const [x, z] = route.at(d)
  const [u, v] = route.at((d + 0.36) % route.length)
  return { x, z, yaw: Math.atan2(u - x, v - z) - Math.PI }
}
