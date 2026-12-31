<template>
  <main class="walk" ref="root" :data-state="state" aria-label="厦门理工学院三维漫游">
    <canvas
      ref="surface"
      :key="attempt"
      tabindex="0"
      aria-label="校园漫游，拖动环视，使用方向键或 WASD 移动"
    ></canvas>
    <header v-show="state === 'walking' && !hidden">
      <div class="identity glass">
        <RouterLink to="/" aria-label="返回首页" title="返回首页">
          <svg viewBox="0 0 24 24"><path d="m12 5-7 7 7 7M5 12h15" /></svg>
        </RouterLink>
        <div class="name">
          <strong>厦门理工学院</strong>
          <small>集美校区 <i></i> {{ area }}</small>
        </div>
      </div>
      <div class="tools glass">
        <button
          v-if="canFullscreen"
          type="button"
          :aria-label="full ? '退出全屏' : '全屏'"
          :title="full ? '退出全屏（F）' : '全屏（F）'"
          @click="fullscreen"
        >
          <svg viewBox="0 0 24 24">
            <path
              :d="full ? 'M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6' : 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6'"
            />
          </svg>
        </button>
        <button type="button" aria-label="暂停漫游" title="暂停漫游（Esc）" @click="walk.pause(true)">
          <svg viewBox="0 0 24 24"><path stroke-width="3.3" d="M8 5v14M16 5v14" /></svg>
        </button>
      </div>
    </header>
    <a
      v-if="state === 'walking' && !hidden"
      class="map-credit"
      href="https://www.openstreetmap.org/copyright"
      target="_blank"
      rel="noopener noreferrer"
      >© OpenStreetMap 贡献者</a
    >
    <FrameMeter
      v-if="route.query.measure === '1' && (state === 'walking' || state === 'paused')"
      v-show="state === 'walking'"
      :paused="state !== 'walking'"
      :quality="quality"
      :area="area"
    />
    <WalkDesk
      v-if="state === 'walking' || state === 'paused'"
      v-show="state === 'walking'"
      ref="desk"
      :walk="walk"
      :frame="frame"
      :area="area"
      :quality="quality"
      @quality="setQuality"
      @moving="hint = false"
      @message="notice"
      @hide="hidden = $event"
    />
    <div
      v-if="toast && state === 'walking'"
      class="toast"
      :class="{ travelling: frame.air || frame.guide }"
      role="status"
    >
      {{ toast }}
    </div>
    <template v-if="state === 'walking'">
      <div
        v-show="!hidden"
        class="joystick"
        aria-label="移动摇杆"
        @pointerdown="grab"
        @pointermove="stick"
        @pointerup="drop"
        @pointercancel="drop"
        @lostpointercapture="drop"
      >
        <div :style="{ transform: 'translate(' + stickX + 'px,' + stickY + 'px)' }"></div>
      </div>
      <Transition name="fade">
        <div class="hint glass" v-if="hint && !hidden">
          <span class="desktop"
            ><kbd>W A S D</kbd> 移动 <i></i> 拖动环视 <i></i> <kbd>Shift</kbd> 加速 <i></i>
            <kbd>Esc</kbd> 暂停</span
          >
          <span class="mobile">左侧摇杆移动 · 右侧滑动环视</span>
        </div>
      </Transition>
    </template>
    <div class="veil" v-else>
      <section v-if="state === 'loading'" role="status" class="loading">
        <img class="postcard" src="/images/campus/map.webp" alt="" />
        <small>集美校区 · 三维漫游</small>
        <h1>厦门理工学院</h1>
        <div class="bar"><div :style="{ width: progress + '%' }"></div></div>
        <p>{{ progress > 88 ? '准备进入校门' : '正在加载校园景观' }} · {{ progress }}%</p>
      </section>
      <section
        v-else-if="state === 'paused'"
        class="panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
      >
        <small>厦门理工学院 · {{ area }}</small>
        <h2 class="campus-heading" id="pause-title">漫游已暂停</h2>
        <p class="desktop">
          WASD 移动，Shift 加速，拖动环视。<br />V 切换人称，第三人称下滚轮调节远近，空格跳跃。<br />点击建筑查看介绍，按
          M 打开地图。<br />P 摄影，H 隐藏界面，Esc 暂停或继续。<br />航拍时按 E 上升，Q 下降。
        </p>
        <p class="mobile">
          用左侧摇杆移动，滑动右侧画面环视。<br />在“人物”中切换人称、造型与镜头距离。<br />轻触建筑查看介绍，轻触小地图选择目的地。
        </p>
        <div class="options" role="group" aria-label="画质">
          <button
            v-for="q in choices"
            :key="q.value"
            :aria-pressed="quality === q.value"
            @click="setQuality(q.value)"
          >
            {{ q.title }}
          </button>
        </div>
        <button ref="resume" class="primary" @click="walk.pause(false)">继续漫游</button>
        <div class="actions">
          <button @click="walk.reset()">回到西南大门</button>
          <a
            :href="layoutUrl"
            download="集美校区布局-ODbL.json"
            title="© OpenStreetMap 贡献者，按 ODbL 1.0 共享"
            >布局数据</a
          >
          <RouterLink to="/">返回首页</RouterLink>
        </div>
      </section>
      <section v-else class="panel" role="alert">
        <img class="postcard" src="/images/campus/map.webp" alt="" />
        <small>厦门理工学院 · 集美校区</small>
        <h2 class="campus-heading">暂时无法显示三维校园</h2>
        <p>{{ message }}</p>
        <button class="primary" @click="boot">重新加载</button>
        <RouterLink to="/">返回首页</RouterLink>
      </section>
    </div>
  </main>
</template>
<script setup>
import FrameMeter from './FrameMeter.vue'
import { useRoute } from 'vue-router'
import WalkDesk from './WalkDesk.vue'
import { shallowRef, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import layoutUrl from '../../features/xmut/survey.json?url'
import { startWalk } from '../../features/xmut/runtime.js'

const route = useRoute()
const root = ref(null),
  surface = ref(null),
  resume = ref(null)
const state = ref('loading'),
  area = ref('西南大门'),
  message = ref(''),
  attempt = ref(0)
const hint = ref(true),
  progress = ref(5),
  full = ref(false)
const canFullscreen = Boolean(document.fullscreenEnabled)
const quality = ref('auto')
const choices = [
  { value: 'auto', title: '自动画质' },
  { value: 'low', title: '流畅' },
  { value: 'high', title: '高清' },
  { value: 'ultra', title: '极致' },
  { value: 'cinema', title: '电影级' },
]
const stickX = ref(0),
  stickY = ref(0)
const frame = shallowRef({ x: 0, z: 461, yaw: 0, trail: [], route: [], hour: 14.5, flight: 'ground' })
const hidden = ref(false),
  desk = ref(),
  toast = ref('')
let toastTimer
function notice(text) {
  toast.value = text
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.value = ''), 2450)
  const id = toastTimer
  return () => {
    if (id !== toastTimer) return
    clearTimeout(id)
    toast.value = ''
  }
}
let walk,
  timer,
  handle = null

function recenter() {
  stickX.value = stickY.value = 0
  handle = null
}
function grab(e) {
  if (handle !== null) return
  handle = e.pointerId
  e.currentTarget.setPointerCapture(handle)
  stick(e)
}
function stick(e) {
  if (e.pointerId !== handle) return
  const r = e.currentTarget.getBoundingClientRect()
  const x = e.clientX - r.left - r.width / 2,
    y = e.clientY - r.top - r.height / 2
  const length = Math.max(33, Math.hypot(x, y))
  stickX.value = (33 * x) / length
  stickY.value = (33 * y) / length
  walk.joystick(x / length, y / length)
}
function drop(e) {
  if (e.pointerId !== handle) return
  recenter()
  walk.joystick(0, 0)
}
function setQuality(value) {
  quality.value = value
  walk.quality(value)
}
function syncFull() {
  full.value = document.fullscreenElement === root.value
}
async function fullscreen() {
  if (!canFullscreen) return
  try {
    if (full.value) await document.exitFullscreen()
    else await root.value.requestFullscreen()
  } catch {
    syncFull()
  }
}
async function boot() {
  walk?.dispose()
  clearTimeout(timer)
  toast.value = ''
  hidden.value = false
  state.value = 'loading'
  progress.value = 5
  quality.value = route.query.quality === 'cinema' ? 'cinema' : 'auto'
  attempt.value++
  await nextTick()
  if (!surface.value) return
  walk = startWalk(surface.value, {
    initialQuality: quality.value,
    sample(value) {
      frame.value = value
    },
    shortcut(event) {
      return desk.value?.shortcut(event)
    },
    tap() {
      return desk.value?.tap()
    },
    reset() {
      desk.value?.reset()
    },
    place(p) {
      desk.value?.place(p)
    },
    notice,
    audioError() {
      desk.value?.audioError()
    },
    area(value) {
      area.value = value
    },
    paused(value) {
      state.value = value ? 'paused' : 'walking'
      nextTick(() => (value ? resume.value : surface.value)?.focus({ preventScroll: true }))
    },
    progress(value) {
      progress.value = value
    },
    fullscreen,
    recenter,
    loaded() {
      state.value = 'walking'
      hint.value = true
      timer = setTimeout(() => {
        hint.value = false
      }, 8200)
    },
    moving() {
      hint.value = false
    },
    error(e) {
      message.value =
        e.message === 'WebGL2'
          ? '浏览器未能启动 WebGL 2，请开启硬件加速或换用支持它的浏览器。'
          : e.message === 'context-lost'
            ? '图形设备暂时中断，请重新加载校园。'
            : '校园资源加载失败，请检查网络后重试。'
      state.value = 'error'
    },
  })
}
onMounted(() => {
  document.addEventListener('fullscreenchange', syncFull)
  boot()
})
onBeforeUnmount(() => {
  clearTimeout(toastTimer)
  document.removeEventListener('fullscreenchange', syncFull)
  walk?.dispose()
  clearTimeout(timer)
})
</script>
<style scoped>
.walk {
  position: fixed;
  inset: 0;
  overflow: hidden;
  isolation: isolate;
  user-select: none;
  touch-action: none;
  color: white;
  background: #123b28;
  font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
}
canvas {
  display: block;
  width: 100%;
  height: 100%;
  outline: none;
  cursor: grab;
  touch-action: none;
}
canvas:active {
  cursor: grabbing;
}
header {
  position: absolute;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  inset: max(24px, env(safe-area-inset-top)) max(28px, env(safe-area-inset-right)) auto
    max(28px, env(safe-area-inset-left));
  pointer-events: none;
}
.glass {
  color: #fff;
  background: rgba(10, 47, 31, 0.8);
  border: 1px solid #fff4;
  backdrop-filter: blur(17px);
  box-shadow: 0 4px 22px #09212215;
  border-radius: 17px;
  display: flex;
  align-items: center;
}
.identity,
.tools {
  pointer-events: auto;
  padding: 4px;
}
.name {
  margin: 8px 16px 8px 1px;
  border-left: 1px solid #fff5;
  padding-left: 15px;
}
strong {
  display: block;
  font-size: 17px;
  letter-spacing: 0.1em;
  line-height: 1.25;
  font-weight: 620;
}
small {
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 7px;
  letter-spacing: 0.07em;
}
.name small {
  color: #f1f7f7;
  margin-top: 5px;
}
i {
  display: inline-block;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--sun);
}
button,
a {
  color: inherit;
  background: none;
  border: 0;
  padding: 0;
  font: inherit;
  text-decoration: none;
  cursor: pointer;
}
header a,
.tools button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
}
.tools button:hover,
header a:hover {
  background: #ffffff26;
}
svg {
  fill: none;
  stroke: currentColor;
  width: 22px;
  height: 22px;
  stroke-width: 1.85;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.hint {
  position: absolute;
  bottom: 109px;
  left: 50%;
  transform: translateX(-50%);
  padding: 12px 20px;
  font-size: 13px;
  white-space: nowrap;
  pointer-events: none;
}
.hint i {
  background: #ffffff73;
  margin: 0 10px;
  vertical-align: middle;
}
kbd {
  font: 500 12px Arial;
  border: 1px solid #fff6;
  padding: 3px 6px;
  border-radius: 5px;
  margin-right: 3px;
}
.fade-leave-active {
  transition: opacity 0.36s;
}
.fade-leave-to {
  opacity: 0;
}
.mobile,
.joystick {
  display: none;
}
.veil {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  backdrop-filter: blur(11px);
  background: #092a1e55;
  overflow: auto;
  padding: 18px;
}
.walk[data-state='loading'] .veil {
  background: var(--paper);
}
.loading {
  padding: 14px 14px 24px;
  width: min(460px, 100%);
  text-align: center;
  color: var(--ink);
  background: var(--surface);
  border-radius: 24px;
  border: 1px solid var(--line);
  box-shadow: var(--shadow-lg);
}
.postcard {
  display: block;
  width: 100%;
  height: clamp(105px, 26svh, 220px);
  object-fit: cover;
  object-position: 89% bottom;
  border-radius: 15px;
  margin-bottom: 22px;
}
.loading small {
  justify-content: center;
  color: var(--brand);
  font-weight: 650;
  letter-spacing: 0.06em;
}
h1 {
  margin: 6px 0 22px;
  font-size: clamp(24px, 5vw, 32px);
}
.bar {
  height: 6px;
  border-radius: 4px;
  background: var(--brand-soft);
  overflow: hidden;
  margin: 0 8% 12px;
}
.bar div {
  background: var(--brand);
  height: 100%;
  border-radius: inherit;
  transition: width 0.25s;
}
.loading p {
  font-size: 13px;
  color: var(--ink-2);
}
.panel {
  background: var(--surface);
  color: var(--ink);
  border-radius: 24px;
  padding: clamp(18px, 5vw, 30px);
  width: min(380px, 100%);
  box-shadow: 0 24px 78px #091e2730;
  font-size: 14px;
  line-height: 1.8;
}
.panel small {
  color: var(--brand);
}
.panel p {
  color: var(--ink-2);
  font-size: 13px;
  margin: 8px 0 22px;
}
.panel h2 {
  font-size: 24px;
  margin-top: 6px;
}
.options {
  display: flex;
  padding: 4px;
  border-radius: 12px;
  background: var(--brand-soft);
  margin-bottom: 12px;
}
.options button {
  flex: 1;
  white-space: nowrap;
  border-radius: 9px;
  padding: 7px 3px;
  font-size: 13px;
}
.options button:first-child {
  flex: 1.55;
}
.options button:last-child {
  flex: 1.3;
}
.options button[aria-pressed='true'] {
  background: var(--surface);
  color: var(--brand);
  box-shadow: 0 2px 5px #2a3b3715;
}
.primary {
  border-radius: var(--r-pill);
  padding: 11px;
  background: var(--brand);
  color: var(--brand-ink);
  font-weight: 650;
  width: 100%;
  margin: 4px 0 17px;
}
.primary:hover {
  background: var(--brand-strong);
}
.actions {
  display: flex;
  justify-content: space-between;
  color: var(--ink-2);
  font-size: 13px;
}
.actions :hover,
.panel a:hover {
  text-decoration: underline;
}
@media (pointer: coarse), (max-width: 700px) {
  header {
    inset: max(14px, env(safe-area-inset-top)) 14px auto;
  }
  .identity,
  .tools {
    padding: 2px;
  }
  .name {
    padding-left: 10px;
    margin: 5px 10px 5px 0;
  }
  strong {
    font-size: 14px;
  }
  .name small {
    font-size: 10px;
  }
  .desktop {
    display: none;
  }
  .mobile {
    display: block;
  }
  .hint {
    bottom: max(91px, env(safe-area-inset-bottom));
    padding: 9px 14px;
    font-size: 12px;
  }
  .joystick {
    display: grid;
    position: absolute;
    place-items: center;
    left: max(28px, env(safe-area-inset-left));
    bottom: max(126px, env(safe-area-inset-bottom));
    width: 114px;
    height: 114px;
    border-radius: 50%;
    border: 2px solid #fffa;
    background: #1a2a3347;
    touch-action: none;
  }
  .joystick div {
    width: 45px;
    height: 45px;
    background: #fffe;
    box-shadow: 0 3px 12px #122c3040;
    border-radius: 50%;
    pointer-events: none;
  }
}
@media (max-height: 500px) {
  .joystick {
    bottom: 26px;
  }
  .hint {
    display: none;
  }
  .panel {
    padding: 18px;
  }
}
.map-credit {
  position: absolute;
  right: max(8px, env(safe-area-inset-right));
  bottom: max(5px, env(safe-area-inset-bottom));
  font-size: 11px;
  color: #fff;
  background: #0b232b99;
  padding: 1px 6px;
  border-radius: 4px;
  text-decoration: none;
  line-height: 17px;
}

.toast {
  position: absolute;
  top: 105px;
  left: 50%;
  transform: translateX(-50%);
  padding: 10px 18px;
  max-width: 92%;
  white-space: nowrap;
  background: #112e2fed;
  color: #fff;
  font-size: 13px;
  border-radius: 13px;
  pointer-events: none;
  z-index: 32;
}
.toast.travelling {
  top: auto;
  bottom: max(115px, 22dvh);
}
.veil {
  z-index: 40;
}
@media (max-width: 700px) {
  .toast {
    top: 139px;
    max-width: 95%;
    white-space: normal;
    width: max-content;
  }
}
@media (max-width: 425px) {
  .hint {
    display: none;
  }
  .tools button {
    width: 37px;
    height: 40px;
  }
}
@media (max-height: 500px) {
  .joystick {
    width: 88px;
    height: 88px;
    bottom: 27px;
    left: 20px;
  }
}
</style>
