function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  const keys = Object.keys(value).sort()
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`
}

function normalizeHeaders(headers) {
  if (!headers) return ''
  const plain = typeof headers.toJSON === 'function' ? headers.toJSON() : headers
  if (!plain || typeof plain !== 'object') return ''
  const normalized = {}
  for (const [key, value] of Object.entries(plain)) {
    if (value === undefined || value === null) continue
    normalized[String(key).toLowerCase()] = value
  }
  return stableStringify(normalized)
}

/**
 * 相同 GET 请求的合并键：地址 + 稳定参数 + 是否静默 + 全部请求头 + 响应类型/超时/凭证模式。
 * 带 AbortSignal 或自定义 paramsSerializer 的请求不参与合并，避免共享 Promise 导致取消/序列化语义串扰。
 */
export function dedupeKey(config) {
  if ((config.method || 'get').toLowerCase() !== 'get' || config.skipDedupe) return null
  if (config.signal || typeof config.paramsSerializer === 'function') return null
  const params = config.params ? stableStringify(config.params) : ''
  const silent = config.silent ? 'silent' : 'loud'
  const headers = normalizeHeaders(config.headers)
  const responseType = config.responseType || ''
  const timeout = config.timeout ?? ''
  const withCredentials = config.withCredentials ? '1' : ''
  return `${config.baseURL || ''}|${config.url || ''}|${params}|${silent}|${headers}|${responseType}|${timeout}|${withCredentials}`
}

/**
 * 为 axios 实例安装「同 GET 并发去重」：相同请求在途时共享同一个 Promise，
 * 请求结束立即清理，不缓存结果。getAdapter 由调用方传入（axios.getAdapter），
 * 使该模块不依赖特定 node_modules 解析路径。
 */
export function installGetDedupe(instance, getAdapter) {
  const inflight = new Map()
  instance.interceptors.request.use((config) => {
    const key = dedupeKey(config)
    if (!key) return config
    const run = getAdapter(config.adapter || instance.defaults.adapter)
    config.adapter = (cfg) => {
      const existing = inflight.get(key)
      if (existing) return existing
      const pending = Promise.resolve(run(cfg))
      inflight.set(key, pending)
      const clear = () => { if (inflight.get(key) === pending) inflight.delete(key) }
      pending.then(clear, clear)
      return pending
    }
    return config
  })
}
