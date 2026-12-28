import test from 'node:test'
import assert from 'node:assert/strict'
import { roads } from './grounds.mjs'
import { usesRegionalFlagstone } from './surfaceRules.mjs'

test('regional flagstone stays off the gate promenade', () => {
  const gateWalk = roads.find(r => r.kind === 'garden' && r.path[0][0] === 0 && r.path[0][1] === 428)
  assert.ok(gateWalk)
  assert.equal(usesRegionalFlagstone(gateWalk.path), false)
  assert.equal(usesRegionalFlagstone([[0, 90], [10, 110]]), true)
  assert.equal(usesRegionalFlagstone([]), false)
})
