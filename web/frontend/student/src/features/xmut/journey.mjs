export const itineraries = [
  {
    id: 'welcome',
    name: '新生入学之旅',
    intro: '从西南大门走进校园，沿主轴认识教学区。',
    stops: ['gate', 'motto', 'avenue', 'lake', 'library', 'mingli3'],
  },
  {
    id: 'shore',
    name: '三鉴湖风光',
    intro: '从南岸出发，过两座湖桥，沿湖看图文中心。',
    stops: ['lake', 'deck', 'westBridge', 'plaza', 'eastBridge', 'lake'],
  },
  {
    id: 'study',
    name: '教学科研之旅',
    intro: '穿过明理园与精工园，寻找不同形状的玻璃厅。',
    stops: ['mingli3', 'mingli1', 'tower', 'rotunda', 'jinggong1'],
  },
  {
    id: 'living',
    name: '校园生活之旅',
    intro: '从宿舍和食堂走向田径场，看看运动区。',
    stops: ['zhixing1', 'canteen1', 'track', 'gym', 'arena'],
  },
  {
    id: 'sky',
    name: '全景航拍之旅',
    intro: '升空越过校园大道，从高处俯瞰湖区和运动场。',
    stops: ['gate', 'avenue', 'lake', 'library', 'bee', 'track', 'third'],
    air: true,
  },
]

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const direction = (a, b) => Math.atan2(a.x - b.x, a.z - b.z)
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const bound = (x, max) => Math.max(0, Math.min(x, max))

// Distances along the collision-tested polyline. Keep the actor on the line,
// but look ahead through turns instead of snapping to each A* edge.
export function track(points) {
  const samples = [{ ...points[0], s: 0 }]
  for (const p of points.slice(1)) {
    const a = samples.at(-1),
      d = dist(a, p)
    if (d > 0.0001) samples.push({ x: p.x, z: p.z, s: a.s + d })
  }
  const length = samples.at(-1).s
  const turns = []
  for (let i = 1; i < samples.length - 1; i++) {
    const [a, b, c] = samples.slice(i - 1, i + 2)
    const change = angle(direction(b, c) - direction(a, b))
    if (Math.abs(change) > 0.55)
      turns.push({ s: b.s, text: Math.abs(change) > 2.5 ? '掉头' : change > 0 ? '左转' : '右转' })
  }
  function at(s) {
    if (s <= 0 || !length) return samples[0]
    if (s >= length) return samples.at(-1)
    let lo = 0,
      hi = samples.length - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (samples[mid].s > s) hi = mid
      else lo = mid
    }
    const a = samples[lo],
      b = samples[hi],
      f = (s - a.s) / (b.s - a.s)
    return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, s }
  }
  function project(p) {
    let s = 0,
      error = dist(p, samples[0])
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1],
        b = samples[i],
        d = b.s - a.s,
        x = (b.x - a.x) / d,
        z = (b.z - a.z) / d
      const offset = bound((p.x - a.x) * x + (p.z - a.z) * z, d)
      const gap = Math.hypot(p.x - a.x - offset * x, p.z - a.z - offset * z)
      if (gap < error) {
        s = a.s + offset
        error = gap
      }
    }
    return { s, error }
  }
  return { length, samples, at, project, turns }
}

export function createJourney({ actor, planner, blocked, lookup, paint, notify, focus, release }) {
  let request = 0,
    path = null,
    cursor = 0,
    state = null,
    wait = 0,
    look = 0,
    replan = 0,
    retry = 0
  function clean() {
    path = null
    cursor = 0
    wait = look = replan = 0
    paint(null)
    request++
  }
  function stop() {
    clean()
    state = null
  }
  function finish() {
    const title = state.target.name
    stop()
    notify('已抵达' + title)
  }
  function aim(dt, yaw, pitch) {
    const w = 1 - Math.exp(-dt * 4)
    actor.yaw += angle(yaw - actor.yaw) * w
    actor.pitch += (pitch - actor.pitch) * w
  }
  function arrive() {
    paint(null)
    path = null
    if (!state.tour) {
      finish()
      return
    }
    wait = 5
    state.atStop = true
    state.left = 0
  }
  async function plan() {
    clean()
    const token = request
    state.pending = true
    state.atStop = false
    const from = { x: actor.x, z: actor.z }
    let route
    try {
      route = await planner.route(from, { x: state.target.x, z: state.target.z }, state.preference)
    } catch {
      route = null
    }
    if (token !== request) return
    state.pending = false
    if (!route?.points?.length) {
      stop()
      notify('未找到可通行路线，请换个起点重试')
      return
    }
    if (dist(from, actor) > 1.2 && state.auto) return plan()
    path = track(route.points)
    state.left = path.length
    paint(path)
    if (path.length < 0.2) arrive()
  }
  function start(target, preference = 'short', auto = false) {
    stop()
    release()
    retry = 0
    state = { target, preference, auto, paused: false, left: 0 }
    return plan()
  }
  function seek(index) {
    const tour = state?.tour
    if (!tour) return
    if (index >= tour.stops.length) {
      finish()
      return
    }
    clean()
    state.index = bound(index, tour.stops.length - 1)
    state.target = lookup(tour.stops[state.index])
    focus(state.target)
    state.auto = true
    state.paused = false
    state.pending = false
    arrive()
  }
  function tour(t) {
    stop()
    state = { tour: t, index: 0, preference: 'short' }
    seek(0)
  }
  function advance() {
    const t = state.tour
    if (state.index + 1 >= t.stops.length) {
      finish()
      return
    }
    state.target = lookup(t.stops[++state.index])
    retry = 0
    plan()
  }
  function auto(wanted) {
    if (!state) return
    release()
    state.auto = wanted
    state.paused = false
    if (wanted && !state.atStop) {
      retry = 0
      plan()
    }
  }
  function manual() {
    if (!state?.auto) return
    if (state.tour) stop()
    else {
      state.auto = false
      state.paused = false
    }
    notify('已接管移动')
  }
  function instruction() {
    if (!state) return null
    let text = state.pending ? '正在计算路线' : state.atStop ? '到站观景' : '沿线前行',
      next = 0
    if (path) {
      const facing = angle(direction(actor, path.at(cursor + 5)) - actor.yaw)
      const bend = path.turns.find((turn) => turn.s > cursor + 1)
      if (!state.auto && Math.abs(facing) > 1.28)
        text = Math.abs(facing) > 2.5 ? '转身向后' : facing > 0 ? '向左看' : '向右看'
      else if (bend) {
        next = Math.ceil(bend.s - cursor)
        text = bend.text
      } else text = '直行到达'
    }
    return { ...state, text, next, remaining: Math.ceil(state.left) }
  }
  function tick(dt, rate) {
    if (!state) return false
    if (!state.auto) {
      if (!path) return false
      const { s, error } = path.project(actor)
      cursor = s
      state.left = path.length - s + error
      if (dist(actor, path.samples.at(-1)) < 1.6) arrive()
      else if (error > 4) {
        replan += dt
        if (replan > 0.48) plan()
      } else replan = 0
      return false
    }
    if (state.paused || state.pending) return true
    look = Math.max(0, look - dt)
    if (state.atStop) {
      if (!look) aim(dt, state.target.yaw ?? actor.yaw, state.target.pitch ?? 0.05)
      wait -= dt * rate
      if (wait <= 0) advance()
      return true
    }
    if (!path) return true
    const ahead = path.at(cursor + 3.9)
    if (!look) aim(dt, direction(actor, ahead), -0.045)
    const facing = Math.abs(angle(direction(actor, ahead) - actor.yaw))
    const speed = (state.tour ? 4.6 : 5.2) * rate * (look ? 1 : Math.max(0.15, Math.cos(facing * 0.64)))
    const end = Math.min(path.length, cursor + dt * speed)
    // Sample across sharp corners and narrow railings even on a slow frame.
    while (cursor < end) {
      const p = path.at(Math.min(cursor + 0.11, end))
      if (blocked(p.x, p.z)) {
        if (++retry > 2) {
          stop()
          notify('前方无法通行，已停止自动行走')
        } else plan()
        return true
      }
      actor.x = p.x
      actor.z = p.z
      cursor = p.s
    }
    state.left = path.length - cursor
    if (state.left < 0.001) arrive()
    return true
  }
  return {
    tour,
    seek,
    start,
    tick,
    stop,
    auto,
    manual,
    instruction,
    peek() {
      look = 2.8
    },
    get cursor() {
      return cursor
    },
    get busy() {
      return !!state
    },
    get autoWalking() {
      return !!state?.auto
    },
    pause(value) {
      if (state) state.paused = value
    },
  }
}
