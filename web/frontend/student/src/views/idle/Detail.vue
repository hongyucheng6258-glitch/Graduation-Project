<template>
  <div class="detail campus-detail" v-loading="loading">
    <nav class="detail-breadcrumb" aria-label="面包屑">
      <RouterLink to="/idle" class="detail-back" aria-label="返回闲置互换">闲置互换</RouterLink>
      <CampusIcon name="next" :size="14" />
      <span aria-current="page">闲置详情</span>
    </nav>
    <WtDetailState v-if="loadError" :title="state.title" :description="state.description" :retryable="state.retryable" to="/idle" link-text="返回闲置列表" @retry="load" />
    <div v-if="item" class="layout detail-sheet">
      <div class="gallery">
        <el-carousel v-if="detailImages.length" height="100%" class="gallery-carousel" :autoplay="false"
          :arrow="detailImages.length > 1 ? 'always' : 'never'" :indicator-position="detailImages.length > 1 ? '' : 'none'">
          <span v-if="isSchematic" class="gallery-label schematic-flag">示意图</span>
          <el-carousel-item v-for="(img, index) in detailImages" :key="img">
            <el-image :src="img" fit="cover" :alt="item.title" :preview-src-list="detailImages"
              :initial-index="index" preview-teleported @error="onImgError" />
            <span class="gallery-label">{{ detailImages.length > 1 ? `${index + 1} / ${detailImages.length}` : '查看原图' }}</span>
          </el-carousel-item>
        </el-carousel>
        <WtEventArt v-else :item="item" large aria-hidden="true" />
      </div>
      <article class="detail-main info">
        <button type="button" class="publisher" @click="goUser(item.userId)">
          <WtAvatar :size="42" :src="item.publisherAvatar" :name="item.publisherNickname" />
          <span class="host-identity">
            <b>{{ item.publisherNickname || '校园同学' }}</b>
            <small v-if="item.sellerAvgScore" class="score">历史评分 {{ item.sellerAvgScore.toFixed(1) }}</small>
            <small v-else>闲置发布者</small>
          </span>
          <span class="profile-link">查看主页</span>
        </button>
        <div>
          <div class="head-tags">
            <span class="tag" :class="`tag-${statusType}`">{{ statusText }}</span>
            <span v-if="item.category" class="tag tag-category">{{ item.category }}</span>
            <span class="views">{{ viewUnit(item.viewCount) }}</span>
          </div>
          <h1>{{ item.title }}</h1>
        </div>
        <dl class="facts expect">
          <div>
            <dt><CampusIcon name="swap" />期望换物</dt>
            <dd>{{ item.expectItem || '待商量' }}</dd>
          </div>
        </dl>
        <p class="desc">{{ item.description || '发布者暂未填写物品说明。' }}</p>
        <aside class="trade-panel" aria-label="联系发布者">
          <div class="actions">
            <template v-if="!item.isOwner">
              <el-button v-if="item.reviewAppointmentId && !item.reviewed" type="warning" size="large" @click="openReview">
                评价
              </el-button>
              <el-button v-else-if="item.reviewAppointmentId && item.reviewed" disabled>已评价</el-button>
              <RouterLink v-else-if="item.myAppointmentId" class="btn primary"
                :to="{ name: 'MyAppointments', query: { role: 'buyer', appointmentId: item.myAppointmentId } }">查看我的预约</RouterLink>
              <el-button v-else type="primary" size="large" :disabled="item.status !== 0" @click="appointVisible = true">
                {{ item.status === 0 ? '发起预约互换' : '该物品暂不可预约' }}
              </el-button>
              <el-button size="large" @click="contactPublisher"><CampusIcon name="chat" />私信卖家</el-button>
            </template>
            <template v-else>
              <el-button v-if="item.status === 0" type="danger" plain @click="offline">下架</el-button>
              <el-button v-if="item.reviewAppointmentId && !item.reviewed" type="warning" size="large" @click="openReview">
                评价
              </el-button>
              <el-button v-else-if="item.reviewAppointmentId && item.reviewed" disabled>已评价</el-button>
            </template>
          </div>
          <div class="detail-actions">
            <button type="button" class="text-btn" :class="{ favorited }" :aria-pressed="favorited" @click="toggleFavorite">
              <CampusIcon name="bookmark" :filled="favorited" />{{ favorited ? '已收藏' : '收藏' }}
            </button>
            <button type="button" class="text-btn" @click="reportVisible = true">举报</button>
          </div>
        </aside>
      </article>
    </div>

    <!-- 同分类推荐：复用列表卡片，补齐页尾动线 -->
    <section v-if="related.length" class="related" aria-labelledby="related-title">
      <div class="related-head">
        <h2 id="related-title" class="campus-heading">同类闲置</h2>
        <RouterLink class="text-btn" :to="{ path: '/idle', query: { category: item.category } }">查看全部<CampusIcon name="arrow" /></RouterLink>
      </div>
      <div class="grid photo-feed related-grid">
        <RouterLink v-for="r in related" :key="r.id" class="photo-feed__link" :to="`/idle/detail/${r.id}`">
          <ItemCard feed :cover="firstContentImage(r, 'idle', r.category)" :title="r.title"
                    module="idle" :category="r.category">
            <template #badge>
              <span class="badge-tag" :class="['tag-brand','tag-warning','tag-neutral','tag-error'][r.status] || 'tag-neutral'">{{ ['在架','已预约','已完成','已下架'][r.status] || '在架' }}</span>
            </template>
            <template #footer>
              <div class="card-footer">
                <span v-if="r.category">{{ r.category }}</span>
                <span class="expect">期望换：{{ r.expectItem || '待商量' }}</span>
              </div>
            </template>
          </ItemCard>
        </RouterLink>
      </div>
    </section>

    <!-- 预约弹窗 -->
    <el-dialog v-model="appointVisible" title="发起预约" width="min(440px, calc(100vw - 24px))" class="campus-detail-dialog">
      <el-input
        v-model="appointMsg"
        type="textarea"
        :rows="3"
        aria-label="预约互换留言" placeholder="给卖家留言（交换方式、时间地点等）"
        maxlength="255"
      />
      <template #footer>
        <el-button @click="appointVisible = false">取消</el-button>
        <el-button type="primary" :loading="appointing" @click="doAppoint">确认预约</el-button>
      </template>
    </el-dialog>

    <!-- 交易互评弹窗 -->
    <el-dialog v-model="reviewVisible" title="交易互评" width="min(420px, calc(100vw - 24px))" class="campus-detail-dialog">
      <div class="rate-row">
        <span>评分：</span>
        <el-rate v-model="reviewForm.score" />
      </div>
      <el-input
        v-model="reviewForm.content"
        type="textarea"
        :rows="3"
        placeholder="说说这次互换体验…"
        maxlength="255"
      />
      <template #footer>
        <el-button @click="reviewVisible = false">取消</el-button>
        <el-button type="primary" :loading="reviewing" @click="doReview">提交评价</el-button>
      </template>
    </el-dialog>

    <!-- 举报弹窗 -->
    <el-dialog v-model="reportVisible" title="举报该内容" width="min(440px, calc(100vw - 24px))" class="campus-detail-dialog">
      <el-form label-width="80px">
        <el-form-item label="举报类型">
          <el-select v-model="reportForm.reasonType">
            <el-option label="虚假/欺诈信息" value="欺诈" />
            <el-option label="违规内容" value="违规" />
            <el-option label="广告骚扰" value="广告" />
            <el-option label="其他" value="其他" />
          </el-select>
        </el-form-item>
        <el-form-item label="补充说明">
          <el-input v-model="reportForm.reason" type="textarea" :rows="3" maxlength="500" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="reportVisible = false">取消</el-button>
        <el-button type="primary" @click="doReport">提交举报</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import CampusIcon from '../../components/wt/CampusIcon.vue'
import WtAvatar from '../../components/wt/WtAvatar.vue'
import { computed, reactive, ref, watch } from 'vue'
import ItemCard from '../../components/ItemCard.vue'
import WtEventArt from '../../components/wt/WtEventArt.vue'
import WtDetailState from '../../components/wt/WtDetailState.vue'
import { detailState } from '../../utils/detailState.mjs'
import { viewUnit } from '../../constants/copy'
import { useRoute, useRouter } from 'vue-router'
import { idleDetail, listIdle, appoint, offlineIdle, reviewAppoint } from '../../api/idle'
import { submitReport } from '../../api/report'
import { favoriteStatus, favorite, unfavorite } from '../../api/favorite'
import { useUserStore } from '../../store/user'
import { startChat } from '../../utils/startChat'
import { firstContentImage } from '../../utils/content-assets.mjs'
import { onImageError, isFallbackSrc } from '../../utils/content-assets.mjs'
import { loadOwnerPictures } from '../../utils/ownerPictures'
import { normalizeImages } from '../../utils/image'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const itemId = computed(() => Number(route.params.id) || 0)
const item = ref(null)
const related = ref([])
const loading = ref(false)
const loadError = ref('')
const state = reactive({ missing: true, title: '', description: '', retryable: false })
const detailImages = computed(() => {
  if (!item.value) return []
  const images = normalizeImages(item.value)
  return images.length ? images : [firstContentImage(item.value, 'idle', item.value.category)].filter(Boolean)
})
const isSchematic = computed(() => detailImages.value.length === 1 && isFallbackSrc(detailImages.value[0], 'idle', item.value?.category))
function onImgError(event) {
  if (isSchematic.value) return
  onImageError(event, 'idle', item.value?.category)
}
const appointVisible = ref(false)
const appointMsg = ref('')
const appointing = ref(false)
const reportVisible = ref(false)
const reportForm = reactive({ reasonType: '违规', reason: '' })
const reviewVisible = ref(false)
const reviewing = ref(false)
const reviewForm = reactive({ score: 5, content: '' })
const favorited = ref(false)

const statusText = computed(() => ['在架', '已预约', '已完成', '已下架'][item.value?.status] ?? '')
const statusType = computed(() => ['success', 'warning', 'info', 'danger'][item.value?.status] ?? 'info')

async function load() {
  const id = itemId.value
  loading.value = true
  loadError.value = ''
  try {
    const result = await idleDetail(id, { silent: true })
    if (id !== itemId.value) return
    item.value = result
    if (item.value.isOwner) loadOwnerPictures(item.value)
    if (userStore.isLoggedIn) {
      const saved = await favoriteStatus('idle', id)
      if (id !== itemId.value) return
      favorited.value = saved
    }
    loadRelated()
  } catch (error) {
    if (id !== itemId.value) return
    item.value = null
    Object.assign(state, detailState(error, '物品不存在或已下架', '它可能已被删除、下架，或者链接不完整。'))
    loadError.value = state.description
  } finally {
    if (id === itemId.value) loading.value = false
  }
}

/** 同分类推荐：取 4 条、排除当前物品、最多展示 3 条；失败静默不影响主流程 */
async function loadRelated() {
  related.value = []
  const current = item.value
  if (!current) return
  try {
    const res = await listIdle({ category: current.category || undefined, pageNum: 1, pageSize: 8 })
    if (current !== item.value) return
    related.value = (res.list || []).filter(r => Number(r.id) !== Number(current.id) && r.status === 0).slice(0, 3)
  } catch {
    if (current === item.value) related.value = []
  }
}

async function toggleFavorite() {
  const id = itemId.value
  if (!userStore.isLoggedIn) {
    router.push('/login')
    return
  }
  if (favorited.value) {
    await unfavorite('idle', id)
    if (id !== itemId.value) return
    favorited.value = false
    ElMessage.success('已取消收藏')
  } else {
    await favorite('idle', id)
    if (id !== itemId.value) return
    favorited.value = true
    ElMessage.success('收藏成功')
  }
}

async function doAppoint() {
  if (!userStore.isLoggedIn) {
    router.push('/login')
    return
  }
  appointing.value = true
  try {
    await appoint(itemId.value, { message: appointMsg.value })
    ElMessage.success('预约已发起，等待卖家确认')
    appointVisible.value = false
    await load()
  } finally {
    appointing.value = false
  }
}

async function offline() {
  const id = itemId.value
  try {
    await ElMessageBox.confirm('确定下架该物品吗？', '提示', { type: 'warning' })
  } catch {
    return
  }
  if (id !== itemId.value) return
  await offlineIdle(id)
  ElMessage.success('已下架')
  router.push('/idle')
}

function goUser(id) {
  if (!id) return
  if (Number(id) === Number(userStore.userInfo?.id)) router.push('/profile')
  else router.push(`/user/${id}`)
}

async function contactPublisher() {
  await startChat(router, userStore, item.value?.userId, { type: 'idle', id: itemId.value, title: item.value?.title })
}

function openReview() {
  if (!userStore.isLoggedIn) {
    router.push('/login')
    return
  }
  reviewForm.score = 5
  reviewForm.content = ''
  reviewVisible.value = true
}

async function doReview() {
  const appointmentId = item.value?.reviewAppointmentId || item.value?.myAppointmentId
  if (!appointmentId) return
  reviewing.value = true
  try {
    await reviewAppoint(appointmentId, reviewForm)
    ElMessage.success('评价成功')
    reviewVisible.value = false
    await load()
  } finally {
    reviewing.value = false
  }
}

async function doReport() {
  if (!userStore.isLoggedIn) {
    router.push('/login')
    return
  }
  await submitReport({
    targetType: 'idle',
    targetId: itemId.value,
    reasonType: reportForm.reasonType,
    reason: reportForm.reason
  })
  ElMessage.success('举报已提交，管理员会尽快处理')
  reportVisible.value = false
}

// Related links reuse this component. Discard any state belonging to the previous item.
watch(itemId, () => {
  if (route.name !== 'IdleDetail') return
  item.value = null
  related.value = []
  favorited.value = false
  appointVisible.value = reviewVisible.value = reportVisible.value = false
  appointMsg.value = ''
  Object.assign(reportForm, { reasonType: '违规', reason: '' })
  load()
}, { immediate: true })
</script>

<style scoped src="../../styles/campus-detail.css"></style>

<style scoped>
.views { margin-inline-start: auto; font-size: 13px; color: var(--ink-3); }
.facts.expect { background: var(--brand-soft); }
.expect dd { font-weight: 650; color: var(--brand-strong); }
.score { color: var(--campus-clay); }
.related { margin-top: 32px; }
.related-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
.related-head h2 { margin: 0; }
.related-head .text-btn { min-height: var(--ui-touch); }
.related-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.badge-tag { display: inline-flex; padding: 3px 9px; border-radius: 6px; font-size: 12px; font-weight: 600; background: #ffffffef; color: #1b2822; }
.related-grid .card-footer { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 12px; color: var(--ink-3); font-size: 13px; overflow-wrap: anywhere; }
.related-grid .expect { color: var(--brand-strong); }
.rate-row { display: flex; align-items: center; margin-bottom: 12px; }
@container (max-width: 740px) {
  .related-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
