/**
 * 详情页加载失败时的展示状态。
 * 区分"确实不存在"（后端 404）和"这次没加载成功"（网络/服务异常）：
 * - 前者给返回入口，避免用户反复重试；
 * - 后者标题改成加载失败并提供重试，不要谎称内容已被删除。
 */
export function detailState(error, missingTitle, missingDescription) {
  const missing = Number(error?.code) === 404
  return {
    missing,
    title: missing ? missingTitle : '页面加载失败',
    description: missing ? missingDescription : '网络或服务暂时不可用，请稍后重试。',
    retryable: !missing
  }
}
