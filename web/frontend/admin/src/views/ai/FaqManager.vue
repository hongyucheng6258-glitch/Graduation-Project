<template>
  <div class="faq-manager">
    <div class="faq-toolbar">
      <el-input v-model="query.keyword" placeholder="搜索问题、答案或分类" clearable style="max-width: 260px"
        @keyup.enter="search" @clear="search" />
      <el-select v-model="query.state" placeholder="索引状态" clearable style="width: 140px" @change="search">
        <el-option label="已生效" value="READY" />
        <el-option label="待索引" value="PENDING" />
        <el-option label="索引中" value="INDEXING" />
        <el-option label="索引失败" value="FAILED" />
      </el-select>
      <el-button :loading="loading" @click="load">刷新</el-button>
      <div class="faq-toolbar-right">
        <el-button :loading="rebuilding" @click="rebuildAll">重建全部索引</el-button>
        <el-button type="primary" @click="openCreate">新增 FAQ</el-button>
      </div>
    </div>

    <div class="faq-table-scroll" tabindex="0" role="region" aria-label="FAQ 数据表">
    <RecordTable v-loading="loading" :data="rows" empty-text="暂无 FAQ，先新增一条标准问答">
      <el-table-column label="标准问题" min-width="220">
        <template #default="{ row }">
          <div class="faq-question">{{ row.question }}</div>
          <div v-if="row.similarQuestions?.length" class="faq-similar">
            相似问法 {{ row.similarQuestions.length }} 条：{{ row.similarQuestions.join('；') }}
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="category" label="分类" width="100" />
      <el-table-column label="索引状态" width="150">
        <template #default="{ row }">
          <el-tag :type="stateType(row.indexState)" size="small">{{ stateText(row.indexState) }}</el-tag>
          <el-tooltip v-if="row.indexState === 'FAILED' && row.indexError" :content="row.indexError" placement="top">
            <span class="faq-error">原因</span>
          </el-tooltip>
        </template>
      </el-table-column>
      <el-table-column prop="hitCount" label="命中次数" width="95" />
      <el-table-column label="最近命中" width="150">
        <template #default="{ row }">{{ formatTime(row.lastHitAt) || '—' }}</template>
      </el-table-column>
      <el-table-column label="更新时间" width="150">
        <template #default="{ row }">{{ formatTime(row.updatedAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" min-width="250" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
          <el-button link :type="row.enabled ? 'warning' : 'success'" @click="toggle(row)">
            {{ row.enabled ? '停用' : '启用' }}
          </el-button>
          <el-button link @click="reindex(row)">重建索引</el-button>
          <el-button link type="danger" @click="remove(row)">删除</el-button>
        </template>
      </el-table-column>
    </RecordTable>
    </div>

    <el-pagination v-if="total > query.size" class="faq-pager" background layout="total, prev, pager, next"
      :total="total" :page-size="query.size" :current-page="query.page" @current-change="changePage" />

    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑 FAQ' : '新增 FAQ'" class="admin-ai-dialog" width="min(680px, calc(100vw - 32px))"
      :close-on-click-modal="false">
      <el-form label-position="top">
        <el-form-item label="标准问题" required>
          <el-input v-model="form.question" maxlength="200" show-word-limit placeholder="例如：图书馆的开放时间是什么？" />
        </el-form-item>
        <el-form-item label="相似问法（选填，每行一条，最多 10 条）">
          <el-input v-model="form.similarQuestions" type="textarea" :rows="3" maxlength="2000" show-word-limit
            placeholder="图书馆几点开门&#10;图书馆开到几点" />
        </el-form-item>
        <el-form-item label="标准答案" required>
          <el-input v-model="form.answer" type="textarea" :rows="5" maxlength="4000" show-word-limit
            placeholder="命中后直接返回给学生，请写完整、可直接阅读的答案" />
        </el-form-item>
        <el-form-item label="分类">
          <el-input v-model="form.category" maxlength="32" placeholder="如图书馆、教务、后勤（默认：通用）" />
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="form.enabled" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import RecordTable from '../../components/wt/RecordTable.vue'
import { onMounted, reactive, ref } from 'vue'
import {
  listFaqs, createFaq, updateFaq, deleteFaq, setFaqEnabled, reindexFaq, reindexAllFaqs
} from '../../api/faq'

const loading = ref(false)
const saving = ref(false)
const rebuilding = ref(false)
const rows = ref([])
const total = ref(0)
const query = reactive({ keyword: '', state: '', page: 1, size: 10 })
const dialogVisible = ref(false)
const form = reactive({ id: null, question: '', similarQuestions: '', answer: '', category: '', enabled: true })

const states = {
  READY: { text: '已生效', type: 'success' },
  PENDING: { text: '待索引', type: 'info' },
  INDEXING: { text: '索引中', type: 'warning' },
  FAILED: { text: '索引失败', type: 'danger' }
}
const stateText = (state) => states[state]?.text || state
const stateType = (state) => states[state]?.type || 'info'

function formatTime(value) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : ''
}

async function load() {
  loading.value = true
  try {
    const data = await listFaqs({ ...query })
    rows.value = data.items || []
    total.value = data.total || 0
  } finally {
    loading.value = false
  }
}

function search() {
  query.page = 1
  load()
}

function changePage(page) {
  query.page = page
  load()
}

function openCreate() {
  Object.assign(form, { id: null, question: '', similarQuestions: '', answer: '', category: '', enabled: true })
  dialogVisible.value = true
}

function openEdit(row) {
  Object.assign(form, {
    id: row.id,
    question: row.question,
    similarQuestions: (row.similarQuestions || []).join('\n'),
    answer: row.answer,
    category: row.category || '',
    enabled: row.enabled
  })
  dialogVisible.value = true
}

async function save() {
  if (!form.question.trim()) {
    ElMessage.warning('请填写标准问题')
    return
  }
  if (!form.answer.trim()) {
    ElMessage.warning('请填写标准答案')
    return
  }
  const payload = {
    question: form.question,
    similarQuestions: form.similarQuestions.split('\n').map((item) => item.trim()).filter(Boolean),
    answer: form.answer,
    category: form.category,
    enabled: form.enabled
  }
  saving.value = true
  try {
    if (form.id) {
      await updateFaq(form.id, payload)
      ElMessage.success('已保存，索引更新中')
    } else {
      await createFaq(payload)
      ElMessage.success('已新增，索引完成后即可命中')
    }
    dialogVisible.value = false
    await load()
  } finally {
    saving.value = false
  }
}

async function toggle(row) {
  await setFaqEnabled(row.id, !row.enabled)
  ElMessage.success(row.enabled ? '已停用' : '已启用')
  await load()
}

async function reindex(row) {
  await reindexFaq(row.id)
  ElMessage.success('已加入重建队列')
  await load()
}

async function remove(row) {
  await ElMessageBox.confirm(`确定删除「${row.question}」吗？对应向量会一并移除。`, '删除 FAQ', {
    type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消'
  })
  await deleteFaq(row.id)
  ElMessage.success('已删除')
  await load()
}

async function rebuildAll() {
  await ElMessageBox.confirm('将为所有启用的 FAQ 重新生成向量，确认继续？', '重建索引', {
    type: 'warning', confirmButtonText: '重建', cancelButtonText: '取消'
  })
  rebuilding.value = true
  try {
    const count = await reindexAllFaqs()
    ElMessage.success(`已提交 ${count ?? 0} 条 FAQ 重建`)
    await load()
  } finally {
    rebuilding.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.faq-manager { min-width: 0; }
.faq-toolbar { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 14px; padding: 10px; border: 1px solid var(--line); border-radius: var(--r-md); background: var(--surface-2); }
.faq-toolbar :deep(.el-input__wrapper), .faq-toolbar :deep(.el-select__wrapper), .faq-toolbar :deep(.el-button) { min-height: var(--control-hit-size); }
.faq-toolbar-right { margin-left: auto; display: flex; flex-wrap: wrap; gap: 8px; }
.faq-toolbar-right :deep(.el-button) { margin-left: 0; }
.faq-table-scroll { min-width: 0; width: 100%; overflow-x: auto; border: 1px solid var(--line); border-radius: var(--r-sm); }
.faq-manager .faq-table-scroll :deep(.el-table) { min-width: 0; max-width: 100%; margin-top: 0; border: 0; box-shadow: none; }
.faq-table-scroll :deep(.el-button) { min-height: 40px; }
.faq-question { font-weight: 650; color: var(--ink); overflow-wrap: anywhere; }
.faq-similar { margin-top: 5px; color: var(--ink-3); font-size: var(--fs-xs); line-height: 1.55; overflow-wrap: anywhere; }
.faq-error { margin-left: 6px; color: var(--error); font-size: var(--fs-xs); cursor: help; }
.faq-pager { margin-top: 14px; justify-content: flex-end; flex-wrap: wrap; }
@media(max-width:640px) {
 .faq-toolbar > :deep(.el-input) { width: 100%; max-width: 100% !important; }
 .faq-toolbar-right { width: 100%; margin-left: 0; }
 .faq-toolbar-right :deep(.el-button) { flex: 1; }
 .faq-table-scroll :deep(.el-button) { min-height: var(--control-hit-size); }
}
</style>
