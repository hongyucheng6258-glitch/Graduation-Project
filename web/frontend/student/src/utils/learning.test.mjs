import test from 'node:test'
import assert from 'node:assert/strict'
import * as study from './wrongbook.js'

test('复习日期按校园自然日计算，同日晚些时候仍为今天', () => {
  const now = new Date('2027-01-02T23:00:00+08:00')
  assert.equal(study.formatDue('2027-01-02 23:55:00', now), '今天复习')
  assert.equal(study.formatDue('2027-01-03 00:15:00', now), '明天复习')
  assert.equal(study.formatDue('2027-01-04 00:15:00', now), '2 天后复习')
})

test('提纲正文兼容已解包的字符串及对象，空结果不报成功', () => {
  assert.equal(study.outlineText('## 复习重点'), '## 复习重点')
  assert.equal(study.outlineText({answer:' 复习 '}), '复习')
  for (const empty of [null, '   ', {answer:42}]) assert.equal(study.outlineText(empty), '')
})

test('最值题只核对明确结果，不误判过程或碰巧出现的数字', () => {
  const grade = a => study.gradePractice(a, '-4', false)
  assert.equal(grade('y=(x-3)²-4，当 x=3 时最小值为 -4。'), true)
  assert.equal(grade('最小值 = −4.00'), true)
  assert.equal(grade('−4'), true)
  assert.equal(grade('y = x² - 4，所以最小值为 4。'), false)
  assert.equal(grade('x = -4 时仍需代入'), null)
  assert.equal(grade('x=-4'), null)
  assert.equal(grade('我猜 -4 或 4'), null)
  assert.equal(study.gradePractice('0.5','1/2',false),true)
  assert.equal(study.gradePractice('1/0','2',false),null)
  assert.equal(study.gradePractice('C','C. 正确',true),true)
  assert.equal(study.gradePractice('A','B. 正确',true),false)
  assert.equal(study.gradePractice('一种表述','另一种表述',false),null)
  assert.equal(study.gradePractice('A','',true),null)
})

test('OCR 清理中文间多余空格，只为疑似丢失上标的式子提供可选建议', () => {
  assert.equal(study.cleanOcr('求 函 数 y = x2-4x+3'), '求函数 y = x2-4x+3')
  assert.equal(study.powerSuggestion('求函数 y=x2-4x+3'), '求函数 y=x²-4x+3')
  assert.equal(study.powerSuggestion('x2号教学楼，2026年'), '')
})
