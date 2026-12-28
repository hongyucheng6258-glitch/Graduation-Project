<script setup>
import { computed, ref, watch } from 'vue'
import { firstContentImage } from '../../utils/content-assets.mjs'
import { formatTime } from '../../utils/date'
import CampusIcon from './CampusIcon.vue'

const props = defineProps({
  items: { type: Array, required: true },
  archive: Boolean,
  loading: Boolean
})
const slide = ref(0)
const broken = ref(false)
const isConcert = item => /草地音乐节|草坪音乐|草地音乐|草坪开放麦/.test(item.title)
const events = computed(() => {
  const rows = [...props.items]
  const featured = rows.findIndex(isConcert)
  if (featured > 0) rows.unshift(...rows.splice(featured, 1))
  return rows
})
const event = computed(() => events.value[slide.value])
const concert = computed(() => event.value && isConcert(event.value))
const art = computed(() => concert.value ? '/images/campus/music.webp'
  : (!broken.value && event.value && firstContentImage(event.value)) || '/images/campus/map.webp')
const link = computed(() => event.value ? '/activity/detail/' + event.value.id : '/activity')
const time = computed(() => formatTime(event.value?.startTime).slice(5, 16).replace('-', '月').replace(' ', '日 ') || '时间待定')
const action = computed(() => !event.value ? '浏览活动' : props.archive ? '查看回顾' : event.value.canSignup ? '立即报名' : '活动详情')
watch(events, () => { slide.value = 0 })
watch(event, () => { broken.value = false })
function step(delta) {
  const size = events.value.length
  if (size) slide.value = (slide.value + size + delta) % size
}
</script>

<template>
  <section class="campus-hero" :class="{ concert }" aria-label="校园活动精选"
    @keydown.left.prevent="step(-1)" @keydown.right.prevent="step(1)">
    <RouterLink class="poster" :to="link" :aria-label="(event?.title || '校园活动') + '，' + action">
      <div class="art"><img :key="art" :src="art" alt="" fetchpriority="high" @error="broken = true" /></div>
      <div class="eyebrow">
        <CampusIcon :name="concert ? 'music' : 'calendar'" />
        <b>{{ archive ? '往期回顾' : '校园活动' }}</b>
        <h1 v-if="concert">{{ event.title }}</h1>
        <span v-else>{{ event?.category || '梧桐校园' }}</span>
      </div>
      <h1 v-if="!concert" class="headline">{{ event?.title || (loading ? '校园活动' : '课表之外，去校园走走') }}</h1>
      <div class="meta" aria-live="polite">
        <template v-if="event">
          <span><CampusIcon name="calendar" />{{ time }}</span>
          <span><CampusIcon name="pin" />{{ event.location || '地点待定' }}</span>
        </template>
        <span v-else>{{ loading ? '正在加载活动…' : '发现活动，或发起自己的邀约' }}</span>
      </div>
      <span class="cta">{{ action }}<CampusIcon name="arrow" /></span>
    </RouterLink>
    <div class="pager" v-if="events.length > 1">
      <button type="button" aria-label="上一场活动" @click="step(-1)"><CampusIcon name="prev" :size="16" /></button>
      <span>{{ slide + 1 }} / {{ events.length }}</span>
      <button type="button" aria-label="下一场活动" @click="step(1)"><CampusIcon name="next" :size="16" /></button>
    </div>
  </section>
</template>

<style scoped>
.campus-hero {
  position: relative; min-width: 0; overflow: hidden; width: 100%;
  container-type: inline-size; border-radius: 19px; aspect-ratio: 2.64;
  background: #103f32; isolation: isolate;
}
.poster { position: absolute; inset: 0; color: white; }
.poster:focus-visible { outline-offset: -4px; }
.art,.art::after { position: absolute; inset: 0; z-index: -1; }
.art img { width: 100%; height: 100%; object-fit: fill; }
.campus-hero:not(.concert) .art img { width: 67%; margin-left: auto; object-fit: cover; }
.campus-hero:not(.concert) .art::after { content: ''; background: linear-gradient(90deg,#103f32 33%,#103f32dd 43%,transparent 77%); z-index: 0; }
.concert .poster { color: #103d27; }
.eyebrow,.meta,.headline,.cta { position: absolute; left: 4.8%; }
.eyebrow,.meta,.meta span,.cta,.pager,.pager button { display: flex; align-items: center; }
.eyebrow { top: 9%; gap: .6em; font-size: 1.62cqi; font-weight: 550; width: 43%; }
.eyebrow b { white-space: nowrap; font-weight: 750; }
.eyebrow span,.eyebrow h1 { font: inherit; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; border-left: 1px solid currentColor; padding-left: .8em; line-height: 1.25; }
.eyebrow svg,.meta svg { width: 1.15em; height: 1.15em; flex: none; }
.headline { top: 24%; max-width: 48%; font-size: 4.6cqi; text-wrap: balance; line-height: 1.28; letter-spacing: -.04em; }
.headline,.meta span { overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow-wrap: anywhere; }
.meta { top: 64%; font-size: 1.55cqi; font-weight: 590; gap: 1em; max-width: 32%; }
.meta span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block; }
.meta span:first-child { flex-shrink: 0; }
.meta svg { display: inline-block; vertical-align: -.2em; margin-right: .32em; }
.cta { top: 77.5%; background: #ffec95; color: #153824; height: 13.5%; padding: 0 1.5em; border-radius: 24px; font-size: 1.75cqi; font-weight: 620; gap: .85em; }
.concert .cta { background: #103f2a; color: white; }
.cta svg { width: 1.2em; stroke-width: 2.1; transition: transform .2s; }
.poster:hover .cta svg { transform: translateX(4px); }
.pager { position: absolute; right: 2.4%; bottom: 5.5%; border-radius: 25px; background: #102317a6; color: white; backdrop-filter: blur(10px); font: 550 13px Arial,sans-serif; }
.pager button { width: 34px; height: 34px; border: 0; border-radius: 50%; background: none; color: inherit; justify-content: center; cursor: pointer; }
.pager button:hover { background: #ffffff38; }
@media(max-width:1190px) {
  .campus-hero { border-radius: 16px; }
  .cta { font-size: 2cqi; }
  .eyebrow,.meta { font-size: 1.69cqi; }
  .meta { max-width: 33%; gap: .7em; }
}
@media(max-width:700px) {
  .campus-hero { aspect-ratio: auto; background: var(--surface); box-shadow: 0 0 0 1px var(--line); }
  .poster { position: relative; display: grid; grid-template-columns: minmax(0,1fr) auto; align-items: center; }
  .art { position: relative; grid-column: 1/-1; aspect-ratio: 2.48; }
  .eyebrow { top: 3.1cqi; font-size: clamp(10px,2.45cqi,13px); width: 44%; }
  .headline { top: 13cqi; font-size: 4.9cqi; }
  .meta,.cta { position: static; }
  .meta { display: block; margin: 11px 0 11px 14px; max-width: none; min-width: 0; font-size: 13px; color: var(--ink); }
  .meta span + span { font-weight: 450; font-size: 12px; color: var(--ink-3); margin-top: 3px; }
  .cta,.concert .cta { height: 38px; padding: 0 16px; gap: 6px; font-size: 14px; margin: 0 14px 0 6px; color: var(--brand-ink); background: var(--brand); }
  .pager { bottom: auto; top: 30.5cqi; right: 3%; font-size: 11px; }
  .pager button { width: 8cqi; height: 8cqi; }
}
</style>
