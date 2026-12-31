import { test } from 'node:test'
import assert from 'node:assert/strict'
import {renderMarkdown} from './markdown.js'

test('数学与 Markdown 可混排，行间式、行内式、转义括号均能显示', () => {
  const html = renderMarkdown('**配方** $x^2$\n\n$$\\frac{1}{2}$$\n\n\\(x=2\\) 和 \\[x^2\\]')
  assert.match(html, /<strong>配方<\/strong>/)
  assert.equal(html.match(/class="katex"/g)?.length, 4)
  assert.match(html, /<mfrac>/)
})
test('代码和不可信内容保持隔离', () => {
  const html = renderMarkdown('`$x$`\n\n<img src=x onerror=alert(1)>\n\n$\\href{javascript:alert(1)}{a}$')
  assert.match(html, /<code>\$x\$<\/code>/)
  assert.doesNotMatch(html, /<img |href="javascript:/)
})
