<template>
  <!-- 评论列表 + 发表评论（动态广场用；第8项修复：组件内自行分页，不再一次性拉 50 条） -->
  <div class="comment-list">
    <div class="input-row">
      <el-input v-model="content" placeholder="说点什么吧…" aria-label="评论内容" maxlength="500" @keyup.enter="submit">
        <template #append>
          <el-button :loading="submitting" @click="submit">发表</el-button>
        </template>
      </el-input>
    </div>
    <div v-loading="loading" class="comment-body">
      <div v-for="c in comments" :key="c.id" class="comment-item">
        <button type="button" class="comment-avatar" :aria-label="'查看' + (c.nickname || '同学') + '的主页'" @click="goUser(c.userId)">
          <el-avatar :size="32" :src="campusAvatar(c.avatar, c.nickname)">{{ c.nickname?.charAt(0) }}</el-avatar>
        </button>
        <div class="c-body">
          <div class="c-head">
            <button type="button" class="c-nick" @click="goUser(c.userId)">{{ c.nickname || '校园同学' }}</button>
            <span class="c-time">{{ fromNow(c.createTime) }}</span>
          </div>
          <div class="c-content">{{ c.content }}</div>
        </div>
      </div>
      <p v-if="!loading && comments.length === 0" class="empty-comments">还没有评论</p>
    </div>
    <div v-if="total > pageSize" class="pager">
      <el-pagination
        layout="prev, pager, next"
        :total="total"
        :page-size="pageSize"
        :pager-count="5"
        :current-page="pageNum"
        background
        small
        @current-change="onPageChange"
        hide-on-single-page
      />
    </div>
  </div>
</template>

<script setup>
import { campusAvatar } from '../utils/campusAvatar.mjs'
import { ref, watch } from 'vue'
import { commentPost, listComments } from '../api/post'
import { useUserStore } from '../store/user'
import { fromNow } from '../utils/date'
import { useRouter } from 'vue-router'

const props = defineProps({
  postId: { type: Number, required: true }
})
const emit = defineEmits(['count-changed'])

const userStore = useUserStore()
const router = useRouter()
const content = ref('')
const submitting = ref(false)
const loading = ref(false)
const comments = ref([])
const total = ref(0)
const pageNum = ref(1)
const pageSize = 10

watch(() => props.postId, () => load(1), { immediate: true })

function goUser(id) {
  if (!id) return
  if (Number(id) === Number(userStore.userInfo?.id)) router.push('/profile')
  else router.push(`/user/${id}`)
}

async function load(page) {
  if (!props.postId) return
  loading.value = true
  try {
    const res = await listComments(props.postId, { pageNum: page, pageSize })
    comments.value = res?.list || []
    total.value = res?.total || 0
    pageNum.value = page
    emit('count-changed', total.value)
  } catch (e) {
    comments.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function onPageChange(page) {
  load(page)
}

/** 外部（如切换展开的动态）可强制刷新第一页 */
function reload() {
  load(1)
}

defineExpose({ reload })

async function submit() {
  if (!userStore.isLoggedIn) {
    router.push('/login')
    return
  }
  if (!content.value.trim()) {
    ElMessage.warning('请输入评论内容')
    return
  }
  submitting.value = true
  try {
    await commentPost(props.postId, content.value.trim())
    content.value = ''
    ElMessage.success('评论成功')
    await load(1)
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.input-row { margin-bottom: 12px; }
.input-row :deep(.el-input__wrapper) { border-radius: 24px 0 0 24px; padding-inline-start: 15px; box-shadow: none; background: var(--surface-2); }
.input-row :deep(.el-input__wrapper.is-focus) { box-shadow: inset 0 0 0 1px var(--brand); }
.input-row :deep(.el-input-group__append) { border-radius: 0 24px 24px 0; box-shadow: none; color: var(--brand); background: var(--brand-soft); }
.comment-body { min-height: 40px; }
.comment-avatar, .c-nick { border: none; padding: 0; background: none; cursor: pointer; line-height: 1; }
.comment-avatar { border-radius: 50%; }
.comment-item { display: flex; align-items: start; gap: 10px; padding: 10px 0; }
.comment-item + .comment-item { border-top: 1px solid var(--line); }
.c-body { min-width: 0; flex: 1; }
.c-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; }
.c-nick { color: var(--brand); font-size: var(--fs-sm); font-weight: 650; text-align: left; overflow-wrap: anywhere; }
.c-time, .empty-comments { color: var(--ink-3); font-size: var(--fs-xs); }
.empty-comments { padding-top: 8px; text-align: center; }
.c-content { font-size: var(--fs-sm); color: var(--ink); margin-top: 4px; white-space: pre-wrap; overflow-wrap: anywhere; }
.pager { display: flex; justify-content: center; margin-top: 12px; }
.pager :deep(.el-pagination) { justify-content: center; flex-wrap: wrap; }
.pager :deep(.el-pagination.is-background :is(.btn-prev, .btn-next, .el-pager li)) { margin-inline: 2px; min-height: 32px; }
</style>
