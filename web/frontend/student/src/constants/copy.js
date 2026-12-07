/**
 * 学生端界面文案常量：把散落在各页面的状态词与计量单位收口，避免同一含义多种叫法。
 */

/** 互助问答状态：0 待回答 / 1 已解决（已采纳） */
export const QA_STATUS = { 0: '待回答', 1: '已解决' }

/** 问答状态徽章样式 */
export const QA_STATUS_CLASS = { 0: 'pending', 1: 'resolved' }

/** 有回答但尚未采纳时的展示文案 */
export const QA_PENDING_ADOPT = '待采纳'

/** 浏览量：统一为「N 次浏览」 */
export const viewUnit = (n) => `${n ?? 0} 次浏览`

/** 日期时间：去掉 ISO 字符串里的 T，保留到分钟 */
export const fmtDateTime = (s) => String(s || '').replace('T', ' ').slice(0, 16)

/** 仅日期：YYYY-MM-DD */
export const fmtDate = (s) => String(s || '').slice(0, 10)
