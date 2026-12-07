/**
 * 部署后旧标签页自愈。
 *
 * 构建产物的文件名带内容哈希，一次重新部署会把上一版的所有 chunk 删掉。
 * 此时仍开着的旧页面（或从 BFCache 恢复的页面）再去懒加载 ChatView 之类的分包，
 * 就会拿到 404，浏览器抛 "Failed to fetch dynamically imported module"，
 * 页面停在白屏或点了没反应。
 *
 * 这里统一兜住三类信号，命中就整页刷新一次；10 秒内最多刷一次，避免构建本身有问题时无限循环。
 */
const RELOAD_KEY = 'wt-chunk-reload-at'
const RELOAD_WINDOW_MS = 10000

const CHUNK_ERROR_PATTERN =
  /dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk [\w-]+ failed|Unable to preload CSS/i

export function isChunkLoadError(error) {
  const message = typeof error === 'string' ? error : error?.message || ''
  return CHUNK_ERROR_PATTERN.test(message)
}

export function createChunkRecovery({ reload, now = () => Date.now(), storage } = {}) {
  const doReload = reload || (() => window.location.reload())
  const store = storage || (typeof sessionStorage !== 'undefined' ? sessionStorage : null)
  const clock = now

  return function recover() {
    let last = 0
    try {
      last = Number(store?.getItem(RELOAD_KEY) || 0)
    } catch {
      last = 0
    }
    if (clock() - last < RELOAD_WINDOW_MS) return false
    try {
      store?.setItem(RELOAD_KEY, String(clock()))
    } catch {
      // 隐私模式下 sessionStorage 可能不可写，宁可刷新失败也不阻塞
    }
    doReload()
    return true
  }
}

export function installChunkRecovery(target = typeof window !== 'undefined' ? window : null) {
  if (!target) return () => {}
  const recover = createChunkRecovery()

  const onPreloadError = (event) => {
    event?.preventDefault?.()
    recover()
  }
  const onUnhandledRejection = (event) => {
    if (isChunkLoadError(event?.reason)) recover()
  }
  const onError = (event) => {
    if (isChunkLoadError(event?.message)) recover()
  }

  target.addEventListener('vite:preloadError', onPreloadError)
  target.addEventListener('unhandledrejection', onUnhandledRejection)
  target.addEventListener('error', onError, true)

  return () => {
    target.removeEventListener('vite:preloadError', onPreloadError)
    target.removeEventListener('unhandledrejection', onUnhandledRejection)
    target.removeEventListener('error', onError, true)
  }
}
