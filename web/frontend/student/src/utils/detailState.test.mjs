import assert from 'node:assert/strict'
import { test } from 'node:test'
import { detailState } from './detailState.mjs'

test('后端 404 时判定为"不存在"，给返回入口而不是重试', () => {
  const state = detailState({ code: 404, message: '不存在' }, '活动不存在或已下线', '它可能已被删除。')
  assert.equal(state.missing, true)
  assert.equal(state.retryable, false)
  assert.equal(state.title, '活动不存在或已下线')
  assert.equal(state.description, '它可能已被删除。')
})

test('网络或服务异常时判定为"加载失败"，可重试且不谎称内容被删除', () => {
  const state = detailState({ code: -1, message: '网络连接中断' }, '活动不存在或已下线', '它可能已被删除。')
  assert.equal(state.missing, false)
  assert.equal(state.retryable, true)
  assert.equal(state.title, '页面加载失败')
  assert.match(state.description, /稍后重试/)
})

test('错误对象缺失也不会抛异常', () => {
  const state = detailState(undefined, '公告不存在', '它可能已被撤下。')
  assert.equal(state.missing, false)
  assert.equal(state.retryable, true)
})
