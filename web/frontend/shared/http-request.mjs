/**
 * axios 实例工厂（学生端 / 管理端共用）。
 * 统一处理：
 *  - 同 GET 并发去重（installGetDedupe）
 *  - 响应统一解包：code === 200 返回 data，其余抛错并带 code/message
 *  - 把 axios 英文技术错误翻译为可行动的中文（friendlyErrorMessage）
 *  - 401 合并提示、网络中断/5xx 等状态文案
 * 各端只在 attachAuth（如何带 token）与 handleFailure（如何处理失败：弹提示/跳登录/维护页）上保留差异。
 * 共享目录不直接 import axios/element-plus，依赖由调用方注入，便于在 Node 测试中直接运行。
 */
import { installGetDedupe } from './request-dedupe.mjs'

/** 把 axios 的英文技术文案翻译成用户能行动的中文；401 返回 null 交由登录失效流程处理 */
export function friendlyErrorMessage(error) {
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

/**
 * @param {object} axios axios 模块（提供 create / getAdapter）
 * @param {object} options
 * @param {string} [options.baseURL]
 * @param {number} [options.timeout]
 * @param {(config:object)=>void} [options.attachAuth] 请求发出前挂载 Authorization 等认证头
 * @param {(failure:{bizCode:number|undefined,status:number|undefined,message:string|null,config:object|undefined,isHttpError:boolean,response?:object})=>void} [options.handleFailure]
 *        请求失败回调（业务 code≠200 与 HTTP 错误都会调用，config.silent 判断由各端在回调内完成）
 */
export function createRequestClient(axios, { baseURL, timeout = 60000, attachAuth, handleFailure } = {}) {
  const instance = axios.create({ baseURL, timeout })

  // 页面内多个组件同时拉取同一份数据时共享在途请求，避免重复流量
  installGetDedupe(instance, axios.getAdapter)

  instance.interceptors.request.use((config) => {
    attachAuth?.(config)
    return config
  })

  instance.interceptors.response.use(
    (response) => {
      const res = response.data
      if (res.code === 200) {
        return res.data
      }
      const message = res.message || '请求失败'
      handleFailure?.({
        bizCode: res.code,
        status: response.status,
        message,
        config: response.config,
        isHttpError: false,
        response
      })
      const err = new Error(message)
      err.code = res.code
      err.message = message
      return Promise.reject(err)
    },
    (error) => {
      const message = friendlyErrorMessage(error)
      handleFailure?.({
        bizCode: error.response?.data?.code,
        status: error.response?.status,
        message,
        config: error.config,
        isHttpError: true,
        response: error.response
      })
      error.code = error.response?.data?.code ?? error.response?.status ?? error.code ?? -1
      error.message = message || '请求失败'
      return Promise.reject(error)
    }
  )

  return instance
}
