// All requests from one walk share the same lazily populated collision grid.
// Worker tasks receive plain points, never Vue's reactive proxies.
export function createNavigator(manifest) {
  const pending = new Map()
  let serial = 0
  let worker
  let fallback
  let disposed = false
  function settle(id, value) {
    pending.get(id)?.resolve(value)
    pending.delete(id)
  }
  function local(id) {
    fallback ??= import('./navigationGrid.mjs').then(({ createPlanner }) =>
      disposed ? null : createPlanner(manifest),
    )
    fallback
      .then((planner) => {
        const query = pending.get(id)
        if (query && planner) settle(id, planner[query.method](...query.args))
      })
      .catch(() => settle(id, null))
  }
  function failover() {
    worker?.terminate()
    worker = null
    if (!disposed) for (const id of pending.keys()) local(id)
  }
  function request(method, ...args) {
    if (disposed) return Promise.resolve(null)
    return new Promise((resolve) => {
      const id = ++serial
      pending.set(id, { method, args, resolve })
      if (fallback || typeof Worker === 'undefined') return local(id)
      try {
        if (!worker) {
          worker = new Worker(new URL('./navigation.worker.mjs', import.meta.url), { type: 'module' })
          worker.onmessage = ({ data }) => settle(data.id, data.result)
          worker.onerror = (event) => {
            event.preventDefault()
            failover()
          }
          worker.onmessageerror = failover
          worker.postMessage({ manifest })
        }
        worker.postMessage({ id, method, args })
      } catch {
        failover()
      }
    })
  }
  const point = ({ x, z }) => ({ x, z })
  return {
    route: (start, end, mode = 'short') => request('route', point(start), point(end), mode),
    nearest: (target) => request('nearest', point(target)),
    dispose() {
      disposed = true
      worker?.terminate()
      worker = null
      fallback = null
      for (const id of pending.keys()) settle(id, null)
    },
  }
}
