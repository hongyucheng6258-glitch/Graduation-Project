<template>
  <StudyPage class="qa-list" to="/qa" back="互助问答" title="我的提问">
    <template #action><RouterLink class="btn primary" to="/qa/publish">＋ 我要提问</RouterLink></template>
    <QuestionRows :list="list" :loading="loading" mine />
    <EmptyBox v-if="!loading && !list.length" description="还没有提问，去问第一个吧" />
    <el-pagination
      v-model:current-page="pageNum"
      :total="total"
      :page-size="12"
      layout="prev, pager, next"
      @current-change="load"
    />
  </StudyPage>
</template>

<script setup>
import { ref } from 'vue'
import StudyPage from '../ai/StudyPage.vue'
import QuestionRows from './QuestionRows.vue'
import EmptyBox from '../../components/EmptyBox.vue'
import { myQuestion } from '../../api/qa'

const list = ref([])
const pageNum = ref(1)
const total = ref(0)
const loading = ref(false)

async function load() {
  loading.value = true
  try {
    const res = await myQuestion({ pageNum: pageNum.value, pageSize: 12 })
    list.value = res.list
    total.value = res.total
  } finally {
    loading.value = false
  }
}

load()
</script>
