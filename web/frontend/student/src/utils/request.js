import axios from 'axios'
import router from '../router'
import { requestRouter, handleAuthExpired } from './request-navigation'
import { responseAction } from './request-policy.mjs'
import { installGetDedupe } from '../../../shared/request-dedupe.mjs'

/**
 * axios 封装（共享约定 #1）：
 * - 请求自动携带 Authorization: Bearer <token>
 * - 响应统一解包：code!==200 弹提示；401 跳登录
 * - 传 { silent: true } 的请求不弹全局错误提示，错误对象带 code/message 供调用方自行展示
 *   （AI 场景需要区分失败原因并给出重试按钮，见 WrongQuizDrawer / WrongOutlineDialog）
 * - 传 { skipMaintenanceRedirect: true } 时，附加查询的 503 留给当前组件处理
 */
const request = axios.create({
  baseURL: '/api',
  timeout: 60000
})

// 页面内多个组件同时拉取同一份数据时共享在途请求，避免重复流量
installGetDedupe(request, axios.getAdapter)

request.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  const isAuthRequest = /^\/auth\/(?:login$|register$|captcha$|phone\/|recovery\/)/.test(config.url || '')
  if (token && !isAuthRequest) {
    config.headers.Authorization = `Bearer ${token}`
  } else if (isAuthRequest && config.headers?.Authorization) {
    delete config.headers.Authorization
  }
  return config
})

request.interceptors.response.use(
  (response) => {
    const res = response.data
    if (res.code === 200) {
      return res.data
    }
    if (!response.config?.silent) {
      ElMessage.error(res.message || '请求失败')
    }
    handleResponseAction(res.code, response.status, response.config)
    const err = new Error(res.message || '请求失败')
    err.code = res.code
    err.message = res.message || '请求失败'
    return Promise.reject(err)
  },
  (error) => {
    const biz = error.response?.data
    const message = friendlyMessage(error)
    if (message && !error.config?.silent) {
      // grouping：同文案只保留一条，避免一次首屏失败弹出多条相同提示
      // offset：下移到 64px header 之下，避免遮挡顶部导航
      ElMessage({ message, type: 'error', grouping: true, duration: 3000, showClose: true, offset: 84 })
    }
    handleResponseAction(biz?.code, error.response?.status, error.config)
    error.code = biz?.code ?? error.response?.status ?? error.code ?? -1
    error.message = message || '请求失败'
    return Promise.reject(error)
  }
)

/**
 * 把技术错误翻译成用户能行动的中文：
 * - 后端业务文案优先；401 交给登录失效流程，不弹提示
 * - 其余按 HTTP 状态给出"发生了什么 + 能做什么"
 */
function friendlyMessage(error) {
  const biz = error.response?.data
  if (biz?.message) return biz.message
  if (!error.response) return '网络连接中断，请检查网络后重试'
  const status = error.response.status
  if (status === 401) return null
  if (status === 403) return '没有权限执行这个操作'
  if (status === 404) return '内容不存在或已被删除'
  if (status === 409) return '操作冲突，请刷新后重试'
  if (status === 429) return '操作太频繁，请稍后再试'
  if (status >= 500) return '服务暂时不可用，请稍后重试'
  return '操作没有完成，请稍后重试'
}

function handleResponseAction(code, status, config) {
  const action = responseAction(code, status)
  const target = requestRouter(router)
  if (action === 'login') {
    handleAuthExpired(target, target.currentRoute.value.fullPath)
  } else if (action === 'maintenance' && !config?.skipMaintenanceRedirect && target.currentRoute.value.path !== '/maintenance') {
    target.replace('/maintenance')
  }
}

export default request
