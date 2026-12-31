<template>
  <div class="square">
    <header class="square-feature">
      <h1 class="campus-heading">动态广场</h1>
      <div class="layout-switch" role="group" aria-label="动态排版">
        <button type="button" aria-label="双栏浏览" title="双栏浏览" :aria-pressed="!listMode" @click="listMode = false"><el-icon><Grid /></el-icon></button>
        <button type="button" aria-label="单栏阅读" title="单栏阅读" :aria-pressed="listMode" @click="listMode = true"><el-icon><Operation /></el-icon></button>
      </div>
      <RouterLink class="play-link" to="/draw-guess"><el-icon><EditPen /></el-icon>你画我猜</RouterLink>
    </header>

    <div class="square-rail">
      <form class="post-search" role="search" aria-label="搜索校园动态" @submit.prevent="search">
        <el-input v-model="keyword" aria-label="搜索校园动态" placeholder="搜索校园动态" clearable @clear="search">
          <template #prefix><el-icon><Search /></el-icon></template>
          <template #append><el-button native-type="submit">搜索</el-button></template>
        </el-input>
      </form>

      <aside v-if="hotTopics.length || hotPosts.length" class="square-discover" aria-label="校园发现">
        <button type="button" class="discover-toggle" aria-controls="discover-panels"
          :aria-expanded="discoverOpen" @click="discoverOpen = !discoverOpen">
          热门话题与动态 <el-icon><ArrowDown /></el-icon>
        </button>
        <div id="discover-panels" class="discover-panels" :class="{ 'is-expanded': discoverOpen }">
          <section v-if="hotTopics.length" class="discover-panel">
            <h2>热门话题</h2>
            <button v-for="t in hotTopics" :key="t.tag" type="button" class="discover-row topic-row" @click="searchTopic(t.tag)">
              <strong><span class="hash">#</span>{{ t.tag }}</strong>
              <span>{{ t.count }} 条讨论</span>
            </button>
          </section>
          <section v-if="hotPosts.length" class="discover-panel">
            <h2>热门动态</h2>
            <button v-for="(p, rank) in hotPosts" :key="p.id" type="button" class="discover-row hot-row" @click="openPost(p)">
              <span class="rank">{{ rank + 1 }}</span>
              <strong>{{ p.nickname || '校园同学' }}</strong>
              <span class="hot-text">{{ p.content }}</span>
              <span>{{ p.likeCount }} 赞 · {{ p.commentCount }} 评论</span>
            </button>
          </section>
        </div>
      </aside>
    </div>

    <section class="timeline" aria-label="动态时间线">
      <div class="compose-row">
        <el-avatar class="timeline-avatar" :src="campusAvatar(userStore.userInfo?.avatar, userStore.userInfo?.nickname)">
          {{ userStore.userInfo?.nickname?.charAt(0) || '梧' }}
        </el-avatar>
        <button v-if="!composerOpen" type="button" class="compose-trigger" aria-controls="post-composer"
          aria-expanded="false" @click="toggleComposer">
          <span>分享校园生活…</span>
          <span class="publish-label"><el-icon><Plus /></el-icon>发布动态</span>
        </button>
        <div id="post-composer" v-show="composerOpen" class="compose-editor">
          <header class="editor-title">
            <strong>发布动态</strong>
            <button type="button" class="square-button" aria-controls="post-composer" aria-expanded="true" @click="toggleComposer">收起发布框</button>
          </header>
          <el-input ref="composerInput" v-model="newPost" type="textarea" :autosize="{ minRows: 3, maxRows: 8 }"
            aria-label="动态正文" placeholder="分享校园生活…" maxlength="2000" show-word-limit />
          <AiAssistPanel type="post" type-name="动态" @fill="applyAssist" />
          <div class="publish-ops">
            <UploadImg reference @uploading="imageUploading = $event" v-model="newImages" :max="9" />
            <el-button class="publish-button" type="primary" :disabled="imageUploading" :loading="publishing" @click="publish">发布动态</el-button>
          </div>
        </div>
      </div>

      <div v-if="targetPost" class="share-banner">
        <span>正在查看分享的动态</span>
        <button type="button" class="square-button" @click="closeShare">返回动态列表</button>
      </div>
      <el-alert v-else-if="targetError" type="error" :closable="false" show-icon class="share-error">
        <template #title>{{ targetError }}</template>
        <button type="button" class="square-button" @click="closeShare">返回动态列表</button>
      </el-alert>
      <div v-if="loadError" class="load-error" role="alert">
        <span>{{ loadError }}</span><button type="button" class="square-button" @click="load">重新加载</button>
      </div>

      <div v-loading="loading" class="timeline-posts" :class="{ 'list-mode': listMode }">
        <article v-for="p in displayed" :id="'square-post-' + p.id" :key="p.id" :data-post-id="p.id" class="post-card"
          :class="{ 'post-shared': targetPost?.id === p.id, 'text-only': !postImages(p).length }">
          <button type="button" class="author-avatar" :aria-label="'查看' + (p.nickname || '同学') + '的主页'" @click="goUser(p.userId)">
            <el-avatar class="timeline-avatar" :src="campusAvatar(p.avatar, p.nickname)">{{ p.nickname?.charAt(0) || '梧' }}</el-avatar>
          </button>
          <header class="post-head">
              <div class="post-byline">
                <button type="button" class="nick" @click="goUser(p.userId)">{{ p.nickname || '校园同学' }}</button>
                <time class="time" :datetime="p.createTime">{{ fromNow(p.createTime) }}</time>
              </div>
              <el-dropdown trigger="click" @command="command => command === 'message' ? contactAuthor(p) : openReport(p)">
                <button type="button" class="post-more" aria-label="动态更多操作"><el-icon><MoreFilled /></el-icon></button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item v-if="Number(p.userId) !== Number(userStore.userInfo?.id)" command="message">私信</el-dropdown-item>
                    <el-dropdown-item command="report">举报</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </header>
          <div class="post-main">
            <div v-if="postImages(p).length" class="post-images" :class="{ 'post-images--single': postImages(p).length === 1 }">
              <el-image v-for="(img, index) in postImages(p)" :key="index" :src="img" fit="cover" class="post-img content-photo" lazy
                :alt="'动态图片 ' + (index + 1)" :preview-src-list="postImages(p)" :initial-index="index" preview-teleported
                loading="lazy" @error="onImgError" />
            </div>

            <p v-if="p.content" class="post-content">{{ p.content }}</p>
            <div class="post-ops" aria-label="动态互动">
              <button type="button" class="op" :aria-expanded="expandedPostId === p.id"
                :aria-label="expandedPostId === p.id ? '收起评论' : '查看评论'" @click="toggleComments(p)">
                <el-icon><ChatRound /></el-icon><span>{{ p.commentCount || 0 }}</span>
              </button>
              <button type="button" class="op like-op" :aria-pressed="!!p.liked"
                :aria-label="p.liked ? '取消点赞' : '点赞'" @click="toggleLike(p)">
                <svg viewBox="0 0 24 24" :fill="p.liked ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
                  <path d="M12 20.5S3 15.4 3 9.6a4.6 4.6 0 0 1 9-1.2 4.6 4.6 0 0 1 9 1.2c0 5.8-9 10.9-9 10.9Z" />
                </svg><span>{{ p.likeCount || 0 }}</span>
              </button>
              <button type="button" class="op" :aria-pressed="!!p.favorited"
                :aria-label="p.favorited ? '取消收藏' : '收藏'" @click="toggleFavorite(p)">
                <el-icon><StarFilled v-if="p.favorited" /><Star v-else /></el-icon>
              </button>
              <button type="button" class="op" aria-label="分享" @click="sharePost(p)"><el-icon><Share /></el-icon></button>
            </div>
            <div v-if="expandedPostId === p.id" class="comment-area">
              <CommentList :post-id="p.id" @count-changed="(t) => (p.commentCount = t)" />
            </div>
          </div>
        </article>
        <EmptyBox class="empty-posts" v-if="!loadError && !loading && !displayed.length" :description="keyword ? '没有找到相关动态' : '还没有动态，来发第一条吧'" />
      </div>
      <el-pagination v-if="total > 10" v-model:current-page="pageNum" :total="total" :page-size="10" :pager-count="5"
        class="timeline-pagination" layout="prev, pager, next" @current-change="load" />
    </section>

    <el-dialog v-model="reportVisible" title="举报该动态" class="square-report-dialog" width="min(440px, calc(100vw - 32px))">
      <el-select v-model="reportReasonType" style="width: 100%; margin-bottom: 10px">
        <el-option label="违规内容" value="违规" />
        <el-option label="辱骂引战" value="辱骂" />
        <el-option label="广告骚扰" value="广告" />
        <el-option label="其他" value="其他" />
      </el-select>
      <el-input v-model="reportReason" type="textarea" :rows="3" maxlength="500" aria-label="举报理由" />
      <template #footer>
        <el-button @click="reportVisible = false">取消</el-button>
        <el-button type="primary" @click="doReport">提交举报</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { publicationMessage } from '../../utils/publication.mjs'
import { campusAvatar } from '../../utils/campusAvatar.mjs'
import { useListState } from '../../utils/list-state'
import { computed, nextTick, ref, watch } from 'vue'
import { ArrowDown, ChatRound, EditPen, Grid, Operation, Plus, MoreFilled, Search, Share, Star, StarFilled } from '@element-plus/icons-vue'
import { useRoute, useRouter } from 'vue-router'
import UploadImg from '../../components/UploadImg.vue'
import AiAssistPanel from '../../components/AiAssistPanel.vue'
import CommentList from '../../components/CommentList.vue'
import EmptyBox from '../../components/EmptyBox.vue'
import { listPost, postDetail, publishPost, likePost, unlikePost } from '../../api/post'
import { submitReport } from '../../api/report'
import { favorite, unfavorite } from '../../api/favorite'
import { useUserStore } from '../../store/user'
import { fromNow } from '../../utils/date'
import { startChat } from '../../utils/startChat'
import { onImageError } from '../../utils/content-assets.mjs'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const keyword = ref('')
const list = ref([])
const pageNum = ref(1)
const total = ref(0)
const loading = ref(false)
const loadError = ref('')
const restoredListState = useListState('social', { pageNum, keyword })
const listMode = ref(false)
const composerOpen = ref(false)
const composerInput = ref(null)
const discoverOpen = ref(false)
const newPost = ref('')
const newImages = ref([])
const imageUploading = ref(false)
const publishing = ref(false)
const expandedPostId = ref(null)
const targetPost = ref(null)
const targetError = ref('')
const displayed = computed(() => targetPost.value
  ? [targetPost.value, ...list.value.filter(p => String(p.id) !== String(targetPost.value.id))]
  : list.value)
const reportVisible = ref(false)
const reportReasonType = ref('违规')
const reportReason = ref('')
const reportTarget = ref(null)


function onImgError(event) {
  onImageError(event, 'square')
}
function postImages(post) {
  // 纯文字动态不强行补校园照片；有图才展示，加载失败时由 onImgError 换兜底图
  return post?.imageList?.length ? post.imageList : []
}

/** 热门话题：从动态内容提取 #标签 并按出现次数聚合 */
const hotTopics = computed(() => {
  const counter = new Map()
  for (const p of list.value) {
    const tags = String(p.content || '').match(/#([\u4e00-\u9fa5A-Za-z0-9]+)/g) || []
    for (const raw of tags) {
      const tag = raw.slice(1)
      counter.set(tag, (counter.get(tag) || 0) + 1)
    }
  }
  return [...counter.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
})

/** 热门动态：按互动量（赞+评论）排序 Top3 */
const hotPosts = computed(() =>
  [...list.value]
    .sort((a, b) => (b.likeCount || 0) + (b.commentCount || 0) - (a.likeCount || 0) - (a.commentCount || 0))
    .slice(0, 3)
)

function searchTopic(tag) {
  keyword.value = tag
  search()
}

function toggleComments(post) {
  expandedPostId.value = expandedPostId.value === post.id ? null : post.id
}

async function openPost(p) {
  expandedPostId.value = p.id
  await nextTick()
  document.getElementById('square-post-' + p.id)?.scrollIntoView({ block: 'start' })
}
async function sharePost(p) {
  const url = `${location.origin}/social?post=${encodeURIComponent(p.id)}`
  try {
    await navigator.clipboard.writeText(url)
    ElMessage.success('链接已复制，快去分享吧')
  } catch {
    ElMessage.info(`动态链接：${url}`)
  }
}

function search() {
  pageNum.value = 1
  load()
}

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const res = await listPost({ keyword: keyword.value || undefined, pageNum: pageNum.value, pageSize: 10 })
    list.value = res.list
    total.value = res.total
  } catch (error) {
    loadError.value = error.message || '内容加载失败，请重试'
  } finally {
    loading.value = false
  }
}

async function toggleComposer() {
  if (!userStore.isLoggedIn) {
    router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  composerOpen.value = !composerOpen.value
  if (composerOpen.value) {
    await nextTick()
    composerInput.value?.focus()
  }
}

function applyAssist(data) {
  if (data.content) newPost.value = data.content
}

async function publish() {
  if (!newPost.value.trim()) {
    ElMessage.warning('请输入内容')
    return
  }
  publishing.value = true
  try {
    const published = await publishPost({ content: newPost.value, images: newImages.value })
    ElMessage.success(publicationMessage(published))
    newPost.value = ''
    newImages.value = []
    composerOpen.value = false
    if (published?.auditStatus === 1) {
      pageNum.value = 1
      await load()
    }
  } finally {
    publishing.value = false
  }
}

async function toggleFavorite(p) {
  if (!userStore.isLoggedIn) {
    router.push('/login')
    return
  }
  try {
    if (p.favorited) {
      await unfavorite('post', p.id)
      p.favorited = false
      ElMessage.success('已取消收藏')
    } else {
      await favorite('post', p.id)
      p.favorited = true
      ElMessage.success('收藏成功')
    }
  } catch (e) {
    ElMessage.error(e.message || '操作失败')
  }
}

async function toggleLike(p) {
  if (!userStore.isLoggedIn) {
    router.push('/login')
    return
  }
  if (p.liked) {
    await unlikePost(p.id)
    p.liked = false
    p.likeCount--
  } else {
    await likePost(p.id)
    p.liked = true
    p.likeCount++
  }
}

function goUser(id) {
  if (!id) return
  if (Number(id) === Number(userStore.userInfo?.id)) router.push('/profile')
  else router.push(`/user/${id}`)
}

async function contactAuthor(p) {
  const title = String(p.content || '').slice(0, 60) || '校园动态'
  await startChat(router, userStore, p.userId, { type: 'post', id: p.id, title })
}

function openReport(p) {
  if (!userStore.isLoggedIn) {
    router.push('/login')
    return
  }
  reportTarget.value = p
  reportVisible.value = true
}

async function doReport() {
  await submitReport({ targetType: 'post', targetId: reportTarget.value.id, reasonType: reportReasonType.value, reason: reportReason.value })
  ElMessage.success('举报已提交')
  reportVisible.value = false
}

watch(() => route.query.post, loadShareTarget, { immediate: true })
watch(() => route.query.compose, async compose => {
  if (compose !== '1' || !userStore.isLoggedIn) return
  if (!composerOpen.value) await toggleComposer()
  else composerInput.value?.focus()
  await router.replace({ query: { ...route.query, compose: undefined } })
}, { immediate: true })

let initialSearchWatch = true
watch(
  () => route.query.q,
  (q) => {
    if (!initialSearchWatch || !restoredListState) {
      keyword.value = String(q || '')
      pageNum.value = 1
    }
    initialSearchWatch = false
    load()
  },
  { immediate: true }
)

async function loadShareTarget() {
  const id = Number(route.query.post)
  if (!id) {
    targetPost.value = null
    targetError.value = ''
    return
  }
  try {
    const post = await postDetail(id)
    if (id !== Number(route.query.post)) return
    targetPost.value = post
    targetError.value = ''
  } catch (e) {
    if (id !== Number(route.query.post)) return
    targetPost.value = null
    targetError.value = e?.message || '动态不存在或未通过审核'
  }
}

function closeShare() {
  targetPost.value = null
  targetError.value = ''
  // 保留搜索词 q，仅移除 post 参数，不重载列表（返回列表状态与普通入口一致）
  router.replace({ query: route.query.q ? { q: route.query.q } : {} })
}
</script>

<style scoped>
.square {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(278px, 28%, 355px);
  grid-template-areas: 'feature rail' 'timeline rail';
  gap: 20px 26px;
  align-items: start;
  min-width: 0;
}
.square-feature, .editor-title { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
.square-feature { grid-area: feature; min-height: 44px; }
.play-link, .layout-switch, .layout-switch button, .publish-label { display: inline-flex; align-items: center; }
.play-link { gap: 7px; padding: 8px 15px; font-size: var(--fs-sm); background: var(--gold-soft); color: var(--gold-strong); font-weight: 600; border-radius: var(--r-pill); }
.play-link svg { font-size: 17px; }
.play-link:hover { background: var(--gold-line); }
.layout-switch { margin-left: auto; gap: 3px; }
.layout-switch button { width: 38px; height: 38px; justify-content: center; font-size: 19px; border: 0; background: transparent; color: var(--ink-3); border-radius: 50%; cursor: pointer; }
.layout-switch button:hover, .layout-switch [aria-pressed="true"] { background: var(--brand-soft); color: var(--brand); }
.timeline { grid-area: timeline; min-width: 0; }
.timeline-posts { display: grid; gap: 18px; grid-template-columns: repeat(2, minmax(0, 1fr)); min-width: 0; }
.timeline-posts.list-mode { grid-template-columns: minmax(0, 1fr); }
.timeline-posts:has(.comment-area) { align-items: start; }
.empty-posts, .post-shared { grid-column: 1 / -1; }
.square-rail { grid-area: rail; min-width: 0; display: grid; gap: 20px; }
.post-search { min-width: 0; }
.post-search :deep(.el-input) { --el-input-height: var(--ui-touch); }
.post-search :deep(.el-input__wrapper) { padding-left: 16px; min-height: var(--ui-touch); border-radius: 24px 0 0 24px; background: var(--surface); }
.post-search :deep(.el-input-group__append) { padding: 0; border-radius: 0 24px 24px 0; background: var(--brand-soft); box-shadow: none; }
.post-search :deep(.el-input-group__append .el-button) { margin: 0; min-height: var(--ui-touch); color: var(--brand); font-weight: 600; padding: 0 18px; }
.square-discover { min-width: 0; }
.discover-toggle { display: none; }
.discover-panels { display: grid; gap: 18px; }
.discover-panel { min-width: 0; padding: 19px 22px 10px; border: 1px solid var(--line); border-radius: var(--r-lg); background: var(--surface); }
.discover-panel h2 { margin-bottom: 7px; font-size: 19px; }
.discover-row {
  display: grid; width: 100%; min-height: var(--ui-touch); gap: 4px;
  border: 0; padding: 13px 0; background: transparent; text-align: start;
  color: var(--ink-3); font: inherit; font-size: var(--fs-xs); cursor: pointer; overflow-wrap: anywhere;
}
.discover-row + .discover-row { border-top: 1px solid var(--line); }
.discover-row strong { color: var(--ink); font-size: var(--fs-sm); }
.topic-row { grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 8px; }
.hash { margin-right: 8px; color: var(--brand); font: bold 16px var(--font-mono); }
.hot-row { grid-template-columns: 22px 1fr; gap: 4px 10px; }
.rank { grid-row: 1/4; width: 22px; height: 22px; border-radius: 7px; background: var(--brand-soft); color: var(--brand); display: grid; place-items: center; font: 700 14px var(--font-display); }
.hot-row:first-of-type .rank { color: var(--gold-strong); background: var(--gold-soft); }
.hot-text { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; color: var(--ink-2); font-size: var(--fs-sm); }
.discover-row:hover :is(.hot-text,strong) { color: var(--brand); }

.compose-row, .post-card {
  display: grid; grid-template-columns: var(--ui-touch) minmax(0, 1fr); align-items: start; gap: 12px;
  padding: 17px; min-width: 0; border: 1px solid var(--line);
  border-radius: var(--r-lg); background: var(--surface);
}
.compose-row { margin-bottom: 20px; background: var(--surface); }
.timeline-avatar { --el-avatar-size: var(--ui-touch); color: var(--brand); background: var(--brand-soft); font-weight: 650; }
.compose-trigger {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  width: 100%; min-height: var(--ui-touch); padding: 0 0 0 17px; border: none; border-radius: var(--r-pill);
  color: var(--ink-3); background: var(--surface-2); text-align: start; font: inherit; cursor: pointer;
}
.compose-trigger:hover { box-shadow: inset 0 0 0 1px var(--brand-line); }
.publish-label {
  align-self: stretch; flex: none; padding: 0 18px; gap: 6px; border-radius: var(--r-pill);
  color: var(--brand-ink); background: var(--brand); font-size: var(--fs-sm); font-weight: 600;
}
.compose-editor { min-width: 0; display: grid; gap: 12px; }
.compose-editor :deep(.el-textarea__inner) { padding: 12px 12px 24px; font-size: var(--fs-body); line-height: 1.7; color: var(--ink); }
.compose-editor :deep(.ai-assist) { margin-bottom: 0; min-width: 0; border-radius: var(--r-md); background: var(--campus-leaf-soft); }
.compose-editor :deep(.ai-result) { background: var(--surface); overflow-wrap: anywhere; }
.compose-editor :deep(.ai-assist-head), .compose-editor :deep(.ai-extra), .compose-editor :deep(.ai-actions) { flex-wrap: wrap; }
.compose-editor :deep(.ai-assist .el-button) { min-height: var(--ui-touch); }
.publish-ops { display: flex; flex-wrap: wrap; align-items: start; justify-content: space-between; gap: 8px; }
.publish-ops > * { min-width: 0; max-width: 100%; }
.publish-button { border-radius: var(--r-sm); min-height: var(--ui-touch); margin-inline-start: auto; padding-inline: 16px; }

.post-card { scroll-margin-top: calc(var(--campus-header-height, 78px) + 12px); grid-template-rows: auto 1fr; }
.post-main { grid-column: 1/-1; display: flex; flex-direction: column; height: 100%; }
.post-card.text-only .post-content { background: var(--campus-warm); padding: 18px; border-radius: var(--r-md); }
.post-card.text-only:nth-child(even) .post-content { background: var(--brand-soft); }
.post-card.text-only .post-content:only-child { margin: 0; }
.author-avatar, .nick, .post-more, .op, .square-button {
  border: 0; padding: 0; background: transparent; color: inherit; font: inherit; cursor: pointer;
}
.author-avatar { border-radius: var(--r-pill); line-height: 0; min-width: var(--ui-touch); min-height: var(--ui-touch); }
.post-main, .post-byline { min-width: 0; }
.post-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.post-byline { display: flex; align-items: flex-start; flex-direction: column; gap: 1px; line-height: 1.45; }
.nick { max-width: 100%; color: var(--ink); font-size: var(--fs-body); font-weight: 700; text-align: start; overflow-wrap: anywhere; }
.nick:hover { text-decoration: underline; }
.time { color: var(--ink-3); font-size: var(--fs-xs); white-space: normal; }
.post-more { display: grid; place-items: center; min-width: var(--ui-touch); min-height: var(--ui-touch); border-radius: var(--r-sm); color: var(--ink-3); }
.post-more:hover { color: var(--brand-strong); background: var(--brand-soft); }
.post-content { margin: 12px 0; color: var(--ink); font-size: 15px; line-height: 1.8; white-space: pre-wrap; overflow-wrap: anywhere; }
.post-images {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px;
  width: 100%;
}
.post-images--single { grid-template-columns: minmax(0, 1fr); }
.post-images:has(.post-img:nth-child(5)) { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.post-img { cursor: zoom-in; aspect-ratio: 1; border-radius: var(--r-sm); }
.post-images--single .post-img { aspect-ratio: 1.58; border-radius: var(--r-md); }
:is(.list-mode,.post-shared) .post-images { max-width: 640px; }
:is(.list-mode,.post-shared) .post-images--single .post-img { max-height: 340px; }
.list-mode .post-content { order: -1; margin-top: 0; }
.list-mode .post-images { margin-bottom: 12px; }
.post-img :deep(.el-image__inner) { position: absolute; inset: 0; display: block; width: 100%; height: 100%; }
.post-ops {
  display: grid; grid-template-columns: repeat(4, minmax(44px, 1fr)); align-items: center; gap: 4px;
  margin: auto 0 -8px; padding-top: 5px; border-top: 1px solid var(--line);
}
.op {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  min-width: var(--ui-touch); min-height: var(--ui-touch);
  border-radius: var(--r-sm); color: var(--ink-3); font-size: var(--fs-xs);
  font-variant-numeric: tabular-nums;
}
.op > :is(svg, .el-icon) { flex: none; width: 19px; height: 19px; font-size: 19px; }
.op:hover, .op[aria-expanded='true'], .op[aria-pressed='true'] { color: var(--brand-strong); background: var(--brand-soft); }
.like-op:hover, .like-op[aria-pressed='true'] { color: var(--error); background: var(--error-soft); }
.comment-area { border-top: 1px solid var(--line); margin-top: 8px; padding: 14px 0 0; }
.comment-area :deep(.input-row) { margin-bottom: 10px; }
.comment-area :deep(.el-input__wrapper), .comment-area :deep(.el-input-group__append .el-button) { min-height: var(--ui-touch); }
.comment-area :deep(.comment-item) { border-color: var(--line); align-items: flex-start; overflow-wrap: anywhere; }
.comment-area :deep(.c-body) { min-width: 0; }
.comment-area :deep(.c-head) { flex-wrap: wrap; gap: 4px 8px; }
.comment-area :deep(.c-content) { line-height: 1.7; white-space: pre-wrap; }
.timeline-pagination { justify-content: center; flex-wrap: wrap; margin: 16px 0; }
.timeline-pagination :deep(.btn-prev), .timeline-pagination :deep(.btn-next), .timeline-pagination :deep(.el-pager li) { min-width: min(10vw, var(--ui-touch)); min-height: var(--ui-touch); }
.share-banner, .load-error {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px;
  padding: 10px 14px; margin-bottom: 12px; border: 1px solid var(--line); border-radius: var(--r-md);
  background: var(--brand-soft); color: var(--ink-2); font-size: var(--fs-sm);
}
.share-error { margin: 0 0 12px; border-radius: var(--r-md); }
.square-button { color: var(--brand-strong); font-size: var(--fs-sm); font-weight: 600; min-height: var(--ui-touch); }
.square :is(button, .post-img):focus-visible { outline: 2px solid var(--brand); outline-offset: 2px; }
:global(.square-report-dialog .el-dialog__footer .el-button) { min-height: var(--ui-touch); }

@media (width >= 850px) and (width < 1050px) {
  .timeline-posts { grid-template-columns: minmax(0, 1fr); }
}
@media (width >= 850px) {
  .square-rail { position: sticky; inset-block-start: calc(var(--campus-header-height, 78px) + 16px); max-height: calc(100dvh - var(--campus-header-height, 78px) - 32px); display: flex; flex-direction: column; }
  .post-search { flex: none; }
  .square-discover { min-height: 0; overflow-y: auto; scrollbar-width: thin; }
  .square-discover .discover-row:focus-visible { outline-offset: -2px; }
}
@media (width < 850px) {
  .square { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'feature' 'rail' 'timeline'; }
  .square { gap: 12px; }
  .square-rail { gap: 8px; }
  .discover-panel { border: none; padding: 6px; }
  .discover-panels { gap: 0; }
  .square-discover { border: 1px solid var(--line); border-radius: var(--r-md); background: var(--surface); box-shadow: var(--shadow-sm); }
  .discover-toggle {
    display: flex; justify-content: space-between; align-items: center; width: 100%; min-height: var(--ui-touch);
    padding: 8px 14px; border: 0; border-radius: var(--r-md); background: transparent;
    color: var(--ink-2); font: inherit; font-size: var(--fs-sm); font-weight: 600; cursor: pointer;
  }
  .discover-toggle[aria-expanded='true'] { color: var(--campus-leaf); }
  .discover-toggle[aria-expanded='true'] :deep(svg) { transform: rotate(180deg); }
  .discover-panels { display: none; }
  .discover-panels.is-expanded { display: grid; padding: 0 8px 8px; }
}
@media (max-width: 680px) {
  .layout-switch { display: none; }
  .timeline-posts { grid-template-columns: minmax(0, 1fr); gap: 15px; }
  .compose-row, .post-card { gap: 10px; padding: 12px; }
  .compose-row { margin-bottom: 14px; }
  .compose-trigger { padding-inline-start: 12px; font-size: var(--fs-sm); }
  .publish-label { padding-inline: 12px; gap: 4px; }
  .compose-editor { grid-column: 1 / -1; }
  .compose-row:has(.compose-trigger) .timeline-avatar { align-self: center; }
  .compose-row:not(:has(.compose-trigger)) .timeline-avatar { display: none; }
  .post-ops { gap: 2px; }
  .op { gap: 4px; }
  .post-images { gap: 6px; }
}
@media (max-width: 359px) {
  .compose-trigger { font-size: var(--fs-xs); padding-left: 8px; }
  .publish-label .el-icon { display: none; }
}
</style>
