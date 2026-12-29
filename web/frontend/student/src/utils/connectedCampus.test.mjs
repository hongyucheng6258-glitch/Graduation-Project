import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseCourses, prepareWeek, taskTarget } from './agenda.mjs'
import { calendarDays } from './calendarDays.mjs'
import { resolvePlace, mapRoute, lookupPlaces } from './placeLinks.mjs'
import { encodeView, decodeView } from '../features/xmut/sharedView.mjs'
import { frameStats } from '../features/xmut/frameStats.mjs'
import { places } from '../features/xmut/places.mjs'

test('CSV accepts optional headers, a leap day, TSV and exam entries', () => {
  const rows = parseCourses('﻿课程名,日期,开始,结束,地点,类型\n数学，2028-02-29，09:00，09:50，图书馆，考试\r\n英语\t2028-03-01\t08:00\t09:40')
  assert.equal(rows[0].startTime, '2028-02-29T09:00:00')
  assert.equal(rows[0].kind, 'exam')
  assert.equal(rows[1].kind, 'course')
  assert.equal(rows[1].location, '')
})
test('reject impossible dates, invalid intervals and oversized batches', () => {
  for (const line of ['数学,2027-02-29,09:00,10:00', '数学,2028-03-10,09:00,09:00',
    '数学,2028-03-10,08:00,09:00,楼下,自习','数学,2028-03-10,08:00,09:00\n'.repeat(201)]) {
    assert.throws(() => parseCourses(line))
  }
})
test('overlap, offers, invite targets and cross-midnight schedule boundaries', () => {
  const tasks = [
    {kind:'course',id:7,title:'数学',state:'confirmed',startTime:'2027-01-01T23:00:00',endTime:'2027-01-02T01:00:00'},
    {kind:'offer',id:8,state:'offered',startTime:'2027-01-01T23:30:00'},
    {kind:'study',id:9,state:'invite',startTime:'2027-01-02T01:00:00',endTime:'2027-01-02T03:00:00'},
    {kind:'handoff',id:10,state:'confirmed',role:'buyer',startTime:'2027-01-01T23:45:00',endTime:'2027-01-02T00:00:00'}
  ]
  const week = prepareWeek({from:'2027-01-01', tasks})
  assert.deepEqual(week.urgent.map(t => t.id), [8,9])
  assert.equal(week.entries[0].conflict, true)
  assert.equal(week.entries[2].conflict, false)
  assert.equal(taskTarget(tasks[1]), '/activity/detail/8')
  assert.equal(taskTarget(tasks[2]), '/activity/my-signup?tab=schedule&day=2027-01-02')
  assert.equal(taskTarget(tasks[3]), '/idle/appointments?role=buyer&appointmentId=10')
  assert.deepEqual(calendarDays(week)[1].items.map(t => t.id), [7,9])
  assert.equal(tasks[0].title, '数学')
})
test('campus destinations work by stable id and extra room information; avoid guessing', () => {
  for (const point of places) assert.equal(resolvePlace(point.id)?.id, point.id)
  assert.equal(resolvePlace('图书馆一楼服务台')?.id, 'library')
  assert.deepEqual(mapRoute(lookupPlaces('图书馆一楼')[0]), {path:'/campus-3d',query:{place:'library'}})
  assert.equal(resolvePlace('图书馆或三鉴湖'), null)
  assert.equal(resolvePlace('朋友家楼下'), null)
})
test('shared view contains only the virtual pose and valid lens values', () => {
  const lens = {focal:24,ev:0,focus:18,blur:0.15}
  const pose = {x:10,y:2,z:-40,yaw:1,pitch:-0.4,air:false}
  const view = encodeView({...pose, token:'ignore'}, lens)
  assert.deepEqual(decodeView(view), {...pose,lens})
  for (const bad of [view + ',2', 'https://other.invalid', '9'.repeat(170), 'NaN'+view, '999'+view, null]) {
    assert.equal(decodeView(bad),null)
  }
})
test('frame statistics count intervals, use nearest-rank P95 and include stutters', () => {
  const times = Array.from({length:20}, (_,i) => i*10).concat(300)
  assert.deepEqual(frameStats(times), {seconds:0.3,frames:20,fps:66.7,p95Ms:10,worstMs:110,over50ms:1})
  assert.equal(frameStats([2,2]), null)
})
