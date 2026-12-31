<template>
  <div class="app" :class="{ 'has-dock': showDock }">
    <!-- ===================== 移动端抽屉导航 ===================== -->
    <aside id="student-navigation" ref="drawer" class="sidebar student-drawer" :class="{ open: drawerOpen }"
      :role="drawerOpen ? 'dialog' : undefined" :aria-modal="drawerOpen || undefined" aria-label="校园导航"
      @keydown.tab="cycleNavigationFocus" :inert="!drawerOpen" :aria-hidden="!drawerOpen" @keydown.esc.stop.prevent="closeNavigation">
      <div class="drawer-brand">
        <RouterLink class="brand" to="/" @click="closeNavigation">
          <CampusMark class="brand-symbol" />
          <span><b>梧桐校园</b></span>
        </RouterLink>
        <button ref="drawerClose" class="icon-btn mobile-menu" aria-label="关闭导航" @click="closeNavigation">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <nav class="side-scroll" aria-label="全部功能">
        <template v-for="group in navGroups" :key="group.label">
          <div class="nav-group">{{ group.label }}</div>
          <router-link
            v-for="item in group.items"
            :key="item.to"
            :to="item.to"
            class="nav-link"
            :class="{ active: isActive(item.to) }"
            @click="closeNavigation"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" v-html="ICONS[item.icon]"></svg>
            {{ item.label }}
          </router-link>
        </template>
      </nav>
      <div class="sidebar-bottom">
        <!-- 移动端从顶栏收进抽屉的操作：主题、消息、发布 -->
        <div class="drawer-actions">
          <WtThemeToggle show-label />
          <button class="drawer-action" type="button" @click="goMessage(); closeNavigation()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>
            <span>消息中心</span>
            <b v-if="unreadTotal" class="drawer-action-badge">
              {{ unreadTotal }}
            </b>
          </button>
          <el-dropdown v-if="userStore.isLoggedIn" trigger="click" @command="onPublishCommand">
            <button class="drawer-action" type="button">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
              <span>发布内容</span>
            </button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item v-for="option in publishItems" :key="option.id" :command="option.id">{{ option.label }}</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
        <router-link class="user-chip" @click="closeNavigation" :to="userStore.isLoggedIn ? '/profile' : '/login'">
          <WtAvatar :name="userStore.userInfo?.nickname || '梧'" :src="userStore.userInfo?.avatar" :size="37" />
          <span>
            <b>{{ userStore.isLoggedIn ? (userStore.userInfo?.nickname || '校园用户') : '未登录' }}</b>
            <small>{{ userStore.isLoggedIn ? '个人中心' : '点击登录' }}</small>
          </span>
        </router-link>
      </div>
    </aside>
    <Transition name="drawer-scrim">
      <div v-if="drawerOpen" class="drawer-scrim" aria-hidden="true" @click="closeNavigation"></div>
    </Transition>

    <!-- ===================== 主区 ===================== -->
    <div class="main" :inert="drawerOpen || undefined">
      <header class="campus-header">
        <div class="header-inner">
          <button v-if="!showDock" ref="drawerToggle" class="icon-btn mobile-menu" aria-label="切换导航"
            aria-controls="student-navigation" :aria-expanded="drawerOpen" @click="openNavigation">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
          </button>

          <RouterLink class="brand header-brand" to="/" aria-label="梧桐校园首页">
            <CampusMark class="header-mark" />
            <span><b>梧桐校园</b></span>
          </RouterLink>

          <nav class="desktop-nav" aria-label="校园导航">
            <template v-for="item in desktopNav" :key="item.to">
              <el-dropdown v-if="item.to === '/partner'" class="study-nav" trigger="click" @command="go">
                <button class="desktop-link" :class="{ active: studyNav.some(link => isActive(link.to)) }" type="button">
                  学习互助
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m5 9 7 7 7-7"/></svg>
                </button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item v-for="link in studyNav" :key="link.to" :command="link.to">{{ link.label }}</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
              <RouterLink v-else :to="item.to" class="desktop-link"
                :aria-current="isActive(item.to) ? 'page' : undefined" :class="{ active: isActive(item.to) }">
                {{ item.label }}
              </RouterLink>
            </template>
          </nav>

          <div class="top-actions">
            <!-- 搜索（桌面显示完整表单，窄屏收为图标） -->
            <form class="header-search" role="search" @submit.prevent="onSearch">
              <label class="sr-only" for="campus-search-type">搜索范围</label>
              <el-select
                id="campus-search-type"
                v-model="searchType"
                class="search-type-select"
                aria-label="搜索范围"
                placement="bottom-start"
              >
                <el-option label="全部" value="all" />
                <el-option label="活动" value="activity" />
                <el-option label="闲置" value="idle" />
                <el-option label="失物" value="lost" />
                <el-option label="动态" value="post" />
              </el-select>
              <div class="header-search-input">
                <input v-model="keyword" type="search" :placeholder="searchPlaceholder" aria-label="搜索关键词" />
              </div>
              <button class="header-search-submit search-submit" type="submit" aria-label="搜索"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg></button>
            </form>
            <button class="icon-btn search-link" aria-label="综合搜索" @click="go('/search')">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
            </button>

            <WtThemeToggle />

            <el-badge
              :value="unreadTotal"
              :hidden="unreadTotal === 0"
              class="bell-wrap"
              @click="goMessage"
            >
              <button class="icon-btn" aria-label="消息中心">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>
              </button>
            </el-badge>

            <el-dropdown v-if="userStore.isLoggedIn" class="publish-menu" trigger="click" @command="onPublishCommand">
              <button class="btn primary header-publish" aria-label="发布">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
                <span>发布</span>
              </button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item v-for="option in publishItems" :key="option.id" :command="option.id">{{ option.label }}</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
            <el-dropdown v-if="userStore.isLoggedIn" trigger="click" @command="onCommand">
              <button class="header-avatar" aria-label="个人中心">
                <WtAvatar :name="userStore.userInfo?.nickname" :src="userStore.userInfo?.avatar" :size="37" />
              </button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="profile">个人中心</el-dropdown-item>
                  <el-dropdown-item command="schedule">我的日程</el-dropdown-item>
                  <el-dropdown-item command="appointments">我的预约</el-dropdown-item>
                  <el-dropdown-item command="chat">私信</el-dropdown-item>
                  <el-dropdown-item command="friends">好友列表</el-dropdown-item>
                  <el-dropdown-item command="wrong">错题本</el-dropdown-item>
                  <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
            <button v-else class="btn primary header-login" @click="go('/login')">登录</button>
          </div>
        </div>
      </header>

      <main class="content">
        <router-view />
      </main>

      <footer class="footer">
        <div class="footer-brand">
          <CampusMark class="brand-symbol" />
          <span>梧桐校园 <small>厦门理工学院 · 集美校区</small></span>
        </div>
        <div class="footer-links">
          <RouterLink class="text-btn" to="/campus-3d">校园漫游</RouterLink>
          <RouterLink class="text-btn" to="/draw-guess">你画我猜</RouterLink>
          <RouterLink class="text-btn" to="/notice">校园公告</RouterLink>
          <RouterLink class="text-btn" to="/qa">互助问答</RouterLink>
        </div>
      </footer>
      <nav v-if="showDock" class="dock" aria-label="底部导航">
        <RouterLink to="/">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z"/></svg>发现
        </RouterLink>
        <button ref="drawerToggle" type="button" aria-label="切换导航" aria-controls="student-navigation" :aria-expanded="drawerOpen" @click="openNavigation">
          <svg viewBox="0 0 24 24"><path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z"/></svg>频道
        </button>
        <el-dropdown trigger="click" placement="top" @command="onPublishCommand">
          <button type="button" class="dock-add" aria-label="发布"><svg viewBox="0 0 24 24"><path d="M4 12h16M12 4v16"/></svg></button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item v-for="option in publishItems" :key="option.id" :command="option.id">{{ option.label }}</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        <button type="button" aria-haspopup="dialog" :aria-expanded="scheduleOpen" @click="openSchedule">
          <svg viewBox="0 0 24 24" v-html="ICONS.calendar"></svg>日程
        </button>
        <RouterLink to="/campus-3d">
          <svg viewBox="0 0 24 24"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15m6-12v15"/></svg>漫游
        </RouterLink>
      </nav>
      <el-drawer v-model="scheduleOpen" class="agenda-drawer" direction="btt" title="我的日程"
        size="auto" destroy-on-close append-to-body>
        <CampusSchedule preview />
        <template #footer>
          <div class="agenda-actions">
            <RouterLink class="btn" to="/activity/my-signup?tab=schedule" @click="scheduleOpen = false">整周安排</RouterLink>
            <RouterLink class="btn primary" to="/activity" @click="scheduleOpen = false">浏览活动</RouterLink>
          </div>
        </template>
      </el-drawer>
    </div>
  </div>
</template>

<script setup>
import { computed, defineAsyncComponent, nextTick, provide, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '../store/user'
import { useMessageStore } from '../store/message'
import { useChatStore } from '../store/chat'
import WtThemeToggle from '../components/wt/WtThemeToggle.vue'
import CampusMark from '../components/wt/CampusMark.vue'
import WtAvatar from '../components/wt/WtAvatar.vue'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const messageStore = useMessageStore()
const chatStore = useChatStore()
const unreadTotal = computed(() => (Number(messageStore.unread) || 0) + (Number(chatStore.unreadTotal) || 0))
const CampusSchedule = defineAsyncComponent(() => import('../views/activity/components/CampusSchedule.vue'))
const scheduleOpen = ref(false)
function openSchedule() {
  if (!userStore.isLoggedIn) return router.push('/activity/my-signup?tab=schedule')
  scheduleOpen.value = true
}
provide('openCampusSchedule', openSchedule)

const drawerOpen = ref(false)
const drawerToggle = ref(null)
const drawerClose = ref(null)
const drawer = ref(null)
const drawerViewport = window.matchMedia('(max-width: 940px)')

function cycleNavigationFocus(event) {
  const items = Array.from(drawer.value?.querySelectorAll('a[href], button:not([disabled])') || [])
    .filter(item => item.tabIndex >= 0 && item.getClientRects().length)
  const edge = event.shiftKey ? items[0] : items.at(-1)
  if (event.target !== edge) return
  event.preventDefault()
  const next = event.shiftKey ? items.at(-1) : items[0]
  next?.focus()
}

function closeOnDesktop(event) {
  if (!event.matches) scheduleOpen.value = false
  if (!event.matches && drawerOpen.value) closeNavigation()
}

watch(() => route.fullPath, () => {
  scheduleOpen.value = false
  if (drawerOpen.value) closeNavigation()
})
onMounted(() => drawerViewport.addEventListener('change', closeOnDesktop))

async function openNavigation() {
  drawerOpen.value = true
  await nextTick()
  drawerClose.value?.focus()
}

async function closeNavigation() {
  if (!drawerOpen.value) return
  drawerOpen.value = false
  await nextTick()
  if (drawerViewport.matches) drawerToggle.value?.focus()
  else document.querySelector('.header-brand')?.focus()
}
const keyword = ref('')
const searchType = ref('all')
const searchRoutes = {
  all: '/search',
  activity: '/activity',
  idle: '/idle',
  lost: '/lostfound',
  post: '/social'
}
watch([() => route.path, () => route.query.q], ([path, q]) => {
  const match = Object.entries(searchRoutes).find(([, value]) => value === path)
  if (match) {
    searchType.value = match[0]
    keyword.value = String(q || '').trim()
  }
}, { immediate: true })
const searchLabels = {
  all: '校园内容',
  activity: '校园活动',
  idle: '闲置物品',
  lost: '失物招领',
  post: '校园动态'
}
const searchPlaceholder = computed(() => `搜索${searchLabels[searchType.value]}`)

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
  calendar: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>',
  bag: '<path d="M3 7h18l-2 13H5z"/><path d="M3 7l-1-3H0M6 11v6M10 11v6M14 11v6M18 11v6"/>',
  lost: '<circle cx="12" cy="8" r="5"/><path d="M9 13l-1.5 8L12 18l4.5 3L15 13"/>',
  chat: '<path d="M21 11.5a8.5 8.5 0 0 1-12.5 7.5L3 21l2-5.5A8.5 8.5 0 1 1 21 11.5z"/>',
  megaphone: '<path d="M3 11l18-5v12L3 13zM11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  spark: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/><circle cx="12" cy="12" r="3"/>',
  code: '<path d="m8 9-4 3 4 3M16 9l4 3-4 3M13 6l-2 12"/>',
  book: '<path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM17 3v16"/>',
  bell: '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  cube: '<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="M3 7v10l9 5 9-5V7M12 12v10"/>'
}

const showDock = computed(() => !/^\/(chat|ai\/(chat|code)|draw-guess\/room)(\/|$)/.test(route.path)
  && !/\/(detail|publish)(\/|$)/.test(route.path))
const publishItems = [
  { id: 'activity', label: '发布活动' }, { id: 'idle', label: '发布闲置' },
  { id: 'lostfound', label: '发布失物信息' }, { id: 'partner', label: '发布搭子帖' },
  { id: 'qa', label: '发布提问' }, { id: 'post', label: '发布动态' }
]
const desktopNav = [
  { to: '/', label: '发现' },
  { to: '/activity', label: '校园活动' },
  { to: '/idle', label: '闲置互换' },
  { to: '/lostfound', label: '失物招领' },
  { to: '/partner', label: '学习搭子' },
  { to: '/social', label: '动态广场' }
]

const navGroups = [
  {
    label: '校园服务',
    items: [
      { to: '/', label: '综合门户', icon: 'home' },
      { to: '/campus-3d', label: '3D校园', icon: 'cube' },
      { to: '/activity', label: '校园活动', icon: 'calendar' },
      { to: '/idle', label: '闲置互换', icon: 'bag' },
      { to: '/lostfound', label: '失物招领', icon: 'lost' },
      { to: '/partner', label: '学习搭子', icon: 'spark' },
      { to: '/qa', label: '互助问答', icon: 'chat' },
      { to: '/social', label: '动态广场', icon: 'chat' },
      { to: '/draw-guess', label: '你画我猜', icon: 'spark' },
      { to: '/notice', label: '校园公告', icon: 'megaphone' },
      { to: '/message', label: '消息中心', icon: 'bell' },
      { to: '/chat', label: '聊天会话', icon: 'chat' }
    ]
  },
  {
    label: 'AI 学习',
    items: [
      { to: '/ai/chat', label: 'AI 答疑', icon: 'spark' },
      { to: '/ai/code', label: '代码纠错', icon: 'code' },
      { to: '/ai/wrong', label: '错题本', icon: 'book' }
    ]
  }
]

const studyNav = [...navGroups[0].items.filter(item => ['/partner', '/qa'].includes(item.to)), ...navGroups[1].items]

function focusSearch(event) {
  if (event.key !== '/' || event.ctrlKey || event.altKey || event.metaKey || event.isComposing || drawerOpen.value) return
  if (event.target.closest('input,textarea,select,[contenteditable],.monaco-editor') || document.querySelector('[aria-modal="true"]:not([aria-hidden="true"])')) return
  const field = document.querySelector('.header-search-input input')
  if (field?.getClientRects().length) {
    event.preventDefault()
    field.focus()
  }
}
onMounted(() => window.addEventListener('keydown', focusSearch))
onUnmounted(() => window.removeEventListener('keydown', focusSearch))

function isActive(to) {
  if (to === '/') return route.path === '/'
  return route.path === to || route.path.startsWith(to + '/')
}

function go(path) {
  router.push(path)
}

function onSearch() {
  const q = keyword.value.trim()
  if (!q) {
    ElMessage.warning('请输入搜索关键词')
    return
  }
  router.push({ path: searchRoutes[searchType.value], query: { q } })
}

function goMessage() {
  if (router.currentRoute.value.path === '/message') return
  router.push('/message')
}

function onPublishCommand(cmd) {
  const map = {
    activity: '/activity/publish',
    idle: '/idle/publish',
    lostfound: '/lostfound/publish',
    partner: '/partner/publish',
    qa: '/qa/publish',
    post: '/social?compose=1'
  }
  const target = map[cmd]
  if (!target) return
  router.push(userStore.isLoggedIn ? target : { path: '/login', query: { redirect: target } })
}

function onCommand(cmd) {
  if (cmd === 'profile') router.push('/profile')
  else if (cmd === 'schedule') router.push('/activity/my-signup?tab=schedule')
  else if (cmd === 'appointments') router.push('/idle/appointments')
  else if (cmd === 'chat') router.push('/chat')
  else if (cmd === 'friends') router.push('/friends')
  else if (cmd === 'wrong') router.push('/ai/wrong')
  else if (cmd === 'logout') {
    userStore.logout()
    messageStore.stopPolling()
    chatStore.destroy()
    router.push('/login')
  }
}

function handleAuthExpired() {
  userStore.logout()
}

watch(
  () => userStore.isLoggedIn,
  (isLoggedIn) => {
    if (isLoggedIn) {
      messageStore.startPolling()
      chatStore.init(userStore.userInfo?.id)
    } else {
      messageStore.stopPolling()
      chatStore.destroy()
    }
  },
  { immediate: true }
)

window.addEventListener('auth-expired', handleAuthExpired)
onUnmounted(() => {
  drawerViewport.removeEventListener('change', closeOnDesktop)
  window.removeEventListener('auth-expired', handleAuthExpired)
  messageStore.stopPolling()
  chatStore.destroy()
})
</script>

<style scoped>
.app { min-height: 100vh; }
.main { min-width: 0; }


.campus-header {
  height: var(--campus-header-height);
  background: color-mix(in srgb, var(--surface) 94%, transparent);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--line);
  position: sticky;
  top: 0;
  z-index: 15;
}
.header-inner {
  height: 100%;
  width: var(--campus-width);
  padding: 0;
  margin: auto;
  display: flex;
  align-items: center;
  gap: clamp(26px, 3.7vw, 58px);
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
  cursor: pointer;
}
.brand-symbol {
  width: 34px;
  height: 34px;
  color: var(--brand);
  display: inline-flex;
}
.brand b {
  font-size: 22px;
  letter-spacing: .5px;
  font-weight: 750;
  white-space: nowrap;
  color: var(--ink);
}
.desktop-nav {
  display: flex;
  align-items: center;
  gap: clamp(19px, 1.95vw, 30px);
  height: 100%;
}
.study-nav { height: 100%; }
.desktop-link {
  border: 0;
  background: none;
  gap: 3px;
  padding: 0;
  cursor: pointer;
  font-size: 16px;
  white-space: nowrap;
  height: 100%;
  display: flex;
  align-items: center;
  position: relative;
  color: var(--ink-2);
  transition: color .18s;
  font-weight: 500;
  text-decoration: none;
}
.desktop-link:hover { color: var(--brand); }
.desktop-link.active { color: var(--brand); font-weight: 650; }
.desktop-link.active::after {
  content: "";
  position: absolute;
  height: 7px;
  width: 32px;
  bottom: calc(50% - 21px);
  left: 50%;
  transform: translateX(-50%) rotate(-3deg);
  background: var(--brand);
  clip-path: var(--campus-scribble);
}
.header-brand b { display: block; font-size: 25px; line-height: 1.3; letter-spacing: -.65px; font-weight: 820; -webkit-text-stroke: .45px; }
.top-actions :deep(.wt-theme) { background: transparent; border: none; width: 40px; height: 40px; }
.top-actions :deep(.wt-theme:hover) { background: var(--brand-soft); color: var(--brand); }
.top-actions .icon-btn { color: var(--ink-2); }
.top-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
}
.icon-btn {
  border: 0;
  background: transparent;
  color: var(--ink-3);
  padding: 9px;
  display: inline-grid;
  place-items: center;
  border-radius: 10px;
  min-width: var(--ui-control);
  min-height: var(--ui-control);
  cursor: pointer;
}
.icon-btn:hover { color: var(--brand); background: var(--brand-soft); }
.icon-btn svg { width: 20px; height: 20px; }

/* 顶栏搜索 */
.header-search {
  display: grid;
  grid-template-columns: 74px minmax(100px, 132px) 40px;
  align-items: center;
  height: 40px;
  border: 1px solid transparent;
  border-radius: var(--r-pill);
  background: var(--surface-2);
  overflow: hidden;
  transition: border-color .2s var(--ease-out), box-shadow .2s var(--ease-out), background .2s;
}
.header-search:focus-within {
  border-color: var(--brand);
  background: var(--surface);
  box-shadow: 0 0 0 3px var(--brand-soft);
}
/* 分类下拉使用 Element Plus 弹层（挂到 body 并由 Popper 对齐触发器），
   避免 macOS 原生 select 弹层盖住控件、看起来没对齐的问题 */
.header-search .search-type-select {
  width: 100%;
  height: 100%;
  border-right: 1px solid var(--line);
}
.header-search .search-type-select :deep(.el-select__wrapper) {
  min-height: 0;
  height: 100%;
  padding: 0 8px 0 15px;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  gap: 4px;
  font: 600 var(--fs-cap)/1 var(--font-sans);
  color: var(--ink-2);
}
.header-search .search-type-select :deep(.el-select__wrapper:hover),
.header-search .search-type-select :deep(.el-select__wrapper.is-focused) {
  box-shadow: none;
}
.header-search .search-type-select :deep(.el-select__selected-item) {
  color: var(--ink-2);
  font: inherit;
}
.header-search .search-type-select :deep(.el-select__caret) {
  color: var(--ink-3);
}
.header-search-input { position: relative; min-width: 0; display: flex; align-items: center; }
.header-search input {
  width: 100%;
  height: 36px;
  padding: 0 0 0 12px;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--ink);
  font: var(--fs-xs)/1 var(--font-sans);
}
.header-search input::placeholder { color: var(--ink-3); }
.header-search-submit {
  height: 100%;
  display: grid;
  place-items: center;
  border: 0;
  background: transparent;
  color: var(--ink-2);
  cursor: pointer;
}
.header-search-submit svg { width: 18px; height: 18px; }
.header-search-submit:hover { color: var(--brand); }
.search-link { display: none; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }

.header-publish { font-size: 15px; min-height: 39px; padding: 0 18px; border-radius: var(--r-pill); }
.header-publish svg { width: 15px; height: 15px; }
.header-login { min-height: 38px; padding: 0 21px; font-size: 14px; }
.header-avatar {
  padding-left: 2px;
  border-left: 0;
  display: flex;
  background: none;
  border-right: 0;
  border-top: 0;
  border-bottom: 0;
  cursor: pointer;
  align-items: center;
}
.bell-wrap { line-height: 0; cursor: pointer; }
.bell-wrap :deep(.el-badge__content) { transform: translate(18%, -18%); }

/* ===================== 内容与页脚 ===================== */
.content {
  width: var(--campus-width);
  margin: 0 auto;
  padding: 30px 0 44px;
  min-height: calc(100vh - 260px);
}
.footer {
  width: var(--campus-width);
  margin: 0 auto;
  padding: 24px 0 32px;
  border-top: 1px solid var(--line);
  display: flex;
  justify-content: space-between;
  gap: 25px;
  align-items: center;
  font-size: 11px;
  color: var(--ink-3);
}
.footer-brand { display: flex; gap: 10px; align-items: center; color: var(--ink); }
.footer-brand .brand-symbol { width: 30px; height: 30px; fill: var(--brand); }
.footer-brand > span { font-size: 14px; font-weight: 600; }
.footer-brand small { display: block; font-size: 10px; color: var(--ink-3); font-weight: 400; margin-top: 2px; }
.footer-links { display: flex; align-items: center; gap: 19px; font-size: 11px; flex-wrap: wrap; }
.footer-links .text-btn { font-size: 11px; color: var(--ink-3); }
.footer-links a:hover { color: var(--brand); }

/* ===================== 移动端抽屉 ===================== */
.sidebar {
  position: fixed;
  left: 0;
  top: 0;
  bottom: 0;
  width: min(320px, 90vw);
  background: var(--surface);
  border-right: 1px solid var(--line);
  padding: 18px 16px max(14px, env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  z-index: 40;
  transform: translateX(-100%);
  transition: transform .24s var(--ease-out);
}
.student-drawer { display: flex; }
.sidebar.open { transform: translateX(0); box-shadow: 15px 0 50px oklch(25% 0.04 265 / .12); }
.drawer-brand {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4px 22px;
}
.drawer-brand .brand b { font-size: 20px; }
.drawer-brand .brand-symbol { width: 31px; height: 31px; }
.side-scroll { overflow-y: auto; scrollbar-width: thin; min-height: 0; }
.nav-group { font-size: var(--fs-xs); color: var(--ink-3); margin: 20px 14px 10px; letter-spacing: .04em; }
.nav-link {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 10px 13px;
  font-size: var(--fs-sm);
  min-height: var(--ui-touch);
  color: var(--ink-3);
  border-radius: var(--r-sm);
  margin: 3px 0;
  text-decoration: none;
  transition: background .18s, color .18s;
}
.nav-link svg { width: 17px; height: 17px; flex: none; }
.nav-link.active { background: var(--brand-soft); color: var(--brand); font-weight: 600; }
.nav-link:hover { background: var(--surface-2); color: var(--ink); }
.sidebar-bottom { margin-top: auto; border-top: 1px solid var(--line); padding-top: 14px; }
/* 抽屉里的操作区：主题、消息、发布（桌面侧栏不显示，避免与顶栏重复） */
.drawer-actions { display: none; }
.drawer-action {
  display: flex; align-items: center; gap: 10px; width: 100%;
  min-height: var(--ui-touch); padding: 11px 12px; border: 0; background: none; border-radius: var(--r-sm);
  color: var(--ink-2); font-size: 14px; cursor: pointer; text-align: left;
}
.drawer-action svg { width: 18px; height: 18px; flex: none; }
.drawer-action:hover { background: var(--surface-2); color: var(--ink); }
.drawer-action-badge {
  margin-left: auto; min-width: 18px; height: 18px; padding: 0 5px;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 9px; background: var(--error); color: #fff; font-size: 11px; font-weight: 600;
}
.user-chip > span:last-child { min-width: 0; }
.user-chip {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 4px 7px;
  text-decoration: none;
  color: var(--ink);
}
.user-chip b { font-size: var(--fs-sm); display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.user-chip small { font-size: var(--fs-xs); color: var(--ink-3); display: block; margin-top: 3px; }
.drawer-brand .icon-btn, .sidebar-bottom .user-chip { min-height: var(--ui-touch); }
.drawer-brand .icon-btn { min-width: var(--ui-touch); }
.drawer-scrim {
  position: fixed;
  inset: 0;
  background: oklch(20% 0.04 265 / .45);
  border: 0;
  z-index: 35;
  backdrop-filter: blur(3px);
}
.drawer-scrim-enter-active, .drawer-scrim-leave-active { transition: opacity .24s var(--ease-out); }
.drawer-scrim-enter-from, .drawer-scrim-leave-to { opacity: 0; }
.drawer-scrim-leave-active { pointer-events: none; }
@media (prefers-reduced-motion: reduce) {
  .sidebar, .drawer-scrim-enter-active, .drawer-scrim-leave-active { transition: none; }
}
.mobile-menu { display: none; }


.dock { display: none; }
:global(.el-drawer.agenda-drawer) {
  margin-inline: auto;
  width: min(100%, 540px);
  max-height: 88dvh;
  border-radius: 24px 24px 0 0;
  background: var(--surface);
}
:global(.agenda-drawer .el-drawer__header) {
  color: var(--ink);
  border-bottom: 1px solid var(--line);
  margin-bottom: 0;
  padding: 14px 18px;
}
:global(.agenda-drawer .el-drawer__title) { text-align: center; font-size: 18px; font-weight: 680; padding-left: 34px; }
:global(.agenda-drawer .el-drawer__close-btn) { display: grid; place-items: center; padding: 0; background: var(--surface-2); border-radius: 50%; width: 34px; height: 34px; }
:global(.agenda-drawer .el-drawer__body) { padding: 10px 18px 20px; flex: 1 1 auto; }
:global(.agenda-drawer .el-drawer__footer) { border-top: 1px solid var(--line); padding: 14px 18px calc(16px + env(safe-area-inset-bottom)); }
.agenda-actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.agenda-actions .btn { min-height: 42px; padding-inline: 20px; border-radius: var(--r-pill); }

@media (max-width: 1310px) {
  .header-inner { gap: 26px; }
  .desktop-nav { gap: 18px; }
  .desktop-link { font-size: 15px; }
  .top-actions { gap: 5px; }
  .header-brand b { font-size: 22px; }
  .header-search { grid-template-columns: 67px 102px 35px; }
}
@media (max-width: 1170px) {
  .header-search { display: none; }
  .search-link { display: inline-grid; }
  .content { padding-top: 24px; }
}
@media (max-width: 1030px) {
  .header-inner { gap: 18px; }
  .desktop-nav { gap: 15px; }
  .desktop-link { font-size: 14px; }
  .header-publish { padding: 0 12px; }
  .top-actions { gap: 1px; }
  .header-mark { width: 35px; height: 35px; }
}
@media (max-width: 940px) {
  .mobile-menu { display: inline-grid; }
  .desktop-nav, .top-actions .publish-menu, .top-actions :deep(.wt-theme) { display: none; }
  .header-inner { gap: 6px; }
  .header-brand b { font-size: 21px; }
  .brand { gap: 7px; }
  .header-login { padding: 0 15px; min-height: 36px; }
  .top-actions { gap: 5px; }
  .header-avatar :deep(.wt-avatar) { max-width: 32px; max-height: 32px; }
  .drawer-actions { display: flex; flex-direction: column; gap: 2px; margin-bottom: 10px; }
  .drawer-actions :deep(.wt-theme) { display: flex; width: 100%; justify-content: flex-start; gap: 10px; padding: 11px 12px; border: none; font-size: 14px; min-height: 44px; }
  .nav-group:first-child { margin-top: 0; }
  .content { padding: 16px 0 34px; }
  .footer { flex-direction: column; gap: 15px; }
  .footer-links { gap: 15px; justify-content: center; }
  .footer-links .text-btn { font-size: 12px; }
  .has-dock { --campus-dock-height: calc(60px + env(safe-area-inset-bottom)); padding-bottom: var(--campus-dock-height); }
  .dock {
    position: fixed; inset: auto 0 0; z-index: 20; height: var(--campus-dock-height);
    display: grid; grid-template-columns: repeat(5, 1fr); padding: 0 6px env(safe-area-inset-bottom);
    background: var(--surface); border-top: 1px solid var(--line); align-items: center;
  }
  .dock a, .dock button {
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 3px; border: 0; color: var(--ink-3); background: transparent; min-height: 48px;
    font: 500 11px/1.4 var(--font-sans); cursor: pointer;
  }
  .dock .router-link-exact-active { font-weight: 700; color: var(--brand); }
  .dock svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.85; stroke-linejoin: round; stroke-linecap: round; }
  .dock .el-dropdown { justify-self: center; }
  .dock .dock-add { min-height: 42px; color: var(--brand-ink); width: 52px; background: var(--brand); border-radius: 17px; }
}
@media (max-width: 410px) {
  .top-actions { gap: 2px; }
  .app:not(.has-dock) .header-brand b { font-size: 18px; }
  .app:not(.has-dock) .header-mark { width: 29px; height: 29px; }
  .header-inner .icon-btn { min-width: 36px; padding-inline: 7px; }
  .header-inner > .mobile-menu { margin-left: -7px; }
}
@media (max-width: 355px) {
  .header-login { padding: 0 10px; }
  .app:not(.has-dock) .bell-wrap { display: none; }
}
</style>
