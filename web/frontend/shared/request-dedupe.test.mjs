import assert from 'node:assert/strict'
import test from 'node:test'
import { dedupeKey, installGetDedupe } from './request-dedupe.mjs'

function fakeInstance(adapter) {
  const interceptors = []
  return {
    defaults: { adapter },
    interceptors: { request: { use: (fn) => interceptors.push(fn) } },
    dispatch(config) {
      const initial = { ...config, adapter: config.adapter || adapter }
      const finalConfig = interceptors.reduce((c, fn) => fn(c), initial)
      return finalConfig.adapter(finalConfig)
    }
  }
}

test('GET 去重键：参数顺序无关，POST 不参与去重', () => {
  const a = dedupeKey({ method: 'get', baseURL: '/api', url: '/list', params: { page: 1, size: 10 } })
  const b = dedupeKey({ method: 'get', baseURL: '/api', url: '/list', params: { size: 10, page: 1 } })
  assert.equal(a, b)
  assert.equal(dedupeKey({ method: 'post', url: '/list' }), null)
  assert.equal(dedupeKey({ method: 'get', url: '/list', skipDedupe: true }), null)
  assert.notEqual(
    dedupeKey({ method: 'get', url: '/x', silent: true }),
    dedupeKey({ method: 'get', url: '/x' })
  )
})

test('并发相同 GET 只发起一次真实请求，结束后可再次请求', async () => {
  let calls = 0
  const adapter = async () => ({ data: ++calls })
  const instance = fakeInstance(adapter)
  installGetDedupe(instance, (a) => a)

  const [r1, r2] = await Promise.all([
    instance.dispatch({ method: 'get', baseURL: '/api', url: '/stats', params: { a: 1 } }),
    instance.dispatch({ method: 'get', baseURL: '/api', url: '/stats', params: { a: 1 } })
  ])
  assert.equal(calls, 1)
  assert.equal(r1.data, 1)
  assert.equal(r2.data, 1)

  const r3 = await instance.dispatch({ method: 'get', baseURL: '/api', url: '/stats', params: { a: 1 } })
  assert.equal(calls, 2)
  assert.equal(r3.data, 2)
})

test('GET 去重键：超时、响应类型、请求头与凭证模式不同则不合并', () => {
  const base = { method: 'get', url: '/x', timeout: 5000, responseType: 'json', headers: { Authorization: 'Bearer a' } }
  assert.notEqual(dedupeKey(base), dedupeKey({ ...base, timeout: 10000 }))
  assert.notEqual(dedupeKey(base), dedupeKey({ ...base, responseType: 'text' }))
  assert.notEqual(dedupeKey(base), dedupeKey({ ...base, headers: { Authorization: 'Bearer a', 'X-View': '1' } }))
  assert.notEqual(dedupeKey(base), dedupeKey({ ...base, withCredentials: true }))
  assert.equal(dedupeKey(base), dedupeKey({ ...base, headers: { authorization: 'Bearer a' } }))
})

test('带 AbortSignal 或自定义 paramsSerializer 的 GET 不参与去重', async () => {
  assert.equal(dedupeKey({ method: 'get', url: '/x', signal: new AbortController().signal }), null)
  assert.equal(dedupeKey({ method: 'get', url: '/x', paramsSerializer: (p) => JSON.stringify(p) }), null)

  let calls = 0
  const adapter = async () => ({ data: ++calls })
  const instance = fakeInstance(adapter)
  installGetDedupe(instance, (a) => a)

  const [r1, r2] = await Promise.all([
    instance.dispatch({ method: 'get', url: '/x', signal: new AbortController().signal }),
    instance.dispatch({ method: 'get', url: '/x' })
  ])
  assert.equal(calls, 2)
  assert.equal(r1.data, 1)
  assert.equal(r2.data, 2)
})

test('不同请求头的同 GET 并发不共享 Promise', async () => {
  let calls = 0
  const adapter = async (cfg) => ({ data: { n: ++calls, view: cfg.headers['X-View'] } })
  const instance = fakeInstance(adapter)
  installGetDedupe(instance, (a) => a)

  const [r1, r2] = await Promise.all([
    instance.dispatch({ method: 'get', url: '/x', headers: { 'X-View': 'a' } }),
    instance.dispatch({ method: 'get', url: '/x', headers: { 'X-View': 'b' } })
  ])
  assert.equal(calls, 2)
  assert.equal(r1.data.view, 'a')
  assert.equal(r2.data.view, 'b')
})
