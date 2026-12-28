<template>
  <div class="preferences" @click.self="emit('close')">
    <section ref="panel" role="dialog" aria-label="场景设置" aria-modal="true" @keydown="onKey">
      <header>
        <h2>场景设置</h2>
        <button type="button" aria-label="关闭设置" @click="emit('close')" v-html="icon('close')"></button>
      </header>
      <div v-if="!indoors" class="lighting">
        <button v-for="t in DAYPARTS" :key="t.id" :aria-pressed="time === t.id" :class="t.id" @click="time = t.id">
          <span v-html="icon(t.icon)"></span>{{ t.name }}
        </button>
      </div>
      <label class="level"
        >场景画质
        <select aria-label="场景画质" v-model="quality">
          <option v-for="q in levels" :key="q.id" :value="q.id">{{ q.name }}</option>
        </select>
      </label>
      <p class="caption">{{ levels.find((q) => q.id === quality)?.note }}</p>
      <button class="row" role="switch" :aria-checked="comfort" @click="comfort = !comfort">
        <span>舒适模式<small>减少动态效果，导航时直接到达</small></span
        ><i></i>
      </button>
      <button class="row" role="switch" :aria-checked="sound" @click="emit('audio')">
        <span>环境音<small>室外风声与日间鸟鸣</small></span
        ><i></i>
      </button>
      <button class="row" role="switch" :aria-checked="stats" @click="stats = !stats">
        <span>性能监测<small>查看实时帧率、分辨率与绘制量</small></span
        ><i></i>
      </button>
      <details>
        <summary>操作指南</summary>
        <p>
          拖动环视，使用 WASD 或摇杆移动，按住 Shift 加速。靠近座椅、单车、向导或入口后，点击提示或按 E 互动。
        </p>
        <p>V 切换视角，B 骑行，M 导览，P 拍照。鸟瞰时拖动旋转，按住 Shift 拖动平移，滚轮或双指缩放。</p>
      </details>
    </section>
  </div>
</template>
<script setup>
import { ref, onMounted } from 'vue'
import { icon, DAYPARTS } from '../../features/campus3d/campus-data.js'
defineProps({ indoors: Boolean, sound: Boolean })
const emit = defineEmits(['close', 'audio'])
const time = defineModel('time'),
  quality = defineModel('quality'),
  comfort = defineModel('comfort'),
  stats = defineModel('stats')
const panel = ref(null)
const levels = [
  { id: 'auto', name: '自动', note: '根据设备选画质，持续掉帧时自动降低渲染分辨率。' },
  { id: 'low', name: '流畅', note: '简化远景与光影，适合低功耗设备。' },
  { id: 'balanced', name: '均衡', note: '保留近景细节与树影，适合日常漫游。' },
  { id: 'high', name: '高清', note: '更远的可见范围、更细腻的材质与阴影。' },
  { id: 'ultra', name: '极致', note: '最高分辨率与远景细节，适合高性能设备拍照。' },
]
onMounted(() => panel.value.querySelector('button')?.focus({ preventScroll: true }))
function onKey(e) {
  if (e.key === 'Escape') {
    e.preventDefault()
    emit('close')
  }
  if (e.key !== 'Tab') return
  const focusable = panel.value.querySelectorAll('button,select,summary')
  const [first] = focusable,
    last = focusable[focusable.length - 1]
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault()
    first.focus()
  }
}
</script>
<style scoped>
.preferences {
  position: absolute;
  inset: 0;
  z-index: 31;
  background: rgb(6 23 39 / 10%);
  color: #163249;
}
section {
  position: absolute;
  right: 3vw;
  top: max(80px, calc(env(safe-area-inset-top) + 64px));
  background: rgb(252 253 255 / 97%);
  width: min(338px, 94vw);
  max-height: calc(100% - 112px);
  overflow: auto;
  padding: 20px;
  border-radius: 22px;
  box-shadow: 0 22px 80px #071f3840;
  border: 1px solid #fff;
}
header,
.level,
.row,
button {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
h2 {
  font-size: 19px;
  letter-spacing: 0.05em;
  margin: 0;
}
button,
select,
summary {
  cursor: pointer;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
}
header button {
  border-radius: 50%;
  background: #eff3f8;
  padding: 6px;
}
button:focus-visible,
select:focus-visible,
summary:focus-visible {
  outline: 2px solid #5483da;
  outline-offset: 2px;
}
:deep(svg) {
  width: 18px;
  height: 18px;
  display: block;
}
.lighting {
  display: flex;
  gap: 8px;
  margin: 18px 0 10px;
}
.lighting button {
  flex: 1;
  padding: 12px 4px;
  justify-content: center;
  flex-direction: column;
  gap: 5px;
  border: 2px solid transparent;
  border-radius: 14px;
  font-size: 13px;
  font-weight: 650;
}
.dawn {
  background: linear-gradient(#c3d9f1, #ffdfbe);
}
.day {
  background: linear-gradient(#afd5fe, #e7f2ff);
}
.dusk {
  background: linear-gradient(#f4b892, #fff1d4);
}
.night {
  background: linear-gradient(#1a3056, #465b81);
  color: white;
}
.lighting button[aria-pressed='true'] {
  outline: 2px solid #2566d9;
  outline-offset: 1px;
}
.level,
.row,
summary {
  font-size: 14px;
  font-weight: 630;
}
.level {
  margin: 16px 0 5px;
}
select {
  padding: 7px 12px;
  border-radius: 9px;
  background: #edf2fb;
  color: #215ab5;
}
small,
p {
  display: block;
  font-size: 12px;
  color: #536c80;
  margin: 4px 0 0;
  font-weight: 400;
  line-height: 1.55;
}
.caption {
  min-height: 40px;
}
.row,
details {
  border-top: 1px solid #dce4eb;
  width: 100%;
  text-align: left;
  padding: 13px 0;
}
details {
  padding-bottom: 0;
}
.row i {
  width: 36px;
  height: 21px;
  background: #a8b5c2;
  display: flex;
  align-items: center;
  border-radius: 18px;
  padding: 3px;
}
.row i:after {
  content: '';
  background: #fff;
  border-radius: 50%;
  width: 15px;
  height: 15px;
  transition: transform 0.15s;
}
.row[aria-checked='true'] i {
  background: #245edc;
}
.row[aria-checked='true'] i:after {
  transform: translateX(15px);
}
@media (max-height: 540px) {
  section {
    top: 12px;
    max-height: calc(100% - 24px);
  }
}
</style>
