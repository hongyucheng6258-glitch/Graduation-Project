import test from 'node:test'
import assert from 'node:assert/strict'
import { calendarDays } from './calendarDays.mjs'

test('未登录时按北京时间生成连续七天，正确跨年', () => {
  const days = calendarDays(null, Date.parse('2026-12-29T16:01:00Z'))
  assert.equal(days.length, 7)
  assert.equal(days[0].date, '2026-12-30')
  assert.equal(days[2].label, '1月1日 · 周五')
  assert.equal(days[6].date, '2027-01-05')
  assert.ok(days.every(day => day.items.length === 0))
})

test('按接口提供的起点分组，保留跨夜活动，按时间排序且不修改原数据', () => {
  const entries = ['03-01 19:30', '02-27 23:00', '03-01 09:00', '03-06 16:00']
    .map((time, id) => ({ id, startTime: '2024-' + time + ':00' }))
  const days = calendarDays({ from: '2024-02-28', entries })
  assert.deepEqual(days[0].items, [entries[1]])
  assert.equal(days[1].date, '2024-02-29')
  assert.deepEqual(days[2].items.map(item => item.id), [2, 0])
  assert.equal(days.flatMap(day => day.items).length, 3)
  assert.equal(entries[0].id, 0)
})
