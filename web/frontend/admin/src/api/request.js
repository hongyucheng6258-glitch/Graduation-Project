import axios from 'axios'
import router from '../router'
import { useAdminStore } from '../store/admin'
import { shouldAttachAdminToken } from './auth-token'
import { installGetDedupe } from '../../../shared/request-dedupe.mjs'

export { shouldAttachAdminToken }

const request = axios.create({
  baseURL: '/api/admin',
  timeout: 60000
})

// 看板/角标等多个组件同时拉取同一接口时共享在途请求
installGetDedupe(request, axios.getAdapter)

request.interceptors.request.use((config) => {
  const token = localStorage.getItem('admin_token')
  if (token && shouldAttachAdminToken(config.url)) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export function expireAdminSession(authorization, returnPath) {
  const token = localStorage.getItem('admin_token')
  if (!authorization || !token || authorization !== `Bearer ${token}`) return
  useAdminStore().logout()
  const current = router.currentRoute.value
  if (current.name !== 'Login') {
    router.replace({ name: 'Login', query: { redirect: returnPath || current.fullPath } })
  }
}

function showRequestFailure(code, message, config) {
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

/** 把 axios 的英文技术文案翻译成用户能行动的中文 */
function friendlyError(error) {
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

request.interceptors.response.use(
  (response) => {
    const res = response.data
    if (res.code === 200) return res.data
    const message = res.message || '请求失败'
    if (!response.config?.silent) showRequestFailure(res.code, message, response.config)
    const err = new Error(message)
    err.code = res.code
    return Promise.reject(err)
  },
  (error) => {
    const message = friendlyError(error)
    if (!error.config?.silent) showRequestFailure(error.response?.status, message, error.config)
    error.code = error.response?.data?.code ?? error.response?.status ?? error.code ?? -1
    error.message = message || '请求失败'
    return Promise.reject(error)
  }
)

export default request
