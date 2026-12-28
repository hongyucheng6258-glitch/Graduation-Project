<template>
  <el-drawer
    v-model="visible"
    :title="title"
    size="min(560px, 100vw)"
    class="wrong-ui-drawer"
    append-to-body
    :destroy-on-close="false"
  >
    <div v-loading="loading">
      <template v-if="wq">
        <!-- 题目区 -->
        <div class="sec">
          <div class="sec-title">题目</div>
          <div class="q-text">{{ wq.question }}</div>
          <img v-if="wq.questionImage" :src="wq.questionImage" class="q-img" alt="题目图片" loading="lazy" decoding="async" />
          <div class="q-tags">
            <el-tag v-if="wq.subject" size="small">{{ wq.subject }}</el-tag>
            <el-tag v-if="wq.questionType" size="small" type="info">{{ wq.questionType }}</el-tag>
            <el-tag v-if="wq.chapter" size="small" type="info">{{ wq.chapter }}</el-tag>
            <el-tag v-if="wq.difficulty" size="small" type="warning">{{ wq.difficulty }}</el-tag>
            <el-tag v-if="wq.errorReason" size="small" type="danger">{{ wq.errorReason }}</el-tag>
          </div>
        </div>

        <!-- 我的错误 -->
        <div class="sec">
          <div class="sec-title">我的错误</div>
          <template v-if="wq.myAnswer || wq.correctAnswer || wq.analysis">
            <p class="kv"><b>我的答案：</b>{{ wq.myAnswer || '（未填写）' }}</p>
            <p class="kv"><b>正确答案：</b>{{ wq.correctAnswer || '（未填写）' }}</p>
            <p class="kv"><b>解析：</b>{{ wq.analysis || '（未填写）' }}</p>
          </template>
          <el-empty v-else :image-size="60" description="还未补充答案与解析" />
        </div>

        <!-- AI 辅助：智能整理状态 + 讲解 -->
        <div class="sec">
          <div class="sec-title">AI 辅助</div>
          <div v-if="wq.analyzeStatus === 1" class="ai-line">
            <span class="ai-status failed">暂未完成智能整理</span>
            <el-button size="small" link type="primary" :loading="analyzing" @click="retryAnalyze">重新整理</el-button>
          </div>
          <div v-else-if="wq.analyzeStatus === 0" class="ai-line">
            <span class="ai-status">未智能整理</span>
            <el-button size="small" link type="primary" :loading="analyzing" @click="retryAnalyze">AI 整理</el-button>
          </div>
          <div class="ai-line">
            <el-button size="small" type="primary" plain :loading="explaining" @click="explain">
              AI 讲解这道题
            </el-button>
            <el-button size="small" plain @click="emit('quiz', wq)">生成同类题</el-button>
          </div>
          <div v-if="explainResult" class="explain-body" v-html="renderMarkdown(explainResult)" />
          <div v-else-if="explainError" class="explain-err">
            <p><b>{{ explainError.title }}</b>：{{ explainError.desc }}</p>
            <el-button size="small" type="primary" @click="explain">↻ {{ explainError.action }}</el-button>
          </div>
        </div>

        <!-- 复习反馈 -->
        <div class="sec">
          <div class="sec-title">本次复习反馈</div>
          <p class="hint">可以看着正确答案回忆，然后选择掌握程度；系统将自动安排下次复习。</p>
          <el-input
            v-model="userAnswer"
            type="textarea"
            :rows="2"
            placeholder="本次作答（可选）：把答案写下来印象更深"
            style="margin-bottom: 12px"
          />
          <div class="levels">
            <button
              v-for="lv in MASTERY_LEVELS"
              :key="lv.value"
              class="level-btn"
              :class="{ active: level === lv.value }"
              :aria-pressed="level === lv.value"
              @click="level = lv.value"
            >
              <span class="lv-icon" aria-hidden="true"><i v-for="n in 4" :key="n" :class="{ filled: n <= lv.value + 1 }"></i></span>
              <span class="lv-label">{{ lv.label }}</span>
              <span class="lv-desc">{{ lv.desc }}</span>
            </button>
          </div>
        </div>

        <!-- 提交结果 -->
        <el-alert
          v-if="result"
          :type="result.isCorrect ? 'success' : 'warning'"
          :closable="false"
          show-icon
          class="result-alert"
        >
          <template #title>
            {{ result.isCorrect ? '复习完成，状态已更新' : '已记录，这道题还需要再巩固' }}
            · {{ result.nextText }}
          </template>
        </el-alert>

        <div class="drawer-footer">
          <el-button @click="visible = false">关闭</el-button>
          <el-button v-if="!result" type="success" :loading="submitting" @click="submit">提交复习反馈</el-button>
          <el-button v-else type="success" @click="finish">完成</el-button>
        </div>
      </template>
    </div>
  </el-drawer>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { getWrong, submitReview, explainWrong, analyzeWrong } from '../../../api/wrong'
import { renderMarkdown } from '../../../utils/markdown'
import { MASTERY_LEVELS, formatDue, aiErrorInfo } from '../../../utils/wrongbook'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  questionId: { type: Number, default: null }
})
const emit = defineEmits(['update:modelValue', 'done', 'quiz'])

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

const wq = ref(null)
const loading = ref(false)
const submitting = ref(false)
const userAnswer = ref('')
const level = ref(null)
const result = ref(null)

// AI 讲解
const explaining = ref(false)
const explainResult = ref('')
const explainError = ref(null)
const analyzing = ref(false)

const title = computed(() => (wq.value ? '错题详情 · 复习' : '错题详情'))

watch(() => props.modelValue, (v) => {
  if (v && props.questionId) {
    load()
  }
})

async function load() {
  loading.value = true
  level.value = null
  userAnswer.value = ''
  result.value = null
  explainResult.value = ''
  explainError.value = null
  try {
    wq.value = await getWrong(props.questionId)
  } finally {
    loading.value = false
  }
}

/** AI 讲解这道题（错因分析 + 知识点讲解），失败可重试 */
async function explain() {
  if (!wq.value) return
  explaining.value = true
  explainError.value = null
  explainResult.value = ''
  try {
    const res = await explainWrong(wq.value.id)
    explainResult.value = res
  } catch (err) {
    explainError.value = aiErrorInfo(err)
  } finally {
    explaining.value = false
  }
}

/** 重试/触发 AI 智能整理，成功后刷新详情 */
async function retryAnalyze() {
  if (!wq.value) return
  analyzing.value = true
  try {
    const updated = await analyzeWrong(wq.value.id)
    wq.value = updated
    ElMessage.success('智能整理完成')
    emit('done', updated)
  } catch (err) {
    ElMessage.warning('暂未完成智能整理，可稍后重试')
    wq.value = await getWrong(wq.value.id)
  } finally {
    analyzing.value = false
  }
}

async function submit() {
  if (level.value === null) {
    ElMessage.warning('请选择掌握程度')
    return
  }
  submitting.value = true
  try {
    const updated = await submitReview({
      wrongQuestionId: wq.value.id,
      userAnswer: userAnswer.value || undefined,
      masteryLevel: level.value,
      isCorrect: level.value >= 2 ? 1 : 0
    })
    result.value = {
      isCorrect: level.value >= 2,
      nextText: formatDue(updated.nextReviewTime)
    }
    ElMessage.success('复习反馈已记录')
    emit('done', updated)
  } finally {
    submitting.value = false
  }
}

function finish() {
  visible.value = false
}
</script>

<style scoped>
.sec { margin-bottom: 18px; padding-bottom: 18px; border-bottom: 1px dashed var(--line-strong); }
.sec:first-child { padding: 16px; border: 0; border-radius: var(--r-md); background: var(--campus-leaf-soft); }
.sec-title { font-weight: 650; margin-bottom: 10px; color: var(--ink); font-size: var(--fs-body); }
.q-text { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.75; margin-bottom: 10px; color: var(--ink); font-size: var(--fs-body); }
.q-img { max-width: 100%; max-height: 220px; border-radius: var(--r-sm); margin-bottom: 8px; }
.q-tags { display: flex; gap: 6px; flex-wrap: wrap; }
.kv { margin: 8px 0; padding: 8px 10px; border-radius: var(--r-xs); background: var(--surface-2); font-size: var(--fs-sm); line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; color: var(--ink); }
.hint { font-size: var(--fs-xs); color: var(--ink-3); margin: 0 0 10px; line-height: 1.65; }
.ai-line { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
.ai-status { font-size: var(--fs-xs); color: var(--ink-3); }
.ai-status.failed { color: var(--campus-clay); }
.explain-body { border: 1px solid var(--line); border-radius: var(--r-sm); padding: 12px; background: var(--surface-2); overflow: hidden; }
.explain-err { border: 1px solid color-mix(in srgb, var(--error) 32%, var(--line)); border-radius: var(--r-sm); background: var(--error-soft); padding: 12px; color: var(--error); font-size: var(--fs-sm); }
.explain-err p { margin: 0 0 8px; }
.levels { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.level-btn { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 12px; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface); color: var(--ink); cursor: pointer; text-align: left; min-height: 68px; transition: border-color .18s, background .18s; }
.level-btn:hover { border-color: var(--brand); }
.level-btn.active { border-color: var(--brand); background: var(--brand-soft); }
.lv-icon { display: flex; gap: 4px; margin-bottom: 5px; }
.lv-icon i { width: 14px; height: 5px; border-radius: 6px; background: var(--line); }
.lv-icon .filled { background: var(--brand); }
.level-btn:first-child .filled { background: var(--error); }
.level-btn:nth-child(2) .filled { background: var(--sun); }
.lv-label { font-weight: 650; font-size: var(--fs-sm); }
.lv-desc { font-size: var(--fs-xs); color: var(--ink-3); line-height: 1.45; }
.result-alert { margin-bottom: 12px; }
.drawer-footer { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; padding-top: 12px; border-top: 1px solid var(--line); }

.explain-body { min-width: 0; max-width: 100%; color: var(--ink); overflow-wrap: anywhere; line-height: 1.75; font-size: var(--fs-sm); }
.explain-body :deep(h1), .explain-body :deep(h2), .explain-body :deep(h3) { margin: 16px 0 8px; line-height: 1.4; }
.explain-body :deep(h1) { font-size: var(--fs-h2); }
.explain-body :deep(h2) { font-size: var(--fs-h3); }
.explain-body :deep(h3) { font-size: var(--fs-body); }
.explain-body :deep(p), .explain-body :deep(ul), .explain-body :deep(ol) { margin: 8px 0 12px; }
.explain-body :deep(ul), .explain-body :deep(ol) { padding-left: 1.4em; }
.explain-body :deep(ul) { list-style: disc; }
.explain-body :deep(ol) { list-style: decimal; }
.explain-body :deep(a) { color: var(--brand); text-decoration: underline; }
.explain-body :deep(pre) { max-width: 100%; overflow-x: auto; white-space: pre; margin: 12px 0; padding: 12px 14px; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface-2); color: var(--ink); font: 13px/1.65 var(--font-mono); }
.explain-body :deep(code) { font-family: var(--font-mono); }
.explain-body :deep(:not(pre) > code) { background: var(--brand-soft); color: var(--ink); border-radius: 4px; padding: 1px 4px; }
.explain-body :deep(table) { display: block; width: max-content; max-width: 100%; overflow-x: auto; border-collapse: collapse; margin: 12px 0; }
.explain-body :deep(th), .explain-body :deep(td) { min-width: 100px; padding: 8px 10px; border: 1px solid var(--line-strong); text-align: left; }
.explain-body :deep(th) { background: var(--surface-2); }
.explain-body :deep(blockquote) { margin: 12px 0; padding: 6px 12px; border-left: 3px solid var(--brand-line); background: var(--surface-2); color: var(--ink-2); }
.explain-body :deep(img) { max-width: 100%; height: auto; }
:global(:root[data-theme="dark"] .wrong-ui-drawer .explain-body .hljs) { color: var(--ink); background: var(--surface-2); }
:global(:root[data-theme="dark"] .wrong-ui-drawer .explain-body .hljs *) { color: inherit; }

@media(max-width: 640px) { .sec { padding: 12px; } .level-btn { padding: 10px; } .drawer-footer :deep(.el-button) { flex: 1; } }
</style>
