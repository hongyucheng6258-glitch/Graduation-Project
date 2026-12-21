import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import 'dayjs/locale/zh-cn.js'
import { createDateUtils } from '../../../shared/date.mjs'

dayjs.extend(relativeTime)
dayjs.locale('zh-cn')

export const { formatTime, formatDate, fromNow } = createDateUtils(dayjs)
