<script setup>
import { computed, onMounted, ref } from 'vue'
import { calendarDays } from '../utils/calendarDays.mjs'
import PlaceLink from './PlaceLink.vue'
import { taskTarget } from '../utils/agenda.mjs'
const props = defineProps({ week:Object, inChat:Boolean, signup:Boolean, busy:Boolean })
const emit = defineEmits(['prepare'])
const panel = ref()
const expanded = ref(false)
onMounted(() => {
  if (!props.inChat) return
  const chat = panel.value.closest('.ai-chat')
  if (chat) chat.scrollTop += panel.value.getBoundingClientRect().top - chat.getBoundingClientRect().top - 10
})
const today = computed(() => calendarDays(props.week)[0].items.filter(t => t.signupStatus === 1))
</script>
<template>
  <aside ref="panel" class="brief" aria-label="今日简报">
    <div class="head"><h3>今日简报</h3><RouterLink v-if="inChat" to="/activity/my-signup?tab=schedule">查看完整日程 ↗</RouterLink><RouterLink v-else to="/ai/chat?mode=guide&q=结合我的日程，规划未来七天可以报名的活动">请向导规划本周 ↗</RouterLink></div>
    <template v-if="inChat">
      <div v-for="item in today" :key="item.key || item.activityId" class="pick">
        <RouterLink :to="taskTarget(item)">{{ item.startTime.slice(0,10)<week.from ? '进行中' : item.startTime.slice(11,16) }}　{{ item.title }}</RouterLink>
        <PlaceLink :location="item.location" />
      </div>
      <p v-if="!today.length">今天没有已确认的安排。</p>
      <RouterLink v-if="week.reviewCount" to="/ai/wrong">复习 {{ week.reviewCount }} 道错题 ↗</RouterLink>
    </template>
    <p v-else>今天有 {{ today.length }} 项已确认安排，{{ week.reviewCount }} 道错题待复习。{{ week.urgent.length ? '另有 ' + week.urgent.length + ' 项待处理。' : '' }}</p>
    <div class="brief-items">
      <RouterLink v-for="t in week.urgent" :key="t.key" :to="taskTarget(t)" class="urgent">{{ t.title }} · {{ t.kind==='offer' ? t.startTime.slice(5,16).replace('T',' ')+' 前确认' : '查看邀请' }}</RouterLink>
    </div>
    <template v-if="week.suggestions?.length">
      <h4>本周可参加</h4>
      <div v-for="pick in week.suggestions.slice(0, expanded ? 8 : 3)" :key="pick.activityId" class="pick">
        <RouterLink :to="'/activity/detail/' + pick.activityId">
          <b>{{ pick.title }}</b><small>{{ pick.startTime.slice(5,16).replace('T',' ') }} · {{ pick.affinity ? '你关注过同类活动' : '与已知安排不冲突' }}</small>
        </RouterLink>
        <div class="brief-items">
          <PlaceLink :location="pick.location" />
          <button v-if="signup" type="button" class="text-btn" :disabled="busy" @click="emit('prepare',pick)">生成报名卡</button>
        </div>
      </div>
      <button v-if="inChat && week.suggestions.length > 3" type="button" class="text-btn" :aria-expanded="expanded" @click="expanded = !expanded">
        {{ expanded ? '收起' : '展开其余 ' + (week.suggestions.length - 3) + ' 场活动' }}
      </button>
    </template>
  </aside>
</template>
<style scoped>
.brief { padding:16px 18px; border-radius:16px; margin:15px 0; background:var(--brand-soft); color:var(--ink); font-size:14px; }
.head,.pick,.brief-items { display:flex; align-items:center; flex-wrap:wrap; justify-content:space-between; gap:8px; }
.head h3,.brief p { margin:0; }
.brief p,.brief h4 { margin:8px 0; }
.brief a { color:var(--brand-strong); overflow-wrap:anywhere; }
.pick { padding:10px 0; border-top:1px solid var(--brand-line); }
.pick small { display:block; color:var(--ink-2); margin-top:4px; }
.brief .urgent { background:var(--surface); padding:8px 12px; border-radius:9px; color:var(--campus-clay); }
</style>
