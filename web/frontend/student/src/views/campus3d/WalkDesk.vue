<script setup>
import { useRoute } from 'vue-router'
import PhotoPost from './PhotoPost.vue'
import { encodeView, decodeView } from '../../features/xmut/sharedView.mjs'
import { lookupPlaces } from '../../utils/placeLinks.mjs'
import { computed, ref, reactive, nextTick, watch, shallowRef, onBeforeUnmount, onMounted } from 'vue'
import { defaults, audioDefaults, validPose } from '../../features/xmut/explorer.js'
import { weatherTypes } from '../../features/xmut/weather.js'
import { flightDuration } from '../../features/xmut/expedition.js'
import { itineraries } from '../../features/xmut/journey.mjs'
import { placeById } from '../../features/xmut/places.mjs'
import { survey } from '../../features/xmut/grounds.mjs'
import { initialWalker, gestures } from '../../features/xmut/walker.js'
import { groundSpeed } from '../../features/xmut/walkerMotion.js'
import WalkerPanel from './WalkerPanel.vue'
import MapBase from './MapBase.vue'
import Icon from './WalkIcon.vue'
import CampusAtlas from './CampusAtlas.vue'
const route = useRoute()
const props = defineProps({ walk: Object, frame: Object, area: String, quality: String })
const emit = defineEmits(['hide', 'message', 'moving', 'quality'])
const nav = props.walk.explorer
const walker = computed(() => props.frame.walker ?? initialWalker)
function changeWalker(value) {
  emit('moving')
  nav.walker.set(value)
}
function perspective() {
  changeWalker({ third: !nav.walker.options.third })
  if (!panel.value) nextTick(() => document.querySelector('.walk>canvas')?.focus({ preventScroll: true }))
}
const panel = ref(''),
  hidden = ref(false),
  compact = ref(false),
  initial = shallowRef(null),
  search = ref(false),
  grid = ref(true)
const weather = reactive({ ...defaults }),
  sound = reactive({ ...audioDefaults })
const traffic = ref(true)
watch(traffic, (value) => props.walk.traffic(value))
const photo = ref(false),
  lens = reactive({ focal: 24, ev: 0, focus: 18, blur: 0 }),
  size = ref(3840),
  saving = ref(false)
const climates = Object.fromEntries(Object.entries(weatherTypes).map(([key, entry]) => [key, entry.name]))
const clockLabels = { fixed: '固定时刻', cycle: '自动流逝', local: '北京时间' }
const looks = [
  { id: 'morning', title: '清晨薄雾', hour: 7.4, weather: 'fog', wind: 0.13, sky: '#90aab4, #fee4c7' },
  { id: 'summer', title: '厦门盛夏', hour: 13, weather: 'clear', wind: 0.47, sky: '#1979b4, #b3e9ff' },
  { id: 'golden', title: '金色黄昏', hour: 16.6, weather: 'clear', wind: 0.21, sky: '#bf6843, #ffda87' },
  { id: 'rain', title: '雨后校园', hour: 15.6, weather: 'after', wind: 0.32, sky: '#456981, #b3decf' },
  { id: 'blue', title: '蓝调时刻', hour: 19.25, weather: 'clear', wind: 0.17, sky: '#344b99, #f2a986' },
  { id: 'night', title: '校园夜景', hour: 20.5, weather: 'clear', wind: 0.14, sky: '#101b38, #5273a9' },
]
function applyLook({ hour, weather: sky, wind }) {
  if (props.quality !== 'cinema') emit('quality', 'cinema')
  Object.assign(weather, { clockMode: 'fixed', hour, weather: sky, wind })
}
const activeLook = computed(() =>
  props.quality === 'cinema' && weather.clockMode === 'fixed' &&
  looks.find((item) => item.hour === weather.hour && item.weather === weather.weather && item.wind === weather.wind),
)
const presets = [
  [6.1, '清晨'],
  [9, '上午'],
  [12, '正午'],
  [17.6, '黄昏'],
  [18.63, '蓝调'],
  [21, '夜晚'],
]
const flightMode = { fly: '自由航拍', orbit: '环绕拍摄', tour: '全景航拍之旅', land: '正在返航' }
const controls = [
  ['map', '地图', '全校地图'],
  ['tour', '游览', '自动游览'],
  ['fly', '航拍', '航拍模式'],
  ['photo', '摄影', '摄影模式'],
  ['sun', '环境', '环境设置'],
  ['walker', '人物', '人物与视角'],
]
const panels = {
  walker: '人物与视角',
  tour: '自动游览',
  fly: '航拍模式',
  photo: '摄影模式',
  sun: '自然环境',
  noise: '空间环境音',
}
const audioControls = [
  ['volume', '总音量'],
  ['nature', '风雨与鸟鸣'],
  ['campus', '校园生活'],
  ['steps', '脚步声'],
]
const lenses = [
  ['focal', '焦距', 14, 100, 1, ' mm'],
  ['ev', '曝光补偿', -2, 2, 0.1, ' EV'],
  ['focus', '对焦距离', 1, 300, 1, ' 米'],
  ['blur', '背景虚化', 0, 1, 0.05, ''],
]
const flight = computed(() => props.frame.flight)
const guide = computed(() => props.frame.guide)
const showRoute = computed(() => guide.value || props.frame.air)
const autoTour = computed(() => !!guide.value?.tour || flight.value === 'tour')
const time = computed(() => {
  const pad = (v) => ('0' + v).slice(-2)
  const minute = Math.floor((props.frame.hour + 0.000001) * 60)
  return pad(Math.floor(minute / 60) % 24) + ':' + pad(minute % 60)
})
const eta = computed(() => {
  const g = guide.value
  if (!g) return ''
  const { third, run } = walker.value
  const pace = g.auto
    ? (g.tour ? 4.6 : 5.2) * props.frame.rate
    : groundSpeed(third, third && run, matchMedia('(pointer: coarse)').matches, walker.value.stroll)
  const seconds = Math.ceil(g.remaining / pace)
  return seconds > 60 ? Math.floor(seconds / 60) + ' 分 ' + (seconds % 60) + ' 秒' : seconds + ' 秒'
})
const miniPath = computed(() => props.frame.route.map((p) => p.x + ',' + p.z).join(' '))
const miniTrail = computed(() => props.frame.trail.map((p) => p.x + ',' + p.z).join(' '))
const key = 'xmut.favourites.v1'
function readFav() {
  try {
    const list = JSON.parse(localStorage.getItem(key))
    return Array.isArray(list) ? list.filter(validPose).slice(0, 12) : []
  } catch {
    return []
  }
}
const favourites = ref(readFav())
const classics = [
  ['校门中轴', 0, 461, 0, 0.135],
  ['三鉴湖南岸', 8, 115, 0.033, 0.076],
  ['林荫大道', -161, -78, -3.08, 0.053],
  ['明理园玻璃厅', 88, 75, -2.36, 0.183],
  ['精工园圆楼', -103, 241, 0.91, 0.23],
]
const notify = (text) => emit('message', text)
async function share() {
  const url = new URL('/campus-3d',location.origin)
  url.searchParams.set('view',encodeView(nav.pose(),lens))
  if (props.quality === 'cinema') url.searchParams.set('quality', 'cinema')
  if (activeLook.value) url.searchParams.set('look', activeLook.value.id)
  try {
    await navigator.clipboard.writeText(url.href)
    notify('机位链接已复制，好友可还原视角和镜头')
  } catch {
    window.prompt('请复制机位链接',url.href)
  }
}
onMounted(() => {
  const look = looks.find((item) => item.id === route.query.look)
  if (look) applyLook(look)
  if (route.query.view) {
    const pose = decodeView(route.query.view)
    if (!pose || !validPose(pose)) return notify('机位信息无效，请重新分享')
    restore(pose)
    open('photo')
  } else if (route.query.place || route.query.q || route.query.layer) {
    const selected = placeById(route.query.place) || (route.query.q && lookupPlaces(route.query.q)[0])
    open('map', selected || null)
  }
})
function save(index) {
  if (index !== undefined) favourites.value.splice(index, 1)
  else
    favourites.value = [
      { ...nav.pose(), label: props.area + ' · ' + time.value, lens: { ...lens } },
      ...favourites.value,
    ].slice(0, 12)
  try {
    localStorage.setItem(key, JSON.stringify(favourites.value))
    notify(index === undefined ? '已收藏当前机位' : '已移除机位')
  } catch {
    notify('当前浏览器仅能在本次漫游中收藏')
  }
}
function restore(place) {
  if (!nav.restore(place)) {
    notify('此处暂时无法停留')
    return
  }
  if (place.lens)
    for (const [id, , min, max] of lenses) {
      const n = place.lens[id]
      if (Number.isFinite(n)) lens[id] = Math.min(max, Math.max(min, n))
    }
  notify('已切换机位')
}
function open(value, p = null, focus = false) {
  emit('moving')
  initial.value = p
  search.value = focus
  if (value === 'photo' && !photo.value) {
    photo.value = true
    props.walk.lens(lens)
  }
  if (panel.value === 'walker' || value === 'walker')
    props.walk.fitting(value === 'walker' && !props.frame.air)
  panel.value = value
  props.walk.cover(value === 'map' || value === 'tour')
  if (!value) nextTick(() => document.querySelector('.walk>canvas')?.focus({ preventScroll: true }))
}
// Mobile browsers can suppress the compatibility click just after dragging the scene.
// Handle a single stationary tap here and leave mouse and keyboard clicks unchanged.
let dockStart
function dockTouchStart(e) {
  dockStart = e.touches.length === 1 ? e.touches[0] : null
}
function dockTouchEnd(e, value) {
  const start = dockStart
  dockStart = null
  if (!e.cancelable || !start || e.touches.length) return
  const end = e.changedTouches[0]
  if (start.identifier !== end.identifier) return
  e.preventDefault()
  if (Math.hypot(start.clientX - end.clientX, start.clientY - end.clientY) < 10) toggle(value)
}
function toggle(k) {
  open(panel.value === k ? '' : k)
}
function closePhoto() {
  photo.value = false
  props.walk.lens(null)
  open('')
}
function clean(value) {
  hidden.value = value
  if (value) open('')
  emit('hide', value)
  if (value) notify('轻点画面或按 H 恢复界面')
}
function reset() {
  if (photo.value) closePhoto()
  open('')
  clean(false)
}
function go(place, kind, preference) {
  if (photo.value && kind !== 'visit') closePhoto()
  else open('')
  if (kind === 'visit') nav.teleport(place)
  else nav.navigate(place, preference, kind === 'auto')
}
function fly(mode, place) {
  open('')
  nav.startFlight(mode, place)
}
function start(t) {
  if (photo.value) closePhoto()
  open('')
  nav.tour(t)
}
function changeClock(mode) {
  weather.hour = props.frame.hour
  weather.clockMode = mode
}
function hour(value) {
  weather.clockMode = 'fixed'
  weather.hour = Number(value)
}
function audioError() {
  sound.enabled = false
  notify('无法播放声音，请检查浏览器音频权限')
}
function shortcut(e) {
  if (e.code === 'Escape') {
    if (hidden.value) clean(false)
    else if (panel.value) open('')
    else if (photo.value) closePhoto()
    else return false
    return true
  }
  if (e.target?.matches?.('input[type=search],textarea')) return false
  if (e.code === 'KeyV' && panel.value !== 'map' && panel.value !== 'tour') {
    perspective()
    return true
  }
  if (e.code === 'Space' && !panel.value && !e.target?.closest?.('button,input,select') && nav.jump())
    return true
  if (e.code === 'KeyH') {
    clean(!hidden.value)
    return true
  }
  if (photo.value && e.code === 'KeyP') {
    if (panel.value === 'walker') open('')
    shoot()
    return true
  }
  if (hidden.value) return false
  if (e.code === 'KeyM') {
    toggle('map')
    return true
  }
  if (e.code === 'Slash') {
    open('map', null, true)
    return true
  }
  if (e.code === 'KeyP') {
    open('photo')
    return true
  }
  if (
    e.code === 'Space' &&
    (autoTour.value || guide.value?.auto || flight.value === 'orbit') &&
    !e.target?.closest?.('button')
  ) {
    nav.hold(!props.frame.held)
    return true
  }
  return false
}
function tap() {
  if (hidden.value) {
    clean(false)
    return true
  }
  if (panel.value) {
    open('')
    return true
  }
  return !!guide.value || props.frame.air
}
async function shoot() {
  if (saving.value) return
  if (walker.value.loading) {
    notify('正在准备人物，请稍后拍照')
    return
  }
  saving.value = true
  try {
    const result = await props.walk.shoot(size.value)
    if (result) notify('照片已保存 · ' + result.width + ' × ' + result.height)
  } catch (e) {
    if (e.name !== 'AbortError') notify('照片保存失败，请尝试高清尺寸')
  } finally {
    saving.value = false
  }
}
function lift(e, delta) {
  e.currentTarget.setPointerCapture(e.pointerId)
  nav.lift(delta)
}
watch(lens, () => {
  if (photo.value) props.walk.lens(lens)
})
watch(weather, () => nav.setWeather(weather))
watch(sound, () => nav.setSound(sound), { flush: 'sync' })

onBeforeUnmount(() => emit('hide', false))
defineExpose({ shortcut, tap, reset, audioError, place: (p) => open('map', p) })
</script>

<template>
  <div v-if="!hidden" class="desk" :class="{ 'has-card': panel, 'is-guiding': showRoute, 'in-photo': photo }">
    <div v-if="photo && grid" class="guides" />
    <template v-if="panel !== 'map'">
      <div class="skybar frosted">
        <button aria-label="时间与天气" title="时间、天气与电影光影" @click="toggle('sun')">
          <Icon
            :name="
              weather.weather !== 'clear'
                ? weather.weather
                : frame.hour > 18.7 || frame.hour < 5.8
                  ? 'moon'
                  : 'sun'
            "
          /><b>{{ time }}</b
          ><span>{{ climates[weather.weather] }}</span>
        </button>
        <button
          aria-label="环境音"
          :title="sound.enabled ? '环境音已开启' : '环境音已关闭'"
          @click="toggle('noise')"
        >
          <Icon :name="sound.enabled ? 'noise' : 'silent'" />
        </button>
        <button
          :aria-label="walker.third ? '切换第一人称' : '切换第三人称'"
          :aria-pressed="walker.third"
          title="切换人称（V）"
          @click="perspective"
        >
          <Icon name="third" />
        </button>
        <button aria-label="隐藏界面" title="隐藏界面（H）" @click="clean(true)"><Icon name="hide" /></button>
      </div>
      <div v-if="walker.loading" class="avatar-loading frosted" role="status">正在准备人物…</div>
      <div
        v-if="walker.third && !walker.loading && !frame.air && !panel && !photo && !frame.guide?.auto"
        class="walker-pad"
      >
        <button
          class="frosted"
          aria-label="切换跑步"
          :aria-pressed="walker.run"
          @click="changeWalker({ run: !walker.run })"
        >
          {{ walker.run ? '跑步' : walker.stroll ? '慢走' : '步行' }}
        </button>
        <button class="frosted" aria-label="跳跃" @click="nav.jump"><Icon name="jump" /></button>
      </div>
      <div v-if="!photo && panel !== 'walker'" class="radar" :class="{ compact }">
        <button v-if="!compact" class="loupe" aria-label="展开全校地图" @click="open('map')">
          <svg :viewBox="[frame.x - 105, frame.z - 105, 210, 210].join(' ')" class="mini-paper">
            <MapBase />
            <polyline
              :points="miniTrail"
              fill="none"
              stroke="#b7783c"
              stroke-width="2.6"
              stroke-linecap="round"
              stroke-dasharray="2 6"
            />
            <polyline
              :points="miniPath"
              fill="none"
              stroke="#008377"
              stroke-width="5"
              stroke-linejoin="round"
            />
          </svg>
          <svg class="marker" viewBox="0 0 40 40" :style="{ transform: 'rotate(' + -frame.yaw + 'rad)' }">
            <path d="M20 4L33 33L20 27L7 33Z" stroke="white" stroke-width="3" fill="#0c72b4" />
          </svg>
          <span class="north" :style="{ transform: 'rotate(' + -survey.rotation + 'rad) translateY(-385%)' }"
            >北</span
          >
        </button>
        <button
          class="fold frosted"
          :aria-label="compact ? '显示小地图' : '收起小地图'"
          @click="compact = !compact"
        >
          <Icon :name="compact ? 'map' : 'minus'" />
        </button>
      </div>
      <nav class="dock frosted" aria-label="校园工具">
        <button
          v-for="[value, label, title] in controls"
          :key="value"
          :aria-label="title"
          :title="title"
          :aria-pressed="
            panel === value ||
            (!panel &&
              ((value === 'photo' && photo) ||
                (value === 'fly' && frame.air) ||
                (value === 'tour' && autoTour)))
          "
          @touchstart.passive="dockTouchStart"
          @touchend="dockTouchEnd($event, value)"
          @touchcancel="dockStart = null"
          @click="toggle(value)"
        >
          <Icon :name="value" />{{ label }}
        </button>
      </nav>
      <div v-if="showRoute" class="trip frosted">
        <div class="trip-row">
          <div class="trip-main">
            <template v-if="guide">
              <small v-if="guide.tour"
                >{{ guide.tour.name }} · {{ guide.index + 1 }} / {{ guide.tour.stops.length }}</small
              >
              <b aria-live="polite">{{ guide.target.name }}</b>
              <span v-if="guide.atStop">{{ guide.target.description }}</span>
              <span v-else-if="guide.pending">{{ guide.text }}</span>
              <span v-else
                >{{ guide.next ? guide.next + ' 米后' : '' }}{{ guide.text }} · 剩余 {{ guide.remaining }} 米
                · 约 {{ eta }}</span
              >
            </template>
            <template v-else>
              <b>{{ frame.caption || flightMode[flight] }}</b>
              <span
                >{{ Math.round(frame.y) }} 米 ·
                <template v-if="flight === 'tour'">{{ Math.round(frame.progress * 100) }}%</template>
                <template v-else-if="flight === 'land'">正在返回起飞点</template>
                <template v-else
                  ><em class="fly-keys">E 上升 · Q 下降</em><em class="fly-touch">长按箭头升降</em> ·
                  拖动环视</template
                ></span
              >
            </template>
          </div>
          <button class="hide-trip" aria-label="隐藏界面" @click="clean(true)"><Icon name="hide" /></button>
          <button
            v-if="flight !== 'land'"
            :aria-label="frame.air ? '结束航拍' : guide?.tour ? '结束游览' : '结束导航'"
            @click="nav.stop()"
          >
            <Icon name="close" />
          </button>
        </div>
        <div class="transport" v-if="flight !== 'land'">
          <button v-if="autoTour" aria-label="上一景点" @click="nav.next(-1)"><Icon name="left" /></button>
          <button
            v-if="guide?.auto || flight === 'tour' || flight === 'orbit'"
            class="round"
            :aria-label="frame.held ? '继续行程' : '暂停行程'"
            @click="nav.hold(!frame.held)"
          >
            <Icon :name="frame.held ? 'play' : 'pause'" />
          </button>
          <button v-if="autoTour" aria-label="下一景点" @click="nav.next(1)"><Icon name="right" /></button>
          <button v-if="guide && !autoTour" @click="nav.auto(!guide.auto)">
            {{ guide.auto ? '手动接管' : '自动行走' }}
          </button>
          <button v-if="flight === 'fly'" @click="fly('orbit')">环绕前方</button>
          <button v-if="flight === 'orbit'" @click="fly('fly')">自由飞行</button>
          <button v-if="frame.air" aria-label="返回地面" @click="fly('land')">返航</button>
          <select
            v-if="guide?.auto || flight === 'tour' || flight === 'orbit'"
            aria-label="行程倍速"
            :value="frame.rate"
            @change="nav.speed(Number($event.target.value))"
          >
            <option v-for="rate in [0.5, 1, 1.5, 2]" :value="rate" :key="rate">{{ rate }}×</option>
          </select>
        </div>
      </div>
      <div v-if="frame.air && flight !== 'land'" class="elevator">
        <button
          v-for="d in [1, -1]"
          :key="d"
          class="round frosted"
          :aria-label="d === 1 ? '上升' : '下降'"
          @pointerdown="lift($event, d)"
          @pointerup="nav.lift(0)"
          @lostpointercapture="nav.lift(0)"
          @pointercancel="nav.lift(0)"
        >
          <Icon :name="d === 1 ? 'up' : 'down'" />
        </button>
      </div>
      <button
        v-if="photo"
        class="shutter"
        :disabled="saving"
        :title="'保存照片（P）'"
        aria-label="保存照片"
        @click="shoot"
      >
        <span />
      </button>
    </template>
    <CampusAtlas
      v-if="panel === 'map'"
      :frame="frame"
      :initial="initial"
      :search="search"
      @close="open('')"
      @go="go"
      @orbit="(place) => fly('orbit', place)"
    />
    <aside
      v-else-if="panel"
      class="sheet"
      :class="{ 'weather-sheet': panel === 'sun', 'walker-sheet': panel === 'walker' }"
      :aria-label="panels[panel]"
    >
      <div class="sheet-head">
        <div style="flex: 1">
          <small>集美校区 · {{ area }}</small>
          <h2 class="campus-heading">{{ panels[panel] }}</h2>
        </div>
        <button v-if="panel === 'photo'" class="chip" @click="closePhoto">退出摄影</button>
        <button class="round" aria-label="收起面板" @click="open('')"><Icon name="close" /></button>
      </div>
      <div :key="panel" class="scroller sheet-body">
        <WalkerPanel v-if="panel === 'walker'" :value="walker" @change="changeWalker" @close="open('')" />
        <template v-if="panel === 'tour'">
          <p class="note">选择行程从首站出发。按空格暂停，手动移动即可接管。</p>
          <button v-for="t in itineraries" class="itinerary" :key="t.id" @click="start(t)">
            <span class="tour-image"
              ><img
                :src="
                  '/atlas/' +
                  { welcome: 'gate', shore: 'lake', study: 'atrium', living: 'newTrack', sky: 'eastBridge' }[
                    t.id
                  ] +
                  '.webp'
                "
                alt=""
            /></span>
            <span
              ><b>{{ t.name }}</b
              ><small>{{ t.intro }}</small
              ><em>{{
                t.air
                  ? '约 ' + flightDuration + ' 秒'
                  : t.stops.length + ' 站 · ' + placeById(t.stops[0]).name + '出发'
              }}</em></span
            >
            <Icon name="right" />
          </button>
        </template>
        <template v-if="panel === 'fly'">
          <p class="note">
            使用 WASD 或摇杆平移，拖动画面控制镜头。按 E 升高、Q 降低，Shift 加速。返航将回到起飞位置。
          </p>
          <button class="accent wide" @click="fly('fly')"><Icon name="fly" />自由飞行</button>
          <div class="two">
            <button class="light" @click="fly('orbit')">环绕前方</button
            ><button class="light" @click="open('map', null, true)">选择建筑</button>
          </div>
          <button class="light wide" @click="fly('tour')">全景航拍之旅</button>
          <button class="wide" v-if="frame.air" @click="fly('land')">结束飞行并返航</button>
        </template>
        <template v-if="panel === 'sun'">
          <div
            class="sky-card"
            :class="{
              late: frame.hour < 6 || frame.hour >= 18.6,
              gold: frame.hour >= 16.5 && frame.hour < 18.6,
            }"
          >
            <Icon :name="weather.weather === 'clear' ? 'sun' : weather.weather" /><strong>{{ time }}</strong
            ><span>{{ climates[weather.weather] }}</span>
          </div>
          <div class="toggle">
            <button
              v-for="(label, k) in clockLabels"
              :key="k"
              :aria-pressed="weather.clockMode === k"
              @click="changeClock(k)"
            >
              {{ label }}
            </button>
          </div>
          <input
            class="slider"
            aria-label="时间"
            type="range"
            min="0"
            max="23.9833"
            step="0.0166667"
            :value="frame.hour"
            @input="hour($event.target.value)"
          />
          <div class="preset">
            <button v-for="[v, name] in presets" :key="name" @click="hour(v)">{{ name }}</button>
          </div>
          <h3 class="weather-heading">
            电影光影
            <button class="film-switch" role="switch" :aria-checked="quality === 'cinema'"
              @click="emit('quality', quality === 'cinema' ? 'auto' : 'cinema')">
              电影级画质 {{ quality === 'cinema' ? '开' : '关' }}
            </button>
          </h3>
          <div class="looks">
            <button v-for="item in looks" :key="item.id" :aria-pressed="activeLook === item"
              @click="applyLook(item)">
              <i :style="{ background: 'linear-gradient(160deg, ' + item.sky + ')' }"></i>
              {{ item.title }}
            </button>
          </div>
          <h3 class="weather-heading">
            天气<small>{{ frame.surface }}</small>
          </h3>
          <div class="weather">
            <button
              v-for="(name, k) in climates"
              :key="k"
              :aria-pressed="weather.weather === k"
              @click="weather.weather = k"
            >
              <Icon :name="k === 'clear' ? 'sun' : k" />{{ name }}
            </button>
          </div>
          <label class="meter"
            >风力 <small>{{ Math.round(weather.wind * 100) }}%</small
            ><input aria-label="风力" type="range" min="0" max="1" step="0.01" v-model.number="weather.wind"
          /></label>
          <button
            role="switch"
            :aria-checked="weather.life"
            class="switch"
            @click="weather.life = !weather.life"
          >
            飞鸟、落叶与蝴蝶<i />
          </button>
          <button v-if="quality === 'cinema'" role="switch" :aria-checked="traffic" class="switch"
            @click="traffic = !traffic">
            行人、骑行与校车<i />
          </button>
          <div class="two weather-actions">
            <button class="light" @click="open('noise')"><Icon name="noise" />环境音设置</button>
            <button class="light" @click="Object.assign(weather, defaults)">恢复午后晴天</button>
          </div>
          <button v-if="photo" class="accent wide" @click="open('photo')">返回摄影设置</button>
        </template>
        <template v-if="panel === 'noise'">
          <button
            role="switch"
            :aria-checked="sound.enabled"
            class="switch"
            @click="sound.enabled = !sound.enabled"
          >
            开启环境音<i />
          </button>
          <p class="note">声音随区域、时间、路面和天气变化。暂停或离开页面时静音。</p>
          <label class="meter" v-for="[id, name] in audioControls" :key="id"
            >{{ name }}<small>{{ Math.round(sound[id] * 100) }}%</small
            ><input type="range" :aria-label="name" min="0" max="1" step="0.01" v-model.number="sound[id]"
          /></label>
          <button class="light wide" @click="open('sun')"><Icon name="sun" />时间与天气</button>
        </template>
        <template v-if="panel === 'photo'">
          <template v-if="walker.third">
            <button
              class="switch"
              role="switch"
              :aria-checked="walker.visible"
              @click="changeWalker({ visible: !walker.visible })"
            >
              人物入镜<i />
            </button>
            <div v-if="walker.visible && !frame.air" class="toggle pose-row" aria-label="拍照姿势">
              <button
                v-for="(label, id) in gestures"
                :key="id"
                :aria-pressed="walker.pose === id"
                @click="changeWalker({ pose: id })"
              >
                {{ label }}
              </button>
            </div>
          </template>
          <label class="meter" v-for="[id, name, min, max, step, unit] in lenses" :key="id"
            >{{ name }}<small>{{ lens[id] + unit }}</small
            ><input
              type="range"
              :aria-label="name"
              :min="min"
              :max="max"
              :step="step"
              v-model.number="lens[id]"
          /></label>
          <div class="toggle">
            <button v-for="n in [1920, 3840]" :key="n" :aria-pressed="size === n" @click="size = n">
              {{ n === 3840 ? '4K 长边' : '高清长边' }} · {{ n }}
            </button>
          </div>
          <p class="note">保存纯净画面，按原比例输出 PNG。设备受限时自动降低尺寸。</p>
          <button class="switch" role="switch" :aria-checked="grid" @click="grid = !grid">
            三分构图线<i />
          </button>
          <div class="two">
            <button class="light" @click="open('sun')">调整光线</button
            ><button class="light" @click="save()"><Icon name="mark" />收藏机位</button>
          </div>
          <h3>经典机位</h3>
          <div class="tags">
            <button
              class="chip"
              v-for="[name, x, z, yaw, pitch] in classics"
              :key="name"
              @click="restore({ x, z, y: 1.67, yaw, pitch, air: false })"
            >
              {{ name }}
            </button>
          </div>
          <h3 v-if="favourites.length">我的机位</h3>
          <div v-for="(p, i) in favourites" class="saved" :key="i">
            <button @click="restore(p)">{{ p.label }}</button><button
              :aria-label="'移除机位' + (i + 1)"
              @click="save(i)"
            >
              <Icon name="close" />
            </button>
          </div>
          <button class="light wide" @click="share">复制机位链接</button>
          <PhotoPost :walk="walk" :area="area" @notify="notify" />
          <button class="accent wide" @click="shoot" :disabled="saving">
            {{ saving ? '正在生成照片' : '拍摄并保存' }}
          </button>
        </template>
      </div>
    </aside>
  </div>
</template>
<style>
.desk {
  position: absolute;
  inset: 0;
  pointer-events: none;
  color: #173d38;
  font-size: 14px;
  --sea: #08794d;
  --soft: #e6f5ea;
  --mist: rgba(10, 47, 31, 0.81);
  --base: max(26px, env(safe-area-inset-bottom));
}
.desk * {
  box-sizing: border-box;
}
.desk button,
.desk select {
  appearance: none;
  cursor: pointer;
  touch-action: manipulation;
  font: inherit;
  border: none;
  background: transparent;
  color: inherit;
  padding: 0;
  transition:
    background 0.14s,
    color 0.14s;
}
.desk button:focus-visible,
.desk input:focus-visible,
.desk select:focus-visible {
  outline: 3px solid #d9a443;
  outline-offset: 2px;
}
.desk button:disabled {
  opacity: 0.5;
  cursor: wait;
}
.desk a {
  color: inherit;
}
.desk button,
.desk .two {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
}
.desk .frosted {
  color: #fff;
  box-shadow:
    0 8px 30px #061c211f,
    inset 0 0 0 1px #ffffff30;
  background: var(--mist);
  backdrop-filter: blur(18px);
  border-radius: 17px;
}
.desk .round,
.desk button.fold {
  display: grid;
  place-items: center;
  height: 39px;
  width: 39px;
  border-radius: 50%;
  background: var(--soft);
  color: #164239;
  flex: none;
  font-size: 16px;
}
.desk .round:hover,
.desk .chip:hover,
.desk .light:hover {
  background: #d4e5da;
}
.desk .scroller {
  overflow: auto;
  overscroll-behavior: contain;
  min-height: 0;
  scrollbar-width: thin;
  scrollbar-color: #becdc6 transparent;
  touch-action: pan-y;
  user-select: text;
}
.desk .toggle {
  display: flex;
  gap: 3px;
  border-radius: 12px;
  background: #e7eee9;
  padding: 4px;
}
.desk .toggle button {
  height: 33px;
  border-radius: 9px;
  font-size: 13px;
  flex: 1;
  white-space: nowrap;
}
.desk .toggle button[aria-pressed='true'] {
  background: white;
  box-shadow: 0 2px 5px #143e3422;
  font-weight: 600;
}
.desk .two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 9px;
}
.desk .chip {
  padding: 7px 12px;
  font-size: 13px;
  border-radius: 10px;
  background: var(--soft);
  color: #225747;
}
.desk .accent,
.desk .wide,
.desk .light {
  height: 42px;
  border-radius: 11px;
  font-size: 14px;
  font-weight: 550;
}
.desk .accent {
  background: #155f50;
  color: white;
}
.desk .accent:hover {
  background: #0c493e;
}
.desk .wide {
  margin: 10px 0;
  width: 100%;
}
.desk .light {
  background: #e3efe9;
  color: #145446;
}
.desk .note {
  font-size: 13px;
  color: #657970;
  line-height: 1.75;
  margin: 5px 0 13px;
}
.desk .walker-pad,
.desk .avatar-loading,
.desk .dock,
.desk .radar,
.desk .sheet,
.desk .skybar,
.desk .trip,
.desk .elevator,
.desk .shutter {
  position: absolute;
  pointer-events: auto;
  z-index: 4;
}
.desk .dock {
  bottom: var(--base);
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  padding: 6px;
  gap: 3px;
  border-radius: 22px;
}
.desk .dock button {
  font-size: 13px;
  min-width: 72px;
  padding: 9px 13px;
  border-radius: 15px;
  gap: 7px;
  height: 49px;
  letter-spacing: 0.03em;
}
.desk .dock .wi {
  width: 21px;
  height: 21px;
}
.desk .skybar button:hover,
.desk .dock button:hover,
.desk .transport button:hover {
  background: #ffffff21;
}
.desk .dock button[aria-pressed='true'] {
  background: #fafbf1;
  color: #164639;
}
.desk .skybar {
  top: max(24px, env(safe-area-inset-top));
  right: calc(max(28px, env(safe-area-inset-right)) + 108px);
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 5px;
}
.desk .skybar button {
  height: 44px;
  min-width: 40px;
  border-radius: 12px;
  font-size: 15px;
}
.desk .skybar button:first-child {
  padding: 0 10px;
  gap: 9px;
}
.desk .skybar button:first-child .wi {
  color: #ffdc97;
}
.desk .skybar b {
  font-weight: 550;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.04em;
}
.desk .skybar span {
  font-size: 12px;
  color: #e2ede8;
}
.desk .skybar button[aria-pressed='true'],
.desk .walker-pad button[aria-pressed='true'] {
  background: #fafbf1;
  color: var(--sea);
}
.desk .avatar-loading {
  top: 24%;
  left: 50%;
  transform: translateX(-50%);
  padding: 9px 20px;
  font-size: 14px;
  pointer-events: none;
}
.desk .walker-pad {
  display: none;
  right: max(26px, env(safe-area-inset-right));
  bottom: max(124px, env(safe-area-inset-bottom));
  gap: 9px;
}
.desk .walker-pad button {
  width: 54px;
  height: 54px;
  font-size: 14px;
  border-radius: 50%;
  touch-action: manipulation;
}
.desk .skybar button:last-child {
  position: relative;
}
.desk .radar {
  bottom: var(--base);
  left: max(28px, env(safe-area-inset-left));
}
.desk .loupe {
  position: relative;
  width: 153px;
  aspect-ratio: 1;
  border-radius: 50%;
  overflow: hidden;
  border: 4px solid #fcfffce0;
  box-shadow: 0 3px 25px #0a231f42;
  background: white;
  isolation: isolate;
}
.desk .mini-paper {
  width: 100%;
  height: 100%;
  display: block;
  position: absolute;
  inset: 0;
}
.desk .marker {
  position: absolute;
  inset: 50% auto auto 50%;
  margin: -16px;
  width: 32px;
  height: 32px;
  filter: drop-shadow(0 2px 3px #1931244d);
}
.desk .north {
  position: absolute;
  top: 50%;
  left: 50%;
  translate: -50% -50%;
  font-weight: bold;
  color: #284e44;
  font-size: 11px;
  line-height: 15px;
  text-shadow: 0 0 3px white;
}
.desk button.fold {
  position: absolute;
  bottom: 0;
  right: -2px;
  height: 29px;
  width: 29px;
  background: var(--mist);
  color: white;
}
.desk .compact button.fold {
  position: static;
  width: 43px;
  height: 43px;
}
.desk .radar.compact {
  bottom: calc(var(--base) + 6px);
}
.desk .sheet {
  right: max(28px, env(safe-area-inset-right));
  top: 94px;
  max-height: calc(100dvh - 203px);
  width: min(342px, 90vw);
  border: 1px solid #fff8;
  background: #fbfcf9f7;
  box-shadow: 0 12px 65px #0927253b;
  display: flex;
  flex-direction: column;
  border-radius: 24px;
  overflow: hidden;
}
.desk .sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 19px 20px 13px;
  border-bottom: 1px solid #e5eae5;
}
.desk .sheet-head small {
  color: #54766d;
  font-size: 11px;
  letter-spacing: 0.05em;
}
.desk .sheet-head h2 {
  font-size: 22px;
  letter-spacing: 0.04em;
  margin: 3px 0 0;
  color: #153f2e;
}
.desk .sheet-body {
  padding: 10px 18px 15px;
}
.desk .itinerary {
  padding: 14px 0;
  text-align: left;
  width: 100%;
  gap: 10px;
  border-bottom: 1px solid #dfe8e1;
}
.desk .itinerary:hover {
  color: #0c835e;
}
.desk .itinerary span:nth-child(2) {
  flex: 1;
}
.desk .itinerary b,
.desk .itinerary small,
.desk .itinerary em {
  display: block;
}
.desk .itinerary b {
  font-size: 15px;
}
.desk .itinerary small {
  font-size: 12px;
  color: #59716b;
  line-height: 1.55;
  margin: 4px 0;
}
.desk .itinerary em {
  font-size: 11px;
  color: #a35a29;
  font-style: normal;
}
.desk .tour-image {
  height: 66px;
  width: 72px;
  overflow: hidden;
  display: grid;
  place-items: center;
  background: #dfede1;
  color: #347c5e;
  font-size: 18px;
  border-radius: 15px;
}
.desk .tour-image img {
  object-fit: cover;
  width: 100%;
  height: 100%;
  min-height: 0;
  min-width: 0;
}
.desk .sky-card {
  display: flex;
  align-items: center;
  gap: 10px;
  justify-content: center;
  padding: 9px;
  background: linear-gradient(125deg, #27688c, #75a6b8);
  color: white;
  border-radius: 13px;
  margin: 2px 0 10px;
}
.desk .sky-card.late {
  background: linear-gradient(125deg, #172b50, #5d688e);
}
.desk .sky-card.gold {
  background: linear-gradient(125deg, #915132, #e7a962);
}
.desk .sky-card strong {
  font: 450 27px system-ui;
  letter-spacing: 0.03em;
  font-variant-numeric: tabular-nums;
}
.desk .sky-card .wi {
  width: 27px;
  height: 27px;
}
.desk input[type='range'] {
  height: 26px;
  margin: 5px 0 0;
  accent-color: #1a6a57;
  width: 100%;
  cursor: pointer;
  touch-action: none;
}
.desk .preset {
  display: flex;
  justify-content: space-between;
  gap: 3px;
}
.desk .preset button {
  font-size: 12px;
  color: var(--sea);
  height: 27px;
  padding: 2px 5px;
}
.desk .sheet h3 {
  font-size: 14px;
  margin: 12px 0 7px;
}
.desk .weather-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.desk .film-switch {
  color: var(--sea);
  font-size: 12px;
  padding: 4px 8px;
  border-radius: 12px;
}
.desk .film-switch[aria-checked='true'] {
  background: #d6eee1;
}
.desk .looks {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 5px;
}
.desk .looks button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 8px 0;
  border-radius: 9px;
  font-size: 12px;
  background: #edf2f0;
  color: #26413c;
}
.desk .looks button[aria-pressed='true'] {
  background: var(--sea);
  color: white;
}
.desk .looks i {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  box-shadow: inset 0 0 0 1px #192e3710;
}
.desk .weather-heading small {
  font-weight: 500;
  color: var(--sea);
  font-size: 12px;
}
.desk .weather {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.desk .weather button {
  height: 40px;
  background: #eaf0eb;
  border-radius: 10px;
  gap: 4px;
  font-size: 12px;
}
.desk .weather button .wi {
  width: 18px;
  height: 18px;
}
.desk .weather button[aria-pressed='true'] {
  color: white;
  background: var(--sea);
}
.desk .weather-actions {
  margin-top: 8px;
}
.desk .weather-actions button {
  font-size: 13px;
}
.desk .weather-sheet .meter {
  grid-template-columns: auto 1fr 3em;
  gap: 11px;
  padding: 8px 0 0;
}
.desk .weather-sheet .meter input {
  grid-column: 2;
  grid-row: 1;
  margin: 0;
}
.desk .meter {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  font-size: 13px;
  line-height: 1.2;
  padding: 10px 0 5px;
  gap: 1px;
}
.desk .meter small {
  text-align: right;
  color: #52776d;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.desk .meter input {
  grid-column: 1/3;
}
.desk .switch {
  width: 100%;
  justify-content: space-between;
  font-size: 14px;
  height: 40px;
}
.desk .switch i {
  width: 38px;
  border-radius: 20px;
  background: #c8d2cd;
  padding: 3px;
}
.desk .switch i:after {
  content: '';
  width: 17px;
  height: 17px;
  display: block;
  background: white;
  box-shadow: 0 1px 4px #1b432d40;
  border-radius: 50%;
  transition: transform 0.16s;
}
.desk .switch[aria-checked='true'] i {
  background: #18735c;
}
.desk .switch[aria-checked='true'] i:after {
  transform: translateX(15px);
}
.desk .tags {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
}
.desk .saved {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.desk .saved button {
  height: 37px;
  padding: 0 8px;
}
.desk .trip {
  top: max(24px, env(safe-area-inset-top));
  left: 50%;
  transform: translateX(-50%);
  width: min(330px, 36vw);
  padding: 12px 16px;
}
.desk .trip-row,
.desk .transport {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.desk .trip-row .hide-trip {
  display: none;
}
.desk .trip-row > button {
  height: 34px;
  width: 34px;
  flex: none;
  margin-right: -7px;
}
.desk .trip-main span,
.desk .trip-main small,
.desk .trip-main b {
  display: block;
}
.desk .trip-main span {
  font-size: 12px;
  line-height: 1.55;
  color: #f2f7f6;
}
.desk .trip-main small {
  font-size: 11px;
  color: #f5d69d;
}
.desk .fly-keys,
.desk .fly-touch {
  font-style: normal;
}
.desk .fly-touch {
  display: none;
}
@media (pointer: coarse) {
  .desk .fly-keys {
    display: none;
  }
  .desk .fly-touch {
    display: inline;
  }
}
.desk .trip-main b {
  font-size: 15px;
  margin: 1px 0 3px;
}
.desk .transport {
  gap: 5px;
  margin-top: 7px;
  border-top: 1px solid #ffffff29;
  padding-top: 7px;
}
.desk .transport button,
.desk .transport select {
  font-size: 13px;
  height: 31px;
  border-radius: 9px;
  padding: 0 9px;
}
.desk .transport button.round {
  width: 33px;
  height: 31px;
  padding: 0;
  color: #173f36;
}
.desk .transport select {
  background: #ffffff20;
  text-align: center;
}
.desk .transport option {
  color: #1c423b;
}
.desk .elevator {
  right: max(28px, env(safe-area-inset-right));
  bottom: calc(var(--base) + 68px);
  display: grid;
  gap: 9px;
}
.desk .elevator .round {
  background: var(--mist);
  color: white;
  height: 46px;
  width: 46px;
  touch-action: none;
  user-select: none;
}
.desk.has-card .elevator {
  display: none;
}
.desk .guides {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(
      90deg,
      transparent calc(100% / 3 - 0.5px),
      #ffffff91 calc(100% / 3 - 0.5px) calc(100% / 3 + 0.5px),
      transparent calc(100% / 3 + 0.5px) calc(200% / 3 - 0.5px),
      #ffffff91 calc(200% / 3 - 0.5px) calc(200% / 3 + 0.5px),
      transparent calc(200% / 3 + 0.5px)
    ),
    linear-gradient(
      transparent calc(100% / 3 - 0.5px),
      #ffffff91 calc(100% / 3 - 0.5px) calc(100% / 3 + 0.5px),
      transparent calc(100% / 3 + 0.5px) calc(200% / 3 - 0.5px),
      #ffffff91 calc(200% / 3 - 0.5px) calc(200% / 3 + 0.5px),
      transparent calc(200% / 3 + 0.5px)
    );
}
.desk .shutter {
  bottom: var(--base);
  right: max(28px, env(safe-area-inset-right));
  width: 62px;
  height: 62px;
  border: 3px solid white;
  border-radius: 50%;
  box-shadow: 0 2px 12px #10211c4d;
}
.desk .shutter span {
  width: 46px;
  height: 46px;
  background: #fff;
  border-radius: 100%;
}
.desk .shutter:active span {
  transform: scale(0.87);
}
@media (max-width: 1090px) {
  .desk .trip {
    top: 97px;
    width: min(350px, 47vw);
  }
  .desk.is-guiding.has-card .trip {
    visibility: hidden;
  }
}
@media (max-width: 800px), (pointer: coarse) {
  .desk .walker-pad {
    display: grid;
  }
  .desk .radar {
    left: 18px;
    bottom: auto;
    top: 85px;
  }
  .desk .loupe {
    width: 99px;
  }
  .desk .north {
    display: none;
  }
  .desk .radar.compact {
    bottom: auto;
  }
  .desk .dock {
    border-radius: 20px;
    gap: 1px;
    padding: 5px;
  }
  .desk .dock button {
    flex-direction: column;
    gap: 3px;
    font-size: 11px;
    min-width: 52px;
    padding: 0 8px;
    height: 49px;
    border-radius: 14px;
  }
  .desk .skybar {
    top: 14px;
    right: 119px;
  }
  .desk .skybar button {
    height: 38px;
  }
  .desk .sheet {
    top: 80px;
    right: 15px;
    max-height: calc(100dvh - 179px);
  }
  .desk .trip {
    top: 83px;
    right: 14px;
    left: auto;
    transform: none;
    width: min(320px, calc(100vw - 152px));
  }
  .desk .shutter {
    right: 15px;
    height: 52px;
    width: 52px;
  }
  .desk .shutter span {
    width: 39px;
    height: 39px;
  }
}
@media (max-width: 625px) {
  .desk .skybar {
    top: 81px;
    right: 14px;
    border-radius: 14px;
    padding: 2px;
  }
  .desk .skybar span {
    display: none;
  }
  .desk .skybar button {
    min-width: 35px;
    font-size: 13px;
    height: 35px;
  }
  .desk .dock {
    width: min(92vw, 348px);
    bottom: 26px;
  }
  .desk .dock button {
    flex: 1;
    min-width: 0;
  }
  .desk .radar {
    top: 81px;
    left: 14px;
  }
  .desk .loupe {
    width: 86px;
  }
  .desk .sheet {
    top: auto;
    bottom: 96px;
    left: 12px;
    right: 12px;
    max-height: min(68dvh, calc(100dvh - 190px));
    width: auto;
    border-radius: 19px;
  }
  .desk .trip {
    top: 83px;
    left: 50%;
    right: auto;
    transform: translateX(-50%);
    width: calc(100vw - 32px);
  }
  .desk.is-guiding .skybar,
  .desk.is-guiding .radar,
  .desk.has-card .radar {
    display: none;
  }
  .desk.is-guiding.has-card .skybar {
    display: flex;
  }
  .desk.is-guiding .trip-main {
    width: calc(100% - 25px);
  }
  .desk .sheet-head {
    padding: 11px 17px;
  }
  .desk .sheet-head h2 {
    font-size: 19px;
  }
  .desk .shutter {
    bottom: 111px;
  }
  .desk.in-photo.has-card .shutter {
    display: none;
  }
  .desk.in-photo .elevator {
    bottom: 177px;
  }
}
@media (max-width: 625px) and (orientation: portrait) {
  .desk .walker-sheet {
    max-height: min(37dvh, calc(50dvh - 96px));
  }
  .desk .walker-sheet .sheet-head {
    padding: 7px 14px;
  }
  .desk .walker-sheet .sheet-head small {
    display: none;
  }
  .desk .walker-sheet h3 {
    margin: 10px 0 6px;
  }
  .desk .walker-sheet .sheet-body {
    padding: 8px 14px 14px;
  }
}
@media (max-height: 820px) {
  .desk .weather-sheet .sheet-head {
    padding-block: 9px;
  }
  .desk .weather-sheet .sky-card {
    padding: 5px;
    margin: 0 0 6px;
  }
  .desk .weather-sheet h3 {
    margin: 6px 0;
  }
  .desk .weather-actions {
    margin-top: 4px;
  }
}
@media (max-height: 520px) and (orientation: landscape) {
  .desk .radar {
    display: none;
  }
  .desk .dock {
    bottom: 20px;
    padding: 3px;
  }
  .desk .walker-pad {
    bottom: 28px;
  }
  .desk .dock button {
    height: 40px;
    min-width: 48px;
    font-size: 11px;
  }
  .desk .dock button .wi {
    width: 17px;
    height: 17px;
  }
  .desk .sheet {
    top: 12px;
    bottom: 74px;
    right: 15px;
    left: auto;
    width: min(335px, 60vw);
    max-height: none;
  }
  .desk .sheet-head {
    padding: 7px 15px;
  }
  .desk .sheet-head small {
    display: none;
  }
  .desk .trip {
    top: 15px;
    left: 50%;
    transform: translateX(-50%);
    width: 265px;
    right: auto;
  }
  .desk.is-guiding .skybar,
  .desk.has-card .skybar {
    display: none;
  }
  .desk .elevator {
    bottom: 28px;
  }
  .desk .shutter {
    bottom: 22px;
    right: 90px;
  }
}
@media (max-width: 625px), (max-height: 520px) and (orientation: landscape) {
  .desk .trip-row .hide-trip {
    display: flex;
    margin: 0 1px 0 auto;
  }
  .desk .trip-main {
    min-width: 0;
    flex: 1;
  }
}
</style>
