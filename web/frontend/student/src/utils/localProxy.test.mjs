import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { resolveConfig } from 'vite'

test('学生端本地开发和预览代理保留同源登录与 WebSocket 请求的 Host', async () => {
  const previous = process.env.CAMPUS_BACKEND_URL
  try {
    process.env.CAMPUS_BACKEND_URL = 'http://127.0.0.1:8080'
    for (const name of ['vite.config.mjs', 'vite.qa.config.mjs']) {
      const configFile = fileURLToPath(new URL('../../' + name, import.meta.url))
      const { server, preview } = await resolveConfig({ configFile }, 'serve')
      for (const { proxy } of [server, preview]) {
        for (const path of ['/api', '/ws']) {
          assert.equal(proxy[path].changeOrigin, false, name + ' ' + path)
        }
      }
    }
  } finally {
    if (previous === undefined) delete process.env.CAMPUS_BACKEND_URL
    else process.env.CAMPUS_BACKEND_URL = previous
  }
})
