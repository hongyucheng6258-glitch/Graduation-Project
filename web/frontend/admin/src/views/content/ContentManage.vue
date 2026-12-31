<template>
  <div class="content-manage">
    <WtPageHeader title="内容管理" subtitle="管理已发布内容的下架与恢复。" />

    <section class="wt-sheet">
      <nav v-if="!record" class="wt-tabs" aria-label="内容类型">
        <RouterLink v-for="(label,key) in contentTypes" :key="key" :to="{ name:'ContentManage', query:{ type:key } }" :class="{ active:type === key }">{{ label }}</RouterLink>
      </nav>
      <form class="admin-list-toolbar content-filter-toolbar" @submit.prevent="search">
        <RouterLink v-if="record" :to="{ name: 'ContentManage', query: { type } }">查看全部{{ contentTypes[type] }}</RouterLink>
        <template v-else>
          <el-input v-model="keyword" clearable placeholder="搜索内容关键词" aria-label="内容关键词" style="width:270px" @clear="search" />
          <el-button native-type="submit" type="primary">查询</el-button>
          <el-button @click="keyword = ''; search()">重置</el-button>
        </template>
      </form>
      <div v-if="record" v-loading="loading">
        <AdminRecordCard v-if="list[0]" :id="record" :title="titleOf(list[0]) || contentTypes[type]"
          :status="statusText(list[0])" :tone="isOff(list[0]) ? 'info' : 'success'"
          :fields="[['类型', contentTypes[type]], ['作者', [list[0].authorName, list[0].authorNo].filter(Boolean).join(' · ') || list[0].userId || '—'], ['发布时间', formatTime(list[0].createTime) || '—']]"
          :description="list[0].description || list[0].intro || list[0].content || ''">
          <template v-if="canManage(list[0])" #actions>
            <el-button v-if="list[0].status === 0" type="danger" plain @click="doOff(list[0])">下架</el-button>
            <el-button v-else-if="isOff(list[0])" type="primary" @click="doOn(list[0])">恢复上架</el-button>
            <el-button v-if="type === 'activity' && !isOff(list[0])" @click="openReport(list[0])">签到报表</el-button>
          </template>
        </AdminRecordCard>
        <p v-else-if="!loading" role="status">{{ loadError || '没有找到该内容。' }}</p>
      </div>
      <RecordTable v-else class="admin-list-table content-table" aria-label="内容管理列表" :data="list" :scrollbar-tabindex="0" v-loading="loading" :empty-text="loadError || '暂无此类内容'">
        <el-table-column label="类型" width="99">
          <template #default>
            <el-tag size="small" round type="info">{{ contentTypes[type] }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="标题" min-width="158" class-name="content-title-cell" show-overflow-tooltip>
          <template #default="{ row }"><button class="wt-link" @click="goDetail(row)">{{ titleOf(row) || '—' }}</button></template>
        </el-table-column>
        <el-table-column label="作者" width="128" class-name="content-author-cell" show-overflow-tooltip>
          <template #default="{ row }">
            <span>{{ row.authorName || row.userId || '—' }}</span>
            <span v-if="row.authorNo" class="author-no">{{ row.authorNo }}</span>
          </template>
        </el-table-column>
        <el-table-column label="审核" width="90">
          <template #default="{ row }">
            <el-tag v-if="type === 'qa'" size="small" round type="info">免审</el-tag>
            <el-tag v-else size="small" round :type="['warning','success','danger'][row.auditStatus]">
              {{ ['待审核','已通过','已驳回'][row.auditStatus] }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag size="small" round :type="canManage(row) && !isOff(row) ? 'success' : 'info'">
              {{ statusText(row) || '—' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="发布时间" width="124">
          <template #default="{ row }">{{ formatTime(row.createTime) || '—' }}</template>
        </el-table-column>
        <el-table-column label="操作" fixed="right" width="196" class-name="content-operation-cell">
          <template #default="{ row }">
            <template v-if="canManage(row)">
              <el-button v-if="row.status === 0" link type="danger" @click="doOff(row)">下架</el-button>
              <el-button v-else-if="isOff(row)" link type="primary" @click="doOn(row)">恢复上架</el-button>
              <el-button v-if="type === 'activity' && !isOff(row)" link type="primary" @click="openReport(row)">签到报表</el-button>
            </template>
            <el-button v-else link type="primary" @click="goAudit(row)">去审核</el-button>
            <el-button link @click="goDetail(row)">查看</el-button>
          </template>
        </el-table-column>
      </RecordTable>
      <el-pagination v-if="!record" class="admin-list-pagination" v-model:current-page="pageNum" :total="total" :page-size="10"
                     :pager-count="5" layout="total, prev, pager, next" />

    </section>
    <!-- 签到报表弹窗 -->
    <el-dialog class="content-signin-dialog" v-model="reportVisible" title="签到报表" width="min(720px, calc(100vw - 32px))" destroy-on-close>
      <template v-if="report">
        <div class="report-actions">
          <el-button v-if="canExport" size="small" :loading="exporting" @click="doExport('members')">导出报名名单</el-button>
          <el-button v-if="canExport" size="small" type="primary" :loading="exporting" @click="doExport('signins')">导出签到名单</el-button>
        </div>
        <div class="report-summary">
          <div class="sum-item"><b>{{ report.joinedCount }}</b><span>已通过报名</span></div>
          <div class="sum-item"><b>{{ report.signinCount }}</b><span>已签到</span></div>
          <div class="sum-item"><b>{{ report.signinRate }}%</b><span>签到率</span></div>
        </div>
        <RecordTable class="signin-members-table" aria-label="签到名单" :scrollbar-tabindex="0" :data="report.members" size="small" max-height="360">
          <el-table-column prop="nickname" label="学生" width="120" />
          <el-table-column label="报名状态" width="100">
            <template #default="{ row }">
              <el-tag size="small" :type="['warning','success','danger'][row.memberStatus]">
                {{ ['待审批','已通过','已拒绝'][row.memberStatus] }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="签到" width="90">
            <template #default="{ row }">
              <el-tag size="small" :type="row.signed ? 'success' : 'info'">{{ row.signed ? '已签到' : '未签到' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="签到时间" width="170">
            <template #default="{ row }">{{ formatTime(row.signTime) }}</template>
          </el-table-column>
        </RecordTable>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import RecordTable from '../../components/wt/RecordTable.vue'
import { useAdminStore } from '../../store/admin'
import { scheduleTransition } from '../../../../shared/activity-time.mjs'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import WtPageHeader from '../../components/wt/WtPageHeader.vue'
import AdminRecordCard from '../../components/AdminRecordCard.vue'
import { auditAll } from '../../api/audit'
import { contentOff, contentOn, signinReport, exportMembers, exportSignins } from '../../api/content'
import { formatTime } from '../../utils/date'
import { QA_STATUS } from '../../constants/copy'
import { searchRecordId } from '../../utils/searchQuery.mjs'

const admin = useAdminStore()
const canExport = computed(() => admin.can('activity:export'))
const contentTypes = {
  activity: '活动',
  idle: '闲置',
  lostfound: '失物招领',
  partner: '学习搭子',
  qa: '互助问答',
}

const route = useRoute()
const router = useRouter()
const record = computed(() => searchRecordId(route.query.record))
const readType = value => typeof value === 'string' && Object.hasOwn(contentTypes, value) ? value : 'activity'
const type = ref(readType(route.query.type))
const keyword = ref('')
const query = ref('')
function search() {
  query.value = keyword.value.trim()
  if (pageNum.value === 1) load()
  else pageNum.value = 1
}
const list = ref([])
const total = ref(0)
const pageNum = ref(1)
const loading = ref(false)
const loadError = ref('')
let requestVersion = 0

const reportVisible = ref(false)
const report = ref(null)
const exporting = ref(false)

async function doExport(kind) {
  if (!report.value) return
  exporting.value = true
  try {
    if (kind === 'members') {
      await exportMembers(report.value.activityId)
    } else {
      await exportSignins(report.value.activityId)
    }
    ElMessage.success('导出成功，请查看下载文件')
  } catch (e) {
    ElMessage.error(e.message || '导出失败')
  } finally {
    exporting.value = false
  }
}

/** 未通过审核的内容跳到审核页处理 */
function goAudit(row) {
  router.push({ path: `/audit/${type.value}`, query: { record: row.id, view: 'pending' } })
}
/** 查看单条内容详情（AdminRecordCard） */
function goDetail(row) {
  router.push({ name: 'ContentManage', query: { type: type.value, record: row.id } })
}
const isOff = (row) => {
  if (type.value === 'activity') return row.status === 3
  if (type.value === 'idle') return row.status === 3
  if (type.value === 'partner' || type.value === 'qa') return row.status === 9
  return row.status === 2
}
const canManage = (row) => type.value === 'qa' || row.auditStatus === 1
const titleOf = (row) => {
  if (type.value === 'partner') return `${row.subject || ''}${row.goal ? ' · ' + row.goal : ''}`
  return row.title || row.content || ''
}
const statusText = (row) => {
  if (type.value === 'activity') return row.displayStatusText ?? ['报名中', '已满员', '已结束', '已下架'][row.status] ?? ''
  if (type.value === 'idle') return ['在架', '已预约', '已完成', '已下架'][row.status] ?? ''
  if (type.value === 'partner') return ['匹配中', '已找到', '', '', '', '', '', '', '', '已下架'][row.status] ?? ''
  if (type.value === 'qa') return QA_STATUS[row.status] ?? ''
  return ['进行中', '已完成', '已下架'][row.status] ?? ''
}

function resetType() {
  keyword.value = ''
  query.value = ''
  list.value = []
  total.value = 0
  pageNum.value = 1
}

async function load() {
  const version = ++requestVersion
  loading.value = true
  loadError.value = ''
  try {
    const res = await auditAll({ type: type.value, keyword: query.value || undefined, record: record.value, pageNum: pageNum.value, pageSize: 10 })
    if (version !== requestVersion) return
    list.value = res.list
    total.value = res.total
  } catch (error) {
    if (version === requestVersion) {
      list.value = []
      total.value = 0
      loadError.value = error.message || '无法读取内容记录。'
    }
  } finally {
    if (version === requestVersion) loading.value = false
  }
}

async function doOff(row) {
  await contentOff(type.value, row.id)
  ElMessage.success('已下架')
  load()
}

async function doOn(row) {
  await contentOn(type.value, row.id)
  ElMessage.success('已恢复上架')
  load()
}

async function openReport(row) {
  report.value = null
  reportVisible.value = true
  try {
    report.value = await signinReport(row.id)
  } catch (e) {
    ElMessage.error(e.message || '加载报表失败')
  }
}

watch([() => route.query.type, record], ([value]) => {
  type.value = readType(value)
  resetType()
})
watch(list, (items, _, cleanup) => {
  if (type.value === 'activity') cleanup(scheduleTransition(items, load))
})
watch([type, pageNum, record], load, { immediate: true })
</script>

<style scoped>
.content-manage { min-width: 0; }
.content-filter-toolbar > a { color: var(--brand-strong); display: inline-flex; align-items: center; min-height: var(--control-hit-size, 44px); }
.content-table { min-width: 0; max-width: 100%; }
.content-table :deep(.content-title-cell .cell), .content-table :deep(.content-author-cell .cell) { white-space: normal; overflow-wrap: anywhere; }
.content-table :deep(.content-title-cell .cell) { color: var(--ink); font-weight: 550; }
.author-no { display: block; color: var(--ink-3); font-size: var(--fs-xs); overflow-wrap: anywhere; }
.content-table :deep(.content-operation-cell .cell) { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 10px; }
.content-table :deep(.content-operation-cell .el-button) { margin: 0; min-height: 36px; font-size: var(--fs-sm); }
.report-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
.report-actions .el-button { min-height: var(--control-hit-size, 44px); margin: 0; }
.report-summary { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-bottom: 14px; }
.sum-item {
  min-width: 0; text-align: center; padding: 14px; border: 1px solid var(--line); border-radius: var(--r-sm);
  background: var(--surface-2); overflow-wrap: anywhere;
}
.sum-item b { display: block; font-size: clamp(20px, 4vw, 27px); color: var(--brand-strong); line-height: 1.25; font-variant-numeric: tabular-nums; }
.sum-item span { display: block; margin-top: 5px; font-size: var(--fs-xs); color: var(--ink-3); }
.signin-members-table { max-width: 100%; border: 1px solid var(--line); border-radius: var(--r-sm); }
@media (max-width: 760px) {
  .content-filter-toolbar .el-select { width: 100% !important; }
  .content-table :deep(.content-operation-cell .el-button) { min-height: var(--control-hit-size, 44px); }
}
@media (max-width: 540px) {
  .report-summary { gap: 8px; }
  .sum-item { padding: 8px 6px; }
  .report-actions .el-button { flex: 1 1 130px; }
}
</style>
