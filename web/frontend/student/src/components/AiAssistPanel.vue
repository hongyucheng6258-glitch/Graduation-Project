<template>
  <div class="ai-assist" :aria-busy="composing || polishing">
    <div class="ai-assist-head">
      <span class="ai-badge">AI 辅助发布</span>
      <span class="ai-sub">先写一版{{ typeName }}草稿，确认后再填入表单</span>
    </div>

    <el-tabs v-model="tab" class="ai-tabs">
      <!-- ① 生成草稿 -->
      <el-tab-pane label="AI 生成草稿" name="compose">
        <div class="ai-row">
          <el-input
            v-model="topic"
            aria-label="草稿主题"
            type="textarea"
            :rows="2"
            placeholder="一句话描述主题，如：周末图书馆读书分享会 / 用九成新教材换篮球"
          />
        </div>
        <div class="ai-row ai-extra">
          <el-input
            v-model="extra"
            aria-label="草稿补充信息"
            placeholder="补充时间、地点等信息（可选）"
            clearable
          />
          <el-button type="primary" :loading="composing" @click="doCompose">生成</el-button>
        </div>

        <div v-if="draft" class="ai-result">
          <p role="status" class="ai-sub">{{ draft.needsReview
            ? '生成内容包含未提供的安排，已保留原始信息。请核对后再填入。'
            : '草稿仅供参考。请核对时间、地点、费用及参与要求。' }}</p>
          <div class="ai-result-title"><b>标题：</b>{{ draft.title || '（未生成标题）' }}</div>
          <div class="ai-result-content">{{ draft.content }}</div>
          <div v-if="draft.tags && draft.tags.length" class="ai-tags">
            <el-tag v-for="t in draft.tags" :key="t" size="small" effect="plain">{{ t }}</el-tag>
          </div>
          <div class="ai-actions">
            <el-button size="small" type="success" @click="fillDraft">填入表单</el-button>
            <el-button size="small" text @click="draft = null">放弃</el-button>
          </div>
        </div>
      </el-tab-pane>

      <!-- ② 润色 -->
      <el-tab-pane label="AI 润色 / 扩写 / 精简" name="polish">
        <div class="ai-row">
          <el-input
            v-model="source"
            aria-label="待润色内容"
            type="textarea"
            :rows="3"
            placeholder="粘贴已写好的内容，交给 AI 优化"
          />
        </div>
        <div class="ai-row ai-extra">
          <el-radio-group v-model="action" size="small" aria-label="内容优化方式">
            <el-radio-button value="polish">润色</el-radio-button>
            <el-radio-button value="expand">扩写</el-radio-button>
            <el-radio-button value="shorten">精简</el-radio-button>
          </el-radio-group>
          <el-button type="primary" :loading="polishing" @click="doPolish">开始</el-button>
        </div>

        <div v-if="polished" class="ai-result">
          <div class="ai-result-content">{{ polished }}</div>
          <div class="ai-actions">
            <el-button size="small" type="success" @click="fillPolish">填入表单</el-button>
            <el-button size="small" text @click="polished = ''">放弃</el-button>
          </div>
        </div>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { aiAssistCompose, aiAssistPolish } from '../api/ai'

const props = defineProps({
  type: { type: String, required: true },
  typeName: { type: String, default: '' }
})
const emit = defineEmits(['fill'])

const tab = ref('compose')
const topic = ref('')
const extra = ref('')
const composing = ref(false)
const draft = ref(null)
const source = ref('')
const action = ref('polish')
const polishing = ref(false)
const polished = ref('')

async function doCompose() {
  if (!topic.value.trim()) {
    ElMessage.warning('请先描述主题')
    return
  }
  composing.value = true
  draft.value = null
  try {
    const data = await aiAssistCompose({
      type: props.type,
      topic: topic.value.trim(),
      extra: extra.value.trim()
    })
    draft.value = data || null
    if (!draft.value) ElMessage.warning('AI 未生成内容，请重试')
  } catch (e) {
    ElMessage.error(e?.message || 'AI 生成失败，请稍后重试')
  } finally {
    composing.value = false
  }
}

function fillDraft() {
  if (!draft.value) return
  emit('fill', {
    title: draft.value.title || '',
    content: draft.value.content || '',
    tags: draft.value.tags || []
  })
  ElMessage.success('已填入表单，可继续微调')
}

async function doPolish() {
  if (!source.value.trim()) {
    ElMessage.warning('请先粘贴需要优化的内容')
    return
  }
  polishing.value = true
  polished.value = ''
  try {
    const text = await aiAssistPolish({
      type: props.type,
      content: source.value.trim(),
      action: action.value
    })
    polished.value = text || ''
    if (!polished.value) ElMessage.warning('AI 未返回内容，请重试')
  } catch (e) {
    ElMessage.error(e?.message || 'AI 润色失败，请稍后重试')
  } finally {
    polishing.value = false
  }
}

function fillPolish() {
  if (!polished.value) return
  emit('fill', { title: '', content: polished.value, tags: [] })
  ElMessage.success('已填入表单，可继续微调')
}
</script>

<style scoped>
/* 内容发布中的学生 AI 工具：视觉与可访问性，不改变生成、润色、填入行为。 */
.ai-assist {
  min-width: 0;
  padding: 16px;
  margin-bottom: 20px;
  border: 1px solid var(--line);
  border-radius: var(--r-lg);
  background: var(--paper);
}
.ai-assist-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 12px; margin-bottom: 6px; }
.ai-badge { display: inline-flex; align-items: center; gap: 7px; font-weight: 650; color: var(--brand-strong); font-size: var(--fs-body); letter-spacing: .015em; }
.ai-badge::before { content: ''; width: 22px; height: 22px; background: url("/favicon.svg") center/contain no-repeat; align-self: center; }
.ai-sub { font-size: var(--fs-xs); line-height: 1.55; color: var(--ink-3); }
.ai-tabs { min-width: 0; }
.ai-tabs :deep(.el-tabs__header) { margin-bottom: 12px; }
.ai-tabs :deep(.el-tabs__item) { min-height: var(--ui-control); font-size: var(--fs-sm); color: var(--ink-2); }
.ai-tabs :deep(.el-tabs__item.is-active) { color: var(--brand-strong); font-weight: 650; }
.ai-tabs :deep(.el-tabs__active-bar) { background: var(--brand); height: 3px; border-radius: 3px; }
.ai-row { margin-bottom: 10px; min-width: 0; }
.ai-extra { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.ai-extra > :deep(.el-input) { flex: 1 1 170px; min-width: 0; width: auto; }
.ai-assist :deep(.el-input__wrapper) { min-height: var(--ui-control); }
.ai-assist :deep(.el-textarea__inner) { font-size: var(--fs-sm); line-height: 1.7; }
.ai-extra :deep(.el-radio-group) { flex-wrap: wrap; }
.ai-assist :deep(.el-radio-button__inner) { min-height: var(--ui-control); display: inline-flex; align-items: center; justify-content: center; }
.ai-assist :deep(.el-button) { min-height: var(--ui-control); font-size: var(--fs-sm); }
.ai-assist :deep(.el-button--primary:not(.is-disabled):not(.is-plain):not(.is-text)) {
  --el-button-bg-color: var(--brand);
  --el-button-border-color: var(--brand);
  --el-button-text-color: var(--brand-ink);
  --el-button-hover-bg-color: var(--brand-strong);
  --el-button-hover-border-color: var(--brand-strong);
  --el-button-hover-text-color: var(--brand-ink);
}
.ai-actions :deep(.el-button), .ai-extra :deep(.el-button) { border-radius: var(--r-pill); }
.ai-result {
  min-width: 0;
  padding: 14px;
  margin-top: 6px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--surface);
  box-shadow: var(--shadow-sm);
  overflow-wrap: anywhere;
}
.ai-result-title { margin-bottom: 8px; font-size: var(--fs-body); line-height: 1.6; color: var(--ink); }
.ai-result-content { font-size: var(--fs-sm); color: var(--ink-2); white-space: pre-wrap; line-height: 1.8; overflow-wrap: anywhere; }
.ai-tags { margin-top: 10px; display: flex; gap: 6px; flex-wrap: wrap; }
.ai-actions { margin-top: 12px; padding-top: 10px; border-top: 1px dashed var(--line-strong); display: flex; gap: 8px; flex-wrap: wrap; }
.ai-actions :deep(.el-button) { margin-left: 0; }
@media (max-width: 640px) {
  .ai-assist { padding: 12px; border-radius: var(--r-md); }
  .ai-tabs :deep(.el-tabs__item), .ai-assist :deep(.el-input__wrapper),
  .ai-assist :deep(.el-radio-button__inner), .ai-assist :deep(.el-button) { min-height: var(--ui-touch); }
  .ai-extra > :deep(.el-input) { flex-basis: 150px; }
  .ai-assist :deep(.el-radio-button__inner) { padding-inline: 12px; }
  .ai-actions :deep(.el-button) { flex: 1 1 auto; }
  .ai-actions :deep(.el-button), .ai-extra :deep(.el-button) { border-radius: var(--r-pill); }
.ai-result { padding: 12px; }
}
</style>
