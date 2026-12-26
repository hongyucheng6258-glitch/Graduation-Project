<template>
  <el-dialog v-model="visible" title="🤖 AI 生成今日复习计划" width="680px" class="wrong-ui-dialog" append-to-body>
    <div v-if="!loading && !error && !result" class="empty">
      <p>将基于今日待复习错题生成个性化复习计划，点击开始生成。</p>
      <el-button type="primary" @click="run">开始生成</el-button>
    </div>

    <div v-else-if="loading" v-loading="true" class="loading-box" element-loading-text="AI 正在制定复习计划，通常需要 20~40 秒…">
      <p>正在分析今日待复习错题…</p>
      <el-button size="small" @click="visible = false">取消</el-button>
    </div>

    <div v-else-if="error" class="err-box">
      <div class="err-icon">{{ error.icon }}</div>
      <h3>{{ error.title }}</h3>
      <p class="err-desc">{{ error.desc }}</p>
      <div class="err-ops">
        <el-button @click="visible = false">关闭</el-button>
        <el-button type="primary" @click="run">↻ {{ error.action }}</el-button>
      </div>
    </div>

    <template v-else>
      <div class="result-head">
        <el-tag size="small" type="success">已生成 · {{ subjectLabel }}</el-tag>
        <el-button size="small" text type="primary" @click="run">重新生成</el-button>
      </div>
      <div class="md-body" v-html="renderMarkdown(result)" />
    </template>
  </el-dialog>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { reviewPlan } from '../../../api/wrong'
import { renderMarkdown } from '../../../utils/markdown'
import { aiErrorInfo } from '../../../utils/wrongbook'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  currentSubject: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue'])

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

const loading = ref(false)
const error = ref(null)
const result = ref('')

const subjectLabel = computed(() => (props.currentSubject ? `学科：${props.currentSubject}` : '全部学科'))

watch(() => props.modelValue, (v) => {
  if (v) {
    error.value = null
    result.value = ''
    run()
  }
})

async function run() {
  if (loading.value) return
  loading.value = true
  error.value = null
  result.value = ''
  try {
    const res = await reviewPlan(props.currentSubject)
    result.value = res
  } catch (err) {
    error.value = aiErrorInfo(err)
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.empty { text-align: center; padding: 24px 12px; background: var(--campus-warm); border-radius: var(--r-md); color: var(--ink-2); }
.empty p { margin: 0 0 12px; line-height: 1.7; }

.loading-box { min-height: 180px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 18px; border-radius: var(--r-md); background: var(--surface-2); color: var(--ink-2); }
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
