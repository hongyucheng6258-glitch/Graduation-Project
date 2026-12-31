import test from 'node:test'
import assert from 'node:assert/strict'
import { nextTransition, scheduleTransition } from '../../../shared/activity-time.mjs'

test('报名截止、开始、结束三个时点按北京时间排序，覆盖跨日和时区', () => {
  const rows = [{signupDeadline:'2027-01-01 00:00:00',endTime:'2027-01-01T18:00:00'},
                {startTime:'2027-01-01T09:00:00+08:00'}]
  assert.equal(nextTransition(rows, Date.parse('2026-12-31T15:59:58Z')), 2000)
  assert.equal(nextTransition(rows, Date.parse('2026-12-31T16:00:00Z')), 9 * 3600000)
  assert.equal(nextTransition(rows, Date.parse('2027-01-01T01:00:00Z')), 9 * 3600000)
  assert.equal(nextTransition(rows, Date.parse('2027-01-01T10:00:00Z')), null)
})
test('计时器更新后能撤销过期任务，避免切换页面时覆盖新数据', t => {
  t.mock.timers.enable({apis:['setTimeout','Date'], now: 1000})
  let calls = 0
  const stop = scheduleTransition([{signupDeadline:'1970-01-01T00:00:03Z'}], () => calls++)
  stop()
  scheduleTransition([{endTime:'1970-01-01T00:00:08Z'}], () => calls++)
  t.mock.timers.tick(4000)
  assert.equal(calls,0)
  t.mock.timers.tick(4000)
  assert.equal(calls,1)
})
