<template>
  <section class="chat-workspace open-room" aria-label="聊天会话与消息">
    <ConversationList embedded />
    <ChatRoomPanel :key="conversationId" :conversation-id="conversationId" />
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import ConversationList from './ConversationList.vue'
import ChatRoomPanel from '../../components/chat/ChatRoomPanel.vue'

const route = useRoute()
const conversationId = computed(() => Number(route.params.conversationId))
</script>
