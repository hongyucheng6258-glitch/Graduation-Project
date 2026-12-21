import axios from 'axios'
import router from '../router'
import { useAdminStore } from '../store/admin'
import { shouldAttachAdminToken } from './auth-token'
import { createRequestClient } from '../../../shared/http-request.mjs'

export { shouldAttachAdminToken }

export function expireAdminSession(authorization, returnPath) {
  const token = localStorage.getItem('admin_token')
  if (!authorization || !token || authorization !== `Bearer ${token}`) return
  useAdminStore().logout()
  const current = router.currentRoute.value
  if (current.name !== 'Login') {
    router.replace({ name: 'Login', query: { redirect: returnPath || current.fullPath } })
  }
}

// 公共的解包/错误翻译/GET 去重逻辑在 frontend/shared/http-request.mjs，本文件只保留管理端的登录态策略。
const request = createRequestClient(axios, {
  baseURL: '/api/admin',
  timeout: 60000,
  attachAuth(config) {
    const token = localStorage.getItem('admin_token')
    if (token && shouldAttachAdminToken(config.url)) {
      config.headers.Authorization = `Bearer ${token}`
    }
  },
  handleFailure({ bizCode, status, message, config, isHttpError }) {
    if (config?.silent) return
    const code = isHttpError ? status : bizCode
    const authorization = config?.headers?.Authorization
    if (code === 401 && authorization) {
      // Late responses for an earlier session must not clear or interrupt the new one.
      if (authorization !== `Bearer ${localStorage.getItem('admin_token')}`) return
      expireAdminSession(authorization, config.adminReturnPath)
      return // 登录失效走跳转流程，不再弹错误提示
    }
    if (!message) return
    // grouping：同文案只保留一条；offset：下移到顶栏之下
    ElMessage({ message, type: 'error', grouping: true, duration: 3000, showClose: true, offset: 84 })
  }
})

export default request
