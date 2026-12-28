<template>
  <WtPageHeader title="系统配置" subtitle="保存后配置即时生效，请先核对修改。">
    <el-button @click="loadData">刷新</el-button>
    <el-button type="primary" :disabled="loading" :loading="saving" @click="saveAll">保存全部配置</el-button>
  </WtPageHeader>
  <div class="settings" v-loading="loading">
    <nav class="category-filter wt-card" aria-label="配置分组">
      <button v-for="(c,i) in [{ key:'', label:'全部分组' }, ...categories]" :key="c.key"
        :class="{ active:c.key === activeCategory }" @click="activeCategory = c.key">
        <CampusIcon :name="['layers','grid','settings','review','chat','upload','shield'][i]" :size="17" />{{ c.label }}
      </button>
    </nav>
    <div class="settings-main">
      <!-- 配置表单：按分组渲染 -->
      <el-card v-for="group in groupedConfigs" :key="group.category" class="config-card" shadow="never">
        <template #header>
          <div class="card-header">
            <h2 class="group-title">{{ group.label }}</h2>
            <el-tag size="small" type="info">{{ group.items.length }} 项</el-tag>
          </div>
        </template>
        <el-form class="config-form" label-position="top">
          <el-form-item
            v-for="item in group.items"
            :key="item.configKey"
            :label="item.description || item.configKey"
            :class="{ 'wide-field': ['bool', 'list', 'json'].includes(item.valueType) }"
          >
            <!-- bool 类型：开关 -->
            <el-switch
              v-if="item.valueType === 'bool'"
              v-model="formData[item.configKey]"
              active-value="true"
              inactive-value="false"
            />
            <!-- int/long 类型：数字输入 -->
            <el-input-number
              v-else-if="item.valueType === 'int' || item.valueType === 'long'"
              v-model="formData[item.configKey]"
              :controls-position="'right'"
            />
            <!-- double 类型：小数输入 -->
            <el-input-number
              v-else-if="item.valueType === 'double'"
              v-model="formData[item.configKey]"
              :precision="2"
              :step="0.1"
              :controls-position="'right'"
            />
            <!-- list 类型：文本域（逗号分隔） -->
            <el-input
              v-else-if="item.valueType === 'list'"
              v-model="formData[item.configKey]"
              type="textarea"
              :rows="2"
              placeholder="多个值用英文逗号分隔"
            />
            <!-- json 类型：文本域 -->
            <el-input
              v-else-if="item.valueType === 'json'"
              v-model="formData[item.configKey]"
              type="textarea"
              :rows="4"
              placeholder='JSON 格式，如 {"key":"value"}'
            />
            <!-- string 类型（默认）：单行输入 -->
            <el-input
              v-else
              v-model="formData[item.configKey]"
              :placeholder="`配置键：${item.configKey}`"
            />
            <div class="config-key-hint">键：{{ item.configKey }}</div>
          </el-form-item>
        </el-form>
      </el-card>

      <!-- 无数据提示 -->
      <el-empty v-if="!loading && filteredConfigs.length === 0" description="暂无配置项" />
    </div>
  </div>
</template>

<script setup>
import CampusIcon from '../../components/wt/CampusIcon.vue'
import { computed, onMounted, reactive, ref } from 'vue'
import WtPageHeader from '../../components/wt/WtPageHeader.vue'
import { getSystemConfig, updateSystemConfig } from '../../api/systemConfig'

const loading = ref(false)
const saving = ref(false)
const allConfigs = ref([])
const formData = reactive({})
const activeCategory = ref('')

// 分组定义（与后端 category 对应）
const categories = [
  { key: 'site', label: '站点信息' },
  { key: 'basic', label: '功能开关' },
  { key: 'audit', label: '内容审核' },
  { key: 'chat', label: '私信聊天' },
  { key: 'upload', label: '上传设置' },
  { key: 'security', label: '安全设置' }
]

const categoryLabel = (key) => {
  const found = categories.find((c) => c.key === key)
  return found ? found.label : key
}

// 当前筛选后的配置列表
const filteredConfigs = computed(() => {
  if (!activeCategory.value) return allConfigs.value
  return allConfigs.value.filter((c) => c.category === activeCategory.value)
})

// 按分组聚合（按 categories 定义的逻辑顺序排序，组内按 sort 排序）
const groupedConfigs = computed(() => {
  const map = new Map()
  for (const item of filteredConfigs.value) {
    if (!map.has(item.category)) {
      map.set(item.category, { category: item.category, label: categoryLabel(item.category), items: [] })
    }
    map.get(item.category).items.push(item)
  }
  // 组内按 sort 排序
  for (const group of map.values()) {
    group.items.sort((a, b) => (a.sort || 0) - (b.sort || 0))
  }
  // 按 categories 定义的顺序排序，未定义的分组排最后
  const orderMap = new Map(categories.map((c, i) => [c.key, i]))
  return Array.from(map.values()).sort((a, b) => {
    const ia = orderMap.has(a.category) ? orderMap.get(a.category) : 999
    const ib = orderMap.has(b.category) ? orderMap.get(b.category) : 999
    return ia - ib
  })
})

async function loadData() {
  loading.value = true
  try {
    const list = await getSystemConfig()
    allConfigs.value = list || []
    // 填充表单
    list.forEach((item) => {
      formData[item.configKey] = item.configValue ?? ''
    })
  } finally {
    loading.value = false
  }
}

async function saveAll() {
  // 只提交有变化的配置（简化：提交全部非空键）
  const payload = {}
  for (const item of allConfigs.value) {
    payload[item.configKey] = formData[item.configKey] ?? ''
  }
  saving.value = true
  try {
    await updateSystemConfig(payload)
    ElMessage.success('配置已保存并即时生效')
    await loadData()
  } finally {
    saving.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.settings { display:grid; grid-template-columns:205px minmax(0,1fr); gap:var(--gap); align-items:start; }
.category-filter { display:flex; flex-direction:column; padding:12px; gap:4px; position:sticky; top:calc(var(--bar-height) + 15px); }
.category-filter button { border:0; background:none; text-align:left; color:var(--ink-2); cursor:pointer; font-size:14px; padding:11px 14px; display:flex; align-items:center; gap:11px; border-radius:9px; flex:none; }
.category-filter button:hover,.category-filter .active { background:var(--brand-soft); color:var(--brand); font-weight:610; }
@media(max-width:920px) {
 .settings { grid-template-columns:minmax(0,1fr); }
 .category-filter { flex-direction:row; overflow:auto; padding:8px; position:static; }
}
.config-card { margin-bottom: var(--s-4); border-radius: var(--r-lg); min-width: 0; border-color: var(--line); }
.config-card :deep(.el-card__header) { background: var(--surface); border-bottom: 1px solid var(--line); padding: 14px 20px; }
.config-card :deep(.el-card__body) { padding: 18px; min-width: 0; }
.card-header { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.group-title { font-weight: 650; font-size: var(--fs-h3); color: var(--ink); }
.config-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; max-width: 1000px; }
.config-form :deep(.el-form-item) { min-width: 0; margin: 0; padding: 12px 4px 19px; border-bottom: 1px solid var(--line); }
.config-form :deep(.el-form-item__label) { color: var(--ink); font-weight: 600; font-size: var(--fs-sm); overflow-wrap: anywhere; line-height: 1.5; height: auto; }
.config-form :deep(.el-input-number) { width: 100%; }
.config-form :deep(.el-input__wrapper), .config-form :deep(.el-switch) { min-height: var(--control-hit-size); }
.config-form :deep(.el-textarea__inner) { line-height: 1.65; padding: 10px 12px; overflow: auto; }
.wide-field { grid-column: 1 / -1; }
.config-key-hint { width: 100%; margin-top: var(--s-1); font-size: var(--fs-xs); color: var(--ink-3); font-family: var(--font-mono); line-height: 1.5; overflow-wrap: anywhere; }
@media (max-width: 640px) {
  .config-form { grid-template-columns: minmax(0, 1fr); }
  .config-card :deep(.el-card__header) { padding: 12px; }
  .config-card :deep(.el-card__body) { padding: 10px; }
}
</style>
