<template>
  <div class="inbox-layout" :class="{ embedded, 'chat-workspace': !embedded }">
    <nav class="inbox" aria-label="聊天会话" :aria-busy="loading">
      <header>
        <div>
          <h1><span class="campus-heading">聊天</span> <span v-if="chatStore.unreadTotal" class="unread-total">{{ chatStore.unreadTotal }}</span></h1>
          <p class="connection-state" :class="{ online: chatStore.connected }">{{ connectionText }}</p>
        </div>
        <el-button circle aria-label="发起聊天" title="发起聊天" @click="dialogOpen = true">
          <el-icon><Plus /></el-icon>
        </el-button>
      </header>
      <div class="search">
        <RouterLink class="contacts-link" to="/friends">通讯录</RouterLink>
        <el-input v-model="filter" :prefix-icon="Search" placeholder="搜索会话" aria-label="搜索会话" clearable />
      </div>
      <div class="conversations" v-loading="loading">
        <RouterLink v-for="item in filtered" :key="item.id" class="conversation" :to="`/chat/${item.id}`">
          <el-badge :value="item.unreadCount" :max="99" :hidden="item.muted || !item.unreadCount">
            <el-avatar :class="{ group: item.groupName }" :size="46" :src="item.groupName ? item.peerAvatar : campusAvatar(item.peerAvatar, item.peerNickname)">
              <el-icon v-if="item.groupName"><UserFilled /></el-icon>
              <template v-else>{{ item.peerNickname?.charAt(0) || '同' }}</template>
            </el-avatar>
          </el-badge>
          <div class="body">
            <div class="top">
              <strong>
                <el-icon v-if="item.pinned" title="已置顶"><Top /></el-icon>
                <el-icon v-if="item.muted" title="消息免打扰"><MuteNotification /></el-icon>
                {{ item.groupName || item.peerNickname || '校园同学' }}
              </strong>
              <time>{{ formatTime(item.lastMessageTime) }}</time>
            </div>
            <div class="bottom">{{ item.lastMessageSummary || (item.groupName ? '群聊已创建' : '开始一段新对话') }}</div>
          </div>
        </RouterLink>
        <EmptyBox v-if="!loading && !filtered.length" :description="filter ? '没有找到相关会话' : '暂无会话，点击右上角发起聊天'" />
      </div>
    </nav>
    <section v-if="!embedded" class="inbox-placeholder" aria-label="聊天面板">
      <div class="welcome">
        <div class="people" aria-hidden="true">
          <img v-for="n in [3, 2, 1]" :key="n" :src="'/images/campus/avatar-' + n + '.svg'" alt="" />
        </div>
        <p>选择会话开始聊天</p>
        <button type="button" class="btn primary" @click="dialogOpen = true"><el-icon><Plus /></el-icon>发起新会话</button>
      </div>
    </section>
  </div>
  <StartChatDialog v-if="dialogOpen" @close="dialogOpen = false" />
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { campusAvatar } from '../../utils/campusAvatar.mjs'
import { MuteNotification, Top, Plus, Search, UserFilled } from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import EmptyBox from '../../components/EmptyBox.vue'
import StartChatDialog from '../../components/chat/StartChatDialog.vue'
import { useChatStore } from '../../store/chat'

defineProps({ embedded: Boolean })

const chatStore = useChatStore()
const loading = ref(false)
const dialogOpen = ref(false)
const filter = ref('')
const connectionText = computed(() => {
  if (chatStore.connected) return '实时在线'
  return chatStore.socketState === 'connecting' ? '正在连接' : '实时连接暂不可用'
})
const filtered = computed(() => {
  const term = filter.value.trim().toLocaleLowerCase()
  return chatStore.conversations.filter((item) => !term
    || [item.groupName, item.peerNickname, item.lastMessageSummary]
      .some((value) => value?.toLocaleLowerCase().includes(term)))
})

function formatTime(value) {
  if (!value) return ''
  const time = dayjs(value)
  return time.format(time.isSame(dayjs(), 'day') ? 'HH:mm' : 'MM-DD')
}

onMounted(async () => {
  loading.value = true
  try {
    await chatStore.loadConversations()
  } catch (error) {
    ElMessage.error(error.message || '会话加载失败')
  } finally {
    loading.value = false
  }
})
</script>

<style src="./chatWorkspace.css"></style>

<style scoped>
.inbox { min-width: 0; min-height: 0; display: flex; flex-direction: column; background: var(--surface); color: var(--ink); }
.inbox > header { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 20px 20px 14px; min-width: 0; }
.inbox > header > div { min-width: 0; }
.inbox > header .el-button { width: var(--ui-touch); height: var(--ui-touch); flex: none; color: var(--brand-ink); background: var(--brand); border-color: var(--brand); font-size: 19px; }
.inbox > header .el-button:hover { background: var(--brand-strong); }
h1 { display: flex; align-items: center; gap: 8px; margin: 0; font-family: var(--font-display); font-weight: 600; font-size: var(--fs-h1); }
.connection-state { display: flex; align-items: center; gap: 6px; margin: 4px 0 0; color: var(--ink-3); font-size: var(--fs-xs); }
.connection-state::before { content: ''; width: 8px; height: 8px; flex: none; border-radius: 50%; background: var(--ink-3); }
.connection-state.online { color: var(--campus-leaf); }
.connection-state.online::before { background: var(--campus-leaf); }
.unread-total { padding: 3px 8px; border-radius: var(--r-pill); background: var(--brand-soft); color: var(--brand-strong); font-family: var(--font-sans); font-size: var(--fs-xs); font-variant-numeric: tabular-nums; }
.search { display: flex; flex-direction: row-reverse; align-items: center; gap: 10px; padding: 0 18px 16px; min-width: 0; }
.contacts-link { display: inline-flex; align-items: center; min-height: var(--ui-touch); padding-inline: 5px; flex: none; color: var(--brand); font-size: var(--fs-sm); font-weight: 600; }
.contacts-link:hover { text-decoration: underline; }
.search :deep(.el-input) { min-width: 0; --el-input-height: var(--ui-touch); }
.search :deep(.el-input__wrapper) { min-height: var(--ui-touch); background: var(--surface-2); border-radius: var(--r-pill); padding-inline: 14px; }
.conversations { flex: 1; min-height: 0; overflow-y: auto; border-top: 1px solid var(--line); scrollbar-gutter: stable; }
.conversation { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 12px; align-items: center; min-height: 80px; padding: 14px 18px; color: var(--ink); text-decoration: none; }
.conversation:hover { background: var(--surface-2); }
.conversation.router-link-exact-active { background: var(--brand-soft); box-shadow: inset 3px 0 var(--brand); }
.conversation:focus-visible { outline: 2px solid var(--brand); outline-offset: -2px; }
.conversation :deep(.el-avatar) { border-radius: 50%; background: var(--brand-soft); color: var(--brand-strong); }
.conversation :deep(.el-avatar.group) { background: var(--campus-leaf-soft); color: var(--campus-leaf); font-size: 21px; }
.body { min-width: 0; }
.top { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-width: 0; }
.top strong, .bottom { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.top strong { font-size: var(--fs-body); line-height: 1.5; font-weight: 650; }
time, .bottom { color: var(--ink-3); font-size: var(--fs-xs); }
time { flex: none; font-variant-numeric: tabular-nums; }
.bottom { margin-top: 5px; }
.conversation:has(.el-badge__content:not([style*="display: none"])) .bottom { color: var(--ink-2); }
.top strong .el-icon { vertical-align: -.12em; color: var(--brand); margin-right: 3px; }
.inbox-placeholder { display: grid; place-items: center; min-width: 0; color: var(--ink-3); text-align: center; background: var(--paper); }
.people { display: flex; align-items: center; justify-content: center; padding-bottom: 28px; }
.people img { width: 80px; border-radius: 50%; outline: 5px solid var(--paper); transform: rotate(-10deg); }
.people img + img { margin-left: -11px; }
.people img:nth-child(2) { z-index: 1; width: 98px; transform: translateY(-7px); }
.people img:last-child { transform: rotate(12deg); }
.welcome p { font-size: var(--fs-h3); margin-bottom: 20px; font-weight: 600; color: var(--ink); }
.welcome button { min-height: var(--ui-touch); padding-inline: 20px; font-size: var(--fs-sm); }
@media (max-width: 820px) {
  .inbox-placeholder { display: none; }
  .inbox > header { padding: 16px 14px 12px; }
}
</style>
