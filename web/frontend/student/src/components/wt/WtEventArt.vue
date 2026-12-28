<script setup>
// A local illustrated cover for listings without an uploaded photo.
import { computed } from 'vue'

const props = defineProps({
  item:  { type: Object, required: true }, // 活动对象：{ id, category, title, ... }
  large: { type: Boolean, default: false },
})

// 分类关键词 → 视觉类型（保留原型 6 套视觉）
function clsByCategory(cat = '') {
  const c = String(cat)
  if (/音乐|文艺|娱乐|歌|晚会的?/.test(c)) return 'music'
  if (/运动|体育|篮球|足球|球|竞赛|比赛|夜跑|跑步|马拉松/.test(c)) return c.includes('跑') ? 'running' : 'sport'
  if (/志愿|公益|敬老|服务|募捐/.test(c)) return 'volunteer'
  if (/学习|读书|阅读|讲座|学业|考研|英语/.test(c)) return 'reading'
  if (/创意|灵感|工作坊|设计|竞赛组队|组队/.test(c)) return 'ideas'
  return 'ideas'
}

const v = computed(() => {
  const { category, title } = props.item
  return {
    cls: clsByCategory(category || title),
    word: title,
    note: category || '梧桐校园'
  }
})

const GRAPHICS = {
  music: '<circle cx="128" cy="104" r="84" fill="currentColor"/><g fill="none" stroke="#ffdcc2" opacity=".4"><circle cx="128" cy="104" r="65"/><circle cx="128" cy="104" r="49"/><circle cx="128" cy="104" r="31"/></g><circle cx="128" cy="104" r="18" fill="#ffdcc2"/><circle cx="128" cy="104" r="5" fill="currentColor"/><path d="M186 18h18v96l-42 20" stroke="#19243d" stroke-width="8" fill="none"/>',
  sport: '<circle cx="128" cy="103" r="79" fill="currentColor"/><g stroke="#ffd69c" stroke-width="3" fill="none"><circle cx="128" cy="103" r="69"/><path d="M49 103h158M128 24v158M69 48c91 12 91 98 0 110M187 48c-91 12-91 98 0 110"/></g>',
  volunteer: '<path d="M126 172 59 108C-10 40 91 0 126 60c35-60 136-20 67 48Z" fill="currentColor"/><path d="M68 181c50-27 87-27 129 0" stroke="#345d50" stroke-width="7" fill="none"/>',
  reading: '<path d="m49 41 78 19 78-19v125l-78 19-78-19Z" fill="currentColor"/><path d="M127 60v125M65 67l46 11M65 89l46 11M65 111l46 11M143 78l46-11M143 100l46-11" stroke="#e5e5ff" stroke-width="4" fill="none"/>',
  running: '<path d="M24 153c31-96 133-116 173-34s-86 100-92 28 65-83 83-26" fill="none" stroke="currentColor" stroke-width="24"/><path d="M32 153c24-90 120-103 153-37" fill="none" stroke="#e8f3c6" stroke-width="3"/>',
  ideas: '<path d="m126 13 23 57 59-20-28 56 49 38-62 6-3 63-38-49-44 44 5-63-61-13 55-32-22-59 58 27Z" fill="currentColor"/>',
}
</script>

<template>
  <div class="event-art" :class="[v.cls, { large }]">
    <div v-if="large" class="event-art-copy">
      <span>{{ v.note }}</span>
      <strong>{{ v.word }}</strong>
    </div>
    <svg class="event-graphic" viewBox="0 0 250 220" aria-hidden="true" v-html="GRAPHICS[v.cls]"></svg>
  </div>
</template>

<style scoped>
/* —— 封面印刷色（深色主题下保持实物感，不随主题变量） —— */
.event-art {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  background: #ffdf8c;
  color: #194831;
  container-type: inline-size;
}
.event-art-copy {
  position: relative;
  z-index: 1;
  padding: 8%;
  width: 90%;
}
.event-art-copy > span {
  display: block;
  font-size: clamp(12px, 3.5cqi, 18px);
  font-weight: 550;
}
.event-art-copy strong {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  overflow-wrap: anywhere;
  text-wrap: balance;
  font-size: clamp(22px, 8cqi, 44px);
  font-weight: 800;
  letter-spacing: -.02em;
  line-height: 1.26;
  margin-top: 3%;
}
.event-graphic {
  position: absolute;
  inset: 50% auto auto 50%;
  width: 72%;
  height: 72%;
  color: #176348;
  transform: translate(-50%, -50%) rotate(-12deg);
}
.large .event-graphic { inset: auto -11% -14% auto; transform: rotate(-12deg); width: 62%; height: auto; }
.event-art.sport { background: #d6f4de; color: #13452d; }
.sport .event-graphic { color: #e9833f; }
.event-art.volunteer { background: #f9e1d9; color: #783421; }
.volunteer .event-graphic { color: #da6943; }
.event-art.reading { background: #e4e9f6; color: #243e59; }
.reading .event-graphic { color: #526e96; }
.event-art.running { background: #e8efdb; color: #334b22; }
.running .event-graphic { color: #60864a; }
.event-art.ideas { background: #ffefbb; color: #704915; }
.ideas .event-graphic { color: #edac26; }
</style>
