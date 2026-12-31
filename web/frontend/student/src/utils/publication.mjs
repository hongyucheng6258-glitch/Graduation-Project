import { onMounted, onUnmounted } from 'vue'

export function publicationMessage(result, edited = false) {
  const action = edited ? '修改已保存' : '已提交'
  switch (result?.auditStatus) {
    case 1: return action + '，审核已通过'
    case 0: return action + '，待管理员审核'
    case 2: return action + '，审核未通过，请查看原因'
    default: return action + '，可在个人中心查看审核结果'
  }
}

export function savedDrawingMessage(privateRoom) {
  return privateRoom ? '私密房作品已保存，不公开展示。已请求下载图片。' : '作品已保存，回合结束后可在校园画廊查看。'
}

// 管理端与学生端可来自不同端口。切回页面立即查询，停留在前台时定期核对。
export function subscribeVisible(refresh, win = window, doc = document) {
  let running = false
  async function update() {
    if (doc.hidden || running) return
    running = true
    try {
      await refresh()
    } catch {
      // 后台刷新不影响上次成功读取的内容，下一次重新尝试。
    } finally { running = false }
  }
  const timer = setInterval(update, 15000)
  doc.addEventListener('visibilitychange', update)
  win.addEventListener('focus', update)
  win.addEventListener('pageshow', update)
  return () => {
    clearInterval(timer)
    doc.removeEventListener('visibilitychange', update)
    win.removeEventListener('focus', update)
    win.removeEventListener('pageshow', update)
  }
}

export function useVisibleRefresh(refresh) {
  let stop
  onMounted(() => { stop = subscribeVisible(refresh) })
  onUnmounted(() => stop?.())
}
