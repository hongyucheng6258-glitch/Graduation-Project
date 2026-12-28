import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { accessCovers, dressSurface } from './groundMaterials.js'
import { roads, crossingStations, elevation } from './grounds.mjs'

test('access covers sit on flat pavement outside crossing approaches', () => {
  let count = 0
  for (const road of roads) {
    if (!['main', 'shade'].includes(road.kind)) continue
    const zebra = crossingStations(road).map((d) => ({ d }))
    const vents = []
    accessCovers(road, zebra, 0.11, vents, (map, colour, scale, n, pair) => {
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const [[x, z, y], [u, v]] = pair(t)
        assert.ok([x, z, u, v].every(Number.isFinite))
        assert.ok(y > 0.11 && y < 0.13)
        assert.ok(Math.hypot(u - x, v - z) < 0.43)
      }
    })
    assert.equal(vents.length % 5, 0)
    for (let i = 2; i < vents.length; i += 5) {
      const [x, , z] = vents[i]
      assert.ok(elevation(x, z) <= 0.002)
      for (const { d } of zebra) {
        const [u, v] = road.sample(d)
        assert.ok(Math.hypot(x - u, z - v) > 5)
      }
      count++
    }
  }
  assert.ok(count > 0 && count < 60)
})

test('the five ground finishes keep separate shaders and share one contact field', () => {
  const keys = new Set()
  const field = new T.Texture()
  const road = new T.Texture()
  for (const kind of ['stone', 'planks', 'road', 'ridge', 'lawn']) {
    const mat = new T.MeshLambertMaterial({ map: road })
    dressSurface(mat, kind, field, road)
    keys.add(mat.customProgramCacheKey())
    const shader = { ...T.ShaderLib.lambert, uniforms: {} }
    mat.onBeforeCompile(shader)
    assert.doesNotMatch(shader.fragmentShader, /#include <map_fragment>/)
    if (kind === 'ridge') {
      assert.equal(shader.uniforms.siteField, undefined)
    } else {
      assert.equal(shader.uniforms.siteField.value, field)
      assert.match(shader.vertexShader, /siteXZ=position.xz/)
      assert.match(shader.fragmentShader, /texture2D\(siteField/)
    }
  }
  assert.equal(keys.size, 5)
})
