import assert from 'node:assert/strict'
import test from 'node:test'
import { dedupeKey, installGetDedupe } from './request-dedupe.mjs'

function fakeInstance(adapter) {
  const interceptors = []
  return {
    defaults: { adapter },
    interceptors: { request: { use: (fn) => interceptors.push(fn) } },
    dispatch(config) {
      const finalConfig = interceptors.reduce((c, fn) => fn(c), { ...config })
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
