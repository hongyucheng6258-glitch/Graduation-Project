import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const layout = await readFile(new URL('./MainLayout.vue', import.meta.url), 'utf8')
const router = await readFile(new URL('../router/routes.js', import.meta.url), 'utf8')
const activity = await readFile(new URL('../views/activity/List.vue', import.meta.url), 'utf8')
const idle = await readFile(new URL('../views/idle/List.vue', import.meta.url), 'utf8')
const lost = await readFile(new URL('../views/lostfound/List.vue', import.meta.url), 'utf8')
const post = await readFile(new URL('../views/social/PostSquare.vue', import.meta.url), 'utf8')

test('顶部搜索提供分类选择和明确搜索按钮', () => {
  assert.match(layout, /v-model="searchType"/)
  assert.match(layout, /<el-option label="全部" value="all" \/>/)
  assert.match(layout, /<el-option label="活动" value="activity" \/>/)
  assert.match(layout, /<el-option label="闲置" value="idle" \/>/)
  assert.match(layout, /<el-option label="失物" value="lost" \/>/)
  assert.match(layout, /<el-option label="动态" value="post" \/>/)
  assert.match(layout, /class="[^"]*search-submit[^"]*"/)
  assert.doesNotMatch(layout, /搜索活动、闲置、失物、同学/)
})

test('顶部分类下拉使用 Element Plus 弹层而不是原生 select', () => {
  assert.match(layout, /class="search-type-select"/)
  assert.match(layout, /placement="bottom-start"/)
  assert.doesNotMatch(layout, /<select[^>]*id="campus-search-type"/)
})

test('分类搜索跳转到对应模块并携带关键词', () => {
  assert.match(layout, /all:\s*'\/search'/)
  assert.match(layout, /activity:\s*'\/activity'/)
  assert.match(layout, /idle:\s*'\/idle'/)
  assert.match(layout, /lost:\s*'\/lostfound'/)
  assert.match(layout, /post:\s*'\/social'/)
  assert.match(layout, /query:\s*\{\s*q\s*\}/)
  assert.match(router, /path:\s*'search'/)
})

test('各分类页面从查询参数初始化关键词', () => {
  for (const source of [activity, idle, lost, post]) {
    assert.match(source, /useRoute/)
    assert.match(source, /route\.query\.q/)
  }
})
