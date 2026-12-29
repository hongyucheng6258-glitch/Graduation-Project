<script setup>
import { computed, watch, ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { survey, clamp } from '../../features/xmut/grounds.mjs'
import request from '../../api/request'
import { useRoute } from 'vue-router'
import { resolvePlace, lookupPlaces } from '../../utils/placeLinks.mjs'
import { categories } from '../../features/xmut/places.mjs'
import MapBase from './MapBase.vue'
import Icon from './WalkIcon.vue'

const props = defineProps({ frame: Object, initial: Object, search: Boolean })
const emit = defineEmits(['close', 'go', 'orbit'])
const box = ref(),
  input = ref(),
  w = ref(700),
  h = ref(660)
const selected = ref(props.initial),
  category = ref('全部'),
  query = ref(''),
  preference = ref('short')
const rotation = ref(0),
  zoom = ref(1),
  x = ref(100),
  z = ref(-105)
const colors = {
  地标: '#c06d39',
  教学: '#31746c',
  生活: '#776990',
  餐饮: '#c96939',
  运动: '#467cb1',
  交通: '#4e7880',
}
const route = useRoute()
const layers = { all:'地点', activity:'活动', lost:'失物招领' }
const layer = ref(Object.hasOwn(layers,route.query.layer) ? route.query.layer : 'all')
const markers = ref([])
const serviceState = ref('加载中')
async function loadMarkers() {
  try {
    const rows = await request.get('/discovery/map',{silent:true, skipMaintenanceRedirect:true})
    markers.value = rows.map(row => ({...row, point:resolvePlace(row.location)})).filter(row => row.point)
    serviceState.value = ''
  } catch { serviceState.value = '活动与失物暂时无法加载' }
}
const groups = computed(() => {
  const byPlace = new Map()
  for (const row of markers.value) {
    if (layer.value==='activity' && row.kind!=='activity' || layer.value==='lost' && row.kind==='activity') continue
    const id=row.point.id
    if (!byPlace.has(id)) byPlace.set(id,[])
    byPlace.get(id).push(row)
  }
  return byPlace
})
const results = computed(() => lookupPlaces(query.value).filter(p =>
  (category.value==='全部' || p.category===category.value) && (layer.value==='all' || groups.value.has(p.id))))
function setLayer(value) {
  layer.value=value
  query.value=''
  filter('全部')
}
const base = computed(() => Math.min(w.value / 1120, h.value / 1270))
const scale = computed(() => zoom.value * base.value)
const north = computed(() => rotation.value - survey.rotation)
const pixels = computed(() => [2, 5, 10, 20, 50, 100, 200, 500].find((v) => v * scale.value >= 52) || 500)
function path(points) {
  return points.map((p) => p.x + ',' + p.z).join(' ')
}
function point(a, b) {
  const t = rotation.value,
    s = scale.value,
    u = a - x.value,
    v = b - z.value
  return [
    w.value / 2 + s * (u * Math.cos(t) - v * Math.sin(t)),
    h.value / 2 + s * (u * Math.sin(t) + v * Math.cos(t)),
  ]
}
function world(dx, dy) {
  const t = rotation.value,
    s = scale.value
  return [(dx * Math.cos(t) + dy * Math.sin(t)) / s, (dy * Math.cos(t) - dx * Math.sin(t)) / s]
}
const pins = computed(() => {
  const list = selected.value
    ? [selected.value, ...results.value.filter((p) => p.id !== selected.value.id)]
    : results.value
  const labels = [],
    out = []
  for (const p of list) {
    const [u, v] = point(p.buildingX, p.buildingZ)
    if (u < -10 || v < -10 || u > w.value + 10 || v > h.value + 10) continue
    const width = p.name.length * 13 + 15
    const label =
      u > width / 2 &&
      u < w.value - width / 2 &&
      v > 32 &&
      labels.every((a) => Math.abs(v - a.v) > 48 || Math.abs(u - a.u) > (width + a.width) / 2 + 10)
    if (label) labels.push({ u, v, width })
    out.push({ p, u, v, label, selected: selected.value?.id === p.id })
  }
  return out.reverse()
})
const me = computed(() => point(props.frame.x, props.frame.z))
function center(nx, nz) {
  x.value = clamp(nx, -500, 715)
  z.value = clamp(nz, -745, 530)
}
function all() {
  center(100, -105)
  zoom.value = 1
  rotation.value = 0
}
function here() {
  center(props.frame.x, props.frame.z)
  zoom.value = Math.max(zoom.value, 4.1)
}
function confirmSearch(event) {
  // The first Enter can confirm a Chinese IME candidate, not a place.
  if (event.isComposing || event.keyCode === 229) return
  event.preventDefault()
  if (results.value.length) select(results.value[0])
}
function showList() {
  select(null)
  all()
}
function select(place) {
  selected.value = place
  input.value?.blur()
  if (!place) return
  center(place.buildingX, place.buildingZ)
  zoom.value = Math.max(zoom.value, 3.5)
}
function filter(c) {
  category.value = c
  selected.value = null
  all()
}
watch(query, () => {
  selected.value = null
  all()
})
function magnify(f, dx = 0, dy = 0) {
  const [a, b] = world(dx, dy)
  zoom.value = clamp(zoom.value * f, 0.72, 21)
  const [c, d] = world(dx, dy)
  center(x.value + a - c, z.value + b - d)
}
function wheel(e) {
  const r = box.value.getBoundingClientRect()
  magnify(
    Math.exp(-clamp(e.deltaY, -200, 200) * 0.0035),
    e.clientX - r.left - w.value / 2,
    e.clientY - r.top - h.value / 2,
  )
}
let observer
const pointers = new Map()
function down(e) {
  if (e.button !== 0) return
  e.currentTarget.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
}
function drag(e) {
  const p = pointers.get(e.pointerId)
  if (!p) return
  const dx = e.clientX - p.x,
    dy = e.clientY - p.y
  if (pointers.size === 2) {
    const q = Array.from(pointers.values()).find((v) => v !== p)
    const a = p.x - q.x,
      b = p.y - q.y
    magnify(Math.hypot(a + dx, b + dy) / Math.max(1, Math.hypot(a, b)))
    rotation.value += Math.atan2(b + dy, a + dx) - Math.atan2(b, a)
  }
  const [a, b] = world(dx / pointers.size, dy / pointers.size)
  center(x.value - a, z.value - b)
  p.x = e.clientX
  p.y = e.clientY
}
function go(what) {
  emit('go', selected.value, what, preference.value)
}
onMounted(() => {
  loadMarkers()
  observer = new ResizeObserver(([e]) => {
    w.value = e.contentRect.width
    h.value = e.contentRect.height
  })
  observer.observe(box.value)
  if (props.initial) select(props.initial)
  if (props.search || (!props.initial && !matchMedia('(pointer: coarse)').matches))
    nextTick(() => input.value?.focus())
})
onBeforeUnmount(() => observer?.disconnect())
</script>
<template>
  <div class="atlas-veil" @click.self="emit('close')">
    <section class="atlas" role="dialog" aria-label="全校地图" aria-modal="true">
      <div class="atlas-map" ref="box" @wheel.prevent="wheel">
        <svg
          class="paper"
          width="100%"
          height="100%"
          @pointerdown="down"
          @pointermove="drag"
          @lostpointercapture="pointers.delete($event.pointerId)"
          @pointerup="pointers.delete($event.pointerId)"
          @pointercancel="pointers.delete($event.pointerId)"
        >
          <g
            :transform="
              'translate(' +
              w / 2 +
              ' ' +
              h / 2 +
              ') rotate(' +
              (rotation * 180) / Math.PI +
              ') scale(' +
              scale +
              ') translate(' +
              -x +
              ' ' +
              -z +
              ')'
            "
          >
            <MapBase />
            <path
              v-if="selected"
              :d="'M' + selected.x + ' ' + selected.z + 'L' + selected.buildingX + ' ' + selected.buildingZ"
              stroke="#cd5f32"
              stroke-width="2"
              stroke-dasharray="3 4"
              fill="none"
              vector-effect="non-scaling-stroke"
            />
            <circle
              v-if="selected"
              :cx="selected.x"
              :cy="selected.z"
              :r="5 / scale"
              stroke-width="2"
              vector-effect="non-scaling-stroke"
              stroke="white"
              fill="#ce5730"
            />
            <polyline
              :points="path(frame.trail)"
              fill="none"
              stroke="#b16a49"
              stroke-dasharray="3 5"
              stroke-linecap="round"
              stroke-width="2.5"
              vector-effect="non-scaling-stroke"
            />
            <polyline
              v-for="(line, i) in ['white', '#007c71']"
              :key="line"
              :points="path(frame.route)"
              fill="none"
              :stroke="line"
              stroke-linejoin="round"
              :stroke-width="i ? 4 : 7"
              vector-effect="non-scaling-stroke"
            />
          </g>
        </svg>
        <button
          v-for="pin in pins"
          :key="pin.p.id"
          :class="['map-mark', { active: pin.selected }]"
          :aria-label="'查看' + pin.p.name"
          :title="pin.p.name"
          :style="{ left: pin.u + 'px', top: pin.v + 'px', '--ink': colors[pin.p.category] }"
          @click="select(pin.p)"
        >
          <span v-if="pin.label || pin.selected">{{ pin.p.name }}</span><i />
          <b class="count-pin" v-if="groups.has(pin.p.id)">{{ groups.get(pin.p.id).length }}</b>
        </button>
        <div
          class="you"
          :style="{
            left: me[0] + 'px',
            top: me[1] + 'px',
            transform: 'translate(-50%,-50%) rotate(' + (rotation - frame.yaw) + 'rad)',
          }"
        >
          <svg viewBox="0 0 32 32">
            <path d="M16 2L28 28L16 23L4 28Z" stroke="white" stroke-width="2.7" fill="#0066b5" />
          </svg>
        </div>
        <button class="atlas-close round" aria-label="关闭地图" @click="emit('close')">
          <Icon name="close" />
        </button>
        <div class="compass">
          <button class="round" aria-label="地图旋转" @click="rotation += Math.PI / 4">
            <span :style="{ transform: 'rotate(' + north + 'rad)' }"
              >北<svg viewBox="0 0 24 20"><path d="M12 1l8 18-8-5-8 5Z" fill="#ce6241" /></svg
            ></span>
          </button>
          <button @click="all" class="round" aria-label="全校概览"><Icon name="expand" /></button>
        </div>
        <div class="map-tools">
          <button class="round" aria-label="定位当前位置" @click="here"><Icon name="locate" /></button>
          <button class="round" aria-label="放大地图" @click="magnify(1.5)"><Icon name="plus" /></button>
          <button class="round" aria-label="缩小地图" @click="magnify(1 / 1.5)"><Icon name="minus" /></button>
        </div>
        <div class="scale" :style="{ width: pixels * scale + 'px' }">{{ pixels }} 米</div>
        <a class="credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer"
          >© OpenStreetMap 贡献者</a
        >
      </div>
      <aside class="atlas-side">
        <div class="atlas-heading">
          <div>
            <small>厦门理工学院 · 集美校区</small>
            <h2 class="campus-heading">全校地图</h2>
          </div>
          <button class="chip" @click="here">我的位置</button>
        </div>
        <label class="atlas-input"
          ><Icon name="search" /><input
            ref="input"
            v-model="query"
            type="search"
            placeholder="搜索地点、简称或拼音"
            aria-label="搜索地点"
            @keydown.enter="confirmSearch"
        /></label>
        <template v-if="!selected">
          <div class="map-modes">
            <button v-for="(label,key) in layers" :key="key" :aria-pressed="layer===key" @click="setLayer(key)">{{ label }}</button>
          </div>
          <div v-if="layer==='all'" class="filters">
            <button
              v-for="c in ['全部', ...categories]"
              :key="c"
              :aria-pressed="c === category"
              @click="filter(c)"
            >
              {{ c }}
            </button>
          </div>
          <div class="atlas-list scroller">
            <button v-for="p in results" :key="p.id" @click="select(p)">
              <span :style="{ background: colors[p.category] + '18', color: colors[p.category] }"
                ><Icon name="pin"
              /></span>
              <b>{{ p.name }}</b><small>{{ groups.has(p.id) ? groups.get(p.id).length+' 条' : p.category }}</small
              ><Icon name="right" />
            </button>
            <p v-if="!results.length" class="note">{{ layer==='all' ? '没有匹配地点。请换个名称或选择全部分类。' : serviceState || '暂无匹配地点的公开信息。' }}</p>
          </div>
        </template>
        <template v-else>
          <div class="focus-place scroller" :key="selected.id">
            <button class="return" @click="showList"><Icon name="back" /> 地点列表</button>
            <h3>
              {{ selected.name }} <small>{{ selected.category }}</small>
            </h3>
            <div v-if="groups.has(selected.id)" class="near-campus">
              <RouterLink v-for="r in groups.get(selected.id)" :key="r.kind+r.id"
                :to="(r.kind==='activity'?'/activity/detail/':'/lostfound/detail/')+r.id">
                <small>{{ {activity:'活动',found:'拾到',lost:'寻物'}[r.kind] }}　{{ r.time?.slice(5,16).replace('T',' ') }}</small>
                <b>{{ r.title }} ↗</b>
              </RouterLink>
            </div>
            <RouterLink class="spot-posts" :to="{path:'/social',query:{q:selected.name}}">查看此地动态 ↗</RouterLink>
            <p>{{ selected.description }}</p>
            <small>模拟室外路线，具体入口以现场标识为准。</small>
            <div class="atlas-image">
              <img :src="'/atlas/' + selected.id + '.webp'" :alt="selected.name + '三维到达视角'" /><small
                >三维到达视角</small
              >
            </div>
            <div class="sources">
              <a v-if="selected.photo" class="source" :href="selected.photo" target="_blank" rel="noreferrer"
                >{{ selected.photoLabel }}实景 ↗</a
              >
              <a
                v-if="selected.source"
                class="source"
                :href="selected.source"
                target="_blank"
                rel="noreferrer"
                >{{ selected.source.includes('openstreetmap') ? '地图来源' : '资料出处' }} ↗</a
              >
            </div>
          </div>
          <footer class="atlas-go">
            <div class="toggle">
              <button
                v-for="v in ['short', 'scenic']"
                :key="v"
                :aria-pressed="preference === v"
                @click="preference = v"
              >
                {{ v === 'short' ? '距离优先' : '风景优先' }}
              </button>
            </div>
            <div class="two">
              <button class="light" @click="go('nav')"><Icon name="go" />开始导航</button
              ><button class="accent" @click="go('auto')"><Icon name="walk" />自动行走</button>
            </div>
            <div class="two">
              <button @click="go('visit')">直接前往</button
              ><button @click="emit('orbit', selected)">环绕航拍</button>
            </div>
          </footer>
        </template>
      </aside>
    </section>
  </div>
</template>
<style scoped>
.atlas-veil {
  position: absolute;
  inset: 0;
  background: #08282075;
  backdrop-filter: blur(9px);
  display: grid;
  place-items: center;
  z-index: 20;
  pointer-events: auto;
}
.atlas {
  display: grid;
  grid-template-columns: clamp(310px, 28vw, 375px) 1fr;
  grid-template-rows: 100%;
  width: min(94vw, 1440px);
  height: min(92dvh, 1000px);
  background: #fbfcf8;
  border-radius: 26px;
  overflow: hidden;
  box-shadow: 0 22px 100px #061e226e;
}
.atlas-map {
  grid-column: 2;
  grid-row: 1;
  position: relative;
  overflow: hidden;
  touch-action: none;
  background: #eceee7;
  isolation: isolate;
}
.paper {
  position: absolute;
  cursor: grab;
  inset: 0;
}
.paper:active {
  cursor: grabbing;
}
.map-mark {
  position: absolute;
  transform: translate(-50%, -50%);
  width: 21px;
  height: 21px;
  display: grid;
  place-items: center;
  color: var(--ink);
}
.map-mark i {
  background: currentColor;
  border: 2px solid #fff;
  box-shadow: 0 1px 4px #22403b60;
  width: 11px;
  height: 11px;
  border-radius: 50%;
}
.map-mark span {
  position: absolute;
  bottom: 18px;
  background: #fffff5e8;
  box-shadow: 0 1px 7px #29443123;
  border-radius: 6px;
  white-space: nowrap;
  padding: 3px 6px;
  font-size: 12px;
  font-weight: 600;
}
.map-mark.active,
.map-mark:hover {
  z-index: 2;
}
.map-mark.active i,
.map-mark:hover i {
  width: 17px;
  height: 17px;
  box-shadow: 0 0 0 8px #0d715f26;
}
.map-mark.active span,
.map-mark:hover span {
  background: #144e46;
  color: white;
  bottom: 24px;
  font-size: 14px;
  padding: 5px 9px;
}
.you {
  z-index: 3;
  position: absolute;
  pointer-events: none;
  width: 32px;
  height: 32px;
  filter: drop-shadow(0 2px 3px #24476455);
}
.atlas-close,
.compass,
.map-tools,
.scale,
.credit {
  position: absolute;
  z-index: 4;
}
.atlas-close {
  top: 16px;
  right: 16px;
}
.map-tools,
.compass {
  display: grid;
  gap: 7px;
}
.compass {
  left: 16px;
  top: 16px;
}
.compass span {
  display: grid;
  place-items: center;
  font-size: 10px;
  font-weight: bold;
  line-height: 1.2;
}
.compass svg {
  width: 17px;
}
.map-tools {
  right: 16px;
  bottom: 35px;
}
.atlas-map .round {
  background: #fffffff2;
  color: #20493f;
  box-shadow: 0 2px 8px #192f3621;
}
.atlas-map .round:hover {
  background: #e0eee6;
}
.credit {
  right: 9px;
  bottom: 6px;
  background: #fff9;
  color: #44605a;
  padding: 2px 4px;
  font-size: 10px;
}
.scale {
  left: 15px;
  bottom: 14px;
  font-size: 11px;
  text-align: center;
  color: #24483e;
  white-space: nowrap;
  text-shadow: 0 1px white;
  border-bottom: 2px solid currentColor;
}
.map-modes { display:flex; gap:5px; margin:6px 0; padding:3px; background:#e8efea; border-radius:12px; }
.map-modes button { flex:1; min-height:30px; font-size:13px; color:#416654; border-radius:10px; white-space:nowrap; }
.map-modes button[aria-pressed=true] { background:#126c53; color:white; }
.count-pin { position:absolute; top:-10px; right:-8px; border:2px solid #fff; padding:2px 4px; border-radius:10px; background:#bd502a; font-size:11px; color:#fff; pointer-events:none; }
.near-campus a { display:grid; gap:4px; background:#e5f2e9; color:#135440; border-radius:11px; padding:10px; margin-bottom:7px; overflow-wrap:anywhere; font-size:14px; }
.spot-posts { display:block; margin:9px 0; font-size:13px; color:#12664c; font-weight:600; }
.atlas-side {
  grid-area: 1/1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  position: relative;
  padding: 23px 20px 8px;
  box-shadow: 2px 0 16px #23493e1f;
}
.atlas-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}
.atlas-heading small {
  font-size: 12px;
  color: #487568;
}
.atlas-heading h2 {
  color: #153f2e;
  margin: 3px 0 0;
  font-size: 26px;
}
.atlas-input {
  display: flex;
  gap: 10px;
  align-items: center;
  background: #eaf0eb;
  padding: 0 14px;
  border-radius: 12px;
  color: #658076;
  min-height: 44px;
}
.atlas-input input[type='search']:focus-visible {
  outline: 0;
}
.atlas-input:focus-within {
  box-shadow: inset 0 0 0 1.5px #267761;
}
.atlas-input input {
  border: 0;
  background: none;
  min-width: 0;
  flex: 1;
  outline: none;
  font: inherit;
  font-size: 15px;
  color: #16382f;
  user-select: text;
  height: 100%;
}
.filters {
  display: flex;
  gap: 3px;
  justify-content: space-between;
  margin: 13px -3px 8px;
}
.filters button {
  padding: 6px 4px;
  font-size: 12px;
  border-radius: 7px;
  color: #4d685c;
  flex: 1;
  white-space: nowrap;
}
.filters button[aria-pressed='true'] {
  background: #175849;
  color: white;
}
.atlas-list {
  flex: 1;
}
.atlas-list button {
  display: flex;
  gap: 10px;
  text-align: left;
  align-items: center;
  border-bottom: 1px solid #e2eae3;
  width: 100%;
  padding: 11px 4px;
}
.atlas-list button:hover {
  background: #edf5f0;
}
.atlas-list button span {
  width: 34px;
  height: 34px;
  border-radius: 11px;
  display: grid;
  place-items: center;
}
.atlas-list button b {
  flex: 1;
  font-weight: 550;
}
.atlas-list button small,
.atlas-list button > .wi {
  color: #668278;
  font-size: 12px;
}
.atlas-list button > .wi {
  width: 15px;
  height: 15px;
}
.focus-place {
  padding: 0 2px 12px;
  flex: 1;
}
.focus-place h3 {
  font-size: 21px;
  line-height: 1.4;
  margin: 1px 0 8px;
}
.focus-place h3 small {
  font-weight: 400;
  color: #4e7366;
  font-size: 12px;
}
.focus-place p {
  line-height: 1.75;
  color: #4c605e;
  white-space: pre-line;
  margin: 0 0 12px;
}
.return,
.source {
  display: inline-flex;
  align-items: center;
  color: #246656;
  gap: 5px;
  margin: 12px 0;
  font-size: 13px;
}
.sources {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
.atlas-image {
  display: block;
  position: relative;
  overflow: hidden;
  border-radius: 14px;
}
.atlas-image img {
  display: block;
  width: 100%;
  height: clamp(110px, 19vh, 230px);
  object-fit: cover;
}
.atlas-image small {
  position: absolute;
  bottom: 7px;
  left: 9px;
  color: white;
  font-size: 11px;
  background: #153534b0;
  border-radius: 5px;
  padding: 4px 6px;
}
.atlas-go {
  border-top: 1px solid #dfe8e1;
  padding-top: 12px;
}
.atlas-go .two {
  margin-top: 7px;
}
.atlas-go .two:last-child button {
  height: 32px;
  font-size: 13px;
  color: #385e53;
}
@media (max-width: 760px) {
  .atlas {
    width: 100%;
    height: 100dvh;
    border-radius: 0;
    grid-template-columns: 100%;
    grid-template-rows: 44% 56%;
  }
  .atlas-map {
    grid-area: 1/1;
  }
  .atlas-side {
    grid-area: 2/1;
    box-shadow: 0 -5px 10px #192f3610;
    border-radius: 17px 17px 0 0;
    padding: 13px 16px max(7px, env(safe-area-inset-bottom));
  }
  .atlas-heading {
    display: none;
  }
  .atlas-input {
    min-height: 37px;
  }
  .atlas-input input {
    font-size: 16px;
  }
  .atlas-go {
    padding-top: 7px;
  }
  .atlas-go .two {
    margin-top: 5px;
  }
  .atlas-go .two:last-child button {
    height: 27px;
  }
  .return {
    margin: 8px 0;
  }
  .filters {
    margin: 7px 0;
  }
  .focus-place h3 {
    font-size: 18px;
  }
  .focus-place p {
    font-size: 13px;
  }
}
@media (max-height: 540px) and (orientation: landscape) {
  .atlas {
    width: 100%;
    height: 100dvh;
    border-radius: 0;
    grid-template-columns: min(310px, 50%) 1fr;
    grid-template-rows: 100%;
  }
  .atlas-heading {
    display: none;
  }
  .atlas-side {
    grid-area: 1/1;
    padding: 8px 12px;
  }
  .atlas-map {
    grid-area: 1/2;
  }
  .atlas-input {
    min-height: 36px;
  }
  .atlas-go {
    padding-top: 6px;
  }
  .atlas-go .two {
    margin-top: 3px;
  }
}
</style>
