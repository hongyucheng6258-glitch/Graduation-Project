import assert from 'node:assert/strict'
import test from 'node:test'
import { shouldAttachAdminToken } from './auth-token.js'

test('管理员登录请求不携带旧管理员令牌', () => {
  assert.equal(shouldAttachAdminToken('/auth/login'), false)
  assert.equal(shouldAttachAdminToken('/auth/config'), true)
})

import axios from 'axios'
import { createRequestClient, friendlyErrorMessage } from '../../../shared/http-request.mjs'

function makeClient(adapter, failures) {
  const client = createRequestClient(axios, {
    baseURL: '/api/admin',
    timeout: 1000,
    attachAuth(config) { config.headers.Authorization = 'Bearer t' },
    handleFailure(failure) { failures.push(failure) }
  })
  client.defaults.adapter = adapter
  return client
}

test('共享请求客户端：挂载认证头、code=200 解包 data、GET 去重共享在途请求', async () => {
  let calls = 0
  const seen = []
  const failures = []
  const client = makeClient(async (config) => {
    calls += 1
    seen.push(config)
    await new Promise((r) => setTimeout(r, 5))
    return { data: { code: 200, data: { ok: calls } }, status: 200, statusText: 'OK', headers: {}, config }
  }, failures)
  const [a, b] = await Promise.all([client.get('/stats'), client.get('/stats')])
  assert.equal(calls, 1)
  assert.deepEqual(a, { ok: 1 })
  assert.deepEqual(b, { ok: 1 })
  assert.equal(seen[0].headers.Authorization, 'Bearer t')
  assert.equal(failures.length, 0)
})

test('共享请求客户端：业务 code≠200 抛错并携带 code，交给各端失败回调处理', async () => {
  const failures = []
  const client = makeClient(async (config) => ({
    data: { code: 401, message: '登录已过期' }, status: 200, statusText: 'OK', headers: {}, config
  }), failures)
  await assert.rejects(client.get('/me'), (err) => err.code === 401 && err.message === '登录已过期')
  assert.equal(failures.length, 1)
  assert.equal(failures[0].bizCode, 401)
  assert.equal(failures[0].isHttpError, false)
  assert.equal(failures[0].message, '登录已过期')
})

test('共享请求客户端：HTTP 错误翻译为中文并保留业务码', async () => {
  const failures = []
  const client = makeClient(async (config) => {
    const err = new Error('Request failed with status code 503')
    err.response = { status: 503, data: { code: 503, message: '' }, headers: {}, config }
    err.config = config
    throw err
  }, failures)
  await assert.rejects(client.get('/x'), (err) => err.code === 503 && err.message === '服务暂时不可用，请稍后重试')
  assert.equal(failures[0].isHttpError, true)
  assert.equal(failures[0].status, 503)
  assert.equal(failures[0].message, '服务暂时不可用，请稍后重试')
  assert.equal(friendlyErrorMessage({ response: { status: 401 } }), null)
  assert.equal(friendlyErrorMessage({ response: { data: { message: '业务提示' }, status: 400 } }), '业务提示')
})
