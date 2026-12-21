import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn.js'
import { createDateUtils } from '../../../shared/date.mjs'

dayjs.locale('zh-cn')

export const { formatTime, formatDate, fromNow } = createDateUtils(dayjs)
