import { createRouter, createWebHistory } from 'vue-router'
import { isLoggedIn, requiresPasswordChange } from '../utils/auth'
import { createChunkRecovery, isChunkLoadError } from '../utils/chunkRecovery.mjs'

/**
 * 路由表 + 登录守卫（A1：未登录访问受限页面自动跳转登录页）。
 */
import { routes } from './routes'

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.path !== from.path && !to.hash) return { top: 0 }
    return false
  }
})

// 路由分包加载失败（旧版本 chunk 已被删除）时刷新整页，而不是停在一个空白页
const recoverChunk = createChunkRecovery()
router.onError((error) => {
  if (isChunkLoadError(error)) recoverChunk()
})

// 登录守卫：非 public 页面必须登录
router.beforeEach((to) => {
  const restricted = requiresPasswordChange()
  if (restricted && to.name !== 'TemporaryPasswordChange') {
    return { name: 'TemporaryPasswordChange', replace: true }
  }
  if (!restricted && to.name === 'TemporaryPasswordChange') {
    return { name: 'Login', replace: true }
  }
  if (!to.meta.public && !isLoggedIn()) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  return true
})

export default router
