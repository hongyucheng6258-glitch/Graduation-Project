import { createGait, followCamera } from './walkerMotion.js'
import { clamp } from './grounds.mjs'

export const initialWalker = {
  third: false,
  kind: 'student',
  look: 0,
  outfit: 'ivory',
  distance: 3.6,
  shoulder: 'center',
  sensitivity: 1,
  stroll: false,
  run: false,
  visible: true,
  pose: 'auto',
  loading: false,
}
export const shoulders = { left: '左肩', center: '居中', right: '右肩' }
export const characters = { student: '背包男生', denim: '短发女生', cream: '盘发女生' }
export const outfits = { ivory: '米白', pine: '松绿', berry: '砖红', sea: '海蓝', coat: '冬装' }
export const gestures = { auto: '自然', portrait: '看镜头', wave: '招手', phone: '看手机' }

export function createWalker(ctx, invalidate, load = () => import('./walkerModel.js')) {
  const { ui, person, layout, camera, signal, mql, maps } = ctx
  const stride = createGait(),
    boom = {}
  let options = { ...initialWalker },
    active,
    dismissError,
    library,
    kind,
    request = 0,
    disposed = false
  let time = 0,
    previewYaw
  const observer = { x: 0, y: 0, z: 0 }
  function publish(patch) {
    options = { ...options, ...patch }
    invalidate()
  }
  function reset(heading) {
    stride.reset(heading)
    boom.range = undefined
  }
  async function set(patch) {
    if (disposed) return
    const next = {}
    for (const k of ['third', 'run', 'visible', 'stroll'])
      if (typeof patch[k] === 'boolean') next[k] = patch[k]
    if (Object.hasOwn(shoulders, patch.shoulder)) next.shoulder = patch.shoulder
    if (Number.isFinite(patch.sensitivity)) next.sensitivity = clamp(patch.sensitivity, 0.5, 2)
    if (Object.hasOwn(characters, patch.kind)) next.kind = patch.kind
    if (Object.hasOwn(outfits, patch.outfit)) next.outfit = patch.outfit
    if (Object.hasOwn(gestures, patch.pose)) next.pose = patch.pose
    if (Number.isInteger(patch.look)) next.look = clamp(patch.look, 0, 3)
    if (Number.isFinite(patch.distance)) next.distance = clamp(patch.distance, 1.45, 6.5)
    const changed = next.kind !== undefined && options.kind !== next.kind
    publish(next)
    if (!options.third) {
      request++
      active?.hide()
      reset()
      if (options.loading) publish({ loading: false })
      return
    }
    if (Number.isFinite(patch.heading)) reset(patch.heading)
    if (options.loading && !changed) return
    dismissError?.()
    dismissError = undefined
    const token = ++request
    if (active && kind === options.kind) {
      if (options.loading) publish({ loading: false })
      return
    }
    const choice = options.kind
    publish({ loading: true })
    try {
      const module = await load()
      if (token !== request || disposed || signal.aborted) return
      library ??= module.wardrobe(ctx)
      const model = await library.obtain(choice)
      if (token !== request || disposed || signal.aborted) return
      active?.hide()
      active = model
      kind = choice
      publish({ loading: false })
    } catch (error) {
      if (token !== request || disposed || signal.aborted) return
      console.warn('人物资源加载失败', error)
      publish({ third: !!active, kind: kind ?? choice, loading: false })
      dismissError = ui.notice(
        active ? '新造型加载失败，已保留原人物' : '人物暂时无法加载，已恢复第一人称，可重新尝试',
      )
    }
  }
  function update(dt, level, home, photo) {
    if (!options.third || !active) return
    const air = !!home
    const p = home ?? person
    const g = stride.advance(dt, p, layout.floorHeight, !air)
    const reduced = mql.matches
    if (!reduced) time += dt
    const floor = g.floor
    observer.x = p.x
    observer.z = p.z
    observer.y = floor + 1.56
    const distanceSquared = air ? camera.position.distanceToSquared(observer) : 0
    let show = true
    // Ease out of the ground camera on launch, and back into it on landing.
    // Otherwise the first few frames of a flight pass through the head.
    if (!air)
      show = followCamera(
        camera,
        p,
        layout,
        g,
        dt,
        boom,
        options.distance,
        reduced,
        previewYaw === undefined ? options.shoulder : 'center',
      )
    else if (distanceSquared < 64) {
      const { x, y, z } = camera.position
      const { x: pitch, y: yaw } = camera.rotation
      const t = clamp((Math.sqrt(distanceSquared) - 0.3) / 7.7, 0, 1)
      const blend = t * t * (3 - 2 * t)
      show = followCamera(
        camera,
        p,
        layout,
        g,
        dt,
        boom,
        options.distance,
        reduced,
        previewYaw === undefined ? options.shoulder : 'center',
      )
      const point = camera.position
      point.x += (x - point.x) * blend
      point.y += (y - point.y) * blend
      point.z += (z - point.z) * blend
      const turn = yaw - camera.rotation.y
      camera.rotation.x += (pitch - camera.rotation.x) * blend
      camera.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * blend
    }
    const covered = maps.shelter.heightAt(p.x, p.z) > floor + 1.55
    if (!show || (photo && !options.visible && previewYaw === undefined) || distanceSquared > 72 ** 2) {
      active.hide()
    } else {
      active.root.visible = true
      active.update({ p, options, gait: g, dt, level, time, photo, air, covered, reduced, previewYaw })
    }
    return { observer, contact: g.contact, bag: kind === 'student' }
  }
  return {
    get options() {
      return options
    },
    get sprint() {
      return this.enabled && !mql.matches && previewYaw === undefined
        ? stride.gait.run * stride.gait.weight
        : 0
    },
    get heading() {
      return stride.gait.heading
    },
    get enabled() {
      return !!active && options.third
    },
    set,
    update,
    reset,
    preview(show) {
      previewYaw = show ? person.yaw : undefined
    },
    jump() {
      return this.enabled && stride.jump()
    },
    dispose() {
      disposed = true
      request++
      active?.hide()
      library?.dispose()
    },
  }
}
