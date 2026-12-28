import { clamp, smooth } from './campus-motion.js'
import { home } from './campus-layout.js'

// Independent dolly shots, never a straight tween through a building. Each has
// a ground-level landing [x,z,yaw,pitch] and two camera keys [x,y,z,yaw,pitch,fov].
export const tourStops = [
  {
    name: '林荫大道',
    text: '沿着梧桐和银杏之间的主路，走进校园。',
    air: true,
    start: [-3.6, 30, 81, 0.045, -0.355, 43],
    end: [-0.6, 23, 66, 0.012, -0.302, 42],
    land: [0.2, 39, 0, 0.12],
  },
  {
    name: '梧桐广场',
    text: '树池边有空座，拿着地图的小梧可以为你带路。',
    start: [-0.35, 1.71, 17, 0.48, 0.098, 54],
    end: [0.65, 1.64, 15.2, 0.435, 0.088, 52],
    land: [0.35, 16, 0.46, 0.092],
  },
  {
    name: '图书馆',
    text: '沿木格栅下的台阶进门，找学习搭子，或向同学提问。',
    start: [9.6, 2, 10, 0.96, 0.176, 56],
    end: [12.4, 1.7, 8.2, 1.03, 0.158, 55],
    land: [14, 6, 1, 0.18],
  },
  {
    name: '教学楼',
    text: '楼里有 AI 答疑室、代码纠错室和错题本。',
    start: [-1.6, 2.1, -14, 0.055, 0.193, 52],
    end: [0.9, 1.7, -19, -0.036, 0.207, 56],
    land: [0, -16, 0, 0.19],
  },
  {
    name: '行政楼',
    text: '打开校园公告，查看新消息。',
    start: [35.3, 2.5, -20.2, 0.32, 0.19, 53],
    end: [38, 1.79, -22.1, 0.255, 0.243, 56],
    land: [36, -23, 0.35, 0.24],
  },
  {
    name: '运动场',
    text: '从看台望向跑道，跟着慢跑的同学走一圈。',
    air: true,
    start: [-42, 19, -30, -0.59, -0.538, 55],
    end: [-46, 15, -28, -0.48, -0.451, 55],
    land: [-55.5, -28.5, -0.28, 0.025],
  },
  {
    name: '学生活动中心',
    text: '在露台坐一会儿，或进楼逛逛社团活动和动态广场。',
    start: [-10.1, 1.72, 5.4, -1.06, 0.118, 55],
    end: [-11.55, 1.76, 2.4, -1.18, 0.106, 53],
    land: [-10.5, 5.5, -1.11, 0.115],
  },
  {
    name: '生活服务中心',
    text: '在这里交换闲置物品，也可以发布失物招领。',
    start: [5.6, 1.8, 35.8, 1.775, 0.125, 51],
    end: [8.2, 1.68, 34.3, 1.83, 0.112, 54],
    land: [5.1, 36.7, 1.74, 0.123],
  },
  {
    name: '湖畔栈道',
    text: '沿着水边的木栈道散步，换个角度看校园。',
    start: [-45.6, 2.12, 47, 0.76, -0.119, 57],
    end: [-43.8, 1.81, 48.6, 0.635, -0.091, 53],
    land: [-46.2, 47, 0.74, -0.05],
  },
]
export const shotDuration = 6

export function landing(stop, walkable) {
  const [x, z, yaw, pitch] = stop.land
  if (walkable(x, z)) return { x, z, yaw, pitch }
  // Props can move between asset revisions. Never drop someone inside a collider.
  for (let ring = 1; ring <= 5; ring++)
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6,
        nx = x + ring * 0.55 * Math.cos(a),
        nz = z + ring * 0.55 * Math.sin(a)
      if (walkable(nx, nz)) return { x: nx, z: nz, yaw, pitch }
    }
  return { ...home }
}

export function createTour(still, notify) {
  let index = 0,
    elapsed = 0,
    playing = !still,
    last = -1
  function report(force = false) {
    const step = Math.floor(elapsed * 12)
    if (force || step !== last) {
      last = step
      notify({ index, playing, progress: elapsed / shotDuration, ended: elapsed >= shotDuration })
    }
  }
  function select(next) {
    if (!Number.isInteger(next)) return
    index = ((next % tourStops.length) + tourStops.length) % tourStops.length
    elapsed = 0
    report(true)
  }
  function toggle() {
    if (elapsed >= shotDuration) {
      index = 0
      elapsed = 0
    }
    playing = !playing
    report(true)
  }
  function advance(dt) {
    if (!playing) return
    elapsed += dt
    if (elapsed >= shotDuration) {
      if (index === tourStops.length - 1) {
        elapsed = shotDuration
        playing = false
      } else {
        index++
        elapsed -= shotDuration
      }
    }
    report()
  }
  function frame(camera) {
    const { start, end } = tourStops[index]
    const t = still ? 0.5 : smooth(clamp(elapsed / shotDuration, 0, 1))
    const value = (i) => start[i] + (end[i] - start[i]) * t
    camera.position.set(value(0), value(1), value(2))
    camera.rotation.set(value(4), -value(3), 0, 'YXZ')
    const fov = camera.aspect < 1 ? Math.min(83, value(5) + 22) : value(5)
    if (camera.fov !== fov || camera.far !== 450) {
      camera.fov = fov
      camera.far = 450
      camera.updateProjectionMatrix()
    }
  }
  report()
  return {
    select,
    toggle,
    advance,
    frame,
    get stop() {
      return tourStops[index]
    },
    get playing() {
      return playing
    },
  }
}
