<template>
  <div class="admin-shell" :class="{ 'sidebar-collapsed': collapsed }">
    <div v-if="drawerOpen" class="sidebar-backdrop" aria-hidden="true" @click="closeDrawer()" />
    <!-- ===================== 浅色运营导航 ===================== -->
    <aside id="admin-sidebar" ref="sidebar" class="sidebar" :class="{ 'drawer-open': drawerOpen }"
      :role="drawerOpen ? 'dialog' : undefined" :aria-modal="drawerOpen || undefined"
      :aria-label="drawerOpen ? '管理导航' : undefined">
      <button v-if="drawerOpen" ref="closeButton" type="button" class="icon-btn drawer-close"
        aria-label="关闭管理导航" @click="closeDrawer()">×</button>
      <RouterLink to="/dashboard" class="brand" @click="closeDrawer()" aria-label="梧桐校园 · 后台">
        <img class="brand-mark" :src="base + 'favicon.svg'" alt="" />
        <span class="brand-name">梧桐校园</span>
      </RouterLink>

      <nav class="side-nav" aria-label="管理导航">
        <div v-for="group in visibleGroups" :key="group.label" class="nav-group">
          <h2 v-if="group.label !== '概览'" class="nav-group-label">{{ group.label }}</h2>
          <RouterLink
            v-for="item in group.items"
            :key="item.name"
            :to="{ name: item.name }"
            class="nav-item"
            @click="closeDrawer()"
            :class="{ active: isActive(item.name) }"
            :aria-current="isActive(item.name) ? 'page' : undefined"
            :aria-label="item.meta.menu.label || item.meta.title"
            :title="item.meta.menu.label || item.meta.title"
          >
            <CampusIcon :name="item.meta.menu.icon" />
            <span>{{ item.meta.menu.label || item.meta.title }}</span>
            <em v-if="countFor(item)" class="nav-count" :class="{ hot: item.name === 'ReportList' }">{{ countFor(item) }}</em>
          </RouterLink>
        </div>
      </nav>

      <div class="sidebar-foot">
        <button class="nav-item" title="切换主题" aria-label="切换主题" @click="toggleTheme">
          <CampusIcon :name="dark ? 'sun' : 'moon'" />
          <span>{{ dark ? '浅色模式' : '深色模式' }}</span>
        </button>
      </div>
    </aside>

    <!-- ===================== 主区 ===================== -->
    <div class="main" :inert="drawerOpen || undefined">
      <header class="topbar">
        <button ref="toggleButton" type="button" class="icon-btn" aria-label="切换管理导航"
          aria-controls="admin-sidebar" :aria-expanded="narrow ? drawerOpen : !collapsed" @click="toggleSidebar">
          <CampusIcon :name="narrow ? 'menu' : 'collapse'" :size="20" />
        </button>
        <AdminBreadcrumb :breadcrumbs="breadcrumbs" />
        <form class="topbar-search" role="search" aria-label="顶部全局搜索" @submit.prevent="onGlobalSearch">
          <button aria-label="搜索" type="submit"><CampusIcon name="search" :size="17" /></button>
          <input ref="searchRef" v-model="keyword" type="search" maxlength="80" aria-label="搜索用户、内容或工单 ID"
            placeholder="搜索用户、内容、编号" title="Ctrl / ⌘ + K" />
          <kbd v-if="!keyword">{{ shortcut }} K</kbd>
        </form>
        <div class="top-actions">
          <RouterLink :to="{ name: 'AdminSearch' }" class="icon-btn mobile-search" aria-label="全局搜索" title="全局搜索">
            <CampusIcon name="search" :size="20" />
          </RouterLink>
          <el-dropdown trigger="click" placement="bottom-end" @command="openPendingQueue">
            <button type="button" class="icon-btn" aria-label="待办通知">
              <CampusIcon name="bell" :size="21" />
              <span v-if="pending.failed" class="badge-dot retry" aria-label="待办数更新失败">!</span>
              <span v-else-if="pending.total" class="badge-dot">{{ pending.total }}</span>
            </button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item v-for="queue in queues" :key="queue.key" :command="queue.to">
                  <span class="pending-menu-label">{{ queue.label }}</span>
                  <span class="pending-menu-count">{{ pending.counts ? pending.counts[queue.key] ?? 0 : '—' }}</span>
                </el-dropdown-item>
                <el-dropdown-item v-if="pending.failed" divided command="retry" :disabled="pending.loading">
                  重试更新待办数
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
          <el-dropdown trigger="click" placement="bottom-end" @command="accountAction">
            <button class="bar-profile" type="button" :aria-label="adminAccount + '的账户菜单'">
              <img :src="base + 'images/admin-avatar.svg'" width="36" height="36" alt="" />
              <span><b>{{ adminStore.adminInfo?.nickname || adminAccount || '管理员' }}</b><small>{{ roleText }}</small></span>
              <CampusIcon name="down" :size="15" />
            </button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item disabled>{{ adminAccount }} · {{ roleText }}</el-dropdown-item>
                <el-dropdown-item v-if="adminStore.isSuper" command="admins">管理员账号</el-dropdown-item>
                <el-dropdown-item command="theme">切换主题</el-dropdown-item>
                <el-dropdown-item divided command="logout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </header>

      <main class="content">
        <router-view />
      </main>
    </div>
  </div>
</template>

<script setup>
import CampusIcon from '../components/wt/CampusIcon.vue'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAdminStore } from '../store/admin'
import { useAdminPendingStore } from '../store/adminPending'
import { adminRoutes } from '../router'
import AdminBreadcrumb from './AdminBreadcrumb.vue'
import { adminBreadcrumbs, adminMenu, auditCount, auditTypes, pendingQueues } from './adminNavigation.mjs'
import { searchKeyword } from '../utils/searchQuery.mjs'

const base = import.meta.env.BASE_URL
const dark = ref(document.documentElement.dataset.theme === 'dark')
const shortcut = /Mac/.test(navigator.platform) ? '⌘' : 'Ctrl'
const router = useRouter()
const route = useRoute()
const adminStore = useAdminStore()
const keyword = ref('')
const searchRef = ref()
const pending = useAdminPendingStore()
const queues = pendingQueues(adminRoutes)
let countTimer = null
const media = window.matchMedia('(max-width: 1140px)')
const narrow = ref(media.matches)
const collapsed = ref(false)
const drawerOpen = ref(false)
const sidebar = ref()
const toggleButton = ref()
const closeButton = ref()

function toggleSidebar() {
  if (!narrow.value) {
    collapsed.value = !collapsed.value
    return
  }
  drawerOpen.value = true
  nextTick(() => closeButton.value?.focus())
}

function closeDrawer() {
  if (!drawerOpen.value) return
  drawerOpen.value = false
  nextTick(() => toggleButton.value?.focus())
}

function updateViewport(event) {
  narrow.value = event.matches
  if (!event.matches) closeDrawer()
}

watch(() => route.fullPath, closeDrawer)
watch(() => route.query.q, q => {
  if (route.name === 'AdminSearch') keyword.value = searchKeyword(q)
}, { immediate: true })

function countFor(item) {
  return item.name === 'ActivityAudit' ? auditCount(pending.counts) : pending.counts?.[item.meta.menu.countKey]
}

function accountAction(action) {
  if (action === 'logout') logout()
  if (action === 'theme') toggleTheme()
  if (action === 'admins') router.push({ name: 'AdminList' })
}

const visibleGroups = computed(() => adminMenu(adminRoutes, adminStore.isSuper, adminStore.can))
const breadcrumbs = computed(() => adminBreadcrumbs(route, adminRoutes))

const adminAccount = computed(() => adminStore.adminInfo?.username || adminStore.adminInfo?.nickname || '')

const roleText = computed(() => {
  const role = adminStore.adminInfo?.role
  // 后端角色定义：super=超级管理员 / audit=审核员（与 AdminSaveDTO 角色约束一致）
  return { super: '超级管理员', audit: '审核员' }[role] || role || '管理员'
})

function isActive(name) {
  if (name === 'ActivityAudit' && auditTypes.includes(route.meta.menu?.countKey)) return true
  return name === (route.meta.activeMenu || route.name)
}

function onGlobalSearch() {
  const q = searchKeyword(keyword.value)
  router.push({ name: 'AdminSearch', query: q ? { q } : {} })
}

function toggleTheme() {
  const root = document.documentElement
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
  dark.value = next === 'dark'
  root.dataset.theme = next
  localStorage.setItem('admin_theme', next)
}

function logout() {
  adminStore.logout()
  router.push('/login')
}

function onKeydown(e) {
  if (drawerOpen.value) {
    if (e.key === 'Escape') closeDrawer()
    if (e.key === 'Tab') {
      const links = sidebar.value.querySelectorAll('button, a[href]')
      const first = links[0]
      const last = links[links.length - 1]
      const boundary = e.shiftKey ? first : last
      if (document.activeElement === boundary) {
        e.preventDefault()
        const target = e.shiftKey ? last : first
        target.focus()
      }
    }
    return
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    if (searchRef.value?.offsetParent) searchRef.value.focus()
    else if (route.name === 'AdminSearch') document.getElementById('admin-search-keyword')?.focus()
    else router.push({ name: 'AdminSearch' })
  }
}

function openPendingQueue(target) {
  if (target === 'retry') pending.refresh()
  else router.push(target)
}

onMounted(() => {
  const saved = localStorage.getItem('admin_theme')
  if (saved) document.documentElement.dataset.theme = saved
  adminStore.loadSession().catch(() => {})
  pending.refresh()
  media.addEventListener('change', updateViewport)
  window.addEventListener('keydown', onKeydown)
  // 定时同步其他管理员处理的待办。
  countTimer = window.setInterval(() => pending.refresh(), 30000)
})
onUnmounted(() => {
  media.removeEventListener('change', updateViewport)
  window.removeEventListener('keydown', onKeydown)
  if (countTimer) window.clearInterval(countTimer)
  pending.clear()
})
</script>

<style scoped>
.admin-shell { --sidebar:225px; display:grid; grid-template-columns:var(--sidebar) minmax(0,1fr); min-height:100dvh; }
.sidebar { position:sticky; top:0; height:100dvh; z-index:30; display:flex; flex-direction:column; background:var(--surface); border-right:1px solid var(--line); }
.brand { flex:none; display:flex; align-items:center; gap:9px; min-height:var(--bar-height); padding:0 26px; font-size:22px; letter-spacing:-.6px; font-weight:780; white-space:nowrap; }
.brand-mark { width:39px; height:39px; transform:rotate(-11deg); transition:transform .2s; }
.brand:hover .brand-mark { transform:rotate(6deg); }
.side-nav { flex:1; overflow:auto; padding:12px 15px; }
.nav-group-label { font-size:12px; color:var(--ink-3); font-weight:500; margin:20px 14px 8px; letter-spacing:.4px; }
.nav-item { background:none; border:0; display:flex; gap:13px; align-items:center; width:100%; padding:0 14px; min-height:42px; color:var(--ink-2); white-space:nowrap; border-radius:10px; font-size:14px; font-weight:510; margin-bottom:3px; cursor:pointer; }
.nav-item:hover { background:var(--surface-2); }
.nav-item.active { color:var(--brand); background:var(--brand-soft); font-weight:660; }
.nav-count { margin-left:auto; font:600 12px/20px var(--font-sans); background:var(--surface-3); border-radius:6px; color:var(--ink-3); min-width:23px; padding-inline:6px; text-align:center; }
.nav-count.hot { background:var(--warning-soft); color:var(--warning); }
.active .nav-count { background:var(--surface); color:var(--brand); }
.sidebar-foot { padding-top:10px; border-top:1px solid var(--line); margin:4px 16px 15px; }
.main { min-width:0; }
.content { max-width:1640px; margin:auto; padding:26px var(--gutter) 44px; min-width:0; }
.topbar { position:sticky; top:0; background:var(--surface); box-shadow:inset 0 -1px var(--line); z-index:22; height:var(--bar-height); display:flex; align-items:center; gap:17px; padding:0 var(--gutter); }
.topbar-search,.top-actions,.bar-profile,.icon-btn,.topbar-search button { display:flex; align-items:center; gap:10px; border:0; background:none; color:inherit; }
.icon-btn,.topbar-search button { justify-content:center; cursor:pointer; position:relative; width:36px; height:36px; flex:none; color:var(--ink-2); border-radius:10px; }
.topbar>.icon-btn { margin-left:-8px; }
.icon-btn:hover { background:var(--surface-2); color:var(--brand); }
.topbar-search { gap:3px; margin-left:auto; background:var(--surface-2); border-radius:11px; padding:0 9px 0 3px; width:clamp(220px,19vw,320px); height:38px; }
.topbar-search:focus-within { box-shadow:inset 0 0 0 1px var(--brand); }
.topbar-search input { flex:1; min-width:0; font:inherit; font-size:13px; color:var(--ink); border:0; background:none; outline:none; }
.topbar-search input::placeholder { color:var(--ink-3); }
kbd { background:var(--surface); border:1px solid var(--line); padding:1px 6px; white-space:nowrap; font:500 12px/1.6 var(--font-sans); color:var(--ink-3); border-radius:5px; }
.top-actions { gap:17px; }
.badge-dot { position:absolute; right:5px; top:4px; width:9px; height:9px; font-size:0; border:1px solid var(--surface); background:#ed704c; border-radius:50%; }
.badge-dot.retry { width:15px; height:15px; color:white; font:600 11px/13px var(--font-sans); }
.pending-menu-label { min-width:110px; }
.pending-menu-count { margin-left:auto; font-weight:620; color:var(--brand); }
.bar-profile { padding-left:20px; border-left:1px solid var(--line); cursor:pointer; color:var(--ink); text-align:left; font:14px/1.45 var(--font-sans); }
.bar-profile img { border-radius:50%; }
.bar-profile small,.bar-profile b { display:block; max-width:9em; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.bar-profile small { font-size:11px; color:var(--ink-3); }
.mobile-search { display:none; }
@media(max-height:924px) {
  .nav-item { min-height:38px; margin-bottom:2px; }
  .nav-group-label { margin-top:14px; }
  .sidebar-foot { margin-bottom:8px; }
}
@media(max-width:1210px) {
  .admin-shell { --sidebar:199px; }
  .side-nav { padding-inline:11px; }
  .brand { padding-inline:20px; }
}
@media(min-width:1141px) {
  .sidebar-collapsed { --sidebar:76px; }
  .sidebar-collapsed .side-nav { padding-inline:11px; }
  .sidebar-collapsed :is(.brand,.nav-item) { padding:0; justify-content:center; }
  .sidebar-collapsed :is(.brand-name,.nav-item span,.nav-count) { display:none; }
  .sidebar-collapsed .nav-group-label { font-size:0; border-top:1px solid var(--line); margin:14px 8px; }
}
@media(max-width:1140px) {
  .admin-shell { display:block; }
  .sidebar { position:fixed; inset:0 auto 0 0; transform:translateX(-100%); visibility:hidden; width:min(82vw,260px); transition:visibility .2s,transform .2s; }
  .drawer-open { visibility:visible; transform:none; }
  .drawer-close { position:absolute; right:9px; top:14px; font-size:23px; }
  .sidebar-backdrop { position:fixed; inset:0; background:#12291f59; backdrop-filter:blur(2px); z-index:29; }
  .content { padding-top:20px; }
  .topbar { gap:12px; }
}
@media(max-width:740px) {
  .topbar-search,.bar-profile span,.bar-profile .campus-icon { display:none; }
  .top-actions { gap:7px; margin-left:auto; }
  .mobile-search { display:flex; }
  .bar-profile { border:0; padding-left:6px; }
  .topbar { gap:8px; }
  .content { padding-top:16px; }
}
</style>
