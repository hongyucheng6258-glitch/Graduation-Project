import test from 'node:test'
import assert from 'node:assert/strict'
import { createChunkRecovery, isChunkLoadError } from './chunkRecovery.mjs'

test('识别各类分包加载失败', () => {
  assert.equal(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: http://x/a.js')), true)
  assert.equal(isChunkLoadError(new Error('Loading chunk ChatView failed.')), true)
  assert.equal(isChunkLoadError(new Error('Importing a module script failed.')), true)
  assert.equal(isChunkLoadError(new Error('Network Error')), false)
  assert.equal(isChunkLoadError(undefined), false)
})

test('首次命中刷新一次，10 秒内重复命中不刷', () => {
  let now = 1_000_000
  let reloads = 0
  const store = new Map()
  const recover = createChunkRecovery({
    reload: () => { reloads += 1 },
    now: () => now,
    storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
  })
  assert.equal(recover(), true)
  assert.equal(recover(), false)
  now += 10_001
  assert.equal(recover(), true)
  assert.equal(reloads, 2)
})

test('sessionStorage 不可写时仍然刷新', () => {
  let reloads = 0
  const recover = createChunkRecovery({
    reload: () => { reloads += 1 },
    now: () => 1_700_000_000_000,
    storage: { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('denied') } },
  })
  assert.equal(recover(), true)
  assert.equal(reloads, 1)
})
