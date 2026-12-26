import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

import { homeActivities } from './homeActivities.mjs'

const source = await readFile(new URL('./Home.vue', import.meta.url), 'utf8')

test('首页使用校园日夜插画和可访问的 3D 校园链接', async () => {
  assert.match(source, /<WtHero/)
  const hero = await readFile(new URL('../../components/wt/WtHero.vue', import.meta.url), 'utf8')
  assert.match(hero, /<CampusSky/)
  assert.match(hero, /<RouterLink class="hero-3d" :to="photoTo">/)
  assert.match(source, /photo-note="探索 3D 校园"/)
  assert.match(source, /photo-to="\/campus-3d"/)
})

test('首页快捷服务按原型顺序提供六个有效服务入口', () => {
  const entries = source.match(/const entries = \[([\s\S]*?)\n\]/)[1]
  assert.deepEqual([...entries.matchAll(/title: '([^']+)'[^\n]+?to: '([^']+)'/g)].map(match => match.slice(1)), [
    ['校园活动', '/activity'], ['闲置互换', '/idle'], ['失物招领', '/lostfound'],
    ['学习搭子', '/partner'], ['互助问答', '/qa'], ['AI 学习', '/ai/chat']
  ])
})

test('首页纵向排列活动、动态、闲置、学习、失物和 AI', () => {
  assert.match(source, /首页活动筛选[\s\S]+有些小美好，[\s\S]+好物不闲置[\s\S]+今天的难题，[\s\S]+每一份遗失，都有回应[\s\S]+id="ai-section"/)
})

test('学习区查询真实错题统计，AI 问题进入校园向导', () => {
  assert.match(source, /await wrongStats\(\)/)
  assert.match(source, /to="\/ai\/wrong"/)
  assert.match(source, /query: \{ q: question.value, mode: 'guide' \}/)
})

test('首页优先展示进行中的活动，保留接口返回的顺序及收藏状态', async () => {
  const items = [{ id: 1, favorited: true }, { id: 7, favorited: false }]
  const result = await homeActivities(async params => {
    assert.equal(params.includeFavorites, true)
    assert.equal(params.scope, 'current')
    return { list: items }
  }, { categories: [], scope: 'current', includeFavorites: true })
  assert.deepEqual(result, { scope: 'current', items })
})

test('仅在无进行中活动时展示往期活动，并限制为三条', async () => {
  const calls = []
  const result = await homeActivities(async ({ scope }) => {
    calls.push(scope)
    return { list: scope === 'current' ? [] : [1, 2, 3, 4] }
  }, { categories: [], scope: 'current', includeFavorites: false })
  assert.deepEqual(calls, ['current', 'past'])
  assert.deepEqual(result, { scope: 'past', items: [1, 2, 3] })
})

test('分类无匹配时维持所选范围，请求出错时保留重试状态', async () => {
  for (const scope of ['past', 'current']) {
    const options = { categories: ['体育运动'], scope }
    const empty = await homeActivities(async params => {
      assert.equal(params.scope, scope)
      return { list: [] }
    }, options)
    assert.deepEqual(empty, { scope, items: [] })
    await assert.rejects(homeActivities(async () => { throw new Error('offline') }, options), /offline/)
  }
})
