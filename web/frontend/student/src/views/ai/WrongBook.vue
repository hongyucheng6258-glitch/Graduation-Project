<template>
  <div class="wrongbook">
    <StudyHeader title="错题本">
      <button type="button" class="btn primary" @click="quickAddVisible = true">＋ 快速收录</button>
    </StudyHeader>

    <section class="review-desk" aria-label="错题统计">
      <div class="review-today">
        <div>
          <h2>今日待复习 <b>{{ stats.todayPending ?? 0 }}</b> 题</h2>
          <el-button round type="primary" :disabled="!stats.todayPending" @click="openTodayReview">开始今日复习</el-button>
        </div>
        <img src="./reading.svg" alt="" />
      </div>
      <div class="review-track">
        <dl>
          <div><dt>累计收录</dt><dd>{{ stats.total ?? 0 }}</dd></div>
          <div><dt>待复习</dt><dd>{{ stats.pending ?? 0 }}</dd></div>
          <div title="最常出错的前 10 个知识点"><dt>高频考点</dt><dd>{{ weak.knowledgePoints.length }}</dd></div>
          <div><dt>掌握率</dt><dd>{{ stats.total ? Math.round((stats.mastered ?? 0) / stats.total * 100) : 0 }}%</dd></div>
        </dl>
        <div class="actions">
          <el-button :icon="Calendar" text @click="planVisible = true">AI 生成复习计划</el-button>
          <el-button :icon="DataAnalysis" text @click="openWeaknessReport">生成薄弱点报告</el-button>
        </div>
      </div>
    </section>
    <details class="learning-achievements">
      <summary>学习成就</summary>
      <div class="medal-row">
        <span class="medal" :class="{ on: (stats.total ?? 0) > 0 }">收录达人 · {{ stats.total ?? 0 }} 题</span>
        <span class="medal" :class="{ on: (stats.weekReviewCount ?? 0) > 0 }">坚持复习 · 本周 {{ stats.weekReviewCount ?? 0 }} 次</span>
        <span class="medal" :class="{ on: (stats.mastered ?? 0) > 0 }">已掌握 {{ stats.mastered ?? 0 }} 题</span>
      </div>
    </details>

    <!-- 薄弱知识点面板（统计型） -->
    <div v-if="weak.knowledgePoints.length || weak.errorReasons.length" class="weak-panel">
      <div class="weak-title">薄弱知识点</div>
      <div v-if="weak.knowledgePoints.length" class="weak-row">
        <span class="weak-label">高频知识点：</span>
        <el-tag
          v-for="kp in weak.knowledgePoints.slice(0, 6)"
          :key="kp.name"
          size="small"
          :type="kp.pendingCount > 0 ? 'danger' : 'info'"
          class="weak-tag"
        >
          {{ kp.name }}（{{ kp.wrongCount }} 题<template v-if="kp.pendingCount">，待复习 {{ kp.pendingCount }}</template>）
        </el-tag>
      </div>
      <div v-if="weak.errorReasons.length" class="weak-row">
        <span class="weak-label">主要错因：</span>
        <span v-for="r in weak.errorReasons.slice(0, 5)" :key="r.reason" class="reason-item">
          {{ r.reason }} ×{{ r.count }}
        </span>
      </div>
    </div>

    <!-- 筛选与排序 -->
    <div class="filters">
      <el-radio-group v-model="statusFilter" size="small" @change="reload">
        <el-radio-button value="all">全部</el-radio-button>
        <el-radio-button v-for="s in WQ_STATUS" :key="s.value" :value="String(s.value)">{{ s.label }}</el-radio-button>
      </el-radio-group>
      <div v-if="subjects.length" class="subject-filter">
        <el-check-tag :checked="!subject" @change="selectSubject('')">全部学科</el-check-tag>
        <el-check-tag
          v-for="s in subjects"
          :key="s"
          :checked="subject === s"
          @change="selectSubject(s)"
        >{{ s }}</el-check-tag>
      </div>
      <el-select v-model="sort" style="width: 144px" @change="reload">
        <el-option label="最近收录" value="create_desc" />
        <el-option label="最久未复习" value="last_review_asc" />
        <el-option label="错误次数最多" value="wrong_desc" />
        <el-option label="难度最高" value="difficulty_desc" />
      </el-select>
    </div>

    <!-- 批量操作条 -->
    <div v-if="selectedIds.length" class="batch-bar">
      <span>已选 {{ selectedIds.length }} 道错题</span>
      <el-button size="small" type="primary" @click="openOutlineFromSelected">根据选中错题生成提纲</el-button>
      <el-button size="small" @click="selectedIds = []">取消选择</el-button>
    </div>

    <!-- 错题卡片列表 -->
    <div class="cards" v-loading="loading">
      <el-card v-for="wq in list" :key="wq.id" class="wq-card" shadow="hover">
        <div class="wq-head">
          <el-checkbox
            :aria-label="`选择错题：${wq.question}`"
            :model-value="selectedIds.includes(wq.id)"
            @change="toggleSelect(wq.id)"
          />
          <el-tag size="small">{{ wq.subject || '待整理' }}</el-tag>
          <el-tag v-if="wq.tag" size="small" type="info" style="margin-left: 6px">{{ wq.tag }}</el-tag>
          <el-tag size="small" class="wq-status" :type="statusOf(wq.status).type">
            {{ statusOf(wq.status).label }}
          </el-tag>
          <span class="wq-source">{{ wq.source === 'ai' ? 'AI收录' : '手动收录' }}</span>
        </div>

        <h2 class="wq-title">
          <button type="button" class="wq-q" @click="openReview(wq.id)">{{ wq.question }}</button>
        </h2>

        <div class="wq-meta">
          <span v-if="wq.questionType" class="meta-item">{{ wq.questionType }}</span>
          <span v-if="wq.chapter" class="meta-item">{{ wq.chapter }}</span>
          <span v-if="wq.difficulty" class="meta-item" :class="diffCls(wq.difficulty)">{{ wq.difficulty }}</span>
          <span v-if="wq.errorReason" class="meta-item err-reason">错因：{{ wq.errorReason }}</span>
          <span class="meta-item">错{{ wq.wrongCount ?? 1 }}次</span>
          <span v-if="wq.consecutiveCorrectCount" class="meta-item">连续答对 {{ wq.consecutiveCorrectCount }} 次</span>
          <span v-if="wq.analyzeStatus === 1" class="meta-item analyze-failed">AI 整理失败</span>
          <span class="meta-item due" :class="{ overdue: isDue(wq) }">下次：{{ formatDue(wq.nextReviewTime) }}</span>
        </div>

        <div class="wq-ops">
          <el-button size="small" type="success" @click="openReview(wq.id)">开始复习</el-button>
          <el-button size="small" type="primary" plain @click="openQuiz(wq)">AI 同类题</el-button>
          <el-button size="small" @click="openEdit(wq)">编辑</el-button>
          <el-button size="small" type="danger" plain @click="remove(wq)">删除</el-button>
        </div>
      </el-card>
      <EmptyBox v-if="!loading && !list.length" :description="subject || statusFilter !== 'all' ? '当前筛选下没有错题' : '暂无错题，点击「快速收录」收录第一道吧'" />
    </div>

    <el-pagination
      v-model:current-page="pageNum"
      :total="total"
      :page-size="pageSize"
      :pager-count="5"
      hide-on-single-page
      layout="prev, pager, next"
      @current-change="load"
      class="pager"
    />

    <!-- 今日复习弹窗 -->
    <el-dialog v-model="todayVisible" title="今日待复习" class="wrong-ui-dialog" width="min(640px, calc(100vw - 24px))" append-to-body>
      <div v-if="!todayList.length" class="today-empty">
        <p>今日没有待复习的错题，很棒！</p>
        <el-button @click="todayVisible = false">收下夸奖</el-button>
      </div>
      <div v-else>
        <p class="today-hint">共 {{ todayList.length }} 道待复习，点击「开始复习」逐题攻克。</p>
        <div v-for="t in todayList" :key="t.id" class="today-item">
          <div class="today-q">{{ t.question }}</div>
          <div class="today-meta">
            <el-tag size="small">{{ t.subject || '待整理' }}</el-tag>
            <span class="meta-item">错{{ t.wrongCount ?? 1 }}次</span>
          </div>
          <el-button size="small" type="success" @click="startReviewFromToday(t.id)">开始复习</el-button>
        </div>
      </div>
    </el-dialog>

    <!-- 编辑弹窗 -->
    <el-dialog v-model="editVisible" :title="editForm.id ? '编辑错题' : '收录错题'" class="wrong-ui-dialog" width="min(620px, calc(100vw - 24px))" append-to-body>
      <el-form :model="editForm" label-width="76px">
        <el-form-item label="题目" required><el-input v-model="editForm.question" type="textarea" :rows="3" /></el-form-item>
        <el-form-item label="学科"><el-input v-model="editForm.subject" placeholder="留空=待整理" /></el-form-item>
        <el-form-item label="我的答案"><el-input v-model="editForm.myAnswer" type="textarea" :rows="2" /></el-form-item>
        <el-form-item label="正确答案"><el-input v-model="editForm.correctAnswer" type="textarea" :rows="2" /></el-form-item>
        <el-form-item label="解析"><el-input v-model="editForm.analysis" type="textarea" :rows="3" /></el-form-item>
        <el-row :gutter="8">
          <el-col :span="8"><el-form-item label="题型"><el-input v-model="editForm.questionType" /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="章节"><el-input v-model="editForm.chapter" /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="难度"><el-input v-model="editForm.difficulty" /></el-form-item></el-col>
        </el-row>
        <el-form-item label="错误原因"><el-input v-model="editForm.errorReason" /></el-form-item>
        <el-form-item label="标签"><el-input v-model="editForm.tag" /></el-form-item>
        <el-form-item label="知识点"><el-input v-model="editForm.knowledgePoints" /></el-form-item>
        <el-form-item label="笔记"><el-input v-model="editForm.note" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveEdit">保存</el-button>
      </template>
    </el-dialog>

    <!-- 子组件 -->
    <WrongQuickAdd v-model="quickAddVisible" :subjects="subjects" @saved="reload" />
    <WrongReviewDrawer
      v-model="reviewVisible"
      :question-id="reviewId"
      @done="onReviewDone"
      @quiz="openQuiz"
    />
    <WrongQuizDrawer v-model="quizVisible" :question="quizWq" @saved="reload" />
    <WrongOutlineDialog
      v-model="outlineVisible"
      :current-subject="subject"
      :selected-ids="selectedIds"
      :auto-mode="outlineAutoMode"
    />
    <WrongPlanDialog v-model="planVisible" :current-subject="subject" />
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import StudyHeader from './StudyHeader.vue'
import { Calendar, DataAnalysis } from '@element-plus/icons-vue'
import EmptyBox from '../../components/EmptyBox.vue'
import {
  listWrong, wrongSubjects, wrongStats, todayWrongs, weakPoints,
  createWrong, updateWrong, deleteWrong
} from '../../api/wrong'
import { WQ_STATUS, formatDue } from '../../utils/wrongbook'
import WrongQuickAdd from './components/WrongQuickAdd.vue'
import WrongReviewDrawer from './components/WrongReviewDrawer.vue'
import WrongQuizDrawer from './components/WrongQuizDrawer.vue'
import WrongOutlineDialog from './components/WrongOutlineDialog.vue'
import WrongPlanDialog from './components/WrongPlanDialog.vue'

const list = ref([])
const subjects = ref([])
const subject = ref('')
const statusFilter = ref('all')
const sort = ref('create_desc')
const pageNum = ref(1)
const pageSize = 10
const total = ref(0)
const loading = ref(false)
const stats = ref({ total: 0, pending: 0, mastered: 0, weekReviewCount: 0, todayPending: 0 })

const quickAddVisible = ref(false)
const reviewVisible = ref(false)
const reviewId = ref(null)
const quizVisible = ref(false)
const quizWq = ref(null)
const outlineVisible = ref(false)
const outlineAutoMode = ref('')
const planVisible = ref(false)

const weak = ref({ knowledgePoints: [], errorReasons: [] })

const selectedIds = ref([])

const todayVisible = ref(false)
const todayList = ref([])

const editVisible = ref(false)
const saving = ref(false)
const editForm = reactive({
  id: null, subject: '', tag: '', question: '', correctAnswer: '', analysis: '',
  myAnswer: '', errorReason: '', questionType: '', chapter: '',
  difficulty: '', knowledgePoints: '', note: ''
})

onMounted(() => {
  load()
  loadSubjects()
  loadStats()
  loadWeak()
})

function statusOf(s) {
  return WQ_STATUS.find((x) => x.value === s) || WQ_STATUS[0]
}

function isDue(wq) {
  if (wq.status === 0) return true
  if (!wq.nextReviewTime) return false
  return new Date(wq.nextReviewTime).getTime() <= Date.now()
}

function diffCls(d) {
  return d === '难' ? 'd-hard' : d === '中' ? 'd-mid' : ''
}

async function load() {
  loading.value = true
  try {
    const res = await listWrong({
      subject: subject.value || undefined,
      status: statusFilter.value === 'all' ? undefined : Number(statusFilter.value),
      sort: sort.value,
      pageNum: pageNum.value,
      pageSize
    })
    list.value = res.list
    total.value = res.total
  } finally {
    loading.value = false
  }
}

async function loadSubjects() {
  subjects.value = await wrongSubjects()
}

async function loadStats() {
  stats.value = await wrongStats()
}

async function loadWeak() {
  try {
    const result = await weakPoints()
    // A partial statistics response must not prevent the question list from rendering.
    weak.value = {
      knowledgePoints: Array.isArray(result?.knowledgePoints) ? result.knowledgePoints : [],
      errorReasons: Array.isArray(result?.errorReasons) ? result.errorReasons : []
    }
  } catch (e) {
    // 统计失败不影响主流程
  }
}

function reload() {
  pageNum.value = 1
  load()
  loadSubjects()
  loadStats()
  loadWeak()
}

function selectSubject(s) {
  subject.value = s
  reload()
}

function toggleSelect(id) {
  const i = selectedIds.value.indexOf(id)
  if (i >= 0) selectedIds.value.splice(i, 1)
  else selectedIds.value.push(id)
}

// ---------- 今日复习 ----------
async function openTodayReview() {
  todayVisible.value = true
  todayList.value = await todayWrongs()
}

function startReviewFromToday(id) {
  todayVisible.value = false
  openReview(id)
}

function onReviewDone() {
  reload()
}

// ---------- 复习 / 同类题 ----------
function openReview(id) {
  reviewId.value = id
  reviewVisible.value = true
}

function openQuiz(wq) {
  quizWq.value = wq
  quizVisible.value = true
}

// ---------- AI 提纲 ----------
function openWeaknessReport() {
  outlineAutoMode.value = 'all'
  outlineVisible.value = true
}

function openOutlineFromSelected() {
  outlineAutoMode.value = 'selected'
  outlineVisible.value = true
}

// ---------- 编辑 / 删除 ----------
function openEdit(wq) {
  Object.assign(editForm, {
    id: wq.id, subject: wq.subject || '', tag: wq.tag || '',
    question: wq.question, correctAnswer: wq.correctAnswer || '',
    analysis: wq.analysis || '', myAnswer: wq.myAnswer || '',
    errorReason: wq.errorReason || '', questionType: wq.questionType || '',
    chapter: wq.chapter || '', difficulty: wq.difficulty || '',
    knowledgePoints: wq.knowledgePoints || '', note: wq.note || ''
  })
  editVisible.value = true
}

async function saveEdit() {
  if (!editForm.question || !editForm.question.trim()) {
    ElMessage.warning('题目不能为空')
    return
  }
  saving.value = true
  try {
    if (editForm.id) {
      await updateWrong(editForm.id, editForm)
    } else {
      await createWrong(editForm)
    }
    ElMessage.success('保存成功')
    editVisible.value = false
    reload()
  } finally {
    saving.value = false
  }
}

async function remove(wq) {
  await ElMessageBox.confirm('确定删除这道错题吗？删除后复习记录也会一并清除。', '提示', { type: 'warning' })
  await deleteWrong(wq.id)
  ElMessage.success('已删除')
  reload()
}
</script>

<style scoped>
.wrongbook { min-width: 0; max-width: 1120px; margin: 0 auto; }
.review-desk {
  display: grid; grid-template-columns: minmax(328px, 39%) 1fr; overflow: hidden;
  border: 1px solid var(--line); border-radius: var(--r-lg); background: var(--surface);
}
.review-today {
  padding: 18px clamp(16px, 2vw, 28px); display: flex; align-items: center; justify-content: space-between;
  background-color: var(--campus-leaf-soft); gap: 10px;
  background-image: radial-gradient(color-mix(in srgb, var(--brand) 14%, transparent) .85px, transparent 1px);
  background-size: 14px 14px;
}
.review-today h2 { margin: 0 0 12px; font-size: var(--fs-h3); }
.review-today h2 b { font-size: 30px; color: var(--brand-strong); }
.review-today img { max-width: 40%; width: 134px; }
.review-today .el-button { min-height: 40px; }
.review-track { padding: 20px clamp(12px, 2vw, 24px) 10px; display: grid; gap: 12px; align-items: center; }
.review-track dl { display: grid; margin: 0; grid-template-columns: repeat(4, 1fr); text-align: center; }
.review-track dl div + div { border-left: 1px solid var(--line); }
.review-track dt { color: var(--ink-2); font-size: var(--fs-xs); }
.review-track dd { color: var(--ink); font-size: 23px; margin: 4px 0 0; line-height: 1.3; font-variant-numeric: tabular-nums; font-weight: 750; }
.review-track dl div:last-child dd { color: var(--brand); }
.actions { display: grid; grid-template-columns: repeat(2, 1fr); padding-top: 6px; border-top: 1px dashed var(--line-strong); }
.actions :deep(.el-button) { color: var(--brand-strong); }
.learning-achievements { margin: 6px 0 12px; color: var(--ink-2); font-size: var(--fs-sm); }
.learning-achievements summary { display: list-item; cursor: pointer; padding: 11px 0; font-weight: 600; min-height: var(--ui-control); }
.medal-row { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
.medal { padding: 4px 10px; border-radius: var(--r-pill); background: var(--surface-2); color: var(--ink-3); font-size: var(--fs-xs); }
.medal.on { background: var(--campus-leaf-soft); color: var(--campus-leaf); }
.actions :deep(.el-button), .wq-ops :deep(.el-button), .batch-bar :deep(.el-button) { min-height: var(--ui-control); font-size: var(--fs-sm); margin-left: 0; }
.actions :deep(.el-button--primary:not(.is-disabled)), .batch-bar :deep(.el-button--primary:not(.is-disabled)) {
  --el-button-bg-color: var(--brand);
  --el-button-border-color: var(--brand);
  --el-button-text-color: var(--brand-ink);
  --el-button-hover-bg-color: var(--brand-strong);
  --el-button-hover-border-color: var(--brand-strong);
  --el-button-hover-text-color: var(--brand-ink);
 }
.wrongbook :deep(.el-button--success:not(.is-plain):not(.is-disabled)) { --el-button-bg-color: var(--campus-leaf); --el-button-text-color: var(--brand-ink); --el-button-border-color: var(--campus-leaf); --el-button-hover-bg-color: var(--campus-leaf); --el-button-hover-border-color: var(--campus-leaf); --el-button-hover-text-color: var(--brand-ink); }
.wrongbook :deep(.el-button--primary.is-plain:not(.is-disabled)) { --el-button-bg-color: var(--brand-soft); --el-button-text-color: var(--brand-strong); --el-button-border-color: var(--brand-line); --el-button-hover-bg-color: var(--brand); --el-button-hover-border-color: var(--brand); --el-button-hover-text-color: var(--brand-ink); }
.filters :deep(.el-radio-button__original-radio:checked + .el-radio-button__inner) { background: var(--brand); border-color: var(--brand); color: var(--brand-ink); box-shadow: -1px 0 0 0 var(--brand); }
.weak-panel { background: var(--campus-warm); border: 1px solid var(--line); border-radius: var(--r-md); padding: 14px 16px; margin-bottom: 14px; font-size: var(--fs-xs); }
.weak-title { font-weight: 650; font-size: var(--fs-body); margin-bottom: 10px; color: var(--campus-clay); }
.weak-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
.weak-row:last-child { margin-bottom: 0; }
.weak-label { color: var(--ink-2); font-weight: 600; flex-shrink: 0; }
.weak-tag { cursor: default; }
.weak-tag, .wq-head :deep(.el-tag), .today-meta :deep(.el-tag) { max-width: 100%; white-space: normal; min-height: 24px; height: auto; overflow-wrap: anywhere; }
.reason-item { background: var(--surface-2); border-radius: var(--r-sm); padding: 3px 8px; color: var(--ink-2); overflow-wrap: anywhere; }
.filters { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin: 16px 0; }
.filters :deep(.el-radio-group) { flex-wrap: wrap; gap: 4px; }
.filters :deep(.el-radio-button .el-radio-button__inner) { border: none; box-shadow: none; border-radius: var(--r-pill); display: inline-flex; align-items: center; min-height: 38px; font-size: var(--fs-sm); padding: 8px 13px; }
.filters :deep(.el-select__wrapper) { border-radius: var(--r-pill); min-height: 38px; }
.subject-filter { order: 3; width: 100%; min-width: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.subject-filter :deep(.el-check-tag) { display: inline-flex; align-items: center; min-height: var(--ui-control); max-width: 100%; white-space: normal; overflow-wrap: anywhere; border-radius: var(--r-pill); background: var(--surface-2); color: var(--ink-2); font-size: var(--fs-xs); padding: 6px 12px; }
.subject-filter :deep(.el-check-tag.is-checked) { background: var(--brand-soft); color: var(--brand-strong); }
.batch-bar { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; background: var(--brand-soft); border: 1px solid var(--brand-line); border-radius: var(--r-md); padding: 10px 12px; margin-bottom: 14px; font-size: var(--fs-sm); color: var(--ink); }
.cards { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; margin-bottom: 16px; }
.wq-card { min-width: 0; border-color: var(--line); border-radius: var(--r-md); background: var(--surface); box-shadow: var(--shadow-sm); }
.wq-card :deep(.el-card__body) { padding: 18px 20px; }
.wq-head { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.wq-head :deep(.el-checkbox) { margin: 0; min-height: var(--ui-control); min-width: var(--ui-control); justify-content: center; }
.wq-head :deep(.el-tag) { margin-left: 0 !important; }
.wq-status { margin-left: auto !important; }
.wq-source { font-size: var(--fs-xs); color: var(--ink-3); }
.wq-title { margin: 6px 0 10px; }
.wq-q { display: block; width: 100%; min-height: var(--ui-control); padding: 0; border: 0; background: transparent; text-align: left; font: inherit; font-weight: 650; overflow-wrap: anywhere; color: var(--ink); font-size: var(--fs-h3); line-height: 1.55; cursor: pointer; white-space: pre-wrap; }
.wq-q:hover, .wq-q:focus-visible { color: var(--brand-strong); }
.wq-meta { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: var(--fs-xs); color: var(--ink-2); margin-bottom: 12px; }
.meta-item { background: var(--surface-2); border-radius: var(--r-xs); padding: 3px 8px; overflow-wrap: anywhere; }
.meta-item.due { background: transparent; color: var(--ink-3); }
.meta-item.overdue, .d-hard { color: var(--error); font-weight: 650; }
.err-reason, .meta-item.analyze-failed, .d-mid { color: var(--campus-clay); }
.wq-ops { display: flex; flex-wrap: wrap; gap: 8px; padding-top: 12px; border-top: 1px dashed var(--line-strong); }
.wq-ops :deep(.el-button) { border-radius: var(--r-pill); padding-inline: 16px; }
.wq-ops :deep(.el-button:nth-child(3)) { margin-left: auto; }
.pager { display: flex; justify-content: center; }
.today-empty { text-align: center; padding: 20px 0; color: var(--ink-3); }
.today-hint { font-size: var(--fs-sm); color: var(--ink-2); margin: 0 0 12px; }
.today-item { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; border: 1px solid var(--line); border-radius: var(--r-sm); padding: 12px; margin-bottom: 10px; background: var(--surface-2); }
.today-q { flex: 1 1 40%; min-width: 0; color: var(--ink); font-size: var(--fs-sm); line-height: 1.65; overflow-wrap: anywhere; white-space: pre-wrap; }
.today-meta { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
@media(max-width: 780px) {
  .review-desk { grid-template-columns: 1fr; }
  .review-today { padding: 12px 20px; }
  .review-today img { width: 110px; }
  .review-track { padding: 15px 6px 6px; }
  .review-track dd { font-size: 20px; }
}
@media(max-width: 640px) {
  .actions :deep(.el-button) { padding-inline: 2px; font-size: 13px; }
  .actions :deep(.el-button), .wq-ops :deep(.el-button), .batch-bar :deep(.el-button), .filters :deep(.el-radio-button__inner), .filters :deep(.el-select__wrapper), .subject-filter :deep(.el-check-tag), .wq-head :deep(.el-checkbox), .wq-q { min-height: var(--ui-touch); }
  .subject-filter { flex-basis: 100%; min-width: 0; }
  .filters { gap: 8px; }
  .filters :deep(.el-radio-group) { justify-content: space-between; width: 100%; gap: 2px; }
  .filters :deep(.el-radio-button .el-radio-button__inner) { font-size: 13px; padding-inline: clamp(4px, 1.7vw, 10px); }
  .wq-card :deep(.el-card__body) { padding: 14px; }
  .wq-q { font-size: var(--fs-body); }
  .wq-ops { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .wq-ops :deep(.el-button:nth-child(3)) { margin: 0; }
  .today-q { flex-basis: 100%; }
}
</style>

<style>
/* Teleported wrong-notebook overlays keep style scope through an explicit visual class. */
.wrong-ui-dialog.el-dialog {
  overflow: hidden;
  max-width: calc(100vw - 24px); max-height: calc(100dvh - min(8vh, 72px) - 24px); margin-top: min(8vh, 72px);
  display: flex; flex-direction: column; min-width: 0; border: 1px solid var(--line);
  border-radius: var(--r-lg); background: var(--surface); box-shadow: var(--shadow-lg);
}
.wrong-ui-dialog .el-dialog__header, .wrong-ui-drawer .el-drawer__header {
  min-height: 52px; padding: 12px 44px 12px 16px; margin: 0; border-bottom: 1px solid var(--line);
  background: var(--surface); color: var(--ink);
}
.wrong-ui-dialog .el-dialog__title, .wrong-ui-drawer .el-drawer__title { color: var(--ink); font-size: var(--fs-h3); font-weight: 750; overflow-wrap: anywhere; }
.wrong-ui-dialog .el-dialog__title::before, .wrong-ui-drawer .el-drawer__title::before { content: ""; display: inline-block; vertical-align: middle; width: 6px; height: 1em; margin: 0 10px 2px 0; background: var(--sun); transform: rotate(9deg); border-radius: 3px; }
.wrong-ui-dialog .el-dialog__headerbtn, .wrong-ui-drawer .el-drawer__close-btn { min-width: 44px; min-height: 44px; }
.wrong-ui-dialog .el-dialog__body, .wrong-ui-drawer .el-drawer__body { min-width: 0; min-height: 0; overflow: auto; padding: 16px; color: var(--ink); font-size: var(--fs-sm); line-height: 1.65; overflow-wrap: anywhere; }
.wrong-ui-dialog .el-dialog__body { flex: 1; }
.wrong-ui-dialog .el-dialog__footer { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; padding: 12px 16px; border-top: 1px solid var(--line); }
.wrong-ui-dialog .el-button, .wrong-ui-drawer .el-button { min-height: var(--ui-control); margin-left: 0; border-radius: var(--r-pill); }
.wrong-ui-dialog .el-form-item__label { color: var(--ink-2); font-weight: 600; }
.wrong-ui-dialog .el-input__wrapper, .wrong-ui-dialog .el-select__wrapper { min-height: var(--ui-control); }
.wrong-ui-dialog .el-textarea__inner, .wrong-ui-drawer .el-textarea__inner { font-size: var(--fs-sm); line-height: 1.65; padding: 10px 12px; }
.wrong-ui-drawer.el-drawer { max-width: 100vw; background: var(--surface); }
.wrong-ui-dialog :is(.el-tag), .wrong-ui-drawer :is(.el-tag) { max-width: 100%; height: auto; min-height: 24px; white-space: normal; overflow-wrap: anywhere; }
.wrong-ui-dialog .el-collapse-item__header { min-height: var(--ui-touch); color: var(--ink); }
.wrong-ui-dialog .el-button--primary:not(.is-plain):not(.is-disabled), .wrong-ui-drawer .el-button--primary:not(.is-plain):not(.is-disabled) {
  --el-button-bg-color: var(--brand);
  --el-button-border-color: var(--brand);
  --el-button-text-color: var(--brand-ink);
  --el-button-hover-bg-color: var(--brand-strong);
  --el-button-hover-border-color: var(--brand-strong);
  --el-button-hover-text-color: var(--brand-ink);
 }
.wrong-ui-dialog .el-button--success:not(.is-plain):not(.is-disabled), .wrong-ui-drawer .el-button--success:not(.is-plain):not(.is-disabled) { --el-button-bg-color: var(--campus-leaf); --el-button-text-color: var(--brand-ink); --el-button-border-color: var(--campus-leaf); --el-button-hover-bg-color: var(--campus-leaf); --el-button-hover-border-color: var(--campus-leaf); --el-button-hover-text-color: var(--brand-ink); }
@media(max-width: 640px) {
  .wrong-ui-dialog.el-dialog { width: calc(100vw - 24px) !important; max-height: calc(100dvh - 24px); margin-top: 12px; padding: 0; }
  .wrong-ui-dialog .el-dialog__body, .wrong-ui-drawer .el-drawer__body { padding: 14px; }
  .wrong-ui-dialog .el-button, .wrong-ui-drawer .el-button, .wrong-ui-dialog .el-input__wrapper, .wrong-ui-dialog .el-select__wrapper { min-height: var(--ui-touch); }
  .wrong-ui-dialog .el-form-item { display: flex; flex-direction: column; gap: 6px; margin-bottom: 18px; }
  .wrong-ui-dialog .el-form-item__label { width: auto !important; min-height: 0; height: auto; line-height: 1.5; justify-content: flex-start; }
  .wrong-ui-dialog .el-form-item__content { margin-left: 0 !important; width: 100%; min-width: 0; }
  .wrong-ui-dialog .el-row { display: block; margin: 0 !important; }
  .wrong-ui-dialog .el-row .el-col { max-width: 100%; padding: 0 !important; }
  .wrong-ui-dialog .el-dialog__footer .el-button { flex: 1 1 auto; }
}
</style>
