import {test} from 'node:test'
import assert from 'node:assert/strict'
import {publicationMessage, savedDrawingMessage, subscribeVisible} from './publication.mjs'

test('发布或编辑时只有待复核的内容显示待审', () => {
  for (const edit of [false,true]) {
    assert.match(publicationMessage({auditStatus: 1},edit),/已通过/)
    assert.match(publicationMessage({auditStatus: 0},edit),/待管理员审核/)
    assert.match(publicationMessage({auditStatus: 2},edit),/未通过/)
    assert.doesNotMatch(publicationMessage({},edit),/待管理员审核|已通过/)
  }
})
test('私密房保存不会承诺在公共画廊展出', () => {
  assert.match(savedDrawingMessage(true),/不公开/)
  assert.match(savedDrawingMessage(false),/回合结束/)
})
test('重新切回标签刷新，后台或卸载后不再刷新', async () => {
  const win = new EventTarget(), doc = new EventTarget()
  let calls = 0
  doc.hidden = true
  const stop = subscribeVisible(() => calls++, win, doc)
  win.dispatchEvent(new Event('focus'))
  assert.equal(calls,0)
  doc.hidden = false
  doc.dispatchEvent(new Event('visibilitychange'))
  await Promise.resolve()
  assert.equal(calls,1)
  stop()
  win.dispatchEvent(new Event('focus'))
  assert.equal(calls,1)
})
