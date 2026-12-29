export const planLabels = { course:'课程', exam:'考试', personal:'个人', study:'自习', offer:'候补', handoff:'交接' }
export function taskTarget(item) {
  if (item.kind === 'handoff') return '/idle/appointments?role=' + item.role + '&appointmentId=' + item.id
  if (item.kind === 'offer' || !item.kind) return '/activity/detail/' + (item.activityId ?? item.id)
  return '/activity/my-signup?tab=schedule&day=' + item.startTime.slice(0,10)
}
export function prepareWeek(week) {
  const tasks = (week.tasks || []).map(t => ({
    ...t, key:t.kind + ':' + t.id,
    signupStatus: t.state === 'confirmed' ? 1 : 0,
    title: planLabels[t.kind] + ' · ' + t.title,
    label: { confirmed:t.kind === 'study' && t.checked ? '已打卡' : '已确认', sent:'等对方', invite:'待确认', offered:'待递补' }[t.state]
  }))
  const entries = [...(week.entries || []), ...tasks].map(t => ({ ...t }))
  for (const t of entries) {
    if (!t.endTime || !t.startTime) continue
    t.conflict = entries.some(o => o !== t && o.signupStatus === 1 && o.endTime && o.startTime &&
      o.startTime.replace(' ', 'T') < t.endTime.replace(' ', 'T') && o.endTime.replace(' ', 'T') > t.startTime.replace(' ', 'T'))
  }
  return { ...week, entries, urgent: tasks.filter(t => ['offered','invite'].includes(t.state))
    .sort((a,b) => a.startTime.replace(' ', 'T').localeCompare(b.startTime.replace(' ', 'T'))) }
}

export function parseCourses(text) {
  const rows = text.trim().split(/\r?\n/).filter(line => line.trim())
  if (/^(课程名|名称)[,，\t]/.test(rows[0])) rows.shift()
  if (!rows.length || rows.length > 200) throw new Error('请选择包含 1 至 200 项安排的课表')
  return rows.map((line,i) => {
    const [title, day, from, to, location = '', kind = '课程', extra] = line.split(/[,，\t]/).map(v => v.trim())
    const startTime = day + 'T' + from + ':00'
    const endTime = day + 'T' + to + ':00'
    const valid = v => /^\d{4}-\d\d-\d\dT\d\d:\d\d:00$/.test(v) && Number.isFinite(Date.parse(v+'Z')) && new Date(v+'Z').toISOString().slice(0,19) === v
    if (!title || title.length > 80 || location.length > 128 || !valid(startTime) || !valid(endTime) || endTime <= startTime ||
        extra !== undefined || !['课程','考试'].includes(kind)) throw new Error('第 ' + (i+1) + ' 项格式有误，请核对名称、时间和类型')
    return { kind:kind === '考试' ? 'exam' : 'course',title,location,startTime,endTime }
  })
}
