import axios from 'axios'
import router from '../router'
import { requestRouter, handleAuthExpired } from './request-navigation'
import { responseAction } from './request-policy.mjs'
import { createRequestClient } from '../../../shared/http-request.mjs'

/**
 * axios 封装（共享约定 #1）：
 * - 请求自动携带 Authorization: Bearer <token>
 * - 响应统一解包：code!==200 弹提示；401 跳登录
 * - 传 { silent: true } 的请求不弹全局错误提示，错误对象带 code/message 供调用方自行展示
 *   （AI 场景需要区分失败原因并给出重试按钮，见 WrongQuizDrawer / WrongOutlineDialog）
 * - 传 { skipMaintenanceRedirect: true } 时，附加查询的 503 留给当前组件处理
 * 公共的解包/错误翻译/GET 去重逻辑在 frontend/shared/http-request.mjs，本文件只保留学生端的登录态与跳转策略。
 */
function handleResponseAction(code, status, config) {
  const action = responseAction(code, status)
  const target = requestRouter(router)
  if (action === 'login') {
    handleAuthExpired(target, target.currentRoute.value.fullPath)
  } else if (action === 'maintenance' && !config?.skipMaintenanceRedirect && target.currentRoute.value.path !== '/maintenance') {
    target.replace('/maintenance')
  }
}

const request = createRequestClient(axios, {
  baseURL: '/api',
  timeout: 60000,
  attachAuth(config) {
    const token = localStorage.getItem('token')
    const isAuthRequest = /^\/auth\/(?:login$|register$|captcha$|phone\/|recovery\/)/.test(config.url || '')
    if (token && !isAuthRequest) {
      config.headers.Authorization = `Bearer ${token}`
    } else if (isAuthRequest && config.headers?.Authorization) {
      delete config.headers.Authorization
    }
  },
  handleFailure({ bizCode, status, message, config, isHttpError }) {
    if (message && !config?.silent) {
      if (isHttpError) {
        // grouping：同文案只保留一条，避免一次首屏失败弹出多条相同提示
        // offset：下移到 64px header 之下，避免遮挡顶部导航
        ElMessage({ message, type: 'error', grouping: true, duration: 3000, showClose: true, offset: 84 })
      } else {
        ElMessage.error(message)
      }
    }
    // 静默请求同样需要处理登录失效/维护页跳转
    handleResponseAction(bizCode, status, config)
  }
})

export default request
