<template>
  <el-dialog v-model="visible" :title="autoMode === 'all' ? '薄弱点报告' : '复习提纲'" width="680px" class="wrong-ui-dialog" append-to-body>
    <!-- 三种生成方式 -->
    <div v-if="!loading && !error && !result" class="modes">
      <button
        class="mode-btn"
        :disabled="!currentSubject"
        @click="run({ mode: 'subject', subject: currentSubject })"
      >
        <span class="m-icon">01</span>
        <span class="m-title">根据本学科错题生成</span>
        <span class="m-desc">
          {{ currentSubject ? `按当前筛选的「${currentSubject}」错题生成` : '请先在上方筛选一个学科' }}
        </span>
      </button>

      <button
        class="mode-btn"
        :disabled="!selectedIds.length"
        @click="run({ mode: 'selected', wrongQuestionIds: selectedIds })"
      >
        <span class="m-icon">02</span>
        <span class="m-title">根据选中错题生成</span>
        <span class="m-desc">
          {{ selectedIds.length ? `已选中 ${selectedIds.length} 道错题` : '请先在列表中勾选错题' }}
        </span>
      </button>

      <button class="mode-btn" @click="run({ mode: 'all' })">
        <span class="m-icon">03</span>
        <span class="m-title">生成全部错题薄弱点报告</span>
        <span class="m-desc">基于全部错题归纳高频知识点与复习重点</span>
      </button>
    </div>

    <!-- 加载中 -->
    <StudyProgress v-else-if="loading" message="正在整理错题和复习重点，通常需要 20 到 40 秒…">
      <el-button @click="cancel">取消</el-button>
    </StudyProgress>

    <!-- 失败 -->
    <div v-else-if="error" class="err-box">
      <div class="err-icon">{{ error.icon }}</div>
      <h3>{{ error.title }}</h3>
      <p class="err-desc">{{ error.desc }}</p>
      <div class="err-ops">
        <el-button @click="visible = false">关闭</el-button>
        <el-button type="primary" @click="retry">↻ {{ error.action }}</el-button>
      </div>
    </div>

    <!-- 结果 -->
    <template v-else>
      <div class="result-head">
        <el-tag size="small" type="success">已生成</el-tag>
        <el-button size="small" text type="primary" @click="reset">重新选择生成方式</el-button>
      </div>
      <div class="md-body" v-html="renderMarkdown(result)" />
    </template>
  </el-dialog>
</template>

<script setup>
import StudyProgress from './StudyProgress.vue'
import { computed, ref, watch } from 'vue'
import { generateOutline } from '../../../api/ai'
import { renderMarkdown } from '../../../utils/markdown'
import { aiErrorInfo, outlineText } from '../../../utils/wrongbook'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  currentSubject: { type: String, default: '' },
  selectedIds: { type: Array, default: () => [] },
  /** 打开时自动执行的模式（all=薄弱点报告），用于快捷入口 */
  autoMode: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue'])

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

const loading = ref(false)
const error = ref(null)
const result = ref('')
const lastPayload = ref(null)

watch(() => props.modelValue, (v) => {
  if (v && props.autoMode) {
    reset()
    if (props.autoMode === 'all') {
      run({ mode: 'all' })
    } else if (props.autoMode === 'selected') {
      run({ mode: 'selected', wrongQuestionIds: props.selectedIds })
    } else {
      run({ mode: props.autoMode })
    }
  }
})

async function run(payload) {
  if (loading.value) return
  lastPayload.value = payload
  loading.value = true
  error.value = null
  result.value = ''
  try {
    const res = await generateOutline(payload)
    const text = outlineText(res)
    if (!text) {
      error.value = aiErrorInfo({ code: 1006, message: '没有收到复习提纲，请稍后重试。' })
      return
    }
    result.value = text
  } catch (err) {
    error.value = aiErrorInfo(err)
  } finally {
    loading.value = false
  }
}

function retry() {
  if (lastPayload.value) {
    run(lastPayload.value)
  }
}

function cancel() {
  visible.value = false
}

function reset() {
  error.value = null
  result.value = ''
  lastPayload.value = null
}
</script>

<style scoped>
.modes { display: flex; flex-direction: column; gap: 10px; }
.mode-btn { display: grid; grid-template-columns: 40px minmax(0, 1fr); gap: 2px 12px; align-items: flex-start; min-height: var(--ui-touch); padding: 15px 16px; border: 1px solid var(--line); border-radius: var(--r-md); background: var(--surface); color: var(--ink); text-align: left; cursor: pointer; transition: background .18s, border-color .18s; }
.mode-btn:hover:not(:disabled) { border-color: var(--brand-line); background: var(--brand-soft); }
.mode-btn:disabled { opacity: .64; cursor: not-allowed; }
.m-icon { grid-row: span 2; align-self: center; display: grid; place-items: center; aspect-ratio: 1; background: var(--campus-leaf-soft); border-radius: 50%; color: var(--brand-strong); font-weight: 700; font-size: 16px; }
.m-title { font-weight: 650; font-size: var(--fs-body); }
.m-desc { font-size: var(--fs-xs); color: var(--ink-3); line-height: 1.55; overflow-wrap: anywhere; }

.err-box { text-align: center; padding: 24px 12px; border-radius: var(--r-md); background: var(--surface-2); color: var(--ink); }
.err-icon { font-size: 32px; margin-bottom: 8px; }
.err-box h3 { margin: 0 0 8px; font-size: var(--fs-h3); }
.err-desc { color: var(--ink-3); font-size: var(--fs-sm); line-height: 1.65; margin: 0 0 16px; }
.err-ops { display: flex; justify-content: center; flex-wrap: wrap; gap: 8px; }
.result-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
.md-body { max-height: min(460px, 60dvh); overflow-y: auto; overflow-x: hidden; padding: 12px; border: 1px solid var(--line); border-radius: var(--r-md); background: var(--surface-2); }

.md-body { min-width: 0; max-width: 100%; color: var(--ink); overflow-wrap: anywhere; line-height: 1.75; font-size: var(--fs-sm); }
.md-body :deep(h1), .md-body :deep(h2), .md-body :deep(h3) { margin: 16px 0 8px; line-height: 1.4; }
.md-body :deep(h1) { font-size: var(--fs-h2); }
.md-body :deep(h2) { font-size: var(--fs-h3); }
.md-body :deep(h3) { font-size: var(--fs-body); }
.md-body :deep(p), .md-body :deep(ul), .md-body :deep(ol) { margin: 8px 0 12px; }
.md-body :deep(ul), .md-body :deep(ol) { padding-left: 1.4em; }
.md-body :deep(ul) { list-style: disc; }
.md-body :deep(ol) { list-style: decimal; }
.md-body :deep(a) { color: var(--brand); text-decoration: underline; }
.md-body :deep(pre) { max-width: 100%; overflow-x: auto; white-space: pre; margin: 12px 0; padding: 12px 14px; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface-2); color: var(--ink); font: 13px/1.65 var(--font-mono); }
.md-body :deep(code) { font-family: var(--font-mono); }
.md-body :deep(:not(pre) > code) { background: var(--brand-soft); color: var(--ink); border-radius: 4px; padding: 1px 4px; }
.md-body :deep(table) { display: block; width: max-content; max-width: 100%; overflow-x: auto; border-collapse: collapse; margin: 12px 0; }
.md-body :deep(th), .md-body :deep(td) { min-width: 100px; padding: 8px 10px; border: 1px solid var(--line-strong); text-align: left; }
.md-body :deep(th) { background: var(--surface-2); }
.md-body :deep(blockquote) { margin: 12px 0; padding: 6px 12px; border-left: 3px solid var(--brand-line); background: var(--surface-2); color: var(--ink-2); }
.md-body :deep(img) { max-width: 100%; height: auto; }
:global(:root[data-theme="dark"] .wrong-ui-dialog .md-body .hljs) { color: var(--ink); background: var(--surface-2); }
:global(:root[data-theme="dark"] .wrong-ui-dialog .md-body .hljs *) { color: inherit; }
</style>
