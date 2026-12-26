<template>
  <div class="inbox-layout" :class="{ embedded, 'chat-workspace': !embedded }">
    <nav class="inbox" aria-label="聊天会话" :aria-busy="loading">
      <header>
        <div>
          <h1>聊天 <span v-if="chatStore.unreadTotal" class="unread-total">{{ chatStore.unreadTotal }}</span></h1>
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
            <el-avatar shape="square" :class="{ group: item.groupName }" :size="44" :src="item.peerAvatar">
              <el-icon v-if="item.groupName"><UserFilled /></el-icon>
              <template v-else>{{ item.peerNickname?.charAt(0) || '同' }}</template>
            </el-avatar>
          </el-badge>
          <div class="body">
            <div class="top">
              <strong><span v-if="item.pinned" title="已置顶">↑ </span><span v-if="item.muted" title="消息免打扰">◌ </span>{{ item.groupName || item.peerNickname || '校园同学' }}</strong>
              <time>{{ formatTime(item.lastMessageTime) }}</time>
            </div>
            <div class="bottom">{{ item.lastMessageSummary || (item.groupName ? '群聊已创建' : '开始一段新对话') }}</div>
          </div>
        </RouterLink>
        <EmptyBox v-if="!loading && !filtered.length" :description="filter ? '没有找到相关会话' : '暂无会话，点击右上角发起聊天'" />
      </div>
    </nav>
    <section v-if="!embedded" class="inbox-placeholder" aria-label="聊天面板">
      <div><el-icon><ChatDotRound /></el-icon><p>选择会话开始聊天</p></div>
    </section>
  </div>
  <StartChatDialog v-if="dialogOpen" @close="dialogOpen = false" />
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { ChatDotRound, Plus, Search, UserFilled } from '@element-plus/icons-vue'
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
.inbox > header { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 20px 16px 14px; min-width: 0; }
.inbox > header > div { min-width: 0; }
.inbox > header .el-button { width: var(--ui-touch); height: var(--ui-touch); flex: none; color: var(--brand-strong); background: var(--brand-soft); border-color: var(--brand-line); }
.inbox > header .el-button:hover { border-color: var(--brand); }
h1 { display: flex; align-items: center; gap: 8px; margin: 0; font-family: var(--font-display); font-weight: 600; font-size: var(--fs-h1); }
.connection-state { display: flex; align-items: center; gap: 6px; margin: 4px 0 0; color: var(--ink-3); font-size: var(--fs-xs); }
.connection-state::before { content: ''; width: 8px; height: 8px; flex: none; border-radius: 50%; background: var(--ink-3); }
.connection-state.online { color: var(--campus-leaf); }
.connection-state.online::before { background: var(--campus-leaf); }
.unread-total { padding: 3px 8px; border-radius: var(--r-pill); background: var(--brand-soft); color: var(--brand-strong); font-family: var(--font-sans); font-size: var(--fs-xs); font-variant-numeric: tabular-nums; }
.search { display: flex; align-items: center; gap: 8px; padding: 0 14px 12px; min-width: 0; }
.contacts-link { display: inline-flex; align-items: center; min-height: var(--ui-touch); padding-inline: 8px; border-radius: var(--r-sm); flex: none; background: var(--campus-leaf-soft); color: var(--campus-leaf); font-size: var(--fs-sm); font-weight: 600; }
.contacts-link:hover { text-decoration: underline; }
.search :deep(.el-input) { min-width: 0; --el-input-height: var(--ui-touch); }
.search :deep(.el-input__wrapper) { min-height: var(--ui-touch); background: var(--surface-2); border-radius: var(--r-sm); }
.conversations { flex: 1; min-height: 0; overflow-y: auto; border-top: 1px solid var(--line); scrollbar-gutter: stable; }
.conversation { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 12px; align-items: center; min-height: 80px; padding: 12px 14px; border-bottom: 1px solid var(--line); color: var(--ink); text-decoration: none; }
.conversation:hover { background: var(--surface-2); }
.conversation.router-link-exact-active { background: var(--brand-soft); box-shadow: inset 3px 0 var(--brand); }
.conversation:focus-visible { outline: 2px solid var(--brand); outline-offset: -2px; }
.conversation :deep(.el-avatar) { border-radius: var(--r-md); background: var(--brand-soft); color: var(--brand-strong); }
.conversation :deep(.el-avatar.group) { background: var(--campus-leaf-soft); color: var(--campus-leaf); font-size: 21px; }
.body { min-width: 0; }
.top { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-width: 0; }
.top strong, .bottom { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.top strong { font-size: var(--fs-body); line-height: 1.5; font-weight: 650; }
time, .bottom { color: var(--ink-3); font-size: var(--fs-xs); }
time { flex: none; font-variant-numeric: tabular-nums; }
.bottom { margin-top: 5px; }
.conversation:has(.el-badge__content:not([style*="display: none"])) .bottom { color: var(--ink-2); }
.inbox-placeholder { display: grid; place-items: center; min-width: 0; background: radial-gradient(ellipse at 55% 40%, var(--campus-warm), var(--paper) 82%); color: var(--ink-3); text-align: center; }
.inbox-placeholder .el-icon { display: grid; place-items: center; font-size: 46px; width: 98px; height: 98px; margin: 0 auto 16px; border-radius: 28px; color: var(--campus-leaf); background: var(--campus-leaf-soft); }
@media (max-width: 820px) {
  .inbox-placeholder { display: none; }
  .inbox > header { padding: 16px 14px 12px; }
}
</style>
