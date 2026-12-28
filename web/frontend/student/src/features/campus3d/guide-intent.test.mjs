import test from 'node:test'
import assert from 'node:assert/strict'
import { SERVICES, getRoomProfile } from './campus-data.js'
import { places } from './campus-layout.js'
import { guideWelcome, resolveGuideIntent } from './guide-intent.js'

test('guide uses actual service names, rooms and room profiles from the live directory', () => {
  for (const item of SERVICES) {
    const samples = [item.name, getRoomProfile(item.id).type]
    if (item.id !== 'portal') samples.push(item.room.toLowerCase())
    for (const sample of samples) {
      const answer = resolveGuideIntent('带我去' + sample)
      assert.equal(answer.service?.id, item.id, sample)
      assert.ok(answer.place.services.includes(item.id))
      assert.equal(answer.askAI, false)
    }
  }
})

test('every landmark and NPC prompt resolves without external data', () => {
  for (const place of places) {
    assert.equal(resolveGuideIntent('怎么去' + place.name).place?.id, place.id)
    assert.equal(resolveGuideIntent('这里有什么服务？', place.id).place?.id, place.id)
    for (const query of guideWelcome(place.id).prompts) assert.ok(resolveGuideIntent(query).place, query)
  }
})

test('student tasks take precedence over incidental places and ambiguous words', () => {
  for (const [question, expected] of [
    ['我想找人一起学习 Java', 'partner'],
    ['想找个搭子复习代码', 'partner'],
    ['图书馆捡到校园卡怎么办', 'lost'],
    ['想买二手车', 'idle'],
    ['我的代码有 bug', 'code'],
    ['哪里有 AI 答疑？', 'aichat'],
    ['想发个帖子', 'square'],
    ['有没有什么社团招新', 'activity'],
  ])
    assert.equal(resolveGuideIntent(question).service?.id, expected, question)
  assert.equal(resolveGuideIntent('带我去操场跑步').place.id, 'field')
  assert.equal(resolveGuideIntent('去湖边散步吧').place.id, 'lake')
})

test('real data lookup is limited to campus information questions', () => {
  assert.equal(resolveGuideIntent('周末有什么活动？').askAI, true)
  assert.equal(resolveGuideIntent('最新通知').askAI, true)
  assert.equal(resolveGuideIntent('带我去看最新通知').askAI, false)
  assert.equal(resolveGuideIntent('这周想找人一起学习').askAI, false)
  assert.equal(resolveGuideIntent('这里能买飞机票吗').place, undefined)
})
