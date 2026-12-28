<template>
  <WtPageHeader title="AI 调用日志" subtitle="查询调用记录、场景、Token 用量、耗时与结果。" />

  <div class="wt-card metrics">
    <div v-for="[title,value] in metrics" :key="title"><small>{{ title }}</small><b>{{ value }}</b></div>
  </div>
  <section class="wt-sheet">
    <div class="admin-list-toolbar ai-log-toolbar">
      <el-input-number v-model="userId" placeholder="用户 ID" aria-label="用户 ID"
                       :controls="false" style="width: 120px" />
      <el-select v-model="scene" placeholder="全部场景" aria-label="场景" clearable style="width: 150px" @change="search">
        <el-option label="答疑 chat" value="chat" />
        <el-option label="PDF问答 pdf" value="pdf" />
        <el-option label="代码纠错 code_fix" value="code_fix" />
        <el-option label="提纲 outline" value="outline" />
        <el-option label="习题 quiz" value="quiz" />
      </el-select>
      <el-select v-model="status" placeholder="全部结果" aria-label="结果" clearable style="width: 120px" @change="search">
        <el-option label="成功" :value="0" />
        <el-option label="失败" :value="1" />
      </el-select>
      <el-button type="primary" @click="search">查询</el-button>
      <el-button @click="reset">重置</el-button>
    </div>
    <RecordTable class="admin-list-table ai-log-table" :data="list" v-loading="loading" empty-text="暂无调用日志">
      <el-table-column prop="id" label="ID" width="70" />
      <el-table-column prop="userId" label="用户 ID" width="85" />
      <el-table-column prop="scene" label="场景" min-width="93" show-overflow-tooltip />
      <el-table-column prop="model" label="模型" min-width="117" show-overflow-tooltip />
      <el-table-column label="Token 用量" width="115">
        <template #default="{ row }">{{ row.promptTokens }} + {{ row.completionTokens }}</template>
      </el-table-column>
      <el-table-column label="耗时" width="80">
        <template #default="{ row }">{{ (row.costMs / 1000).toFixed(1) }}s</template>
      </el-table-column>
      <el-table-column label="结果" width="80">
        <template #default="{ row }">
          <el-tag :type="row.status === 0 ? 'success' : 'danger'" size="small">
            {{ row.status === 0 ? '成功' : '失败' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="时间" width="124">
        <template #default="{ row }">{{ formatTime(row.createTime) }}</template>
      </el-table-column>
      <el-table-column prop="errorMsg" label="错误信息" min-width="103" show-overflow-tooltip />
    </RecordTable>
    <el-pagination class="admin-list-pagination" v-model:current-page="pageNum" :total="total" :page-size="10"
                   layout="total, prev, pager, next" @current-change="load" />
  </section>

</template>

<script setup>
import RecordTable from '../../components/wt/RecordTable.vue'
import { computed, onMounted, ref } from 'vue'
import WtPageHeader from '../../components/wt/WtPageHeader.vue'
import { aiLogs } from '../../api/aiConfig'
import { formatTime } from '../../utils/date'

const userId = ref(undefined)
const scene = ref(undefined)
const status = ref(undefined)
const list = ref([])
const metrics = computed(() => {
  const rows = list.value
  const tokens = rows.reduce((n,r) => n + Number(r.promptTokens || 0) + Number(r.completionTokens || 0),0)
  const time = rows.reduce((n,r) => n + Number(r.costMs || 0),0)
  return [
    ['匹配记录',total.value.toLocaleString()], ['本页 Token 用量',tokens.toLocaleString()],
    ['本页平均耗时',rows.length ? (time/rows.length/1000).toFixed(2)+' 秒' : '—'],
    ['本页失败记录',rows.filter(r => r.status !== 0).length]
  ]
})
const pageNum = ref(1)
const total = ref(0)
const loading = ref(false)

function reset() {
  userId.value = undefined
  scene.value = undefined
  status.value = undefined
  search()
}

function search() {
  pageNum.value = 1
  load()
}

let revision = 0
async function load() {
  const current = ++revision
  loading.value = true
  try {
    const res = await aiLogs({
      userId: userId.value || undefined,
      scene: scene.value,
      status: status.value,
      pageNum: pageNum.value,
      pageSize: 10
    })
    if (current !== revision) return
    list.value = res.list
    total.value = res.total
  } finally {
    if (current === revision) loading.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.metrics { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); margin-bottom:var(--gap); padding:19px 0; }
.metrics > div { padding:0 22px; }
.metrics > div+div { border-left:1px solid var(--line); }
.metrics small { color:var(--ink-3); font-size:13px; }
.metrics b { display:block; font-size:25px; line-height:1.3; margin-top:6px; }
.metrics > div:first-child b { color:var(--brand); }
@media(max-width:700px) {
 .metrics { grid-template-columns:repeat(2,minmax(0,1fr)); row-gap:17px; }
 .metrics > div { padding-inline:14px; }
 .metrics b { font-size:22px; }
 .metrics small { font-size:12px; }
}

.ai-log-toolbar { padding: 12px; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-md); }
.ai-log-toolbar :deep(.el-input__wrapper), .ai-log-toolbar :deep(.el-select__wrapper), .ai-log-toolbar :deep(.el-button) { min-height: var(--control-hit-size); }
.ai-log-table { min-width: 0; }
.ai-log-table :deep(.el-table__cell) { font-variant-numeric: tabular-nums; }
.ai-log-table :deep(.cell) { font-size: var(--fs-sm); }
@media(max-width:640px) {
 .ai-log-toolbar { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; padding: 10px; }
 .ai-log-toolbar > * { width: 100% !important; min-width: 0; margin-left: 0; }
 .ai-log-table :deep(.el-table__cell) { padding-block: 12px; }
}
</style>
