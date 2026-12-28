import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '../../..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')

test('campus 3d route is public and points to Campus3D', () => {
  const router = read('src/router/routes.js')
  assert.match(router, /path:\s*['"]\/?campus-3d['"]/)
  assert.match(router, /Campus3D\.vue/)
  assert.match(router, /campus-3d[\s\S]*public:\s*true/)
})

test('the public route mounts only the outdoor walk and releases it when unmounted', () => {
  const source = read('src/views/campus3d/Campus3D.vue')
  assert.match(source, /厦门理工学院/)
  assert.match(source, /startWalk/)
  assert.match(source, /onBeforeUnmount[\s\S]*dispose/)
  assert.doesNotMatch(source, /CampusWorkspace|CampusTour|CampusGuideChat|roomPrompt|sceneLabels/)
})
