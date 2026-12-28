import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { conversationCamera, conversationFrame } from './campus-conversation.js'

test('a speaker stays above the mobile sheet and to the left of the desktop chat', () => {
  const user = Object.freeze({ x: 0.35, z: 16, yaw: 0.46, pitch: 0.092 })
  const speaker = { x: 5, z: 10.2, eyes: 1.62 }
  for (const aspect of [390 / 844, 16 / 9]) {
    const goal = conversationFrame(user, speaker, aspect, aspect < 1 ? 76 : 56, 1.65)
    const camera = new T.PerspectiveCamera(goal.fov, aspect, 0.06, 360)
    camera.position.set(user.x, 1.65, user.z)
    camera.rotation.set(goal.pitch, -goal.yaw, 0, 'YXZ')
    camera.updateMatrixWorld()
    const eyes = new T.Vector3(speaker.x, speaker.eyes, speaker.z).project(camera)
    assert.ok(Math.abs(eyes.x - (aspect < 1 ? 0 : -0.28)) < 0.03)
    assert.ok(Math.abs(eyes.y - (aspect < 1 ? 0.64 : 0.36)) < 0.03)
  }
})

test('closing, interrupted transitions and reduced motion restore the exact unmodified camera', () => {
  const focus = conversationCamera()
  const user = Object.freeze({ x: 4.3, z: 11.6, yaw: 0.6, pitch: -0.125 })
  const speaker = { x: 5, z: 10.2, eyes: 1.62 }
  const camera = new T.PerspectiveCamera(56, 16 / 9, 0.06, 360)
  camera.position.set(2, 2.7, 14)
  const pos = camera.position.clone()
  focus.set(speaker)
  focus.update(0.2, true)
  const start = focus.weight
  assert.ok(start > 0 && start < 1)
  focus.set(null)
  focus.update(0.1, true)
  assert.ok(focus.weight < start)
  focus.set(speaker)
  focus.update(0.6, true)
  assert.equal(focus.weight, 1)
  focus.update(0.01, false)
  focus.frame(camera, user, 1.65)
  assert.equal(focus.weight, 0)
  assert.equal(camera.fov, 56)
  assert.deepEqual(camera.position, pos)
  focus.set(null)
  focus.update(0.36, true)
  assert.equal(focus.moving, false)
})
