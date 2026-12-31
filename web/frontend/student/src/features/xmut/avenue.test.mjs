import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { roads } from './grounds.mjs'
import { createPlanner } from './navigationGrid.mjs'
import { spawn } from './layout.mjs'
import { placeById } from './places.mjs'

test('从西南大门步行至校园大道，最后十米始终位于铺装步道内', async () => {
  const manifest = JSON.parse(await readFile(new URL('../../../public/models/xmut/layout.json', import.meta.url), 'utf8'))
  const planner = createPlanner(manifest)
  const destination = placeById('avenue')
  const garden = roads.filter(road => road.kind === 'garden')
  for (const portrait of [false, true]) {
    for (const mode of ['short', 'scenic']) {
      const { points } = planner.route(spawn(portrait), destination, mode)
      let travelled = 0
      for (let i = points.length - 1; i && travelled < 10; i--) {
        const a = points[i], b = points[i-1]
        const length = Math.hypot(b.x-a.x,b.z-a.z)
        for (let d = 0; d < length && travelled+d < 10; d += 0.25) {
          const x = a.x + d / length * (b.x - a.x)
          const z = a.z + d / length * (b.z - a.z)
          assert.ok(garden.some(road => road.segments.some(s =>
            s.along(x,z) >= 0 && s.along(x,z) <= s.length && Math.abs(s.across(x,z)) < road.width / 2 - .35
          )), '偏离步道 (' + x + ', ' + z + ')')
        }
        travelled += length
      }
    }
  }
})
