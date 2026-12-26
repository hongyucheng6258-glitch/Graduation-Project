<template>
  <div class="detail" v-loading="loading">
    <RouterLink to="/idle" class="text-btn detail-back">返回闲置互换</RouterLink>
    <WtDetailState v-if="loadError" :title="state.title" :description="state.description" :retryable="state.retryable" to="/idle" link-text="返回闲置列表" @retry="load" />
    <div v-if="item" class="layout">
      <article class="detail-main">
        <div class="gallery">
          <el-carousel v-if="detailImages.length" height="100%" :arrow="detailImages.length > 1 ? 'hover' : 'never'" class="gallery-carousel">
            <span v-if="isSchematic" class="schematic-flag">示意图</span>
            <el-carousel-item v-for="img in detailImages" :key="img">
              <el-image :src="img" fit="contain" style="width:100%;height:100%" :preview-src-list="detailImages" lazy @error="onImgError($event, img)" />
            </el-carousel-item>
          </el-carousel>
          <WtEventArt v-else :item="item" aria-hidden="true" />
        </div>
        <div class="info">
          <h1>{{ item.title }}</h1>
          <div class="meta">
            <el-tag v-if="item.category">{{ item.category }}</el-tag>
            <el-tag :type="statusType">{{ statusText }}</el-tag>
            <span class="views">👁 {{ viewUnit(item.viewCount) }}</span>
          </div>
          <div class="expect">期望换物：<b>{{ item.expectItem || '待商量' }}</b></div>
          <div class="desc">{{ item.description }}</div>
        </div>
      </article>
      <aside class="trade-panel">
        <h2>联系发布者</h2>
        <button type="button" class="publisher" @click="goUser(item.userId)">
          <el-avatar :size="36" :src="item.publisherAvatar">{{ item.publisherNickname?.charAt(0) }}</el-avatar>
          <div>
            <div style="color:var(--brand-strong);font-weight:600">{{ item.publisherNickname }}</div>
            <div class="score" v-if="item.sellerAvgScore">历史评分 ⭐ {{ item.sellerAvgScore.toFixed(1) }}</div>
          </div>
        </button>
        <div class="actions">
          <template v-if="!item.isOwner">
            <el-button v-if="item.reviewAppointmentId && !item.reviewed" type="warning" size="large" @click="openReview">
              评价
            </el-button>
            <el-button v-else-if="item.reviewAppointmentId && item.reviewed" disabled>已评价</el-button>
            <RouterLink v-else-if="item.myAppointmentId" class="btn"
              :to="{ name: 'MyAppointments', query: { role: 'buyer', appointmentId: item.myAppointmentId } }">查看我的预约</RouterLink>
            <el-button v-else type="primary" size="large" :disabled="item.status !== 0" @click="appointVisible = true">
              {{ item.status === 0 ? '发起预约互换' : '该物品暂不可预约' }}
            </el-button>
            <el-button size="large" @click="contactPublisher">私信卖家</el-button>
          </template>
          <template v-else>
            <el-button v-if="item.status === 0" type="danger" plain @click="offline">下架</el-button>
            <el-button v-if="item.reviewAppointmentId && !item.reviewed" type="warning" size="large" @click="openReview">
              评价
            </el-button>
            <el-button v-else-if="item.reviewAppointmentId && item.reviewed" disabled>已评价</el-button>
          </template>
          <el-button text type="warning" @click="reportVisible = true">举报</el-button>
          <el-button text :type="favorited ? 'warning' : 'default'" @click="toggleFavorite">
            {{ favorited ? '★ 已收藏' : '☆ 收藏' }}
          </el-button>
        </div>
      </aside>
    </div>

    <!-- 同分类推荐：复用列表卡片，补齐页尾动线 -->
    <section v-if="related.length" class="related" aria-labelledby="related-title">
      <div class="related-head">
        <h2 id="related-title">同类闲置</h2>
        <RouterLink class="text-btn" :to="{ path: '/idle', query: { category: item.category } }">查看全部 →</RouterLink>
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
    <el-dialog v-model="reviewVisible" title="交易互评" width="420px">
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
    <el-dialog v-model="reportVisible" title="举报该内容" width="440px">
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
import { computed, onMounted, reactive, ref } from 'vue'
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
const id = Number(route.params.id)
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
function onImgError(event, img) {
  if (isSchematic) return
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
  loading.value = true
  loadError.value = ''
  try {
    item.value = await idleDetail(id, { silent: true })
    if (item.value.isOwner) loadOwnerPictures(item.value)
    if (userStore.isLoggedIn) {
      favorited.value = await favoriteStatus('idle', id)
    }
    loadRelated()
  } catch (error) {
    item.value = null
    Object.assign(state, detailState(error, '物品不存在或已下架', '它可能已被删除、下架，或者链接不完整。'))
    loadError.value = state.description
  } finally {
    loading.value = false
  }
}

/** 同分类推荐：取 4 条、排除当前物品、最多展示 3 条；失败静默不影响主流程 */
async function loadRelated() {
  related.value = []
  const current = item.value
  if (!current) return
  try {
    const res = await listIdle({ category: current.category || undefined, pageNum: 1, pageSize: 8 })
    related.value = (res.list || []).filter(r => r.id !== current.id && r.status === 0).slice(0, 3)
  } catch {
    related.value = []
  }
}

async function toggleFavorite() {
  if (!userStore.isLoggedIn) {
    router.push('/login')
    return
  }
  if (favorited.value) {
    await unfavorite('idle', id)
    favorited.value = false
    ElMessage.success('已取消收藏')
  } else {
    await favorite('idle', id)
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
    await appoint(id, { message: appointMsg.value })
    ElMessage.success('预约已发起，等待卖家确认')
    appointVisible.value = false
    await load()
  } finally {
    appointing.value = false
  }
}

async function offline() {
  try {
    await ElMessageBox.confirm('确定下架该物品吗？', '提示', { type: 'warning' })
  } catch {
    return
  }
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
  await startChat(router, userStore, item.value?.userId, { type: 'idle', id, title: item.value?.title })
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
    targetId: id,
    reasonType: reportForm.reasonType,
    reason: reportForm.reason
  })
  ElMessage.success('举报已提交，管理员会尽快处理')
  reportVisible.value = false
}

onMounted(load)
</script>

<style scoped>
.layout { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 24px; align-items: start; }
.detail-back { display: inline-flex; align-items: center; min-height: var(--ui-control); margin: 0 0 12px; font-size: var(--fs-xs); }
.detail-main, .trade-panel { min-width: 0; overflow-wrap: anywhere; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-lg); box-shadow: var(--shadow-sm); }
.detail-main { overflow: hidden; }
.info, .trade-panel { padding: 20px; }
.trade-panel h2 { margin: 0 0 16px; font-size: var(--fs-h3); }
.gallery { background: var(--surface-2); border-radius: var(--r-md) var(--r-md) 0 0; overflow: hidden; }
.gallery :deep(.event-art), .gallery :deep(.el-carousel__container) { aspect-ratio: 16 / 10; max-height: 420px; height: auto !important; }
.related { margin-top: 32px; }
.related-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.related-head h2 { margin: 0; font-size: var(--fs-h3); color: var(--ink); }
.related-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.info h1 { margin: 0 0 12px; font-size: clamp(24px, 2.4vw, 32px); line-height: 1.28; }
.meta { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 12px; }
.meta :deep(.el-tag) { height: 28px; font-size: var(--fs-xs); font-weight: 600; }
.views { font-size: var(--fs-xs); color: var(--ink-3); }
.expect { color: var(--campus-clay); background: var(--campus-clay-soft); padding: 12px 14px; border-radius: var(--r-sm); margin-bottom: 14px; font-size: var(--fs-body); }
.desc { color: var(--ink-2); font-size: var(--fs-body); line-height: 1.85; white-space: pre-wrap; margin-bottom: 12px; }
.publisher { display: flex; width: 100%; min-height: var(--ui-touch); border: 1px solid var(--line); text-align: left; cursor: pointer; gap: 10px; align-items: center; padding: 12px; background: var(--surface-2); border-radius: var(--r-md); margin-bottom: 16px; }
.score { font-size: var(--fs-xs); color: var(--campus-clay); }
.actions { display: flex; gap: 10px; flex-direction: column; align-items: stretch; }
.actions :deep(.el-button), .actions .btn { min-height: var(--ui-touch); font-size: var(--fs-sm); }
.actions :deep(.el-button + .el-button) { margin-left: 0; }
.detail :deep(.el-dialog) { max-width: calc(100% - 24px); }
.rate-row { display: flex; align-items: center; margin-bottom: 12px; }
@media (max-width: 820px) {
  .layout { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .related-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .gallery :deep(.event-art), .gallery :deep(.el-carousel__container) { aspect-ratio: 4 / 3; max-height: 380px; }
}
@media (max-width: 640px) {
  .detail-back { min-height: var(--ui-touch); }
  .info, .trade-panel { padding: 14px; }
  .related-head { flex-wrap: wrap; }
  .related-head .text-btn { min-height: var(--ui-touch); }
}
@media (max-width: 520px) { .related-grid { grid-template-columns: minmax(0, 1fr); } }
</style>

<style scoped>
.schematic-flag {
  position: absolute;
  top: 10px;
  left: 10px;
  z-index: 3;
  font-size: 12px;
  padding: 3px 8px;
  border-radius: 4px;
  color: #fff;
  background: rgba(15, 23, 42, 0.62);
}
</style>
