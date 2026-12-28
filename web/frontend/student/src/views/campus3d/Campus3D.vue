<template>
  <main class="campus3d-page" :data-time="daypart" :class="{ still: comfort }">
    <section
      ref="sceneFrame"
      class="campus3d-frame"
      :inert="mapOpen || chatOpen || preferences"
      :class="{ 'scene-expanded': isFullscreen, aerial }"
      aria-label="3D校园场景"
    >
      <div
        ref="sceneCanvas"
        class="scene-canvas"
        :class="{ speaking: talkingNPC && !comfort && quality !== 'low' }"
        tabindex="0"
        aria-label="3D校园，拖动环视，WASD 移动，点击建筑前往"
      ></div>
      <div ref="sceneLabels" class="scene-labels"></div>
      <button
        v-if="targetStation && roomPrompt && !photo && !workspaceOpen"
        class="focus-station"
        @click="openService(roomPrompt.item.id)"
      >
        <span v-html="icon('pin')"></span>{{ targetStation }} · 打开服务
      </button>
      <div v-if="transitioning" class="room-fade" aria-hidden="true"></div>
      <div v-if="loading || errorMessage" class="scene-state">
        <span v-if="loading" class="loader-ring"></span>
        <h2>{{ loading ? '正在打开梧桐校园' : '暂时无法显示三维校园' }}</h2>
        <template v-if="errorMessage">
          <p>{{ errorMessage }}</p>
          <button class="primary-button" @click="openGuide">从导览打开校园服务</button>
          <button class="secondary-button" @click="boot">重新加载场景</button>
        </template>
      </div>
      <CampusTour
        v-if="tour"
        :time="currentTime"
        :state="tour"
        @select="scene.selectStop($event)"
        @toggle="scene.toggleTour()"
        @exit="endTour(false)"
        @land="endTour(true)"
        @time="cycleTime"
        @save="savePhoto"
      />
      <template v-if="!workspaceOpen && !photo && !talkingNPC && !tour">
        <header class="scene-topline" :class="{ compact: traveling }">
          <div class="identity">
            <button
              aria-label="返回学生端"
              title="返回学生端"
              class="round"
              @click="goHome"
              v-html="icon('back')"
            ></button>
            <strong>梧桐校园</strong>
          </div>
          <nav
            v-if="!roomPrompt && explorationStarted && !traveling"
            class="switcher glass"
            aria-label="漫游方式"
          >
            <button aria-label="广场" title="回到广场" @click="goHall">
              <span v-html="icon('home')"></span>广场
            </button>
            <button
              aria-label="第三人称"
              title="切换第一或第三人称 (V)"
              :aria-pressed="position.third && !aerial && !position.riding"
              @click="toggleThird"
            >
              <span v-html="icon('profile')"></span>第三人称
            </button>
            <button
              aria-label="骑行"
              title="骑车或下车 (B)"
              :aria-pressed="!!position.riding && !aerial"
              @click="toggleBike"
            >
              <span v-html="icon('bike')"></span>{{ position.riding && !aerial ? '下车' : '骑行' }}
            </button>
            <button
              aria-label="鸟瞰"
              title="切换校园鸟瞰"
              :aria-pressed="aerial"
              @click="changeView(!aerial)"
            >
              <span v-html="icon('cube')"></span>鸟瞰
            </button>
          </nav>
          <div v-if="!loading && !errorMessage" class="tools">
            <button
              v-if="!roomPrompt"
              class="round day-switch"
              aria-label="切换时段"
              :title="currentTime.name"
              @click="cycleTime"
              v-html="icon(currentTime.icon)"
            ></button>
            <button
              v-if="explorationStarted && !traveling"
              class="round"
              aria-label="拍照模式"
              title="拍照模式 (P)"
              @click="togglePhoto"
              v-html="icon('camera')"
            ></button>
            <button
              ref="settingsButton"
              class="round"
              aria-label="场景设置"
              title="场景设置"
              @click="preferences = true"
              v-html="icon('tune')"
            ></button>
            <button
              class="round"
              :aria-label="isFullscreen ? '退出全屏' : '全屏'"
              :title="isFullscreen ? '退出全屏' : '全屏'"
              @click="toggleFullscreen"
              v-html="icon('expand')"
            ></button>
          </div>
        </header>
        <div v-if="!loading && !errorMessage && !explorationStarted" class="scene-intro">
          <span class="scene-kicker"
            ><span v-html="icon('leaf')"></span>梧桐广场　·　{{ currentTime.name }}</span
          >
          <h1>在梧桐下，<br />遇见校园的每一面。</h1>
          <div class="intro-actions">
            <button class="primary-button" @click="startExplore">
              开始探索 <span v-html="icon('arrow')"></span>
            </button>
            <button class="tour-start glass" @click="startTour">
              <span v-html="icon('compass')"></span>实景巡游
            </button>
          </div>
        </div>
        <section v-if="roomPrompt" class="room-prompt" aria-live="polite">
          <span class="room-prompt-kicker"
            >{{ placeFor(roomPrompt.item.id).name }} · {{ roomPrompt.item.room }} ·
            {{ roomPrompt.profile.type }}</span
          >
          <h2>{{ roomPrompt.item.name }}</h2>
          <p>{{ roomPrompt.profile.prompt }}</p>
          <div class="room-prompt-actions">
            <button ref="roomOpenButton" class="primary-button" @click="openService(roomPrompt.item.id)">
              打开服务内容
            </button>
            <button class="secondary-button" @click="exitRoom">回到门口</button>
          </div>
          <div class="facilities">
            <button
              v-for="label in roomPrompt.profile.facilities"
              :key="label"
              :class="{ lit: targetStation === label || hoveredRoomStation?.label === label }"
              @click="scene.focusStation(label)"
            >
              <span v-html="icon('pin')"></span>{{ label }}
            </button>
          </div>
          <small class="room-motion">{{
            hoveredRoomStation
              ? '点击' + hoveredRoomStation.label + '打开服务'
              : '选择设施定位，点击实物或按 E 打开服务'
          }}</small>
        </section>
        <section v-else-if="selected" class="room-prompt place-card">
          <button aria-label="关闭地点" class="dismiss" @click="selected = null">×</button>
          <span class="room-prompt-kicker">已到达 · 选择服务</span>
          <h2>{{ selected.name }}</h2>
          <button v-for="id in selected.services" :key="id" class="entry" @click="navigateToService(id)">
            <span v-html="icon(serviceMap.get(id).icon)"></span>{{ serviceMap.get(id).name }}
            <small>{{ serviceMap.get(id).room }}</small
            ><span v-html="icon('arrow')"></span>
          </button>
        </section>
        <div v-if="traveling" class="travel-status" :class="{ flying: intro }" role="status">
          <span v-html="icon('trail')"></span>
          <span
            >{{ travelText
            }}<small v-if="!intro && travelDistance !== null"
              >{{ travelDistance }} 米 · 约 {{ eta }} 秒</small
            ></span
          >
          <button v-if="!intro" class="mode-toggle" @click="scene.routeMode(manual ? 'auto' : 'manual')">
            {{ manual ? '自动走' : '自己走' }}
          </button>
          <button
            v-if="!intro"
            aria-label="直接到达"
            title="跳过步行"
            class="travel-skip"
            @click="skipTravel"
          >
            直达
          </button>
          <button :aria-label="intro ? '跳过航拍' : '取消前往'" @click="cancelTravel">
            {{ intro ? '跳过' : '取消' }}
          </button>
          <span class="travel-progress" :style="{ width: travelProgress + '%' }"></span>
        </div>
        <div v-if="manual && waypoint" class="route-bearing glass">
          <button aria-label="对准路线" title="转向下一个路标" @click="scene.alignRoute()">
            <svg viewBox="0 0 24 24" :style="{ transform: 'rotate(' + bearing + 'rad)' }" aria-hidden="true">
              <path d="M12 1 21 22 12 18 3 22Z" fill="currentColor" />
            </svg>
            {{ direction }} · 对准路线
          </button>
        </div>
        <div
          v-if="explorationStarted && !aerial && (!traveling || manual) && !selected && !roomPrompt"
          class="wayfinding"
        >
          <button class="mini" aria-label="切换到校园鸟瞰" @click="changeView(true)">
            <svg viewBox="-92 -82 166 154" aria-hidden="true">
              <rect x="-92" y="-82" width="166" height="154" fill="#d5e7c9" />
              <circle cx="-34" cy="34" r="18" fill="#73bbd1" />
              <rect x="-82" y="-80" width="48" height="54" rx="24" fill="#c88e70" />
              <path
                d="M0 72V-52M-33 -6L0 0 34 -5M0 0L44 -46M0 0L30 39M-58 -54L0 0"
                stroke="white"
                stroke-width="7"
                fill="none"
              />
              <circle r="20" fill="#fffdf3" />
              <rect
                v-for="p in buildings"
                :key="p.id"
                :x="p.x - p.width / 2"
                :y="p.z - 8"
                :width="p.width"
                height="16"
                rx="2"
                :transform="'rotate(' + (-p.angle * 180) / Math.PI + ' ' + p.x + ' ' + p.z + ')'"
                fill="#778d99"
              />
              <polyline
                v-if="routePoints"
                :points="routePoints"
                stroke="#2562df"
                stroke-width="3"
                stroke-linecap="round"
                fill="none"
              />
              <g
                :transform="
                  'translate(' +
                  position.x +
                  ' ' +
                  position.z +
                  ') rotate(' +
                  (position.yaw * 180) / Math.PI +
                  ')'
                "
              >
                <path d="M0 -14 10 10 0 6 -10 10Z" stroke="white" stroke-width="3" fill="#1e5cee" />
              </g>
            </svg>
          </button>
          <span class="here">{{ locationName }}</span>
        </div>
        <div v-if="aerial && !traveling" class="zoom-tools glass">
          <button
            class="main-axis"
            title="校园全景"
            aria-label="校园全景"
            :aria-pressed="!!position.panorama"
            @click="scene.panorama()"
          >
            {{ position.panorama ? '地图' : '全景' }}
          </button>
          <button title="实景巡游" aria-label="实景巡游" @click="startTour" v-html="icon('compass')"></button>
          <button
            title="放大"
            aria-label="放大"
            @click="scene.changeZoom(1.22)"
            v-html="icon('plus')"
          ></button>
          <button
            title="复位"
            aria-label="复位鸟瞰"
            @click="scene.resetView()"
            v-html="icon('reset')"
          ></button>
          <button
            title="缩小"
            aria-label="缩小"
            @click="scene.changeZoom(1 / 1.22)"
            v-html="icon('minus')"
          ></button>
        </div>
        <button
          v-if="position.action && !selected && !traveling && !roomPrompt && explorationStarted"
          class="near primary-button"
          :class="{ aside: position.riding || position.third }"
          @click="scene.interact()"
        >
          {{ position.action.name }} <kbd>E</kbd>
        </button>
        <div
          v-if="explorationStarted && !aerial && (!traveling || manual) && !selected"
          class="joystick"
          :class="{ 'in-room': !!roomPrompt }"
          aria-label="滑动移动"
          @pointerdown="stickStart"
          @pointermove="stickMove"
          @lostpointercapture="stickStop"
          @pointercancel="stickStop"
        >
          <i :style="{ transform: 'translate(' + joystick.x * 30 + 'px,' + joystick.y * 30 + 'px)' }"></i>
        </div>
        <footer v-if="!loading && !errorMessage" class="scene-bottomline">
          <button
            class="comfort glass"
            aria-label="切换舒适模式"
            title="舒适模式关闭自动运镜、动态树叶和行人漫步"
            :aria-pressed="comfort"
            @click="toggleComfort"
          >
            <span v-html="icon('leaf')"></span><span>舒适模式</span><i></i>
          </button>
          <span v-if="explorationStarted && !roomPrompt && !selected && !traveling" class="hint">
            <template v-if="aerial">拖动旋转　滚轮缩放　按住 Shift 拖动平移</template>
            <template v-else
              ><kbd>WASD</kbd> 移动　<kbd>Shift</kbd> 加速　<kbd>E</kbd> 互动　<kbd>M</kbd> 导览</template
            >
          </span>
          <div class="bottom-actions">
            <button class="ask glass" aria-label="AI 向导" @click="openChat()">
              <span v-html="icon('spark')"></span>AI 向导
            </button>
            <button class="primary-button guide" @click="openGuide">
              <span v-html="icon('map')"></span>校园导览
            </button>
          </div>
        </footer>
        <aside class="render-info" v-if="stats && metrics">
          <b>{{ metrics.fps ? metrics.fps + ' 帧/秒' : '静止待机' }}</b
          >　{{ metrics.width }} × {{ metrics.height }}　{{ qualityNames[metrics.quality] }}
          <small
            >{{ metrics.calls }} 次绘制　{{ (metrics.triangles / 10000).toFixed(1) }} 万三角面　{{
              metrics.textures
            }}
            张纹理</small
          >
        </aside>
      </template>
      <template v-if="photo">
        <div class="framing" :class="{ grid: grid }"></div>
        <div class="photo-tools glass">
          <button aria-label="缩小取景" @click="scene.changeZoom(0.88)" v-html="icon('minus')"></button>
          <button aria-label="放大取景" @click="scene.changeZoom(1.14)" v-html="icon('plus')"></button>
          <button
            class="shutter"
            aria-label="保存照片"
            title="保存照片"
            @click="savePhoto"
            v-html="icon('camera')"
          ></button>
          <button
            aria-label="构图网格"
            :aria-pressed="grid"
            @click="grid = !grid"
            v-html="icon('grid')"
          ></button>
          <button aria-label="退出拍照" @click="togglePhoto" v-html="icon('close')"></button>
        </div>
      </template>
      <div v-if="toast" class="toast" role="status">{{ toast }}</div>
      <CampusWorkspace v-if="workspaceOpen" :service-id="workspaceServiceId" @close="closeWorkspace" />
    </section>
    <CampusScenePanel
      v-if="preferences"
      v-model:time="daypart"
      v-model:quality="quality"
      v-model:comfort="comfort"
      v-model:stats="stats"
      :indoors="!!roomPrompt"
      :sound="sound"
      @audio="toggleAudio"
      @close="closePreferences"
    />
    <CampusGuideChat
      v-if="chatOpen"
      :npc="talkingNPC"
      @close="closeChat"
      @navigate="chatService($event, false)"
      @direct="chatService($event, true)"
      @visit="chatPlace"
    />
    <div v-if="mapOpen" class="map-layer" @click.self="closeGuide">
      <section
        ref="guideDialog"
        class="map-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mapTitle"
        @keydown="onGuideKey"
      >
        <header>
          <div>
            <h2 id="mapTitle">校园导览</h2>
            <p class="map-location">
              当前位置：{{ locationName }}<span v-if="destination"> · 前往 {{ destination.name }}</span>
            </p>
          </div>
          <button ref="guideCloseButton" aria-label="关闭校园导览" @click="closeGuide">×</button>
        </header>
        <input
          ref="searchInput"
          v-model="search"
          type="search"
          placeholder="搜索建筑、服务或房间号"
          aria-label="搜索建筑或服务"
        />
        <div v-if="!errorMessage" class="route-tabs" aria-label="选择导航方式">
          <button
            v-for="option in routeOptions"
            :key="option.id"
            :aria-pressed="travelMode === option.id"
            @click="travelMode = option.id"
          >
            {{ option.label }}
          </button>
        </div>
        <div v-if="matchingPlaces.length" class="map-overview" aria-label="地点导航">
          <button
            v-for="p in matchingPlaces"
            :key="p.id"
            :aria-current="p.id === currentZone ? 'location' : undefined"
            :disabled="!!errorMessage || loading"
            @click="visitPlace(p.id)"
          >
            {{ p.name
            }}<small v-if="p.id !== currentZone">
              · {{ Math.round(distance(position, approach(p))) }} 米</small
            >
          </button>
        </div>
        <p class="instructions">
          {{
            errorMessage ? '选择服务直接打开' : routeOptions.find((option) => option.id === travelMode).hint
          }}
        </p>
        <div class="map-zones">
          <section
            v-for="group in mapGroups"
            :key="group.id"
            class="map-zone"
            :style="{ '--zone-color': group.color }"
          >
            <h3>{{ group.name }}</h3>
            <div v-for="item in group.items" :key="item.id" class="map-room">
              <button class="map-room-route" @click="navigateToService(item.id)">
                <span
                  >{{ item.name }}<small>{{ item.room }}</small></span
                >
              </button>
              <button
                v-if="!errorMessage && !loading"
                class="map-room-open"
                :aria-label="'直接打开服务：' + item.name"
                @click="navigateToService(item.id, true)"
              >
                直接打开
              </button>
            </div>
          </section>
          <p v-if="!mapGroups.length && !matchingPlaces.length">没有匹配的服务，请换个关键词。</p>
        </div>
        <a class="model-credits" href="/models/campus/CREDITS.txt" target="_blank" rel="noopener"
          >模型来源与许可</a
        >
      </section>
    </div>
  </main>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { createCampusScene } from '../../features/campus3d/campus-scene.js'
import {
  places,
  buildings,
  placeFor,
  distance,
  approach,
  home,
} from '../../features/campus3d/campus-layout.js'
import { icon, DAYPARTS, SERVICES, getRoomProfile } from '../../features/campus3d/campus-data.js'
import { SERVICE_PATHS } from '../../features/campus3d/room-router.mjs'
import CampusTour from './CampusTour.vue'
import { tourStops } from '../../features/campus3d/campus-tour.js'
import CampusScenePanel from './CampusScenePanel.vue'
import CampusGuideChat from './CampusGuideChat.vue'
import { createAmbience } from '../../features/campus3d/campus-ambience.js'
import CampusWorkspace from './CampusWorkspace.vue'
import { useUserStore } from '../../store/user'
import { useChatStore } from '../../store/chat'

const router = useRouter()
const sceneFrame = ref(null)
const sceneCanvas = ref(null)
const sceneLabels = ref(null)
const roomOpenButton = ref(null)
const scene = shallowRef(null)
const loading = ref(true)
const errorMessage = ref('')
const explorationStarted = ref(false)
const roomPrompt = ref(null)
const hoveredRoomStation = ref(null)
const workspaceOpen = ref(false)
const workspaceServiceId = ref(null)
const activeRoomId = ref(null)
const locationName = ref('梧桐广场')
const traveling = ref(false)
const travelText = ref('正在前往…')
const travelProgress = ref(0)
const travelDistance = ref(null)
const mapOpen = ref(false)
const guideDialog = ref(null)
const guideCloseButton = ref(null)
const searchInput = ref(null)
const currentZone = ref('hub')
const destination = ref(null)
let guideOpener = null
const comfort = ref(
  (localStorage.getItem('wutong-campus-comfort') ??
    String(window.matchMedia('(prefers-reduced-motion: reduce)').matches)) === 'true',
)
const isFullscreen = ref(false)
const qualityNames = { auto: '自动', low: '流畅', balanced: '均衡', high: '高清', ultra: '极致' }
const initialQuality = localStorage.getItem('campus-quality')
const quality = ref(Object.hasOwn(qualityNames, initialQuality) ? initialQuality : 'auto')
const preferences = ref(false),
  settingsButton = ref(null),
  stats = ref(false),
  metrics = shallowRef(null)
const savedTime = localStorage.getItem('campus-time')
const daypart = ref(DAYPARTS.some((entry) => entry.id === savedTime) ? savedTime : 'day')
const currentTime = computed(() => DAYPARTS.find((entry) => entry.id === daypart.value))
const photo = ref(false),
  grid = ref(true),
  toast = ref(''),
  sound = ref(false),
  ambience = createAmbience()
const chatOpen = ref(false),
  talkingNPC = shallowRef(null),
  hidden = ref(document.hidden)
const manual = ref(false),
  eta = ref(0),
  routePoints = ref('')
const routeOptions = [
  { id: 'auto', label: '自动前往', hint: '沿规划路线自动前往，可随时切换为自己走。' },
  { id: 'manual', label: '跟随路标', hint: '按地面箭头自行前往，偏离时自动重新规划。' },
  { id: 'instant', label: '立即到达', hint: '点击地点或房间直接到达，跳过步行。' },
]
const travelMode = ref(comfort.value ? 'instant' : 'auto')
let toastTimer, chatOpener
function notify(message) {
  toast.value = message
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.value = ''), 1950)
}
function closePreferences() {
  preferences.value = false
  nextTick(() => settingsButton.value?.focus({ preventScroll: true }))
}
function openChat(npc = null) {
  chatOpener = document.activeElement
  talkingNPC.value = npc
  chatOpen.value = true
  scene.value?.talk(npc?.id || null)
}
function closeChat() {
  chatOpen.value = false
  talkingNPC.value = null
  scene.value?.talk(null)
  nextTick(() => chatOpener?.focus?.({ preventScroll: true }))
}
function chatService(id, direct) {
  closeChat()
  navigateToService(id, direct, comfort.value ? 'instant' : 'auto')
}
function chatPlace(id) {
  closeChat()
  visitPlace(id, comfort.value ? 'instant' : 'auto')
}
function cycleTime() {
  daypart.value = DAYPARTS[(DAYPARTS.indexOf(currentTime.value) + 1) % DAYPARTS.length].id
  notify(currentTime.value.name)
}
function toggleThird() {
  if (aerial.value) changeView(false)
  scene.value?.setThird(!position.value.third || !!position.value.riding)
}
function toggleBike() {
  if (aerial.value) changeView(false)
  scene.value?.toggleBike()
}
function togglePhoto() {
  if (!explorationStarted.value || traveling.value) return
  photo.value = !photo.value
  scene.value?.setPhoto(photo.value)
  if (photo.value) notify('拖动取景，点击快门保存照片')
}
const tour = shallowRef(null)
function startTour() {
  if (!scene.value || tour.value) return
  stickStop()
  selected.value = null
  scene.value.startTour((state) => (tour.value = state))
}
function endTour(explore) {
  scene.value.endTour(explore)
  tour.value = null
  if (explore) {
    explorationStarted.value = true
    scene.value.setPaused(false)
  }
  nextTick(() => sceneCanvas.value?.focus({ preventScroll: true }))
}
async function savePhoto() {
  try {
    const place = tour.value ? tourStops[tour.value.index].name : locationName.value
    const blob = await scene.value.capture()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = '梧桐校园-' + place + '-' + Date.now() + '.png'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 15000)
    notify('照片已生成')
  } catch {
    notify('照片保存失败，请重试')
  }
}
async function toggleAudio() {
  if (sound.value) {
    sound.value = false
    return
  }
  try {
    await ambience.enable()
    sound.value = true
  } catch {
    notify('当前浏览器无法播放环境音')
  }
}
function onVisibility() {
  hidden.value = document.hidden
}
watch(stats, (visible, old, onCleanup) => {
  if (!visible) return
  const refresh = () => (metrics.value = scene.value?.metrics())
  refresh()
  const timer = setInterval(refresh, 700)
  onCleanup(() => clearInterval(timer))
})
watch(daypart, (value) => {
  localStorage.setItem('campus-time', value)
  scene.value?.setTimeOfDay(value)
})
watch(comfort, (value) => {
  localStorage.setItem('wutong-campus-comfort', String(value))
  travelMode.value = value ? 'instant' : 'auto'
  scene.value?.setComfort(value)
})
watch(quality, setQuality)
watch([sound, hidden, roomPrompt, workspaceOpen, daypart], () =>
  ambience.set(
    sound.value && !hidden.value && !roomPrompt.value && !workspaceOpen.value,
    daypart.value === 'night',
  ),
)

const userStore = useUserStore()
const chatStore = useChatStore()
watch(
  () => userStore.isLoggedIn,
  (loggedIn) => {
    if (loggedIn) chatStore.init(userStore.userInfo?.id)
    else chatStore.destroy()
  },
  { immediate: true },
)
function handleAuthExpired() {
  userStore.logout()
}
function setQuality() {
  localStorage.setItem('campus-quality', quality.value)
  scene.value?.setQuality(quality.value)
}
watch(
  [mapOpen, workspaceOpen, explorationStarted, preferences, chatOpen],
  ([map, workspace, started, settings, chat]) => {
    if (map || workspace || settings || chat) stickStop()
    scene.value?.setPaused(map || workspace || !started || settings || chat)
  },
)
const serviceMap = new Map(SERVICES.map((item) => [item.id, item]))
const search = ref('')
const aerial = ref(false)
const selected = ref(null)
const targetStation = ref(''),
  transitioning = ref(false)
let fadeTimer
const position = shallowRef({ ...home })
const intro = ref(false)
const waypoint = shallowRef(null)
const bearing = computed(() => {
  if (!waypoint.value) return 0
  const { x, z, yaw } = position.value
  const angle = Math.atan2(waypoint.value.x - x, z - waypoint.value.z) - yaw
  return Math.atan2(Math.sin(angle), Math.cos(angle))
})
const direction = computed(() =>
  Math.abs(bearing.value) < 0.28
    ? '向前'
    : Math.abs(bearing.value) > 2.53
      ? '身后'
      : bearing.value < 0
        ? '左转'
        : '右转',
)
const joystick = ref({ x: 0, y: 0 })
const matchingPlaces = computed(() => places.filter((p) => p.name.includes(search.value.trim())))
const mapGroups = computed(() =>
  [...buildings, places[0]]
    .map((p) => ({
      ...p,
      items: p.services
        .map((id) => serviceMap.get(id))
        .filter((s) =>
          [p.name, s.room, s.name, s.keywords]
            .join(' ')
            .toLowerCase()
            .includes(search.value.trim().toLowerCase()),
        ),
    }))
    .filter((p) => p.items.length),
)
function stickStart(e) {
  e.currentTarget.setPointerCapture(e.pointerId)
  stickMove(e)
}
function stickMove(e) {
  if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
  const r = e.currentTarget.getBoundingClientRect()
  const x = e.clientX - r.left - r.width / 2,
    y = e.clientY - r.top - r.height / 2
  const size = Math.max(30, Math.hypot(x, y))
  joystick.value = { x: x / size, y: y / size }
  scene.value?.setStick(joystick.value)
}
function stickStop() {
  joystick.value = { x: 0, y: 0 }
  scene.value?.setStick(null)
}
function changeView(value) {
  selected.value = null
  scene.value?.setAerial(value)
}
function selectPlace(id) {
  const p = placeFor(id)
  if (p?.services.length) selected.value = p
}
function visitPlace(id, mode = travelMode.value) {
  mapOpen.value = false
  activeRoomId.value = null
  hideRoomPrompt()
  explorationStarted.value = true
  scene.value?.setPaused(false)
  scene.value?.visit(id, { mode, instant: mode === 'instant' })
}
function shortcuts(e) {
  if (
    e.defaultPrevented ||
    preferences.value ||
    chatOpen.value ||
    e.repeat ||
    mapOpen.value ||
    workspaceOpen.value ||
    e.target.closest?.('input,textarea,select') ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey
  )
    return
  if (tour.value) {
    if (e.key === 'Escape') endTour(false)
    else if (e.key === 'ArrowLeft') scene.value.selectStop(tour.value.index - 1)
    else if (e.key === 'ArrowRight') scene.value.selectStop(tour.value.index + 1)
    else if (e.key === ' ' && !e.target.closest?.('button')) scene.value.toggleTour()
    else return
    e.preventDefault()
    return
  }
  if (photo.value) {
    if (e.key === 'Escape' || e.key.toLowerCase() === 'p') togglePhoto()
    else if (e.key === 'Enter' && !e.target.closest?.('button')) savePhoto()
    return
  }
  if (e.key.toLowerCase() === 'm' && !loading.value) openGuide()
  if (explorationStarted.value && !intro.value) {
    if (!roomPrompt.value && !traveling.value && e.key.toLowerCase() === 'v') toggleThird()
    if (!roomPrompt.value && !traveling.value && e.key.toLowerCase() === 'b') toggleBike()
    if (e.key.toLowerCase() === 'p') togglePhoto()
  }
  if (e.key !== 'Escape') return
  if (isFullscreen.value) {
    toggleFullscreen()
    return
  }
  if (targetStation.value) scene.value?.clearFocus()
  else if (selected.value) selected.value = null
  else if (traveling.value) cancelTravel()
  else if (roomPrompt.value) exitRoom()
  else if (aerial.value) changeView(false)
  else if (position.value.riding) toggleBike()
  else if (position.value.seated) scene.value?.interact()
}
function openGuide(event) {
  search.value = ''
  guideOpener = event?.currentTarget instanceof HTMLElement ? event.currentTarget : document.activeElement
  mapOpen.value = true
  nextTick(() =>
    (window.innerWidth < 600 ? guideCloseButton.value : searchInput.value)?.focus({ preventScroll: true }),
  )
}

function closeGuide() {
  mapOpen.value = false
  nextTick(() => guideOpener?.focus({ preventScroll: true }))
}

function onGuideKey(event) {
  if (event.key === 'Escape') {
    event.preventDefault()
    closeGuide()
  } else if (event.key === 'Tab') {
    const buttons = guideDialog.value.querySelectorAll('button:not(:disabled),input,a[href]')
    const first = buttons[0]
    const last = buttons[buttons.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first?.focus()
    }
  }
}

function fadeRoom() {
  if (comfort.value || workspaceOpen.value) return
  transitioning.value = true
  clearTimeout(fadeTimer)
  fadeTimer = setTimeout(() => (transitioning.value = false), 360)
}
function showRoomPrompt(id) {
  const item = serviceMap.get(id)
  if (!item) return
  activeRoomId.value = id
  hoveredRoomStation.value = null
  roomPrompt.value = { item, profile: getRoomProfile(id) }
  locationName.value = `${item.name} · ${item.room}`
  nextTick(() => roomOpenButton.value?.focus({ preventScroll: true }))
}

function hideRoomPrompt() {
  roomPrompt.value = null
  targetStation.value = ''
  hoveredRoomStation.value = null
  selected.value = null
}

function startExplore() {
  explorationStarted.value = true
  scene.value?.setPaused(false)
  scene.value?.start()
  nextTick(() => sceneCanvas.value?.focus({ preventScroll: true }))
}

function openService(id) {
  if (!serviceMap.has(id)) return
  scene.value?.clearFocus()
  activeRoomId.value = id
  hideRoomPrompt()
  workspaceServiceId.value = id
  workspaceOpen.value = true
  scene.value?.setPaused(true)
}

function closeWorkspace() {
  workspaceOpen.value = false
  scene.value?.setPaused(false)
  if (activeRoomId.value) showRoomPrompt(activeRoomId.value)
}

function exitRoom() {
  const id = activeRoomId.value || roomPrompt.value?.item.id || scene.value?.getDebug?.()?.insideId
  workspaceOpen.value = false
  scene.value?.setPaused(false)
  if (id) {
    scene.value?.exit(id)
    fadeRoom()
  }
  activeRoomId.value = null
  hideRoomPrompt()
  locationName.value = id ? placeFor(id).name : '梧桐广场'
}

function goHall() {
  explorationStarted.value = true
  mapOpen.value = false
  workspaceOpen.value = false
  scene.value?.setPaused(false)
  activeRoomId.value = null
  hideRoomPrompt()
  scene.value?.goHall()
  locationName.value = '梧桐广场'
  nextTick(() => sceneCanvas.value?.focus({ preventScroll: true }))
}

function navigateToService(id, direct = false, mode = travelMode.value) {
  mapOpen.value = false
  if (!scene.value || errorMessage.value) {
    const path = SERVICE_PATHS[id]
    if (path) router.push(path)
    return
  }
  explorationStarted.value = true
  scene.value.setPaused(false)
  hideRoomPrompt()
  if (!scene.value.navigate(id, { instant: direct || mode === 'instant', mode })) return
  if (direct) openService(id)
  else nextTick(() => (roomOpenButton.value || sceneCanvas.value)?.focus({ preventScroll: true }))
}

function skipTravel() {
  scene.value?.skipNavigation()
}

function cancelTravel() {
  scene.value?.cancelNavigation()
  traveling.value = false
  hideRoomPrompt()
}

function toggleComfort() {
  comfort.value = !comfort.value
}

async function toggleFullscreen() {
  if (document.fullscreenElement) {
    await document.exitFullscreen()
    return
  }
  if (isFullscreen.value) {
    isFullscreen.value = false
    return
  }
  try {
    // Include body-teleported Element Plus dialogs in the fullscreen subtree.
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
  } catch {
    isFullscreen.value = true
  }
}

function goHome() {
  workspaceOpen.value = false
  router.push('/')
}

function handleNavigation({
  phase,
  id,
  name,
  progress,
  distance,
  mode,
  eta: seconds,
  points,
  waypoint: nextPoint,
}) {
  waypoint.value = nextPoint
  manual.value = mode === 'manual'
  if (points) routePoints.value = points.map((p) => p.join(',')).join(' ')
  if (phase === 'idle') routePoints.value = ''
  eta.value = Math.ceil(seconds || 0)
  const item = id ? serviceMap.get(id) : null
  intro.value = phase === 'intro'
  if (intro.value || phase === 'walking') {
    selected.value = null
    destination.value = item
    traveling.value = true
    travelText.value = intro.value
      ? '飞往梧桐广场'
      : (manual.value ? '跟随路标 · ' : '前往 ') + (item?.name || name)
    travelProgress.value = Math.round((progress || 0) * 100)
    travelDistance.value = Number.isFinite(distance) ? Math.ceil(distance) : null
  } else {
    destination.value = null
    traveling.value = false
    travelDistance.value = null
  }
}

function handlePosition(data) {
  currentZone.value = data.zone
  aerial.value = data.aerial
  position.value = data
  if (!roomPrompt.value) locationName.value = placeFor(data.zone).name
  if (selected.value && selected.value.id !== data.near) selected.value = null
}

async function boot() {
  let current
  loading.value = true
  tour.value = null
  errorMessage.value = ''
  scene.value?.destroy?.()
  sceneCanvas.value.replaceChildren()
  scene.value = null
  if (import.meta.env.DEV) window.__campusScene = null
  explorationStarted.value = false
  activeRoomId.value = null
  currentZone.value = 'hub'
  destination.value = null
  traveling.value = false
  hideRoomPrompt()
  try {
    scene.value = createCampusScene({
      container: sceneCanvas.value,
      labels: sceneLabels.value,
      services: SERVICES,
      onEnter: (id) => {
        showRoomPrompt(id)
        fadeRoom()
      },
      onFocusStation: (label) => {
        targetStation.value = label
      },
      onPlace: selectPlace,
      onRoomInteract: openService,
      onRoomHover: (station) => {
        hoveredRoomStation.value = station
      },
      onNavigate: handleNavigation,
      onPosition: handlePosition,
      onAction: (item) => {
        if (item.type === 'npc') openChat(item.npc)
        if (item.type === 'board') navigateToService('activity', true)
      },
      onError: (error) => {
        tour.value = null
        errorMessage.value = error?.message || '无法初始化三维场景。'
        handleNavigation({ phase: 'idle' })
      },
    })
    scene.value.setTimeOfDay(daypart.value)
    scene.value.setQuality(quality.value)
    scene.value.setComfort(comfort.value)
    scene.value.setPaused(true)
    current = scene.value
    await current.ready
    if (scene.value !== current) return
    // 仅开发环境暴露场景实例，供真实浏览器自动化驱动 navigate/exit 与诊断内存，生产构建不挂载。
    if (import.meta.env.DEV) window.__campusScene = scene.value
  } catch (error) {
    if (!current || current === scene.value)
      errorMessage.value = error?.message || '浏览器不支持当前三维场景。'
  } finally {
    if (!current || current === scene.value) loading.value = false
  }
}

function syncFullscreen() {
  isFullscreen.value = document.fullscreenElement === document.documentElement
}

onMounted(() => {
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('keydown', shortcuts)
  window.addEventListener('auth-expired', handleAuthExpired)
  document.addEventListener('fullscreenchange', syncFullscreen)
  boot()
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibility)
  clearTimeout(toastTimer)
  clearTimeout(fadeTimer)
  ambience.destroy()
  window.removeEventListener('keydown', shortcuts)
  window.removeEventListener('auth-expired', handleAuthExpired)
  chatStore.destroy()
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  document.removeEventListener('fullscreenchange', syncFullscreen)
  scene.value?.destroy?.()
  scene.value = null
  if (import.meta.env.DEV) window.__campusScene = null
})
</script>

<style scoped>
.loader-ring {
  width: 29px;
  height: 29px;
  display: inline-block;
  border: 3px solid rgba(40, 100, 234, 0.16);
  border-top-color: var(--brand);
  border-radius: 50%;
  animation: campus3d-spin 0.8s linear infinite;
}
.loader-ring.small {
  width: 15px;
  height: 15px;
  border-width: 2px;
}
@keyframes campus3d-spin {
  to {
    transform: rotate(360deg);
  }
}
.primary-button,
.secondary-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 40px;
  padding: 0 16px;
  border-radius: 9px;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: 0.18s ease;
}
.primary-button {
  border: 1px solid var(--brand);
  background: var(--brand);
  color: #fff;
  box-shadow: 0 7px 18px oklch(56% 0.19 265 / 0.25);
}
.primary-button:hover {
  border-color: var(--brand-strong);
  background: var(--brand-strong);
  transform: translateY(-1px);
}
.secondary-button {
  border: 1px solid var(--line);
  background: var(--surface);
  color: var(--brand);
}
.secondary-button:hover {
  border-color: var(--brand-line);
  background: var(--brand-soft);
}
.room-prompt {
  position: absolute;
  left: 3vw;
  bottom: 98px;
  z-index: 8;
  width: min(390px, calc(100% - 48px));
  padding: 17px 18px 15px;
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-left: 3px solid var(--brand);
  border-radius: 15px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 14px 34px rgba(25, 69, 119, 0.18);
  backdrop-filter: blur(14px);
}
.room-prompt-kicker {
  display: block;
  color: var(--brand);
  font-size: 10px;
  font-weight: 750;
  letter-spacing: 0.06em;
}
.room-prompt h2 {
  margin: 5px 0;
  color: #17395e;
  font-size: 20px;
}
.room-prompt p {
  margin: 0;
  color: var(--ink-3);
  font-size: 11px;
  line-height: 1.65;
}
.room-prompt-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 13px;
}
.room-prompt-actions .primary-button,
.room-prompt-actions .secondary-button {
  min-height: 36px;
  padding: 0 13px;
  font-size: 11px;
}
.room-prompt small {
  display: block;
  margin-top: 10px;
  color: #536e89;
  font-size: 10px;
}
.room-prompt .room-motion {
  margin-top: 4px;
  line-height: 1.45;
  font-size: 10px;
}
.map-layer {
  position: fixed;
  inset: 0;
  z-index: 70;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(19, 46, 80, 0.35);
  backdrop-filter: blur(6px);
}
.map-dialog {
  width: min(820px, 100%);
  max-height: min(90dvh, 840px);
  overflow: auto;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: var(--surface);
  box-shadow: 0 24px 80px rgba(19, 54, 100, 0.25);
}
.map-dialog > header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 22px 24px 17px;
  border-bottom: 1px solid var(--line);
}
.map-dialog h2 {
  margin: 0;
  color: var(--ink);
  font-size: 22px;
}
.map-location {
  margin: 6px 0 0;
  color: var(--ink-2);
  font-size: 12px;
}
.map-dialog header button {
  border: 0;
  background: transparent;
  color: var(--ink-3);
  font-size: 24px;
  cursor: pointer;
}
.model-credits {
  display: inline-block;
  margin: 0 24px 18px;
  color: #586779;
  font-size: 12px;
}
.map-zones {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  padding: 0 24px 24px;
}
.map-zone {
  border: 1px solid var(--line);
  border-top: 3px solid var(--zone-color);
  border-radius: 12px;
  padding: 13px;
}
.map-zone h3 {
  margin: 0;
  color: var(--ink);
  font-size: 14px;
}
.map-zone p {
  margin: 4px 0 10px;
  color: var(--ink-3);
  font-size: 11px;
}
.map-room {
  display: flex;
  align-items: center;
  gap: 5px;
  border-top: 1px solid var(--line);
}
.map-room button {
  min-height: 40px;
  border: 0;
  border-radius: 6px;
  color: var(--brand);
  cursor: pointer;
  font: inherit;
  font-size: 12px;
}
.map-room-route {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 2px;
  background: transparent;
  text-align: left;
}
.map-room-route small {
  display: block;
  color: var(--ink-3);
  font-size: 10px;
}
.map-room-open {
  flex: none;
  padding: 0 6px;
  background: var(--brand-soft);
}
.map-room button:hover {
  color: var(--brand-strong);
  background: var(--brand-soft);
}
.campus3d-page {
  position: fixed;
  inset: 0;
  isolation: isolate;
  background: #d8e4ec;
  color: var(--ink);
}
.campus3d-frame,
.scene-canvas,
.scene-labels,
.scene-state,
.scene-intro {
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.scene-canvas {
  outline: none;
}
.scene-labels,
.scene-intro,
.scene-topline,
.scene-bottomline {
  pointer-events: none;
}
.scene-labels,
.scene-topline,
.scene-bottomline,
.scene-intro {
  z-index: 3;
}
.scene-labels :deep(button),
.scene-intro button,
.scene-topline > *,
.scene-bottomline > * {
  pointer-events: auto;
}
.campus3d-page {
  --glass: rgba(13, 32, 53, 0.76);
  --shine: inset 0 0 0 1px #ffffff38, 0 4px 18px #0b233633;
  --pad: clamp(16px, 3vw, 52px);
  --safe: max(env(safe-area-inset-bottom), 18px);
  --top: max(20px, env(safe-area-inset-top));
  color-scheme: light;
}
.campus3d-page button:focus-visible,
.map-dialog input:focus-visible {
  outline: 3px solid #79afff;
  outline-offset: 3px;
}
.campus3d-page button {
  cursor: pointer;
}
.scene-state {
  display: grid;
  place-content: center;
  text-align: center;
  justify-items: center;
  gap: 18px;
  background: linear-gradient(#e2eefb, #f9fbff);
  z-index: 8;
  padding: 7vw;
}
.scene-state h2 {
  font-size: 19px;
  color: #233c54;
}
.scene-topline,
.scene-bottomline {
  position: absolute;
  inset-inline: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-inline: var(--pad);
  color: #fff;
  z-index: 6;
}
.scene-topline {
  top: 0;
  padding-block: var(--top) 42px;
  background: linear-gradient(#0416299c, transparent);
}
.scene-bottomline {
  bottom: 0;
  padding-block: 52px var(--safe);
  background: linear-gradient(transparent, #02112194);
}
.identity,
.tools,
.glass,
.round,
.entry,
.bottom-actions,
.here,
.facilities,
.scene-kicker,
.travel-status,
.focus-station,
.route-tabs {
  display: flex;
  align-items: center;
  gap: 10px;
}
.scene-topline button,
.scene-bottomline button,
.scene-intro button,
.entry,
.dismiss,
.mini,
.map-overview button,
.route-tabs button,
.facilities button,
.glass button,
.focus-station,
.travel-status button {
  border: none;
  font: inherit;
}
.glass,
.round,
.here,
.travel-status,
.toast,
.render-info {
  color: white;
  background: var(--glass);
  border-radius: 28px;
  box-shadow: var(--shine);
  backdrop-filter: blur(16px) saturate(136%);
}
.glass button,
.round,
.comfort,
.ask,
.facilities button,
.route-tabs button,
.travel-status button,
.map-overview button,
.entry,
.mini,
.dismiss {
  transition:
    color 0.15s,
    background-color 0.15s,
    box-shadow 0.15s;
}
.glass button,
.round,
.comfort,
.ask,
.facilities button,
.travel-status button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
}
.round {
  height: 42px;
  width: 42px;
  padding: 0;
}
.identity strong {
  font-size: 21px;
  font-weight: 700;
  letter-spacing: 0.09em;
  text-shadow: 0 2px 9px #071a32aa;
}
.tools {
  gap: 8px;
}
.day-switch {
  color: #ffdf91;
}
[data-time='night'] .day-switch {
  color: #c9e1ff;
}
.scene-topline :deep(svg),
.scene-bottomline :deep(svg),
.primary-button :deep(svg),
.entry :deep(svg),
.glass :deep(svg),
.scene-kicker :deep(svg),
.travel-status :deep(svg),
.focus-station :deep(svg),
.facilities :deep(svg) {
  width: 19px;
  height: 19px;
  display: block;
  flex: none;
}
.switcher {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  padding: 4px;
  gap: 1px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
}
.glass button {
  background: transparent;
  color: inherit;
  border-radius: 24px;
  padding: 10px 15px;
}
.glass button[aria-pressed='true'],
.glass .shutter {
  background: white;
  color: #17365a;
  box-shadow: 0 1px 5px #05162c2b;
}
.glass button:hover,
.round:hover,
.comfort:hover,
.ask:hover {
  background: #335776;
  color: white;
}
.switcher :deep(svg) {
  width: 17px;
  height: 17px;
}
.scene-intro {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: flex-start;
  padding: 0 6vw max(132px, 17vh);
  color: white;
  background:
    linear-gradient(76deg, #06182c96, transparent 58%), linear-gradient(0deg, #05173080, transparent 62%);
}
.scene-kicker {
  font-weight: 600;
  font-size: 14px;
  letter-spacing: 0.09em;
  color: #fff5d8;
  text-shadow: 0 1px 4px #162d3e88;
}
.intro-actions {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}
.scene-intro .tour-start {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: 30px;
  min-height: 54px;
  padding: 0 22px;
  color: white;
  font-size: 16px;
  font-weight: 600;
  background: #0c263889;
  box-shadow: inset 0 0 0 1px #ffffff66;
  backdrop-filter: blur(10px);
}
.tour-start :deep(svg) {
  width: 19px;
  height: 19px;
  display: block;
}
.scene-intro .tour-start:hover {
  background: #152d40ca;
}
@media (max-width: 640px) {
  .intro-actions {
    gap: 9px;
  }
  .scene-intro .tour-start {
    font-size: 14px;
    padding: 0 13px;
    min-height: 48px;
    gap: 5px;
  }
  .intro-actions .primary-button {
    padding: 0 16px;
    gap: 9px;
  }
}
.scene-intro h1 {
  font-size: clamp(32px, 4vw, 62px);
  line-height: 1.32;
  letter-spacing: 0.04em;
  margin: 14px 0 30px;
  font-weight: 660;
  text-shadow: 0 3px 14px #07173270;
}
.scene-intro .primary-button,
.scene-bottomline .primary-button,
.near {
  background: #2461e4;
  border-radius: 30px;
  color: white;
  min-height: 46px;
  font-size: 15px;
  font-weight: 650;
  gap: 9px;
  padding: 0 22px;
  box-shadow:
    inset 0 1px #ffffff36,
    0 5px 18px #03214435;
}
.scene-intro .primary-button {
  padding: 0 25px 0 30px;
  min-height: 54px;
  font-size: 17px;
  gap: 18px;
}
.primary-button:hover {
  background: #174dca;
}
.scene-bottomline .comfort,
.scene-bottomline .ask {
  font-weight: 600;
  font-size: 14px;
  height: 46px;
  padding: 0 18px;
  white-space: nowrap;
}
.ask :deep(svg) {
  color: #ffe0a5;
}
.scene-bottomline .comfort {
  font-size: 13px;
  height: 42px;
  padding: 0 15px;
}
.comfort i {
  display: flex;
  background: #ffffff4a;
  padding: 3px;
  border-radius: 12px;
  width: 26px;
}
.comfort i:after {
  content: '';
  background: #fff;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  transition: transform 0.15s;
}
.comfort[aria-pressed='true'] i {
  background: #3080ff;
}
.comfort[aria-pressed='true'] i:after {
  transform: translateX(10px);
}
.hint {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  font-size: 13px;
  letter-spacing: 0.015em;
  white-space: nowrap;
  text-shadow: 0 2px 6px #111e2d;
  pointer-events: none;
}
kbd {
  font-weight: 600;
  line-height: 1.4;
  font-family: inherit;
  font-size: 11px;
  letter-spacing: 0.02em;
  padding: 2px 5px;
  border: 1px solid #ffffff6a;
  border-radius: 5px;
  background: #17263d52;
}
.scene-labels :deep(.place-pin) {
  display: flex;
  align-items: center;
  gap: 6px;
  position: absolute;
  left: 0;
  top: 0;
  padding: 9px 13px;
  color: #142b43;
  line-height: 18px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 650;
  white-space: nowrap;
  border: 0;
  border-radius: 22px;
  background: #fffffff5;
  box-shadow: 0 4px 20px #0b1e3b40;
  cursor: pointer;
}
.scene-labels :deep(.place-pin[hidden]) {
  display: none;
}
.scene-labels :deep(.place-pin small) {
  color: #536982;
  font-size: 11px;
  font-weight: 500;
}
.scene-labels :deep(.place-pin small:empty) {
  display: none;
}
.scene-labels :deep(.place-pin svg) {
  width: 16px;
  height: 16px;
  color: #225ce8;
}
.scene-labels :deep(.place-pin::after) {
  content: '';
  position: absolute;
  left: calc(50% - 1px);
  height: var(--leader, 18px);
  top: 100%;
  width: 2px;
  background: linear-gradient(white, #ffffff8a);
  box-shadow: 0 2px 6px #15365050;
}
.scene-labels :deep(.pin-below::after) {
  top: auto;
  bottom: 100%;
}
.scene-labels :deep(.action-pin) {
  background: #102c46e8;
  color: #fff;
  box-shadow: var(--shine);
}
.scene-labels :deep(.action-pin svg) {
  color: #ffda8d;
}
.scene-labels :deep(.place-pin:hover) {
  background: #e4edff;
  color: #17489b;
}
.scene-labels :deep(.action-pin:hover) {
  background: #255fc3;
  color: #fff;
}
.wayfinding {
  position: absolute;
  left: var(--pad);
  bottom: calc(var(--safe) + 65px);
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 138px;
  pointer-events: none;
}
.mini {
  width: 114px;
  height: 114px;
  border-radius: 50%;
  overflow: hidden;
  padding: 0;
  box-shadow:
    0 0 0 3px white,
    0 4px 26px #0c213877;
  pointer-events: auto;
}
.mini svg {
  display: block;
  width: 100%;
  height: 100%;
  background: #d5e7c9;
}
.mini:hover {
  box-shadow:
    0 0 0 4px #81baff,
    0 4px 20px #24345840;
}
.here {
  font-size: 12px;
  padding: 6px 13px;
  white-space: nowrap;
  max-width: 180px;
}
.near,
.focus-station,
.toast,
.photo-tools {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  z-index: 9;
  white-space: nowrap;
}
.near {
  bottom: 16%;
}
.near:hover {
  transform: translateX(-50%);
}
@media (min-width: 761px) {
  .near.aside {
    left: calc(50% + 145px);
    bottom: 18%;
  }
}
@media (max-width: 760px) {
  .near.aside {
    bottom: calc(var(--safe) + 69px);
    min-height: 37px;
  }
}
.zoom-tools .main-axis {
  font-size: 12px;
  font-weight: 600;
}
.zoom-tools .main-axis[aria-pressed='true'] {
  background: #f3f7f9;
  color: #1d4645;
}
.zoom-tools {
  position: absolute;
  right: var(--pad);
  top: 50%;
  transform: translateY(-50%);
  flex-direction: column;
  padding: 5px;
  gap: 2px;
  z-index: 7;
}
.zoom-tools button,
.photo-tools button {
  padding: 11px;
}
.framing {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.framing.grid:before,
.framing.grid:after {
  content: '';
  position: absolute;
  inset: 33.333% 0;
  border-block: 1px solid #ffffff6b;
}
.framing.grid:after {
  inset: 0 33.333%;
  border: 0;
  border-inline: 1px solid #ffffff6b;
}
.photo-tools {
  bottom: calc(var(--safe) + 7px);
  padding: 6px 9px;
  gap: 4px;
  border-radius: 44px;
}
.photo-tools .shutter {
  width: 54px;
  height: 54px;
  border-radius: 50%;
  margin-inline: 8px;
  outline: 2px solid white;
  outline-offset: 2px;
}
.toast {
  bottom: calc(var(--safe) + 100px);
  padding: 9px 17px;
  font-size: 13px;
  pointer-events: none;
  z-index: 26;
}
.render-info {
  position: absolute;
  top: calc(var(--top) + 62px);
  left: var(--pad);
  font-size: 12px;
  line-height: 1.65;
  padding: 9px 14px;
  border-radius: 13px;
  z-index: 5;
  pointer-events: none;
  font-variant-numeric: tabular-nums;
}
.render-info b {
  color: #a5ffcf;
}
.render-info small {
  display: block;
  font-size: 11px;
}
.travel-status {
  position: absolute;
  left: 50%;
  top: var(--top);
  transform: translateX(-50%);
  overflow: hidden;
  white-space: nowrap;
  z-index: 8;
  padding: 8px 12px 8px 18px;
  gap: 12px;
  font-size: 14px;
  font-weight: 600;
}
.route-bearing {
  position: absolute;
  top: calc(var(--top) + 72px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 7;
}
.route-bearing button {
  font-size: 13px;
  padding: 9px 14px;
}
.route-bearing svg {
  color: #79e5d3;
  width: 15px;
  height: 15px;
}
.travel-status small {
  display: block;
  font-weight: 400;
  color: #c6dff6;
  font-size: 11px;
  line-height: 1.5;
}
.travel-status button {
  background: #ffffff18;
  border-radius: 20px;
  font-size: 12px;
  padding: 9px 12px;
  color: white;
}
.travel-status button:hover {
  background: #ffffff32;
}
.travel-status .travel-skip {
  color: #ffe098;
}
.travel-progress {
  position: absolute;
  bottom: 0;
  left: 0;
  height: 3px;
  background: #86d0ff;
  transition: width 0.15s;
}
.room-prompt {
  max-height: calc(100% - 184px);
  overflow: auto;
  bottom: calc(var(--safe) + 68px);
  left: var(--pad);
  width: min(352px, 92vw);
}
.room-prompt p {
  font-size: 13px;
}
.room-prompt-kicker {
  font-size: 12px;
}
.room-prompt-actions .primary-button,
.room-prompt-actions .secondary-button {
  font-size: 13px;
}
.room-prompt .room-motion {
  margin-top: 8px;
  font-size: 11px;
}
.room-fade {
  position: absolute;
  inset: 0;
  background: #0e1d30;
  pointer-events: none;
  animation: fade-room 0.36s both;
  z-index: 10;
}
@keyframes fade-room {
  from {
    opacity: 0.65;
  }
  to {
    opacity: 0;
  }
}
.dismiss {
  float: right;
  background: transparent;
  color: #698197;
  font-size: 22px;
}
.entry {
  display: flex;
  align-items: center;
  width: 100%;
  border-top: 1px solid #dae4ef;
  color: #285696;
  font-size: 14px;
  background: none;
  padding: 11px 0;
}
.entry:hover {
  color: #104ce4;
}
.entry small {
  margin: 0 0 0 auto;
  color: #5d7588;
  font-size: 12px;
}
.facilities {
  gap: 4px;
  flex-wrap: wrap;
  margin-top: 13px;
}
.facilities button {
  padding: 6px 8px;
  color: #275188;
  font-size: 11px;
  font-weight: 600;
  gap: 3px;
  border-radius: 9px;
  background: #eaf2fa;
}
.facilities button:hover,
.facilities button.lit {
  color: white;
  background: #2361cf;
}
.facilities :deep(svg) {
  width: 12px;
  height: 12px;
}
.focus-station {
  top: calc(50% - 65px);
  border-radius: 24px;
  padding: 10px 15px;
  background: #fff;
  color: #2154c2;
  font-size: 14px;
  font-weight: 650;
  box-shadow: var(--shine);
}
.focus-station:after {
  content: '';
  position: absolute;
  top: calc(100% + 17px);
  left: calc(50% - 6px);
  width: 9px;
  height: 9px;
  border: 2px solid white;
  background: #2361cf;
  border-radius: 50%;
}
.map-dialog input {
  width: calc(100% - 48px);
  margin: 16px 24px 0;
  padding: 12px 16px;
  font: inherit;
  font-size: 14px;
  color: var(--ink);
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 12px;
}
.route-tabs {
  margin: 16px 24px 0;
  gap: 4px;
  background: #edf2fa;
  border-radius: 12px;
  padding: 4px;
}
.route-tabs button {
  flex: 1;
  background: transparent;
  padding: 9px;
  border-radius: 9px;
  color: #455d76;
  font-size: 14px;
}
.route-tabs button[aria-pressed='true'] {
  background: white;
  color: #205ccb;
  box-shadow: 0 2px 8px #203c621a;
  font-weight: 650;
}
.map-overview {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 16px 24px 0;
}
.map-overview button {
  padding: 8px 11px;
  border-radius: 18px;
  background: var(--paper);
  color: var(--ink-2);
  font-size: 13px;
}
.map-overview button:hover,
.map-overview [aria-current] {
  background: #235fcb;
  color: white;
}
.instructions {
  font-size: 13px;
  color: var(--ink-2);
  margin: 15px 24px;
}
.map-zone h3 {
  margin-bottom: 10px;
}
.map-room button {
  min-height: 44px;
}
.joystick {
  display: none;
}
@media (max-width: 1000px) {
  .hint {
    display: none;
  }
  .map-zones {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .switcher button {
    padding: 9px 11px;
    font-size: 13px;
  }
  .tools {
    gap: 5px;
  }
  .round {
    width: 38px;
    height: 38px;
  }
}
@media (pointer: coarse), (max-width: 760px) {
  .joystick {
    position: absolute;
    display: grid;
    place-items: center;
    width: 98px;
    height: 98px;
    bottom: calc(var(--safe) + 84px);
    left: 22px;
    border: 2px solid #fffa;
    border-radius: 50%;
    background: #0a27355c;
    touch-action: none;
    z-index: 5;
  }
  .joystick.in-room {
    left: auto;
    right: 16px;
    bottom: min(360px, 46vh);
    width: 84px;
    height: 84px;
    z-index: 9;
  }
  .joystick i {
    background: #fffffff0;
    border-radius: 50%;
    width: 40px;
    height: 40px;
    pointer-events: none;
  }
  .wayfinding {
    left: auto;
    right: 14px;
    bottom: calc(var(--safe) + 70px);
    width: 93px;
    gap: 6px;
  }
  .mini {
    width: 76px;
    height: 76px;
  }
  .here {
    font-size: 11px;
  }
  .near {
    bottom: 31%;
    font-size: 13px;
  }
  .near kbd,
  .hint {
    display: none;
  }
}
@media (max-width: 820px) {
  .campus3d-page {
    --top: max(env(safe-area-inset-top), 15px);
  }
  .switcher {
    top: calc(var(--top) + 48px);
  }
  .switcher button {
    font-size: 12px;
  }
  .render-info {
    top: calc(var(--top) + 98px);
  }
  .travel-status {
    top: calc(var(--top) + 55px);
  }
  .route-bearing {
    top: calc(var(--top) + 122px);
  }
  .identity strong {
    font-size: 16px;
  }
  .identity {
    gap: 7px;
  }
  .round {
    width: 35px;
    height: 35px;
  }
}
@media (max-width: 820px) and (orientation: portrait) {
  .zoom-tools {
    left: 50%;
    right: auto;
    top: auto;
    bottom: calc(var(--safe) + 68px);
    transform: translateX(-50%);
    flex-direction: row;
  }
  .aerial .scene-labels :deep(.place-pin) {
    padding: 7px 10px;
    font-size: 12px;
  }
  .aerial .scene-labels :deep(.place-pin svg) {
    width: 13px;
    height: 13px;
  }
}
@media (max-width: 640px) {
  .scene-intro {
    padding: 0 7vw max(144px, 17vh);
    background: linear-gradient(0deg, #031b3ed9, transparent 66%);
  }
  .scene-intro h1 {
    font-size: clamp(27px, 7vw, 35px);
    margin: 12px 0 20px;
  }
  .scene-intro .primary-button {
    font-size: 15px;
    min-height: 48px;
  }
  .scene-bottomline .guide,
  .scene-bottomline .ask,
  .scene-bottomline .comfort {
    font-size: 13px;
    padding: 0 12px;
    gap: 6px;
    min-height: 41px;
    height: 41px;
  }
  .scene-bottomline .comfort span:nth-child(2) {
    display: none;
  }
  .bottom-actions {
    gap: 7px;
  }
  .room-prompt {
    left: 4vw;
  }
  .map-layer {
    padding: 10px;
  }
  .map-dialog {
    max-height: 92dvh;
  }
  .map-zones {
    grid-template-columns: 1fr;
    gap: 10px;
    padding: 0 15px 16px;
  }
  .route-tabs {
    margin: 11px 15px 0;
  }
  .route-tabs button {
    font-size: 12px;
    padding-inline: 4px;
  }
  .map-dialog > header {
    padding: 14px 16px;
  }
  .map-dialog h2 {
    font-size: 19px;
  }
  .map-dialog input {
    margin: 12px 15px 0;
    width: calc(100% - 30px);
  }
  .map-overview {
    padding: 11px 15px 0;
  }
  .map-overview button {
    font-size: 12px;
  }
  .instructions {
    margin: 12px 15px;
  }
  .travel-status {
    font-size: 12px;
    gap: 6px;
    padding: 8px 9px;
  }
  .travel-status button {
    font-size: 11px;
    padding: 8px;
  }
  .travel-status :deep(svg) {
    display: none;
  }
  .switcher button {
    padding: 9px 10px;
    gap: 5px;
  }
  .switcher :deep(svg) {
    width: 15px;
    height: 15px;
  }
  .render-info {
    font-size: 11px;
  }
}
@media (max-width: 375px) {
  .switcher button {
    padding: 9px 7px;
  }
  .tools {
    gap: 3px;
  }
  .identity strong {
    letter-spacing: 0;
  }
  .travel-status button {
    padding: 7px;
  }
  .day-switch {
    display: none;
  }
}
@media (max-height: 529px) {
  .aerial .scene-labels :deep(.place-pin) {
    font-size: 12px;
    padding: 6px 9px;
  }
  .aerial .scene-labels :deep(.place-pin svg) {
    display: none;
  }
  .campus3d-page {
    --top: 9px;
    --safe: 9px;
  }
  .scene-intro {
    padding-bottom: 74px;
  }
  .scene-intro h1 {
    font-size: 26px;
    margin-bottom: 12px;
  }
  .wayfinding,
  .joystick,
  .room-prompt {
    bottom: 64px;
  }
  .room-prompt {
    max-height: calc(100% - 124px);
    width: min(320px, 80vw);
    padding: 12px 15px;
  }
  .joystick.in-room {
    top: 70px;
    bottom: auto;
  }
  .travel-status {
    top: 60px;
  }
  .room-prompt p,
  .room-prompt .room-motion,
  .scene-kicker {
    display: none;
  }
  .switcher button {
    padding: 7px;
    font-size: 12px;
  }
  .switcher {
    top: var(--top);
  }
  .switcher :deep(svg) {
    display: none;
  }
  .tools {
    gap: 4px;
  }
  .identity strong {
    display: none;
  }
  .facilities {
    margin-top: 6px;
  }
  .near {
    bottom: 23%;
  }
}
.still button,
.still .travel-progress {
  transition: none;
}
/* Keep text and the portrait in focus, and avoid a second 3D render pass. */
@media (min-width: 850px) and (orientation: landscape) and (prefers-reduced-motion: no-preference) {
  .scene-canvas.speaking::after {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    backdrop-filter: blur(2.8px);
    background: linear-gradient(90deg, #0c172719, transparent 40%, #06112133);
    mask-image: radial-gradient(ellipse 26% 69% at 36% 48%, transparent 42%, black 98%);
    animation: focus-speaker 0.42s ease-out both;
  }
  @keyframes focus-speaker {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }
}
</style>
