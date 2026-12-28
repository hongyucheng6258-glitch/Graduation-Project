<template>
  <StudyHeader title="代码纠错" />

  <div class="codefix">
    <div class="panel left">
      <div class="panel-head">
        <h2><span aria-hidden="true">&lt;/&gt;</span> 代码编辑区</h2>
        <div class="ops">
          <el-select v-model="language" aria-label="代码语言" style="width: 130px">
            <el-option v-for="l in languages" :key="l" :label="l" :value="l" />
          </el-select>
          <el-button type="primary" :loading="fixing" @click="fix">开始纠错</el-button>
        </div>
      </div>
      <el-input
        v-model="extra"
        aria-label="补充报错说明"
        placeholder="粘贴报错信息或说明预期结果（可选）"
        style="margin-bottom: 8px"
      />
      <!-- Monaco 代码编辑器 -->
      <div class="editor-box">
        <vue-monaco-editor
          v-if="editorReady"
          v-model:value="code"
          :language="monacoLang"
          :theme="dark ? 'vs-dark' : 'vs'"
          :options="{ fontSize: 14, minimap: { enabled: false }, automaticLayout: true, padding: { top: 16 }, scrollBeyondLastLine: false, lineNumbersMinChars: 2, wordWrap: 'on', wrappingIndent: 'same' }"
        />
        <textarea v-else v-model="code" class="plain-code-editor" aria-label="代码编辑区" wrap="soft" autocapitalize="off" autocorrect="off" spellcheck="false" @focus="plainEditorInUse = true"></textarea>
      </div>
      <p v-if="!editorReady" class="editor-note">{{ editorFailed ? '已使用基础编辑器，代码输入和纠错功能可正常使用。' : '可直接输入代码，无需等待编辑器加载。' }}</p>
    </div>
    <div class="panel right">
      <div class="panel-head"><h2>纠错结果</h2></div>
      <StudyProgress v-if="fixing" class="loading-box" message="正在检查代码…" />
      <div v-else-if="result" class="result md-body" v-html="renderMarkdown(result)" />
      <div v-else class="waiting">
        <img src="./reading.svg" alt="" />
        <h3>哪一行没跑通？</h3>
        <p>选择语言并贴入代码，点击「开始纠错」。<br />问题位置和修改建议会显示在这里。</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import StudyHeader from './StudyHeader.vue'
import StudyProgress from './components/StudyProgress.vue'
import { VueMonacoEditor, loader } from '@guolao/vue-monaco-editor'
import { loadCodeEditor, cancelCodeEditorLoad } from '../../utils/code-editor'
import { codeFix } from '../../api/ai'
import { renderMarkdown } from '../../utils/markdown'

const languages = ['java', 'python', 'c', 'cpp', 'javascript', 'go', 'sql']
const language = ref('java')
const code = ref('public class Main {\n    public static void main(String[] args) {\n        // 粘贴你的代码\n    }\n}')
const extra = ref('')
const fixing = ref(false)
const result = ref('')
const editorReady = ref(false)
const editorFailed = ref(false)
const plainEditorInUse = ref(false)
const dark = ref(document.documentElement.dataset.theme === 'dark')
const themeObserver = new MutationObserver(() => {
  dark.value = document.documentElement.dataset.theme === 'dark'
})
let disposed = false
let cancelStyleWait

// Monaco's AMD loader resolves before the editor stylesheet. Until it is applied,
// keep the usable plain editor instead of showing Monaco's unstyled IME textarea.
function waitForEditorStyles() {
  const link = document.querySelector('link[rel="stylesheet"][href$="/editor/editor.main.css"]')
  if (link?.sheet) return Promise.resolve()
  if (!link) return Promise.reject(new Error('编辑器样式不可用'))

  return new Promise((resolve, reject) => {
    const finish = (error) => {
      clearTimeout(timer)
      link.removeEventListener('load', ready)
      link.removeEventListener('error', failed)
      cancelStyleWait = undefined
      if (error) reject(error)
      else resolve()
    }
    const ready = () => finish()
    const failed = () => finish(new Error('编辑器样式加载失败'))
    const timer = setTimeout(failed, 8000)
    cancelStyleWait = () => finish(new Error('取消编辑器加载'))
    link.addEventListener('load', ready)
    link.addEventListener('error', failed)
  })
}

onMounted(() => {
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  loadCodeEditor().then(async monaco => {
    if (disposed || plainEditorInUse.value) return
    await waitForEditorStyles()
    if (disposed || plainEditorInUse.value) return
    loader.config({ monaco })
    editorReady.value = true
  }).catch((error) => {
    // 资源不可用 / 超时 / 离开页面都降级为 textarea，且不产生未处理 rejection。
    if (!disposed) {
      editorFailed.value = true
      editorReady.value = false
      if (error?.message && !/取消编辑器加载/.test(error.message)) {
        ElMessage.warning('代码增强编辑器加载失败，已切换为基础编辑器')
      }
    }
  })
})
onBeforeUnmount(() => {
  disposed = true
  themeObserver.disconnect()
  cancelStyleWait?.()
  cancelCodeEditorLoad()
})

// Monaco 语言 id 映射（c/cpp 均为 cpp）
const monacoLang = computed(() => {
  const map = { c: 'c', cpp: 'cpp', java: 'java', python: 'python', javascript: 'javascript', go: 'go', sql: 'sql' }
  return map[language.value] || 'plaintext'
})

async function fix() {
  if (!code.value.trim()) return
  fixing.value = true
  result.value = ''
  try {
    const res = await codeFix({ code: code.value, language: language.value, extra: extra.value })
    result.value = typeof res === 'string' ? res : (res?.answer || '')
    if (!result.value) {
      ElMessage.warning('AI未返回纠错结果，请稍后重试')
    }
  } catch (e) {
    ElMessage.error(e.message || '代码纠错失败')
  } finally {
    fixing.value = false
  }
}
</script>

<style scoped>
.codefix { display: grid; grid-template-columns: minmax(0, 1.24fr) minmax(0, 1fr); gap: 20px; height: clamp(530px, calc(100dvh - var(--campus-header-height) - 124px), 920px); min-width: 0; }
.panel { display: flex; flex-direction: column; min-width: 0; min-height: 0; overflow: hidden; padding: 20px; border: 1px solid var(--line); border-radius: var(--r-lg); background: var(--surface); }
.panel-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; padding-bottom: 14px; margin-bottom: 14px; border-bottom: 1px solid var(--line); }
.panel-head h2 { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; font-size: var(--fs-h3); color: var(--ink); }
.panel-head h2 span { font: 700 17px var(--font-mono); color: var(--brand); }
.waiting { flex: 1; display: grid; place-content: center; justify-items: center; gap: 12px; text-align: center; }
.waiting img { width: 136px; }
.waiting h3 { font-size: var(--fs-h3); }
.waiting p { color: var(--ink-3); font-size: var(--fs-sm); line-height: 1.7; }
.ops { display: flex; align-items: center; flex-wrap: wrap; min-width: 0; gap: 8px; }
.ops :deep(.el-select__wrapper), .ops :deep(.el-button), .left > :deep(.el-input .el-input__wrapper) { min-height: var(--ui-control); }
.ops :deep(.el-button--primary:not(.is-disabled)) {
  border-radius: var(--r-pill);
  --el-button-bg-color: var(--brand);
  --el-button-border-color: var(--brand);
  --el-button-text-color: var(--brand-ink);
  --el-button-hover-bg-color: var(--brand-strong);
  --el-button-hover-border-color: var(--brand-strong);
  --el-button-hover-text-color: var(--brand-ink);
 }
.editor-box { display: flex; flex: 1; min-height: 280px; min-width: 0; overflow: hidden; border: 1px solid var(--line-strong); border-radius: var(--r-sm); background: var(--surface-2); }
.editor-box:focus-within { border-color: var(--brand); box-shadow: 0 0 0 2px var(--brand-soft); }
.plain-code-editor { width: 100%; height: 100%; min-height: 280px; flex: 1; min-width: 0; display: block; resize: none; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; border: 0; outline: none; padding: 16px; background: var(--surface-2); color: var(--ink); font: 14px/1.75 var(--font-mono); tab-size: 2; }
.editor-note { margin-top: 10px; color: var(--ink-3); font-size: var(--fs-xs); line-height: 1.6; overflow-wrap: anywhere; }
.loading-box { flex: 1; }
.result { flex: 1; overflow-y: auto; overflow-x: hidden; padding: 0 4px 10px 0; }

.result { min-width: 0; max-width: 100%; color: var(--ink); overflow-wrap: anywhere; line-height: 1.75; font-size: var(--fs-sm); }
.result :deep(h1), .result :deep(h2), .result :deep(h3) { margin: 16px 0 8px; line-height: 1.4; }
.result :deep(h1) { font-size: var(--fs-h2); }
.result :deep(h2) { font-size: var(--fs-h3); }
.result :deep(h3) { font-size: var(--fs-body); }
.result :deep(p), .result :deep(ul), .result :deep(ol) { margin: 8px 0 12px; }
.result :deep(ul), .result :deep(ol) { padding-left: 1.4em; }
.result :deep(ul) { list-style: disc; }
.result :deep(ol) { list-style: decimal; }
.result :deep(a) { color: var(--brand); text-decoration: underline; }
.result :deep(pre) { max-width: 100%; overflow-x: auto; white-space: pre; margin: 12px 0; padding: 12px 14px; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface-2); color: var(--ink); font: 13px/1.65 var(--font-mono); }
.result :deep(code) { font-family: var(--font-mono); }
.result :deep(:not(pre) > code) { background: var(--brand-soft); color: var(--ink); border-radius: 4px; padding: 1px 4px; }
.result :deep(table) { display: block; width: max-content; max-width: 100%; overflow-x: auto; border-collapse: collapse; margin: 12px 0; }
.result :deep(th), .result :deep(td) { min-width: 100px; padding: 8px 10px; border: 1px solid var(--line-strong); text-align: left; }
.result :deep(th) { background: var(--surface-2); }
.result :deep(blockquote) { margin: 12px 0; padding: 6px 12px; border-left: 3px solid var(--brand-line); background: var(--surface-2); color: var(--ink-2); }
.result :deep(img) { max-width: 100%; height: auto; }
:global(:root[data-theme="dark"] .codefix .result .hljs) { color: var(--ink); background: var(--surface-2); }
:global(:root[data-theme="dark"] .codefix .result .hljs *) { color: inherit; }

@media(max-width: 900px) {
  .codefix { grid-template-columns: minmax(0, 1fr); height: auto; }
  .panel { padding: 16px; }
  .editor-box { height: clamp(300px, 46dvh, 480px); flex: none; }
  .right { min-height: 260px; }
  .waiting img { width: 94px; }
}
@media(max-width: 640px) {
  .panel { padding: 14px; }
  .panel-head { margin-bottom: 12px; padding-bottom: 12px; }
  .ops { width: 100%; }
  .ops :deep(.el-select) { flex: 1; min-width: 100px; }
  .ops :deep(.el-select__wrapper), .ops :deep(.el-button), .left > :deep(.el-input .el-input__wrapper) { min-height: var(--ui-touch); }
  .result { padding-right: 0; }
  .editor-box { height: clamp(240px, 34dvh, 330px); min-height: 240px; }
  .plain-code-editor { min-height: 240px; padding: 12px; }
}
</style>
