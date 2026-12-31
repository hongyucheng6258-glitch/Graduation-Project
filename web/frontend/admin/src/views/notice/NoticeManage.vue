<template>
  <WtPageHeader title="系统公告">
    <el-button type="primary" @click="openEditor()"><CampusIcon name="plus" :size="16" />新建公告</el-button>
  </WtPageHeader>

  <section class="wt-sheet">
    <nav class="wt-tabs" aria-label="状态筛选">
      <button v-for="(label,idx) in ['全部','已发布','草稿','已下线']" :key="label" :class="{ active: status === states[idx] }"
        :aria-pressed="status === states[idx]" type="button" @click="changeStatus(states[idx])">{{ label }}</button>
    </nav>
    <div class="admin-list-toolbar notice-toolbar">
      <el-input v-model="query" clearable aria-label="筛选本页公告" placeholder="筛选本页公告标题" style="width:260px" />
      <el-button @click="query = ''; changeStatus('')">重置</el-button>
      <el-button :disabled="loading" @click="load">刷新</el-button>
    </div>
    <RecordTable class="admin-list-table notice-table" :data="visible" :scrollbar-tabindex="0" v-loading="loading" :empty-text="loadError || '暂无公告'">
      <el-table-column label="公告标题" min-width="255">
        <template #default="{ row }">
          <button class="notice-name" @click="openEditor(row.id)">
            <el-image v-if="row.cover" :src="resolveAssetUrl(row.cover)" fit="cover" alt="" />
            <i v-else><CampusIcon name="file" :size="20" /></i>
            <span>{{ row.title }}<small>公告 #{{ row.id }}</small></span>
          </button>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag size="small" round :type="['warning', 'success', 'info'][row.status]">
            {{ ['草稿','已发布','已下线'][row.status] }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="发布时间" width="170">
        <template #default="{ row }">{{ formatTime(row.publishTime) || '—' }}</template>
      </el-table-column>
      <el-table-column label="创建时间" width="170">
        <template #default="{ row }">{{ formatTime(row.createTime) }}</template>
      </el-table-column>
      <el-table-column label="操作" fixed="right" width="188">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEditor(row.id)">编辑</el-button>
          <el-button v-if="row.status !== 1" link type="primary" @click="publish(row)">发布</el-button>
          <el-button v-else link type="warning" @click="offline(row)">下线</el-button>
          <el-button link type="danger" @click="remove(row)">删除</el-button>
        </template>
      </el-table-column>
    </RecordTable>
    <el-pagination v-if="total > 0" class="admin-list-pagination" :current-page="pageNum" :total="total" :page-size="pageSize"
                   :pager-count="5" layout="total, prev, pager, next" @update:current-page="changePage" />
  </section>

</template>

<script setup>
import RecordTable from '../../components/wt/RecordTable.vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { listPage, noticeListLocation } from '../../layout/adminNavigation.mjs'
import { formatTime } from '../../utils/date'
import WtPageHeader from '../../components/wt/WtPageHeader.vue'
import { noticeList, publishNotice, offlineNotice, deleteNotice } from '../../api/notice'

import CampusIcon from '../../components/wt/CampusIcon.vue'
import { resolveAssetUrl } from '../../utils/image'
const states = ['', '1', '0', '2']
const query = ref('')
const visible = computed(() => list.value.filter(item => item.title?.includes(query.value.trim()) || !query.value.trim()))
const route = useRoute()
const router = useRouter()
const list = ref([])
const pageNum = computed(() => listPage(route.query.page))
const status = computed(() => ['0', '1', '2'].includes(route.query.status) ? route.query.status : '')
const loadError = ref('')
const total = ref(0)
const loading = ref(false)
const pageSize = 10
let requestVersion = 0

function openEditor(id) {
  const { query } = noticeListLocation(String(pageNum.value), status.value)
  router.push({ name: 'NoticeEdit', params: { id: id || '' }, query })
}

function changeStatus(value) {
  router.replace(noticeListLocation('1', value))
}

function changePage(value) {
  router.replace(noticeListLocation(String(value), status.value))
}

async function load() {
  query.value = ''
  const version = ++requestVersion
  const requestedPage = pageNum.value
  loading.value = true
  loadError.value = ''
  try {
    const result = await noticeList({ pageNum: requestedPage, pageSize, status: status.value || undefined })
    if (version !== requestVersion) return
    const lastPage = Math.max(1, Math.ceil(result.total / pageSize))
    if (requestedPage > lastPage) {
      changePage(lastPage)
      return
    }
    list.value = result.list
    total.value = result.total
  } catch (error) {
    if (version === requestVersion) {
      list.value = []
      total.value = 0
      loadError.value = error.message || '无法读取公告。'
    }
  } finally {
    if (version === requestVersion) loading.value = false
  }
}

async function publish(row) {
  await publishNotice(row.id)
  ElMessage.success('公告已发布，学生端可查看')
  load()
}

async function offline(row) {
  await offlineNotice(row.id)
  ElMessage.success('已下线')
  load()
}

async function remove(row) {
  await ElMessageBox.confirm(`确定删除公告「${row.title}」吗？`, '提示', { type: 'warning' })
  await deleteNotice(row.id)
  ElMessage.success('已删除')
  load()
}

watch([pageNum, status], load, { immediate: true })
</script>

<style scoped>
.notice-name { display:flex; text-align:left; align-items:center; gap:12px; font-size:14px; font-weight:600; color:var(--ink); border:0; background:none; cursor:pointer; overflow-wrap:anywhere; }
.notice-name:hover { color:var(--brand); }
.notice-name span { min-width:0; }
.notice-name small { display:block; margin-top:4px; font-size:12px; font-weight:400; color:var(--ink-3); }
.notice-name i,.notice-name .el-image { flex:none; display:grid; place-items:center; width:66px; height:46px; background:var(--brand-soft); color:var(--brand); border-radius:8px; }

.notice-toolbar { gap: 10px; }
.notice-toolbar :deep(.el-select__wrapper), .notice-toolbar :deep(.el-button) { min-height: var(--control-hit-size); }
.notice-table :deep(.el-table__body .cell) { color: var(--ink-2); }
.notice-table :deep(.el-table__body td:nth-child(2) .cell) { color: var(--ink); font-weight: 650; }
.notice-table :deep(.el-table__body td:nth-child(4) .cell), .notice-table :deep(.el-table__body td:nth-child(5) .cell) { font-variant-numeric: tabular-nums; }
.notice-table :deep(.el-table__body .el-button.is-link) { min-width: var(--control-hit-size); min-height: var(--control-hit-size); border-radius: var(--r-sm); margin-left: 4px; padding-inline: 5px; }
.notice-table :deep(.el-table__body .el-button.is-link:first-child) { margin-left: 0; }
.notice-table :deep(.el-button--primary.is-link:hover) { background: var(--brand-soft); }
.notice-table :deep(.el-button--danger.is-link:hover) { background: var(--error-soft); color: var(--error); }
.notice-table :deep(.el-button--warning.is-link:hover) { background: var(--warning-soft); color: var(--warning); }
@media (max-width: 480px) {
  .notice-toolbar :deep(.el-select) { flex: 1 1 100%; width: 100% !important; }
  .notice-toolbar :deep(.el-button) { flex: 1; margin-left: 0; }
}
</style>
