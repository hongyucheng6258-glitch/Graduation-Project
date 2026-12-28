import test from 'node:test'
import assert from 'node:assert/strict'
import { adminBreadcrumbs, adminMenu, auditCount, auditTypes, pendingQueues, pendingTotal } from './adminNavigation.mjs'

const notice = { name: 'NoticeManage', meta: { title: '系统公告', menu: { group: '系统管理' } } }
const system = { name: 'SystemConfig', meta: { title: '系统配置', menu: { group: '系统管理' }, superOnly: true } }
const routes = [{ path: 'audit', redirect: '/audit/activity' }, notice, system]

test('a list route keeps its group and ignores unnamed redirects', () => {
  const trail = adminBreadcrumbs({ ...notice, params: {}, query: {} }, routes)
  assert.deepEqual(trail.map(({ label }) => label), ['首页', '系统管理', '系统公告'])
})

test('notice editing links back to the original list page', () => {
  const trail = adminBreadcrumbs({
    name: 'NoticeEdit',
    meta: { activeMenu: 'NoticeManage' },
    params: { id: '7' },
    query: { page: '2' }
  }, routes)
  assert.deepEqual(trail.at(-2).to, { name: 'NoticeManage', query: { page: '2' } })
  assert.equal(trail.at(-1).label, '编辑公告')
})

test('search detail links preserve the result location', () => {
  const trail = adminBreadcrumbs({
    name: 'UserList',
    meta: { title: '用户管理', detailTitle: '用户详情' },
    params: {},
    query: { record: '42', searchQ: '42', searchScope: 'user', searchPages: 'user:2', searchTarget: 'result-user-42' }
  }, routes)
  assert.deepEqual(trail.at(-2).to, {
    name: 'AdminSearch', query: { q: '42', scope: 'user', pages: 'user:2' }, hash: '#result-user-42'
  })
  assert.equal(trail.at(-1).label, '用户详情')
})

test('super-only entries remain hidden for the audit role', () => {
  assert.deepEqual(adminMenu(routes, false)[0].items, [notice])
  assert.deepEqual(adminMenu(routes, true)[0].items, [notice, system])
})

test('pending entries open filtered queues and do not count AI risk twice', () => {
  const activity = { name: 'ActivityAudit', meta: { title: '活动审核', menu: { countKey: 'activity' } } }
  const report = { name: 'ReportList', meta: { title: '举报处理', menu: { countKey: 'report' } } }
  const ai = { name: 'AiContentAudit', meta: { title: 'AI 内容审核', menu: { countKey: 'ai' } } }
  assert.deepEqual(pendingQueues([activity, ai, report, notice]).map(({ to }) => to), [
    { name: 'ActivityAudit', query: { view: 'pending' } },
    { name: 'ReportList', query: { view: 'pending' } },
    { name: 'AiContentAudit' }
  ])
  assert.equal(pendingTotal({ activity: 2, report: 1, ai: 2 }), 3)
})

test('one sidebar entry keeps each review queue and sums only the five content types', () => {
  const reviews = auditTypes.map((countKey, i) => ({
    name: ['ActivityAudit', 'IdleAudit', 'LostFoundAudit', 'PostAudit', 'PartnerAudit'][i],
    meta: { title: countKey, menu: { group: '内容运营', countKey, secondary: i > 0 } }
  }))
  assert.deepEqual(adminMenu(reviews, false)[0].items, [reviews[0]])
  assert.deepEqual(pendingQueues(reviews).map(q => q.key), ['activity', 'idle', 'lostfound', 'post', 'partner'])
  assert.equal(auditCount({ activity: '2', idle: 1, post: 3, lostfound: 2, partner: 1, ai: 4, report: 2 }), 9)
  assert.equal(auditCount(null), 0)
})

test('permission-specific menus follow the current session grants', () => {
  const recovery = { name: 'PasswordRecovery', meta: { permission: 'user:password:reset', menu: { group: '用户与权限' } } }
  const accounts = { name: 'AdminList', meta: { superOnly: true, menu: { group: '用户与权限' } } }
  const links = [accounts, recovery]
  assert.deepEqual(adminMenu(links, false), [])
  assert.deepEqual(adminMenu(links, false, key => key === recovery.meta.permission)[0].items, [recovery])
  assert.deepEqual(adminMenu(links, true, () => true)[0].items, [recovery, accounts])
})
