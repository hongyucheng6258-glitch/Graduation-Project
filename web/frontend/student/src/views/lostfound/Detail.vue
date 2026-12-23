<template>
  <div class="detail" v-loading="loading">
    <RouterLink to="/lostfound" class="text-btn detail-back">返回失物招领</RouterLink>
    <WtDetailState v-if="loadError" :title="state.title" :description="state.description" :retryable="state.retryable" to="/lostfound" link-text="返回失物列表" @retry="load" />
    <el-card v-if="lf">
      <div class="layout">
        <div class="gallery">
          <el-carousel v-if="detailImages.length" height="100%" class="gallery-carousel" :arrow="detailImages.length > 1 ? 'hover' : 'never'">
            <el-carousel-item v-for="img in detailImages" :key="img">
              <el-image :src="img" fit="cover" style="width:100%;height:100%" :preview-src-list="detailImages" />
            </el-carousel-item>
          </el-carousel>
          <WtEventArt v-else :item="lf" aria-hidden="true" />
        </div>
        <div class="info">
          <div class="detail-tags">
            <el-tag :type="lf.type === 0 ? 'primary' : 'success'">{{ lf.type === 0 ? '寻物' : '拾到' }}</el-tag>
            <el-tag v-if="lf.status === 1" type="info">已完成</el-tag>
          </div>
          <h1>{{ lf.title }}</h1>
          <div class="kv">📍 地点：{{ lf.location || '未填写' }}</div>
          <div class="kv">🕐 时间：{{ formatTime(lf.happenTime) || '未填写' }}</div>
          <div class="desc">{{ lf.description }}</div>
          <div class="contact">
            <b>联系方式：</b>{{ lf.contact || '请通过消息联系发布者' }}
          </div>
          <RouterLink v-if="lf.userId" class="publisher" :to="publisherRoute">
            <el-avatar :size="36" :src="lf.publisherAvatar">{{ lf.publisherNickname?.charAt(0) }}</el-avatar>
            <span style="color:var(--brand-strong);font-weight:600">{{ lf.publisherNickname || '查看发布者主页' }}</span>
          </RouterLink>

          <!-- 我的认领状态（非发布者） -->
          <el-alert v-if="!lf.isOwner && myClaim" :type="myClaim.status === 1 ? 'success' : 'warning'"
                    :closable="false" style="margin-bottom: 12px">
            <template #title>
              {{ claimStatusText(myClaim.status) }}
            </template>
          </el-alert>

          <div class="actions">
            <el-button v-if="lf.isOwner && lf.status === 0" type="success" @click="finish">标记为已完成</el-button>
            <el-button v-if="lf.isOwner && lf.status === 0" type="primary" plain @click="editInfo">编辑信息</el-button>
            <el-button v-if="lf.isOwner && lf.type === 1 && lf.status === 0" type="warning" plain @click="openClaims">
              认领申请<el-badge v-if="claims.length" :value="claims.filter(c => c.status === 0).length" style="margin-left: 6px" />
            </el-button>
            <el-button v-if="!lf.isOwner && lf.type === 1 && lf.status === 0 && (!myClaim || myClaim.status === 2)"
                       type="primary" @click="claimVisible = true">申请认领</el-button>
            <el-button v-if="!lf.isOwner && myClaim && myClaim.status === 1" type="success" @click="confirmReturn">确认已找回</el-button>
            <el-button v-if="!lf.isOwner" type="primary" plain @click="contactPublisher">私信发布者</el-button>
            <el-button v-if="!lf.isOwner" text type="warning" @click="reportVisible = true">举报</el-button>
            <el-button text :type="favorited ? 'warning' : 'default'" @click="toggleFavorite">
              {{ favorited ? '★ 已收藏' : '☆ 收藏' }}
            </el-button>
          </div>
        </div>
      </div>
    </el-card>

    <!-- 申请认领弹窗 -->
    <el-dialog v-model="claimVisible" title="申请认领" width="440px">
      <p style="margin-top:0;color:var(--ink-2)">请填写物品特征说明（如卡号、证件信息等）和联系方式，发布者核实后将与你联系。</p>
      <el-input v-model="claimForm.message" type="textarea" :rows="3" maxlength="255" placeholder="物品特征/证明信息…" />
      <el-input v-model="claimForm.contact" style="margin-top:10px" maxlength="64" placeholder="联系方式（手机/微信/QQ）" />
      <template #footer>
        <el-button @click="claimVisible = false">取消</el-button>
        <el-button type="primary" :loading="claiming" @click="doClaim">提交申请</el-button>
      </template>
    </el-dialog>

    <!-- 认领申请管理弹窗（发布者） -->
    <el-dialog v-model="claimsVisible" title="认领申请管理" width="680px" destroy-on-close>
      <el-table :data="claims" v-loading="claimsLoading" size="small">
        <el-table-column prop="claimNickname" label="申请人" width="100" />
        <el-table-column prop="message" label="认领说明" min-width="160" show-overflow-tooltip />
        <el-table-column prop="contact" label="联系方式" width="120" show-overflow-tooltip />
        <el-table-column label="申请时间" width="150">
        <template #default="{ row }">{{ formatTime(row.createTime) }}</template>
      </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="['warning','success','danger','info'][row.status]">{{ claimStatusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150">
          <template #default="{ row }">
            <template v-if="row.status === 0">
              <el-button size="small" type="success" @click="doHandleClaim(row, true)">同意</el-button>
              <el-button size="small" type="danger" @click="doHandleClaim(row, false)">拒绝</el-button>
            </template>
            <span v-else-if="row.status === 1" style="color:var(--ink-3);font-size:12px">等待失主确认</span>
            <span v-else style="color:var(--ink-3);font-size:12px">已处理</span>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!claimsLoading && !claims.length" description="暂无认领申请" />
      <div v-if="claimTotal > claimPageSize" class="claim-pager">
        <el-pagination
          layout="prev, pager, next"
          :total="claimTotal"
          :page-size="claimPageSize"
          :current-page="claimPage"
          background
          small
          @current-change="onClaimPageChange"
        />
      </div>
    </el-dialog>

    <el-dialog v-model="reportVisible" title="举报该信息" width="440px">
      <el-select v-model="reasonType" style="width: 100%; margin-bottom: 10px">
        <el-option label="虚假/欺诈信息" value="欺诈" />
        <el-option label="违规内容" value="违规" />
        <el-option label="广告骚扰" value="广告" />
        <el-option label="其他" value="其他" />
      </el-select>
      <el-input v-model="reason" type="textarea" :rows="3" maxlength="500" />
      <template #footer>
        <el-button @click="reportVisible = false">取消</el-button>
        <el-button type="primary" @click="doReport">提交举报</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { lostFoundDetail, finishLostFound, updateLostFound, claimLostFound,
         lostFoundClaims, myClaim as fetchMyClaim, handleClaim, confirmClaim } from '../../api/lostfound'
import { submitReport } from '../../api/report'
import { favoriteStatus, favorite, unfavorite } from '../../api/favorite'
import { formatTime } from '../../utils/date'
import { useUserStore } from '../../store/user'
import { startChat } from '../../utils/startChat'
import { firstContentImage } from '../../utils/content-assets.mjs'
import { loadOwnerPictures } from '../../utils/ownerPictures'
import { normalizeImages } from '../../utils/image'
import WtEventArt from '../../components/wt/WtEventArt.vue'
import WtDetailState from '../../components/wt/WtDetailState.vue'
import { detailState } from '../../utils/detailState.mjs'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const id = Number(route.params.id)
const lf = ref(null)
const detailImages = computed(() => {
  if (!lf.value) return []
  const images = normalizeImages(lf.value)
  return images.length ? images : [firstContentImage(lf.value, 'lost')].filter(Boolean)
})
const loading = ref(false)
const loadError = ref('')
const state = reactive({ missing: true, title: '', description: '', retryable: false })
const reportVisible = ref(false)
const reasonType = ref('违规')
const reason = ref('')
const favorited = ref(false)

const claimVisible = ref(false)
const claiming = ref(false)
const claimForm = reactive({ message: '', contact: '' })
const claimsVisible = ref(false)
const claimsLoading = ref(false)
const claims = ref([])
const claimTotal = ref(0)
const claimPage = ref(1)
const claimPageSize = 10
const myClaim = ref(null)

const claimStatusText = (s) => ['待确认', '已同意（待归还）', '已拒绝', '已归还'][s] ?? ''

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    lf.value = await lostFoundDetail(id, { silent: true })
    if (lf.value.isOwner) loadOwnerPictures(lf.value)
    if (!lf.value.isOwner) {
      try {
        myClaim.value = await fetchMyClaim(id)
      } catch { myClaim.value = null }
    }
    if (userStore.isLoggedIn) {
      favorited.value = await favoriteStatus('lostfound', id)
    }
  } catch (error) {
    lf.value = null
    Object.assign(state, detailState(error, '信息不存在或已关闭', '它可能已被删除、关闭，或者链接不完整。'))
    loadError.value = state.description
  } finally {
    loading.value = false
  }
}

async function toggleFavorite() {
  if (!userStore.isLoggedIn) {
    router.push('/login')
    return
  }
  if (favorited.value) {
    await unfavorite('lostfound', id)
    favorited.value = false
    ElMessage.success('已取消收藏')
  } else {
    await favorite('lostfound', id)
    favorited.value = true
    ElMessage.success('收藏成功')
  }
}

async function finish() {
  await finishLostFound(id)
  ElMessage.success('已标记完成')
  load()
}

function editInfo() {
  router.push(`/lostfound/publish?id=${id}`)
}

async function loadClaims(page = claimPage.value) {
  claimsLoading.value = true
  try {
    const res = await lostFoundClaims(id, { pageNum: page, pageSize: claimPageSize })
    claims.value = res?.list || []
    claimTotal.value = res?.total || 0
    claimPage.value = page
  } finally {
    claimsLoading.value = false
  }
}

function onClaimPageChange(page) {
  loadClaims(page)
}

async function openClaims() {
  claimsVisible.value = true
  await loadClaims(1)
}

async function doClaim() {
  if (!claimForm.message.trim() && !claimForm.contact.trim()) {
    ElMessage.warning('请填写认领说明或联系方式')
    return
  }
  claiming.value = true
  try {
    await claimLostFound(id, claimForm)
    ElMessage.success('认领申请已提交，等待发布者核实')
    claimVisible.value = false
    load()
  } finally {
    claiming.value = false
  }
}

async function doHandleClaim(row, accept) {
  await handleClaim(row.id, accept)
  ElMessage.success(accept ? '已同意认领' : '已拒绝认领')
  openClaims()
}

async function confirmReturn() {
  await confirmClaim(myClaim.value.id)
  ElMessage.success('已确认找回，感谢发布者！')
  load()
}

const publisherRoute = computed(() => Number(lf.value?.userId) === Number(userStore.userInfo?.id)
  ? '/profile' : `/user/${lf.value?.userId}`)

async function contactPublisher() {
  await startChat(router, userStore, lf.value?.userId, { type: 'lostfound', id, title: lf.value?.title })
}

async function doReport() {
  if (!userStore.isLoggedIn) {
    router.push('/login')
    return
  }
  await submitReport({ targetType: 'lostfound', targetId: id, reasonType: reasonType.value, reason: reason.value })
  ElMessage.success('举报已提交')
  reportVisible.value = false
}

onMounted(load)
</script>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
  align-items: start;
  gap: 24px;
}
.detail-back { display: inline-block; margin-bottom: 16px; }
.detail :deep(.el-card) { border-color: var(--line); border-radius: var(--r-md); }
.detail :deep(.el-dialog) { max-width: calc(100% - 32px); }
.info { min-width: 0; overflow-wrap: anywhere; }
.info h1 { margin: 10px 0; font-size: var(--fs-h1); }
.detail-tags { display: flex; flex-wrap: wrap; gap: 8px; }
.gallery :deep(.el-carousel__container) { aspect-ratio: 4 / 3; height: auto !important; }
.gallery :deep(.event-art) { aspect-ratio: 4 / 3; }
@media (max-width: 820px) {
  .gallery :deep(.el-carousel__container) { aspect-ratio: 1 / 1; }
}
.gallery {
  background: var(--surface-2);
  border-radius: var(--r-md);
  overflow: hidden;
}
.kv {
  color: var(--ink-2);
  font-size: 14px;
  margin: 8px 0;
}
.desc {
  color: var(--ink-2);
  line-height: 1.8;
  white-space: pre-wrap;
  margin: 12px 0;
}
.contact {
  background: #fdf6ec;
  padding: 10px 14px;
  border-radius: 6px;
  color: #b88230;
  margin-bottom: 14px;
}
.publisher {
  width: fit-content;
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 16px;
}
.actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.actions :deep(.el-button + .el-button) { margin-left: 0; }
@media (max-width: 820px) {
  .layout { grid-template-columns: minmax(0, 1fr); gap: 16px; }
}

.claim-pager { display: flex; justify-content: center; margin-top: 12px; }
</style>
