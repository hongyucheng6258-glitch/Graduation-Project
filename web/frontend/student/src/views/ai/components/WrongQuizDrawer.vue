<template>
  <el-drawer v-model="visible" title="AI 同类题练习" size="600px" class="wrong-ui-drawer" append-to-body>
    <template v-if="question">
      <!-- 原题参考 -->
      <div class="ref">
        <b>原题</b>{{ question.question }}
      </div>
      <p v-if="!question.correctAnswer && !question.analysis" class="warn">
        这道题还没有正确答案和解析，AI 生成的练习题质量可能较低，建议先补充。
      </p>
    </template>

    <!-- 加载中 -->
    <StudyProgress v-if="loading" message="正在生成同类练习题，通常需要 10 到 30 秒…">
      <el-button @click="visible = false">取消</el-button>
    </StudyProgress>

    <!-- 失败：原因 + 重试 -->
    <div v-else-if="error" class="state">
      <div class="err-box">
        <div class="err-icon">{{ error.icon }}</div>
        <h3>{{ error.title }}</h3>
        <p class="err-desc">{{ error.desc }}</p>
        <div class="err-ops">
          <el-button @click="visible = false">返回错题详情</el-button>
          <el-button type="primary" :loading="regenerating" @click="generate">↻ {{ error.action }}</el-button>
        </div>
      </div>
    </div>

    <!-- 练习模式 -->
    <div v-else-if="practice" class="practice">
      <div class="q-head">
        <el-tag size="small" type="primary">练习题</el-tag>
        <span v-if="practice.options.length" class="q-type">选择题</span>
        <span v-else class="q-type">作答练习</span>
      </div>
      <div class="q-text">{{ practice.question }}</div>

      <!-- 选项作答 -->
      <div v-if="practice.options.length" class="options">
        <label
          v-for="opt in practice.options"
          :key="opt"
          class="option"
          :class="{ picked: myAnswer === optionKey(opt), disabled: submitted }"
        >
          <input
            type="radio"
            name="practice-option"
            :value="optionKey(opt)"
            :disabled="submitted"
            v-model="myAnswer"
          />
          <span>{{ opt }}</span>
        </label>
      </div>
      <!-- 填空/简答作答 -->
      <el-input
        v-else
        v-model="myAnswer"
        type="textarea"
        :rows="3"
        placeholder="输入你的答案…"
        :disabled="submitted"
      />

      <!-- 结果反馈 -->
      <el-alert
        v-if="submitted && judged !== null"
        :type="judged ? 'success' : 'error'"
        :closable="false"
        show-icon
        class="judge-alert"
      >
        <template #title>
          {{ judged ? '答对了，很棒！' : '答错了，看看解析再巩固一下' }}
        </template>
        <p v-if="!judged" class="correct-ans">正确答案：{{ practice.answer }}</p>
      </el-alert>
      <el-alert
        v-else-if="submitted && judged === null"
        type="info"
        :closable="false"
        show-icon
        class="judge-alert"
        title="AI 未提供标准答案，请结合下方解析自行核对"
      />

      <!-- 解析 -->
      <div v-if="showAnalysis && practice.analysis" class="analysis">
        <div class="analysis-title">解析</div>
        <div class="md-body" v-html="renderMarkdown(practice.analysis)" />
      </div>

      <!-- 操作 -->
      <div class="ops">
        <template v-if="!submitted">
          <el-button type="success" :disabled="!myAnswer.trim()" @click="submit">提交答案</el-button>
          <el-button @click="visible = false">返回</el-button>
        </template>
        <template v-else>
          <el-button @click="showAnalysis = !showAnalysis">
            {{ showAnalysis ? '收起解析' : '查看解析' }}
          </el-button>
          <el-button type="primary" :loading="regenerating" @click="generate">再生成一题</el-button>
          <el-button type="warning" plain :loading="saving" @click="saveToWrongBook">
            保存到错题本
          </el-button>
        </template>
      </div>
      <p class="hint">AI 生成的练习题会先记录为练习，不会自动加入错题本；点击「保存到错题本」才会正式收录。</p>
    </div>
  </el-drawer>
</template>

<script setup>
import StudyProgress from './StudyProgress.vue'
import { computed, ref, watch } from 'vue'
import { generatePractice, savePractice } from '../../../api/wrong'
import { renderMarkdown } from '../../../utils/markdown'
import { aiErrorInfo } from '../../../utils/wrongbook'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  question: { type: Object, default: null }
})
const emit = defineEmits(['update:modelValue', 'saved'])

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

const loading = ref(false)
const regenerating = ref(false)
const saving = ref(false)
const error = ref(null)
const practice = ref(null)
const myAnswer = ref('')
const submitted = ref(false)
const judged = ref(false)
const showAnalysis = ref(false)

watch(() => props.modelValue, (v) => {
  if (v && props.question) {
    generate()
  }
})

/** 生成练习题（结构化） */
async function generate() {
  if (!props.question) return
  loading.value = true
  regenerating.value = true
  error.value = null
  practice.value = null
  myAnswer.value = ''
  submitted.value = false
  judged.value = false
  showAnalysis.value = false
  try {
    const res = await generatePractice(props.question.id)
    practice.value = {
      ...res,
      options: Array.isArray(res.options) ? res.options : []
    }
  } catch (err) {
    error.value = aiErrorInfo(err)
  } finally {
    loading.value = false
    regenerating.value = false
  }
}

/** 选项 key：取 "A. xxx" 中的 A */
function optionKey(opt) {
  const m = /^\s*([A-Ha-h])\s*[.、:：)]/.exec(opt || '')
  return m ? m[1].toUpperCase() : (opt || '').trim()
}

/** 判对错归一化：纯字母答案取字母；"A. 内容" 提取字母；文本答案全文比较 */
function normalizeAnswer(s) {
  const t = (s || '').trim().toUpperCase().replace(/\.+$/, '')
  const m = /^([A-H])\s*[.、:：)]/.exec(t)
  return m ? m[1] : t
}

function submit() {
  if (!myAnswer.value.trim()) {
    ElMessage.warning('请先作答')
    return
  }
  if (!practice.value.answer) {
    // AI 未给标准答案：不判对错，直接展示解析
    submitted.value = true
    judged.value = null
    showAnalysis.value = true
    return
  }
  judged.value = normalizeAnswer(myAnswer.value) === normalizeAnswer(practice.value.answer)
  submitted.value = true
}

/** 保存练习题到错题本（幂等，source=ai） */
async function saveToWrongBook() {
  saving.value = true
  try {
    await savePractice(practice.value.id)
    ElMessage.success('已保存到错题本')
    emit('saved')
    visible.value = false
  } catch (e) {
    // 错误已由全局拦截提示（重复保存也会提示）
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.ref b { display: block; margin-bottom: 5px; color: var(--brand-strong); }
.ref { padding: 14px 18px; background: var(--campus-leaf-soft); color: var(--ink-2); border-radius: var(--r-sm); font-size: var(--fs-sm); line-height: 1.65; margin-bottom: 12px; overflow-wrap: anywhere; white-space: pre-wrap; }
.warn { padding: 10px 12px; border-radius: var(--r-sm); background: var(--campus-clay-soft); color: var(--campus-clay); font-size: var(--fs-xs); line-height: 1.6; margin: 0 0 12px; }
.state { min-height: 240px; display: flex; align-items: center; justify-content: center; }
.err-box { text-align: center; max-width: 420px; color: var(--ink); }
.err-icon { font-size: 32px; margin-bottom: 8px; }
.err-box h3 { margin: 0 0 8px; font-size: var(--fs-h3); }
.err-desc { color: var(--ink-3); font-size: var(--fs-sm); line-height: 1.65; margin: 0 0 16px; }
.err-ops { display: flex; justify-content: center; flex-wrap: wrap; gap: 8px; }
.q-head { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
.q-type { font-size: var(--fs-xs); color: var(--ink-3); }
.q-text { color: var(--ink); font-size: var(--fs-body); line-height: 1.75; margin-bottom: 14px; white-space: pre-wrap; overflow-wrap: anywhere; }
.options { display: flex; flex-direction: column; gap: 8px; margin-bottom: 14px; }
.option { display: flex; align-items: center; gap: 10px; border: 1px solid var(--line); border-radius: var(--r-sm); padding: 12px; min-height: var(--ui-touch); background: var(--surface); color: var(--ink); cursor: pointer; font-size: var(--fs-sm); transition: border-color .18s, background .18s; overflow-wrap: anywhere; }
.option:hover:not(.disabled) { border-color: var(--brand); }
.option input { width: 16px; height: 16px; flex: none; accent-color: var(--brand); }
.option span { min-width: 0; }
.option.picked, .option:focus-within { border-color: var(--brand); background: var(--brand-soft); }
.option.disabled { cursor: default; }
.judge-alert { margin-bottom: 12px; }
.correct-ans { margin: 6px 0 0; font-size: var(--fs-sm); overflow-wrap: anywhere; }
.analysis { border: 1px solid var(--line); border-radius: var(--r-md); background: var(--surface-2); padding: 12px; margin-bottom: 12px; }
.analysis-title { font-weight: 650; margin-bottom: 8px; font-size: var(--fs-body); }
.ops { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
.hint { font-size: var(--fs-xs); color: var(--ink-3); margin-top: 10px; line-height: 1.65; }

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
:global(:root[data-theme="dark"] .wrong-ui-drawer .md-body .hljs) { color: var(--ink); background: var(--surface-2); }
:global(:root[data-theme="dark"] .wrong-ui-drawer .md-body .hljs *) { color: inherit; }
</style>
