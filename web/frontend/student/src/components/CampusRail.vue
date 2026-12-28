<script setup>
import { onMounted, ref } from 'vue'
import { listNotice } from '../api/notice'
import { formatDate } from '../utils/date'
import CampusIcon from './wt/CampusIcon.vue'

const notices = ref([])
const status = ref('loading')
const services = [
  ['compass', '校园向导', '/ai/chat?mode=guide'],
  ['swap', '我的预约', '/idle/appointments'],
  ['edit', '你画我猜', '/draw-guess'],
  ['chat', '我的私信', '/chat']
]
async function load() {
  status.value = 'loading'
  try {
    const result = await listNotice({ pageNum: 1, pageSize: 3 })
    notices.value = result.list || []
    status.value = 'ready'
  } catch {
    status.value = 'error'
  }
}
onMounted(load)
</script>
<template>
  <aside class="campus-rail">
    <RouterLink class="hero-3d" to="/campus-3d" aria-label="探索 3D 校园">
      <img src="/images/campus/map.webp" alt="" />
      <span><b>校园漫游</b><small>集美校区</small><i><CampusIcon name="arrow" :size="20" /></i></span>
    </RouterLink>
    <section>
      <header><h2>校园公告</h2><RouterLink to="/notice">全部<CampusIcon name="next" :size="15" /></RouterLink></header>
      <RouterLink v-for="n in notices" :key="n.id" :to="'/notice/detail/' + n.id" class="bullet" :title="n.title">
        <span>{{ n.title }}</span><time v-if="n.publishTime" :datetime="n.publishTime">{{ formatDate(n.publishTime).slice(5).replace('-', '.') }}</time>
      </RouterLink>
      <p v-if="status === 'error'">公告加载失败 <button class="text-btn" type="button" @click="load">重试</button></p>
      <p v-else-if="!notices.length">{{ status === 'loading' ? '正在加载…' : '暂无新公告' }}</p>
    </section>
    <section class="services">
      <h2>常用服务</h2>
      <RouterLink v-for="[icon,label,url] in services" :key="url" :to="url"><CampusIcon :name="icon" :size="20" />{{ label }}</RouterLink>
    </section>
    <slot />
  </aside>
</template>
<style scoped>
.campus-rail { display: grid; min-width: 0; gap: 22px; grid-template-columns: minmax(0,1fr); }
.hero-3d,section { border-radius: 19px; overflow: hidden; min-width: 0; }
.hero-3d { position: relative; display: block; aspect-ratio: 2.28; background: #d5f5dd; color: #113e29; container-type: inline-size; }
.hero-3d img { position: absolute; inset: 0 auto 0 5%; width: 108%; max-width: none; height: 100%; transition: transform .3s; }
.hero-3d::before { content: ''; position: absolute; z-index: 1; inset: 0; background: linear-gradient(90deg,#d4f3df 1%,#d4f3df00 43%); }
.hero-3d:hover img { transform: translateX(-1%) scale(1.03); }
.hero-3d span { position: absolute; left: 7%; top: 14%; z-index: 1; }
.hero-3d b { display: block; font-size: 5.8cqi; font-weight: 750; }
.hero-3d small { display: block; font-size: 3.8cqi; margin-top: 1cqi; }
.hero-3d i { display: grid; place-items: center; margin-top: 4cqi; width: 9cqi; aspect-ratio: 1; background: #ffffffde; border-radius: 50%; }
section { padding: 22px clamp(17px,1.85vw,27px); background: var(--surface); border: 1px solid var(--line); }
h2 { font-size: clamp(18px,1.5vw,20px); font-weight: 700; letter-spacing: -.02em; }
header,header a,.bullet,.services a { display: flex; align-items: center; gap: 5px; }
header,.bullet { justify-content: space-between; }
header { margin-bottom: 10px; }
header a,time,p { color: var(--ink-3); font-size: 13px; }
.bullet,.services a { font-size: 14px; gap: 10px; padding: 9px 0; color: var(--ink); }
.bullet span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bullet time { font-family: Arial, sans-serif; }
.services { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.services h2 { grid-column: 1/-1; margin-bottom: 6px; }
.services svg,section a:hover { color: var(--brand); }
@media(max-width:1190px) {
  .campus-rail { gap: 18px; }
  section { padding: 17px; }
  .services a,.bullet { font-size: 13px; gap: 6px; }
}
@media(min-width:701px) and (max-width:940px) {
  .campus-rail { grid-template-columns: repeat(2,minmax(0,1fr)); }
  .hero-3d { align-self: center; }
}
@media(max-width:700px) {
  .campus-rail { gap: 16px; }
}
</style>
