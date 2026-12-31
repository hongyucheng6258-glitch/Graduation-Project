<template>
  <div class="detail campus-detail" v-loading="loading">
    <nav class="detail-breadcrumb" aria-label="面包屑">
      <RouterLink to="/lostfound" class="detail-back" aria-label="返回失物招领">失物招领</RouterLink>
      <CampusIcon name="next" :size="14" />
      <span aria-current="page">失物详情</span>
    </nav>
    <WtDetailState v-if="loadError" :title="state.title" :description="state.description" :retryable="state.retryable" to="/lostfound" link-text="返回失物列表" @retry="load" />
    <div v-if="lf" class="lost-detail-card layout detail-sheet">
      <div class="gallery">
        <el-carousel v-if="detailImages.length" height="100%" class="gallery-carousel" :autoplay="false"
          :arrow="detailImages.length > 1 ? 'always' : 'never'" :indicator-position="detailImages.length > 1 ? '' : 'none'">
          <el-carousel-item v-for="(img, index) in detailImages" :key="img">
            <el-image :src="img" fit="cover" :alt="lf.title" :preview-src-list="detailImages"
              :initial-index="index" preview-teleported />
            <span class="gallery-label">{{ detailImages.length > 1 ? `${index + 1} / ${detailImages.length}` : '查看原图' }}</span>
          </el-carousel-item>
        </el-carousel>
        <WtEventArt v-else :item="lf" large aria-hidden="true" />
      </div>
      <article class="info">
        <RouterLink v-if="lf.userId" class="publisher" :to="publisherRoute">
          <WtAvatar :size="42" :src="lf.publisherAvatar" :name="lf.publisherNickname" />
          <span class="host-identity">
            <b>{{ lf.publisherNickname || '查看发布者主页' }}</b>
            <small>{{ lf.type === 0 ? '寻物人' : '拾到人' }}</small>
          </span>
          <span class="profile-link">查看主页</span>
        </RouterLink>
        <div>
          <div class="head-tags">
            <span class="tag" :class="lf.type === 0 ? 'tag-warning' : 'tag-success'">{{ lf.type === 0 ? '寻物' : '拾到' }}</span>
            <span v-if="lf.status === 1" class="tag tag-muted">已完成</span>
          </div>
          <h1>{{ lf.title }}</h1>
        </div>
        <dl class="facts">
          <div>
            <dt><CampusIcon name="pin" />{{ lf.type === 0 ? '遗失地点' : '拾到地点' }}</dt>
            <dd>{{ lf.location || '未填写' }} <PlaceLink :location="lf.location" /></dd>
          </div>
          <div>
            <dt><CampusIcon name="calendar" />{{ lf.type === 0 ? '遗失时间' : '拾到时间' }}</dt>
            <dd>{{ formatTime(lf.happenTime) || '未填写' }}</dd>
          </div>
        </dl>
        <p class="desc">{{ lf.description || '发布者暂未填写详细说明。' }}</p>
        <aside>
          <div class="contact">
            <CampusIcon name="chat" /><b>联系方式</b>{{ lf.contact || '请通过消息联系发布者' }}
          </div>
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
            <el-button v-if="!lf.isOwner" type="primary" :plain="lf.type === 1 && (lf.status === 0 || myClaim?.status === 1)" @click="contactPublisher">私信发布者</el-button>
          </div>
          <div class="detail-actions">
            <button type="button" class="text-btn" :class="{ favorited }" :aria-pressed="favorited" @click="toggleFavorite">
              <CampusIcon name="bookmark" :filled="favorited" />{{ favorited ? '已收藏' : '收藏' }}
            </button>
            <button v-if="!lf.isOwner" type="button" class="text-btn" @click="reportVisible = true">举报</button>
          </div>
        </aside>
      </article>
    </div>

    <!-- 申请认领弹窗 -->
    <el-dialog v-model="claimVisible" title="申请认领" width="min(440px, calc(100vw - 24px))" class="campus-detail-dialog">
      <p style="margin-top:0;color:var(--ink-2)">请提供未公开的小特征（如挂件或划痕）供发布者核实。请勿提交完整卡号、证件号码或密码。</p>
      <el-input v-model="claimForm.message" type="textarea" :rows="3" maxlength="255" aria-label="物品特征或证明信息" placeholder="物品特征/证明信息…" />
      <el-input v-model="claimForm.contact" style="margin-top:10px" maxlength="64" aria-label="认领联系方式" placeholder="联系方式（手机/微信/QQ）" />
      <template #footer>
        <el-button @click="claimVisible = false">取消</el-button>
        <el-button type="primary" :loading="claiming" @click="doClaim">提交申请</el-button>
      </template>
    </el-dialog>

    <!-- 认领申请管理弹窗（发布者） -->
    <el-dialog v-model="claimsVisible" title="认领申请管理" width="min(880px, calc(100vw - 24px))" class="campus-detail-dialog" destroy-on-close>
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
        <el-table-column label="操作" width="150" fixed="right">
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
          :pager-count="5"
          :total="claimTotal"
          :page-size="claimPageSize"
          :current-page="claimPage"
          background
          small
          @current-change="onClaimPageChange"
        />
      </div>
    </el-dialog>

    <el-dialog v-model="reportVisible" title="举报该信息" width="min(440px, calc(100vw - 24px))" class="campus-detail-dialog">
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
import PlaceLink from '../../components/PlaceLink.vue'
import CampusIcon from '../../components/wt/CampusIcon.vue'
import WtAvatar from '../../components/wt/WtAvatar.vue'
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
    if (userStore.isLoggedIn && !lf.value.isOwner) {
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
  if (!userStore.isLoggedIn) {
    router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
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

<style scoped src="../../styles/campus-detail.css"></style>

<style scoped>
.contact { display: grid; grid-template-columns: auto auto 1fr; gap: 8px; padding: 18px 0; border-top: 1px dashed var(--line-strong); color: var(--ink-2); font-size: 14px; }
.contact svg { margin-top: 2px; color: var(--brand); }
.contact b { color: var(--ink); }
.claim-pager { display: flex; justify-content: center; margin-top: 12px; }
</style>
