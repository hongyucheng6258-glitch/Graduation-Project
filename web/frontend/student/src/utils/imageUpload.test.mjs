import test from 'node:test'
import assert from 'node:assert/strict'
import { MAX_IMAGE_BYTES, imageLimitMessage } from './imageUpload.mjs'

test('上传限制与后端一致，头像可以替换，其他多图受数量与总量限制', () => {
  assert.equal(imageLimitMessage({ size: MAX_IMAGE_BYTES }, ['old'], 1), '')
  assert.match(imageLimitMessage({ size: MAX_IMAGE_BYTES + 1 }, [], 9), /3 MB/)
  assert.match(imageLimitMessage({ size: 4 }, ['a', 'b', 'c'], 3), /3 张/)
  assert.match(imageLimitMessage({ size: MAX_IMAGE_BYTES }, ['图'.repeat(1500000)], 2), /总量/)
})
