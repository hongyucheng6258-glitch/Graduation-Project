<template>
  <div v-if="loadError" class="load-error" role="alert"><span>{{ loadError }}</span><button type="button" class="text-btn" @click="load">重新加载</button></div>
  <div class="channel-layout">
    <section id="idle-list" class="idle-list collection" aria-label="闲置互换">
      <header class="collection-head">
        <h1 class="campus-heading">闲置互换</h1>
        <div class="collection-actions">
          <RouterLink class="btn" to="/idle/appointments">我的预约</RouterLink>
          <button type="button" class="btn primary" @click="goPublish"><el-icon aria-hidden="true"><Plus /></el-icon>发布闲置</button>
        </div>
      </header>
      <details v-if="userStore.isLoggedIn" class="mutual" @toggle="loadSwaps">
        <summary>互换推荐 · 物品和需求都匹配</summary>
        <p v-if="swapState">{{ swapState }}</p>
        <RouterLink v-for="(row,i) in swaps" :key="i" :to="'/idle/detail/'+row.itemId">
          <b>{{ row.title }}</b>　可用你的「{{ row.mine }}」交换
          <small>{{ row.reviews ? '对方评分 '+row.rating+' · '+row.reviews+' 人评价' : '暂无评价' }}</small>
        </RouterLink>
      </details>
      <div class="toolbar">
        <div class="chips" role="group" aria-label="闲置分类">
          <button type="button" class="chip" :class="{ active: !category }" :aria-pressed="!category" @click="selectCategory('')">全部</button>
          <button v-for="c in categories" :key="c" type="button" class="chip" :class="{ active: category === c }" :aria-pressed="category === c" @click="selectCategory(c)">{{ c }}</button>
        </div>
        <el-input v-model="keyword" class="idle-search" placeholder="搜索闲置物品…" aria-label="搜索闲置物品" clearable @keyup.enter="search" @clear="search">
          <template #append><el-button @click="search">搜索</el-button></template>
        </el-input>
      </div>

      <!-- 卡片网格 -->
      <div class="grid photo-feed" v-loading="loading">
        <RouterLink v-for="item in list" :key="item.id" class="photo-feed__link" :to="`/idle/detail/${item.id}`">
          <ItemCard feed :cover="firstContentImage(item, 'idle', item.category)" :title="item.title"
                    module="idle" :category="item.category">
            <template #badge>
              <span class="badge-tag" :class="badgeCls(item.status)">{{ badgeText(item.status) }}</span>
            </template>
            <template #footer>
              <div class="card-footer">
                <span class="expect">想换 · {{ item.expectItem || '待商量' }}</span>
                <div class="byline">
                  <img :src="campusAvatar(item.publisherAvatar, item.publisherNickname)" alt="" loading="lazy" />
                  <span>{{ item.publisherNickname || '校园同学' }}</span>
                  <span v-if="item.category">{{ item.category }}</span>
                </div>
              </div>
            </template>
          </ItemCard>
        </RouterLink>
      </div>
      <EmptyBox v-if="!loadError && !loading && !list.length" description="暂无闲置物品" />
      <el-pagination
        v-model:current-page="pageNum"
        :total="total"
        :page-size="12"
        layout="prev, pager, next" :pager-count="5"
        @current-change="load"
        hide-on-single-page
      />
    </section>
    <div class="channel-agenda"><CampusAgenda /></div>
    <div class="channel-rail"><CampusRail /></div>
  </div>
</template>

<script setup>
import request from '../../api/request'
const swaps = ref([])
const swapState = ref('')
async function loadSwaps(e) {
  if (!e.target.open) return
  swapState.value = '正在查找…'
  try {
    swaps.value = await request.get('/discovery/swaps')
    swapState.value = swaps.value.length ? '' : '暂无双向匹配。发布闲置时填写想换的物品名称，更容易找到对方。'
  } catch { swapState.value = '暂时无法查询，请收起后重试' }
}
import { useListState } from '../../utils/list-state'
import { ref, watch } from 'vue'
import CampusAgenda from '../../components/CampusAgenda.vue'
import CampusRail from '../../components/CampusRail.vue'
import { Plus } from '@element-plus/icons-vue'
import { campusAvatar } from '../../utils/campusAvatar.mjs'
import { useRoute, useRouter } from 'vue-router'
import ItemCard from '../../components/ItemCard.vue'
import EmptyBox from '../../components/EmptyBox.vue'
import { listIdle } from '../../api/idle'
import { useUserStore } from '../../store/user'
import { firstContentImage } from '../../utils/content-assets.mjs'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const categories = ['教材书籍', '数码电子', '生活用品', '运动器材', '服饰鞋包', '其他']
const keyword = ref('')
const category = ref(categories.includes(route.query.category) ? route.query.category : '')
const list = ref([])
const pageNum = ref(1)
const total = ref(0)
const loading = ref(false)
const loadError = ref('')
const restoredListState = useListState('idle', { pageNum, keyword, category })

function selectCategory(c) {
  category.value = c
  search()
}

const IDLE_TAG = ['tag-brand', 'tag-warning', 'tag-neutral', 'tag-error']
const IDLE_TEXT = ['在架', '已预约', '已完成', '已下架']
function badgeCls(s) {
  return IDLE_TAG[s ?? 0] || 'tag-neutral'
}
function badgeText(s) {
  return IDLE_TEXT[s ?? 0] || '在架'
}

function search() {
  pageNum.value = 1
  load()
}

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const res = await listIdle({ keyword: keyword.value || undefined, category: category.value || undefined, pageNum: pageNum.value, pageSize: 12 })
    list.value = res.list
    total.value = res.total
  } catch (error) {
    loadError.value = error.message || '内容加载失败，请重试'
  } finally {
    loading.value = false
  }
}

function goPublish() {
  if (!userStore.isLoggedIn) {
    ElMessage.warning('请先登录')
    router.push('/login')
    return
  }
  router.push('/idle/publish')
}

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
</script>

<style scoped src="../../styles/collection.css"></style>
<style scoped>
.mutual { background:var(--brand-soft); border-radius:14px; padding:14px 18px; font-size:14px; margin:16px 0; }
.mutual summary { cursor:pointer; font-weight:600; color:var(--brand-strong); }
.mutual a { display:block; padding:10px 0; overflow-wrap:anywhere; color:var(--ink); }
.mutual small { display:block; color:var(--ink-2); }
#idle-list { scroll-margin-top: calc(var(--campus-header-height) + 10px); }
.badge-tag {
  display: inline-flex;
  padding: 3px 9px;
  border-radius: 6px;
  font-size: var(--fs-cap);
  font-weight: 600;
  background: #ffffffef;
  color: #1b2822;
}
.tag-warning { color: #874914; }
.tag-error { color: #a73924; }
.expect { color: var(--ink-3); font-size: var(--fs-xs); overflow-wrap: anywhere; }
@container (max-width: 500px) {
  .badge-tag { font-size: 11px; padding: 2px 6px; }
  .expect { font-size: 12px; }
}
</style>
