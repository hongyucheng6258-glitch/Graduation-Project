// The server returns a seven-day interval in China Standard Time.
export function calendarDays(schedule, now = Date.now()) {
  const today = new Date(now + 8 * 3600000).toISOString().slice(0, 10)
  const start = schedule?.from || today
  return Array.from({ length: 7 }, (_, index) => {
    const d = new Date(start + 'T00:00:00Z')
    d.setUTCDate(d.getUTCDate() + index)
    const date = d.toISOString().slice(0, 10)
    const number = d.getUTCDate()
    const weekday = '日一二三四五六'[d.getUTCDay()]
    const short = (d.getUTCMonth() + 1) + '月' + number + '日'
    const items = (schedule?.entries || []).filter(entry => {
      const day = entry.startTime?.slice(0, 10)
      if (!day || day > date) return false
      if (!entry.endTime) return day === date || (index === 0 && day < start)
      return entry.endTime.replace(' ', 'T') > date + 'T00:00:00'
    }).sort((a, b) => a.startTime.replace(' ', 'T').localeCompare(b.startTime.replace(' ', 'T')))
    return { date, number, weekday, short, label: short + ' · 周' + weekday, items }
  })
}
