/**
 * 日期格式化共享逻辑（学生端 / 管理端共用）。
 * dayjs 实例及插件由调用方注入，避免共享目录直接依赖某个应用的 node_modules：
 * 传入已 extend(relativeTime) 并设置 zh-cn locale 的 dayjs，即可得到 formatTime / formatDate / fromNow。
 * 时间格式统一约定：yyyy-MM-dd HH:mm:ss。
 */
export function createDateUtils(dayjs) {
  const formatTime = (time) => (time ? dayjs(time).format('YYYY-MM-DD HH:mm:ss') : '')
  const formatDate = (time) => (time ? dayjs(time).format('YYYY-MM-DD') : '')
  const fromNow = (time) => (time ? dayjs(time).fromNow() : '')
  return { formatTime, formatDate, fromNow }
}
