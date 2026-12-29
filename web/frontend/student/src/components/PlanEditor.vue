<script setup>
import { ref, reactive } from 'vue'
import { createPlans } from '../api/agenda'
import { parseCourses } from '../utils/agenda.mjs'
import PlaceInput from './PlaceInput.vue'
const emit = defineEmits(['saved'])
const active = ref(false), busy = ref(false), file = ref(), rows = ref([]), error = ref('')
const form = reactive({})
function open(partner = null) {
  rows.value = []
  error.value = ''
  Object.assign(form, { kind:partner ? 'study':'course', title:partner?.subject || '', location:'', startTime:'', endTime:'',partnerId:partner?.id })
  active.value = true
}
defineExpose({ open })
async function read(event) {
  const csv = event.target.files[0]
  if (!csv) return
  event.target.value = ''
  error.value = ''
  rows.value = []
  try {
    if (csv.size > 256 * 1024) throw Error('课表文件不能超过 256 KB')
    rows.value = parseCourses(await csv.text())
  } catch (e) { error.value = e.message }
}
async function save() {
  if (busy.value) return
  if (!rows.value.length && (!form.title.trim() || !form.startTime || !form.endTime || form.endTime <= form.startTime)) {
    error.value = '请填写名称，结束时间应晚于开始时间'
    return
  }
  busy.value = true
  error.value = ''
  try {
    const n = await createPlans(rows.value.length ? rows.value : [form])
    ElMessage.success(form.partnerId ? '已发出邀请，可在校园日程查看进展' : '已添加 ' + n + ' 项日程')
    active.value = false
    emit('saved')
  } catch (e) { error.value = e.message || '未能保存，请重试' }
  finally { busy.value = false }
}
</script>
<template>
  <el-dialog v-model="active" :title="form.partnerId ? '约个自习' : '添加日程'" width="min(460px, 94vw)" append-to-body destroy-on-close>
    <form class="plan-editor" @submit.prevent="save">
      <template v-if="!rows.length">
        <el-radio-group v-if="!form.partnerId" v-model="form.kind">
          <el-radio-button value="course">课程</el-radio-button><el-radio-button value="exam">考试</el-radio-button>
          <el-radio-button value="personal">个人</el-radio-button>
        </el-radio-group>
        <label>{{ form.partnerId ? '共同目标' : '名称' }}<el-input v-model.trim="form.title" maxlength="80" required /></label>
        <label>地点<PlaceInput v-model="form.location" /></label>
        <label>开始时间（北京时间）<input v-model="form.startTime" type="datetime-local" required /></label>
        <label>结束时间<input v-model="form.endTime" type="datetime-local" required /></label>
        <small v-if="form.partnerId">请选择未来七天的时间。对方接受后，双方可在日程里打卡。</small>
        <details v-else>
          <summary>批量导入课表</summary>
          <p>选择 UTF-8 编码的 CSV 文件，每行填写名称、日期、开始、结束、地点和类型，用逗号分隔。每次最多 200 项，七天以后的安排可在课表管理中查看。</p>
          <p>高等数学,2027-03-10,08:00,09:40,明理园,课程</p>
          <input ref="file" type="file" accept=".csv,.tsv,.txt" @change="read" />
        </details>
      </template>
      <template v-else>
        <b>确认导入 {{ rows.length }} 项安排</b>
        <div class="import-list"><p v-for="(row,i) in rows" :key="i">{{ row.title }} · {{ row.startTime.replace('T',' ').slice(0,16) }} – {{ row.endTime.slice(11,16) }} {{ row.location }}</p></div>
        <button type="button" class="text-btn" @click="rows=[]">重新选择</button>
      </template>
      <p v-if="error" role="alert">{{ error }}</p>
      <el-button native-type="submit" type="primary" :loading="busy">{{ form.partnerId ? '发送邀请' : rows.length ? '确认导入' : '保存日程' }}</el-button>
    </form>
  </el-dialog>
</template>
<style scoped>
.plan-editor,label { display:grid; gap:7px; min-width:0; }
.plan-editor { gap:15px; font-size:14px; }
input[type=datetime-local] { padding:8px; border:1px solid var(--line-strong); border-radius:7px; color:var(--ink); background:var(--surface); min-width:0; }
summary { cursor:pointer; font-weight:600; color:var(--brand); }
p,small { line-height:1.6; color:var(--ink-2); overflow-wrap:anywhere; }
[role=alert] { color:var(--el-color-danger); }
.import-list { max-height:45vh; overflow:auto; }
</style>
