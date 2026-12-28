import { clamp, heading, turn, smooth } from './campus-motion.js'

// Frame the speaker in the part of the viewport not occupied by the dialogue.
// The player's transform stays authoritative, including while the camera returns.
export function conversationFrame(user, speaker, aspect, baseFov, height) {
  const distance = Math.max(0.65, Math.hypot(user.x - speaker.x, user.z - speaker.z))
  const portrait = aspect < 1
  const fov = clamp((Math.atan2(portrait ? 0.9 : 0.595, distance) * 360) / Math.PI, portrait ? 24 : 14, baseFov)
  const extent = Math.tan((fov * Math.PI) / 360)
  const pitch = Math.atan2(speaker.eyes - height, distance) - Math.atan((portrait ? 0.64 : 0.36) * extent)
  const yaw = heading(user, speaker) + Math.atan((portrait ? 0 : 0.28) * aspect * extent)
  return { pitch, yaw, fov }
}

export function conversationCamera() {
  let speaker = null,
    open = false,
    progress = 0
  return {
    set(next) {
      open = !!next
      if (next) speaker = next
    },
    get moving() {
      return speaker !== null && (!open || progress < 1)
    },
    get weight() {
      return smooth(progress)
    },
    update(dt, enabled) {
      if (!speaker) return
      if (!enabled) {
        progress = 0
        if (!open) speaker = null
        return
      }
      progress = clamp(progress + (open ? dt / 0.48 : -dt / 0.34), 0, 1)
      if (!open && !progress) speaker = null
    },
    frame(camera, user, eye) {
      if (!speaker || progress <= 0) return
      const w = smooth(progress)
      const goal = conversationFrame(user, speaker, camera.aspect, camera.fov, eye)
      camera.position.x += (user.x - camera.position.x) * w
      camera.position.z += (user.z - camera.position.z) * w
      camera.position.y += (eye - camera.position.y) * w
      const yaw = turn(-camera.rotation.y, goal.yaw, w)
      camera.rotation.set(camera.rotation.x + (goal.pitch - camera.rotation.x) * w, -yaw, 0, 'YXZ')
      camera.fov += (goal.fov - camera.fov) * w
      camera.updateProjectionMatrix()
    },
  }
}
