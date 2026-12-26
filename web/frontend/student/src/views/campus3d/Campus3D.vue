<template>
  <main class="campus3d-page">
    <section
      ref="sceneFrame"
      class="campus3d-frame"
      :inert="mapOpen"
      :class="{ 'scene-expanded': isFullscreen }"
      aria-label="3D校园场景"
    >
      <div
        ref="sceneCanvas"
        class="scene-canvas"
        tabindex="0"
        aria-label="3D校园，拖动环视，WASD 移动，点击建筑前往"
      ></div>
      <div ref="sceneLabels" class="scene-labels"></div>
      <div v-if="loading || errorMessage" class="scene-state">
        <span v-if="loading" class="loader-ring"></span>
        <h2>{{ loading ? '正在打开梧桐校园' : '暂时无法显示三维校园' }}</h2>
        <template v-if="errorMessage">
          <p>{{ errorMessage }}</p>
          <button class="primary-button" @click="openGuide">从导览打开校园服务</button>
          <button class="secondary-button" @click="boot">重新加载场景</button>
        </template>
      </div>
      <template v-if="!workspaceOpen">
        <header class="scene-topline">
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
          <div class="tools">
            <div v-if="!roomPrompt && explorationStarted" class="switcher glass">
              <button :aria-pressed="!aerial" @click="goHall">广场</button>
              <button :aria-pressed="aerial" @click="changeView(true)">鸟瞰</button>
            </div>
            <button
              class="round"
              :aria-label="isFullscreen ? '退出全屏' : '全屏'"
              title="全屏"
              @click="toggleFullscreen"
              v-html="icon('expand')"
            ></button>
          </div>
        </header>
        <div v-if="!loading && !errorMessage && !explorationStarted" class="scene-intro">
          <h1>在梧桐下，<br />遇见校园的每一面。</h1>
          <button class="primary-button" @click="startExplore">
            开始探索 <span v-html="icon('arrow')"></span>
          </button>
        </div>
        <section v-if="roomPrompt" class="room-prompt" aria-live="polite">
          <span class="room-prompt-kicker"
            >{{ placeFor(roomPrompt.item.id).name }} · {{ roomPrompt.item.room }} · {{ roomPrompt.profile.type }}</span
          >
          <h2>{{ roomPrompt.item.name }}</h2>
          <p>{{ roomPrompt.profile.prompt }}</p>
          <div class="room-prompt-actions">
            <button ref="roomOpenButton" class="primary-button" @click="openService(roomPrompt.item.id)">
              打开服务内容
            </button>
            <button class="secondary-button" @click="exitRoom">回到门口</button>
          </div>
          <small class="room-facilities">{{ hoveredRoomStation ? '点击 ' + hoveredRoomStation.label + ' · 打开服务' : '可点击：' + roomPrompt.profile.facilities.join(' · ') }}</small>
          <small class="room-motion">拖动环视 · WASD / 摇杆移动 · E 打开服务</small>
        </section>
        <section v-else-if="selected" class="room-prompt place-card">
          <button aria-label="关闭地点" class="dismiss" @click="selected = null">×</button>
          <h2>{{ selected.name }}</h2>
          <button v-for="id in selected.services" :key="id" class="entry" @click="navigateToService(id)">
            {{ serviceMap.get(id).name }}<span v-html="icon('arrow')"></span>
          </button>
        </section>
        <div v-if="traveling" class="travel-status" role="status">
          <span>{{ travelText }}<small v-if="!intro && travelDistance !== null"> · {{ travelDistance }}m</small></span>
          <button v-if="!intro" aria-label="直接到达" title="跳过步行" class="travel-skip" @click="skipTravel">直达</button>
          <button :aria-label="intro ? '跳过航拍' : '取消前往'" @click="cancelTravel">
            {{ intro ? '跳过' : '取消' }}
          </button>
          <span class="travel-progress" :style="{ width: travelProgress + '%' }"></span>
        </div>
        <div v-if="explorationStarted && !aerial && !traveling && !selected && !roomPrompt" class="wayfinding">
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
        <button
          v-if="near && !selected && !traveling && !roomPrompt && explorationStarted"
          class="near primary-button"
          @click="selectPlace(near)"
        >
          进入{{ placeFor(near).name }} <kbd>E</kbd>
        </button>
        <div
          v-if="explorationStarted && !aerial && !traveling && !selected"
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
        <footer class="scene-bottomline">
          <div class="glass settings">
            <label
              >画质
              <select v-model="quality" aria-label="场景画质" @change="setQuality">
                <option value="low">流畅</option>
                <option value="balanced">均衡</option>
                <option value="high">高清</option>
              </select></label
            >
            <button
              aria-label="切换舒适模式"
              title="关闭自动运镜、步行动画和动态水面"
              :aria-pressed="comfort"
              @click="toggleComfort"
            >
              {{ comfort ? '舒适模式已开' : '舒适模式' }}
            </button>
          </div>
          <span v-if="explorationStarted && !roomPrompt && !selected && !traveling" class="hint">{{
            aerial ? '选择地点前往' : '拖动环视　WASD 移动　Shift 加速　M 导览'
          }}</span>
          <button v-if="isFullscreen" class="glass leave" @click="toggleFullscreen">退出全屏</button>
          <button class="primary-button guide" @click="openGuide">
            <span v-html="icon('map')"></span>校园导览
          </button>
        </footer>
      </template>
      <CampusWorkspace v-if="workspaceOpen" :service-id="workspaceServiceId" @close="closeWorkspace" />
    </section>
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
          v-model="search"
          type="search"
          placeholder="搜索建筑、服务或房间号"
          aria-label="搜索建筑或服务"
        />
        <div class="map-overview" aria-label="地点导航">
          <button
            v-for="p in places"
            :key="p.id"
            :aria-current="p.id === currentZone ? 'location' : undefined"
            :disabled="!!errorMessage || loading"
            @click="visitPlace(p.id)"
          >
            {{ p.name }}
          </button>
        </div>
        <p class="instructions">
          {{ errorMessage ? '选择服务直接打开' : '点击服务名前往房间，或直接打开服务。' }}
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
          <p v-if="!mapGroups.length">没有匹配的服务，请换个关键词。</p>
        </div>
        <a class="model-credits" href="/models/campus/CREDITS.txt" target="_blank" rel="noopener">模型来源与许可</a>
      </section>
    </div>
  </main>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { createCampusScene } from '../../features/campus3d/campus-scene.js'
import { places, buildings, placeFor } from '../../features/campus3d/campus-layout.js'
import { icon, SERVICES, getRoomProfile } from '../../features/campus3d/campus-data.js'
import { SERVICE_PATHS } from '../../features/campus3d/room-router.mjs'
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
const currentZone = ref('hub')
const destination = ref(null)
let guideOpener = null
const comfort = ref(
  (localStorage.getItem('wutong-campus-comfort') ??
    String(window.matchMedia('(prefers-reduced-motion: reduce)').matches)) === 'true',
)
const isFullscreen = ref(false)
const quality = ref(localStorage.getItem('campus-quality') || 'balanced')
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
watch([mapOpen, workspaceOpen, explorationStarted], ([map, workspace, started]) =>
  scene.value?.setPaused(map || workspace || !started),
)
const serviceMap = new Map(SERVICES.map((item) => [item.id, item]))
const search = ref('')
const aerial = ref(false)
const selected = ref(null)
const near = ref(null)
const position = ref({ x: 0, z: 23, yaw: 0 })
const intro = ref(false)
const joystick = ref({ x: 0, y: 0 })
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
  if (p.services.length) selected.value = p
}
function visitPlace(id) {
  mapOpen.value = false
  activeRoomId.value = null
  hideRoomPrompt()
  explorationStarted.value = true
  scene.value?.setPaused(false)
  scene.value?.visit(id)
}
function shortcuts(e) {
  if (
    e.defaultPrevented ||
    mapOpen.value ||
    workspaceOpen.value ||
    e.target.closest?.('input,textarea,select') ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey
  )
    return
  if (e.key.toLowerCase() === 'm') openGuide()
  if (e.key !== 'Escape') return
  if (isFullscreen.value) {
    toggleFullscreen()
    return
  }
  if (selected.value) selected.value = null
  else if (traveling.value) cancelTravel()
  else if (roomPrompt.value) exitRoom()
  else if (aerial.value) changeView(false)
}
function openGuide(event) {
  search.value = ''
  guideOpener = event?.currentTarget || document.activeElement
  mapOpen.value = true
  nextTick(() => guideCloseButton.value?.focus({ preventScroll: true }))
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
  if (id) scene.value?.exit(id)
  activeRoomId.value = null
  hideRoomPrompt()
  locationName.value = '梧桐广场'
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

function navigateToService(id, direct = false) {
  mapOpen.value = false
  if (!scene.value || errorMessage.value) {
    const path = SERVICE_PATHS[id]
    if (path) router.push(path)
    return
  }
  explorationStarted.value = true
  scene.value.setPaused(false)
  if (roomPrompt.value?.item.id !== id) hideRoomPrompt()
  if (!scene.value.navigate(id, { instant: direct || comfort.value })) return
  if (direct) openService(id)
  else nextTick(() => (roomOpenButton.value || sceneCanvas.value)?.focus({ preventScroll: true }))
}

function skipTravel() { scene.value?.skipNavigation() }

function cancelTravel() {
  scene.value?.cancelNavigation()
  traveling.value = false
  hideRoomPrompt()
}

function toggleComfort() {
  comfort.value = !comfort.value
  localStorage.setItem('wutong-campus-comfort', String(comfort.value))
  scene.value?.setComfort(comfort.value)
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

function handleNavigation({ phase, id, name, progress, distance }) {
  const item = id ? serviceMap.get(id) : null
  intro.value = phase === 'intro'
  if (intro.value || phase === 'walking') {
    selected.value = null
    destination.value = item
    traveling.value = true
    travelText.value = intro.value ? '飞往梧桐广场' : '正在前往' + (item?.name || name)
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
  near.value = data.near && placeFor(data.near)?.services.length ? data.near : null
  if (!roomPrompt.value) locationName.value = placeFor(data.zone).name
  if (selected.value && selected.value.id !== data.near) selected.value = null
}

async function boot() {
  let current
  loading.value = true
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
      onEnter: showRoomPrompt,
      onPlace: selectPlace,
      onRoomInteract: openService,
      onRoomHover: station => { hoveredRoomStation.value = station },
      onNavigate: handleNavigation,
      onPosition: handlePosition,
      onError: (error) => {
        errorMessage.value = error?.message || '无法初始化三维场景。'
        handleNavigation({ phase: 'idle' })
      },
    })
    scene.value.setQuality(quality.value)
    scene.value.setComfort(comfort.value)
    scene.value.setPaused(true)
    current = scene.value
    await current.ready
    if (scene.value !== current) return
    // 仅开发环境暴露场景实例，供真实浏览器自动化驱动 navigate/exit 与诊断内存，生产构建不挂载。
    if (import.meta.env.DEV) window.__campusScene = scene.value
  } catch (error) {
    if (!current || current === scene.value) errorMessage.value = error?.message || '浏览器不支持当前三维场景。'
  } finally {
    if (!current || current === scene.value) loading.value = false
  }
}

function syncFullscreen() {
  isFullscreen.value = document.fullscreenElement === document.documentElement
}

onMounted(() => {
  window.addEventListener('keydown', shortcuts)
  window.addEventListener('auth-expired', handleAuthExpired)
  document.addEventListener('fullscreenchange', syncFullscreen)
  boot()
})

onBeforeUnmount(() => {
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
  left: 24px;
  bottom: 23px;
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
  color: #8aa0b8;
  font-size: 10px;
}
.room-prompt .room-facilities { font-weight:600; color:#345f74; line-height:1.55; min-height:1.55em; }
.room-prompt .room-motion { margin-top:4px; line-height:1.45; font-size:10px; }
.travel-status {
  position: absolute;
  z-index: 7;
  left: 50%;
  top: 19px;
  transform: translateX(-50%);
  min-width: 230px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.93);
  box-shadow: 0 7px 18px rgba(20, 67, 118, 0.12);
  color: #24476c;
  font-size: 11px;
}
.travel-status button {
  margin-left: auto;
  border: 0;
  background: transparent;
  color: var(--ink-3);
  font-size: 17px;
  cursor: pointer;
}
.travel-status .travel-skip { font-size: 11px; color: #b8f1ee; margin-left: auto; white-space:nowrap; font-weight:600; }
.travel-status small { font:inherit; color:#d5e9ef; white-space:nowrap; }
.travel-progress {
  position: absolute;
  left: 0;
  right: auto;
  bottom: 0;
  height: 2px;
  background: var(--brand);
  transition: width 0.2s;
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
  width: min(760px, 100%);
  max-height: min(82vh, 760px);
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
  margin-top: 12px;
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
.scene-labels :deep(.place-pin) {
  position: absolute;
  transform: translate(-50%, -100%);
  padding: 9px 16px;
  border-radius: 26px;
  white-space: nowrap;
  color: #152d47;
  font-weight: 600;
  font-size: 14px;
  background: #fff;
  border: 0;
  cursor: pointer;
  box-shadow: 0 4px 19px #16273933;
}
.scene-labels :deep(.place-pin:before) {
  content: '';
  display: inline-block;
  width: 8px;
  height: 8px;
  background: #2866ef;
  border-radius: 50%;
  margin-right: 7px;
}
.scene-labels :deep(.place-pin:after) {
  content: '';
  position: absolute;
  top: 100%;
  left: 50%;
  height: 22px;
  border-left: 2px solid white;
}
.scene-labels :deep(.place-pin:hover) {
  background: #e6f3ff;
}
.scene-state {
  display: grid;
  place-content: center;
  text-align: center;
  justify-items: center;
  background: #edf3fa;
  gap: 15px;
  z-index: 4;
}
.scene-topline,
.scene-bottomline {
  position: absolute;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24px 3vw;
  color: white;
  z-index: 6;
}
.scene-topline {
  top: 0;
  background: linear-gradient(#06162485, transparent);
}
.scene-bottomline {
  bottom: 0;
  background: linear-gradient(transparent, #06162480);
  padding-top: 44px;
}
.scene-intro {
  background: linear-gradient(0deg, #091623a6, transparent 60%);
  display: flex;
  flex-direction: column;
  align-items: start;
  justify-content: flex-end;
  padding: 0 6vw max(130px, 17vh);
}
.scene-intro h1 {
  font-weight: 600;
  color: #fff;
  letter-spacing: 0.035em;
  line-height: 1.35;
  font-size: clamp(32px, 4vw, 62px);
  text-shadow: 0 2px 14px #10273e66;
  margin: 0 0 24px;
}
.scene-topline button,
.scene-bottomline button,
.scene-intro button,
.entry,
.dismiss,
.mini,
.map-overview button {
  border: none;
  cursor: pointer;
  font: inherit;
}
.identity,
.tools,
.glass,
.round,
.entry {
  display: flex;
  align-items: center;
  gap: 12px;
}
.identity strong,
.here,
.hint {
  text-shadow: 0 2px 6px #101b26aa;
}
.identity strong {
  font-size: 22px;
  letter-spacing: 0.07em;
}
.glass,
.round,
.here,
.travel-status {
  background: #0e2339be;
  backdrop-filter: blur(14px);
  border: 1px solid #ffffff55;
  border-radius: 30px;
  color: #fff;
  box-shadow: 0 4px 20px #192d4626;
}
.round {
  width: 44px;
  height: 44px;
  justify-content: center;
}
.scene-topline :deep(svg),
.primary-button :deep(svg),
.entry :deep(svg) {
  width: 20px;
  height: 20px;
  display: block;
}
.switcher,
.settings {
  font-size: 14px;
  gap: 2px;
  padding: 5px;
}
.glass button,
.glass label {
  border-radius: 24px;
  color: white;
  background: transparent;
  padding: 9px 17px;
}
.glass button[aria-pressed='true'] {
  background: white;
  color: #132e49;
}
.glass button:hover,
.round:hover {
  background: #426188;
  color: #fff;
}
.settings select {
  background: transparent;
  border: 0;
  color: inherit;
  cursor: pointer;
  font: inherit;
}
.settings option {
  color: #1d344b;
}
.scene-bottomline .primary-button,
.scene-intro .primary-button,
.near {
  background: #215edd;
  border-radius: 32px;
  font-size: 15px;
  min-height: 48px;
  padding: 0 24px;
  gap: 10px;
  color: white;
}
.primary-button:hover {
  background: #174fbd;
}
.scene-intro button {
  min-height: 54px;
  padding: 0 30px;
}
.hint {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  font-size: 13px;
  font-weight: 600;
}
.scene-bottomline .leave {
  padding: 12px 16px;
  margin-left: auto;
  margin-right: 12px;
  font-size: 13px;
}
.wayfinding {
  position: absolute;
  bottom: 94px;
  left: 3vw;
  display: flex;
  align-items: center;
  gap: 12px;
  z-index: 4;
}
.mini {
  width: 116px;
  height: 116px;
  border-radius: 50%;
  overflow: hidden;
  padding: 0;
  border: 3px solid white;
  box-shadow: 0 4px 20px #192d4640;
}
.mini svg {
  height: 100%;
  width: 100%;
  background: #d5e7c9;
}
.here {
  font-size: 13px;
  padding: 8px 14px;
}
.near {
  position: absolute;
  bottom: 18%;
  left: 50%;
  transform: translateX(-50%);
  z-index: 5;
  white-space: nowrap;
}
.near:hover {
  transform: translateX(-50%);
}
.room-prompt {
  bottom: 100px;
  left: 3vw;
  max-height: calc(100% - 185px);
  overflow: auto;
  width: min(350px, 92vw);
}
.room-prompt p,
.room-prompt small {
  color: #55708b;
}
.dismiss {
  float: right;
  background: none;
  color: #496382;
  font-size: 21px;
}
.entry {
  width: 100%;
  justify-content: space-between;
  border-top: 1px solid #dae4ef;
  color: #255ba1;
  font-size: 14px;
  background: none;
  padding: 12px 0;
}
.entry:hover {
  color: #1744e1;
}
.travel-status {
  overflow: hidden;
  top: 30px;
  padding: 10px 18px;
  font-size: 13px;
}
.travel-status button {
  font-size: 13px;
  color: #d1e5ff;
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
.map-overview {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 16px 24px 0;
}
.map-overview button {
  padding: 7px 10px;
  border-radius: 18px;
  background: var(--paper);
  color: var(--ink-2);
  font-size: 12px;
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
@media (pointer: coarse), (max-width: 760px) {
  .joystick {
    position: absolute;
    display: grid;
    place-items: center;
    width: 98px;
    height: 98px;
    bottom: 110px;
    left: 20px;
    border: 2px solid #fffa;
    border-radius: 50%;
    background: #0a273550;
    touch-action: none;
    z-index: 5;
  }
  .joystick.in-room {
    left:auto; right:16px; bottom:min(370px,45vh);
    width:84px; height:84px; z-index:9;
  }
  .joystick i {
    background: #ffffffe0;
    border-radius: 50%;
    width: 40px;
    height: 40px;
    pointer-events: none;
  }
  .wayfinding {
    left: auto;
    right: 16px;
    bottom: 105px;
    flex-direction: column;
    gap: 4px;
  }
  .mini {
    width: 82px;
    height: 82px;
  }
  .here {
    font-size: 11px;
  }
  .near {
    bottom: 32%;
    font-size: 13px;
  }
  .near kbd,
  .hint {
    display: none;
  }
}
@media (max-width: 980px) {
  .hint {
    display: none;
  }
  .map-zones {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 640px) {
  .identity strong {
    font-size: 16px;
  }
  .identity,
  .tools {
    gap: 7px;
  }
  .round {
    width: 35px;
    height: 35px;
  }
  .switcher {
    font-size: 12px;
    padding: 3px;
  }
  .glass label,
  .glass button {
    padding: 8px 9px;
  }
  .settings {
    font-size: 11px;
  }
  .scene-bottomline .guide {
    font-size: 13px;
    padding: 0 14px;
    gap: 5px;
    min-height: 42px;
  }
  .scene-bottomline .leave {
    position: absolute;
    right: 0;
    bottom: 72px;
    font-size: 11px;
    padding: 5px 10px;
  }
  .travel-status {
    top: 84px;
  }
  .room-prompt {
    bottom: 104px;
    left: 4vw;
  }
  .map-layer {
    padding: 10px;
  }
  .map-dialog {
    max-height: 90dvh;
  }
  .map-zones {
    grid-template-columns: 1fr;
  }
  .scene-topline {
    padding-top: max(16px, env(safe-area-inset-top));
  }
  .scene-bottomline {
    padding-bottom: max(16px, env(safe-area-inset-bottom));
  }
}
@media (max-height: 520px) {
  .scene-intro {
    padding-bottom: 86px;
  }
  .scene-intro h1 {
    font-size: 26px;
    margin-bottom: 12px;
  }
  .scene-topline,
  .scene-bottomline {
    padding-block: 9px;
  }
  .wayfinding,
  .joystick,
  .room-prompt {
    bottom: 68px;
  }
  .room-prompt {
    max-height: calc(100% - 134px);
  }
  .joystick.in-room { top:70px; bottom:auto; }
  .travel-status {
    top: 65px;
  }
}
</style>
