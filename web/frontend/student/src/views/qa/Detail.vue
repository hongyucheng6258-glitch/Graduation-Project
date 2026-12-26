<template>
  <div class="detail">
    <RouterLink to="/qa" class="text-btn detail-back">返回互助问答</RouterLink>
    <WtDetailState v-if="loadError" :title="state.title" :description="state.description" :retryable="state.retryable" to="/qa" link-text="返回问答列表" @retry="load()" />
    <template v-else-if="question">
    <el-card>
      <template #header>
        <div class="q-head">
          <span class="cat">{{ question.category }}</span>
          <h1>{{ question.title }}</h1>
          <span v-if="question.status === 1" class="solved">{{ QA_STATUS[1] }}</span>
          <span v-else class="pending">{{ question.answers?.total ? QA_PENDING_ADOPT : QA_STATUS[0] }}</span>
        </div>
      </template>
      <p class="q-content">{{ question.content || '（无补充描述）' }}</p>
      <div class="q-meta">
        <span>👤 {{ question.publisherNickname }}</span>
        <span>👁 {{ viewUnit(question.viewCount) }}</span>
        <span>🕐 {{ formatTime(question.createTime) }}</span>
      </div>
    </el-card>

    <el-card style="margin-top: 14px">
      <template #header><h3>🤖 AI 参考回答</h3></template>
      <p class="tip">等不及同学回答？先让 AI 给个参考（仅供参考，重要问题请向老师确认）</p>
      <el-button type="primary" plain :loading="aiLoading" @click="askAi">让 AI 参考回答</el-button>
      <div v-if="aiText" class="ai-box">{{ aiText }}</div>
    </el-card>

    <el-card style="margin-top: 14px">
      <template #header><h3>💬 回答（{{ answerTotal }}）</h3></template>
      <div v-if="!answers.length" class="tip">还没有回答，来抢沙发！</div>
      <div v-for="a in answers" :key="a.id" class="answer" :class="{ accepted: a.isAccepted === 1 }">
        <div class="answer__head">
          <span class="who">👤 {{ a.answererNickname }}</span>
          <span v-if="a.isAccepted === 1" class="accept-tag">✅ 已采纳</span>
          <span class="time">{{ formatTime(a.createTime) }}</span>
        </div>
        <p class="answer__content">{{ a.content }}</p>
        <div v-if="question.isOwner && a.isAccepted !== 1" class="answer__ops">
          <el-button size="small" type="success" plain @click="accept(a.id)">{{ question.status === 1 ? '改选为最佳回答' : '采纳为最佳回答' }}</el-button>
        </div>
      </div>
      <div v-if="answerTotal > answerPageSize" class="answer-pager">
        <el-pagination
          layout="prev, pager, next"
          :total="answerTotal"
          :page-size="answerPageSize"
          :current-page="answerPage"
          background
          small
          @current-change="onAnswerPageChange"
        />
      </div>
      <el-divider v-if="!question.isOwner || question.status === 0" />
      <div v-if="!question.isOwner" class="answer-form">
        <el-input v-model="answerText" type="textarea" :rows="3" placeholder="写下你的回答，帮同学解决问题…" />
        <el-button type="primary" style="margin-top: 8px" :loading="answering" @click="submitAnswer">提交回答</el-button>
      </div>
    </el-card>
    </template>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { questionDetail, answerQuestion, acceptAnswer, aiAnswer } from '../../api/qa'
import { isLoggedIn } from '../../utils/auth'
import { formatTime } from '../../utils/date'
import { QA_STATUS, QA_PENDING_ADOPT, viewUnit } from '../../constants/copy'
import WtDetailState from '../../components/wt/WtDetailState.vue'
import { detailState } from '../../utils/detailState.mjs'

const route = useRoute()
const router = useRouter()
const id = Number(route.params.id)
const question = ref(null)
const loadError = ref('')
const state = reactive({ missing: true, title: '', description: '', retryable: false })
const answers = ref([])
const answerTotal = ref(0)
const answerPage = ref(1)
const answerPageSize = 10
const answerText = ref('')
const answering = ref(false)
const aiLoading = ref(false)
const aiText = ref('')

async function load(page = answerPage.value) {
  try {
    const d = await questionDetail(id, { pageNum: page, pageSize: answerPageSize }, { silent: true })
    question.value = d.question
    answers.value = d.answers?.list || []
    answerTotal.value = d.answers?.total || 0
    answerPage.value = page
  } catch (e) {
    question.value = null
    Object.assign(state, detailState(e, '问题不存在或已删除', '它可能已被删除，或者链接不完整。'))
    loadError.value = state.description
  }
}

function onAnswerPageChange(page) {
  load(page)
}

onMounted(load)

async function askAi() {
  if (!isLoggedIn()) {
    ElMessage.warning('请先登录')
    router.push('/login')
    return
  }
  aiLoading.value = true
  try {
    aiText.value = await aiAnswer(id)
  } catch (e) {
    ElMessage.error(e.message || 'AI 回答失败')
  } finally {
    aiLoading.value = false
  }
}

async function submitAnswer() {
  if (!answerText.value.trim()) {
    ElMessage.warning('回答内容不能为空')
    return
  }
  if (!isLoggedIn()) {
    ElMessage.warning('请先登录')
    router.push('/login')
    return
  }
  answering.value = true
  try {
    await answerQuestion(id, { content: answerText.value.trim() })
    ElMessage.success('回答成功')
    answerText.value = ''
    // R7：新回答按 id 倒序落在第一页，显式回到第 1 页并同步 total
    await load(1)
  } catch (e) {
    ElMessage.error(e.message || '回答失败')
  } finally {
    answering.value = false
  }
}

async function accept(answerId) {
  try {
    await acceptAnswer(answerId)
    ElMessage.success('已采纳该回答，问题标记为已解决')
    // R7：采纳后保留当前页，复用分页加载函数同步 list/total/question
    await load(answerPage.value)
  } catch (e) {
    ElMessage.error(e.message || '操作失败')
  }
}
</script>

<style scoped>
.detail { max-width: 860px; margin: 0 auto; min-width: 0; }
.detail-back { display: inline-flex; align-items: center; min-height: var(--ui-control); margin-bottom: 12px; }
.detail :deep(.el-card) { border-color: var(--line); border-radius: var(--r-md); background: var(--surface); box-shadow: var(--shadow-sm); }
.detail :deep(.el-card__header) { padding: 18px 24px; border-color: var(--line); }
.detail :deep(.el-card__body) { padding: 22px 24px; }
.detail :deep(.el-card__header h3) { margin: 0; font-size: var(--fs-h3); }
.detail :deep(.el-button) { min-height: var(--ui-control); font-size: var(--fs-sm); }
.detail :deep(.el-button--primary:not(.is-plain):not(.is-disabled)) {
  --el-button-bg-color: var(--brand);
  --el-button-border-color: var(--brand);
  --el-button-text-color: var(--brand-ink);
  --el-button-hover-bg-color: var(--brand-strong);
  --el-button-hover-border-color: var(--brand-strong);
  --el-button-hover-text-color: var(--brand-ink);
  --el-button-active-bg-color: var(--brand-strong);
  --el-button-active-border-color: var(--brand-strong);
  --el-button-active-text-color: var(--brand-ink);
 }
.q-head { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 10px; }
.q-head h1 { grid-row: 2; grid-column: 1 / -1; margin: 0; font-size: clamp(21px, 2vw, 28px); line-height: 1.4; overflow-wrap: anywhere; }
.cat, .solved, .pending { padding: 4px 10px; border-radius: var(--r-pill); font-size: var(--fs-xs); font-weight: 600; width: fit-content; }
.cat { grid-row: 1; grid-column: 1; background: var(--brand-soft); color: var(--brand-strong); }
.solved, .pending { grid-row: 1; grid-column: 2; }
.solved { background: var(--campus-leaf-soft); color: var(--campus-leaf); }
.pending { background: var(--campus-clay-soft); color: var(--campus-clay); }
.q-content { margin: 0 0 16px; white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.8; color: var(--ink); font-size: var(--fs-body); }
.q-meta { display: flex; flex-wrap: wrap; gap: 8px 16px; padding-top: 14px; border-top: 1px solid var(--line); font-size: var(--fs-xs); color: var(--ink-3); }
.tip { color: var(--ink-3); font-size: var(--fs-sm); line-height: 1.65; margin: 0 0 12px; }
.ai-box {
  margin-top: 14px; padding: 16px; border-radius: var(--r-md); background: var(--brand-soft); border: 1px solid var(--brand-line);
  white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.8; font-size: var(--fs-sm); color: var(--ink);
}
.answer { padding: 16px; border: 1px solid var(--line); border-radius: var(--r-md); margin-bottom: 12px; }
.answer.accepted { border-color: color-mix(in srgb, var(--campus-leaf) 32%, transparent); background: var(--campus-leaf-soft); }
.answer__head { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 12px; margin-bottom: 10px; font-size: var(--fs-xs); }
.who { font-weight: 600; color: var(--ink); overflow-wrap: anywhere; }
.accept-tag { color: var(--campus-leaf); font-weight: 600; }
.time { color: var(--ink-3); margin-left: auto; }
.answer__content { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.8; color: var(--ink); font-size: var(--fs-body); }
.answer__ops { margin-top: 12px; }
.answer-form :deep(.el-textarea__inner) { padding: 12px; font-size: var(--fs-sm); line-height: 1.7; }
@media (max-width: 640px) {
  .detail :deep(.el-card__header) { padding: 16px; }
  .detail :deep(.el-card__body) { padding: 16px; }
  .detail-back, .detail :deep(.el-button) { min-height: var(--ui-touch); }
  .answer { padding: 12px; }
  .answer__head .time { margin-left: 0; }
}
</style>

<style scoped>
.answer-pager { display: flex; justify-content: center; margin-top: 12px; }
</style>
