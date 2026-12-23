// Run only against a dedicated local fixture database. Fixed read-only routes.
import http from 'node:http'
import { performance } from 'node:perf_hooks'
import assert from 'node:assert/strict'

assert.equal(process.env.E2E_ISOLATED, '1', '请在隔离环境运行')
const base = new URL(process.env.E2E_BACKEND_URL)
assert.ok(base.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(base.hostname))
const routes = ['/home/aggregate?compact=true', '/activity/list?pageSize=6',
  '/idle/list?pageSize=10', '/post/list?pageSize=10', '/lostfound/list?pageSize=10']
const concurrency = 40
const agent = new http.Agent({ keepAlive: true, maxSockets: concurrency })
async function get(route) {
  const start = performance.now()
  const res = await new Promise((resolve, reject) => {
    const req = http.get(new URL('/api' + route, base), { agent }, resolve)
    req.on('error', reject)
    req.setTimeout(10000, () => req.destroy(new Error('timeout')))
  })
  let body = ''
  res.setEncoding('utf8')
  for await (const part of res) body += part
  const json = JSON.parse(body)
  assert.equal(res.statusCode, 200)
  assert.equal(json.code, 200, route)
  assert.ok((json.data.list || json.data.idleItems)?.length, '请先准备非空测试数据 ' + route)
  return performance.now() - start
}
async function run(count) {
  const times = routes.map(() => [])
  const start = performance.now()
  await Promise.all(Array.from({ length: concurrency }, async (_, worker) => {
    for (let i = 0; i < count; i++) {
      const n = (worker + i) % routes.length
      times[n].push(await get(routes[n]))
    }
  }))
  const seconds = (performance.now() - start) / 1000
  const metrics = times.map((values, i) => {
    values.sort((a, b) => a - b)
    const ms = p => Math.round(values[Math.ceil(values.length * p) - 1] * 10) / 10
    return { route: routes[i], count: values.length, p50ms: ms(.5), p95ms: ms(.95), p99ms: ms(.99) }
  })
  return { concurrency, requests: count * concurrency, rps: Math.round(count * concurrency / seconds), metrics }
}
try {
  await run(10)
  console.log(JSON.stringify(await run(50), null, 2))
} finally {
  agent.destroy()
}
