<template>
  <section
    class="tour"
    aria-label="实景巡游"
    @pointerdown="startSwipe"
    @pointerup="endSwipe"
    @pointercancel="swipe = null"
  >
    <header>
      <div class="series"><span v-html="icon('compass')"></span>梧桐校园 <i></i> 实景巡游</div>
      <div class="controls">
        <button
          aria-label="巡游切换时段"
          :title="time.name"
          @click="$emit('time')"
          v-html="icon(time.icon)"
        ></button>
        <button
          aria-label="保存巡游照片"
          title="保存巡游照片"
          @click="$emit('save')"
          v-html="icon('camera')"
        ></button>
        <button
          aria-label="退出巡游"
          title="退出巡游 (Esc)"
          @click="$emit('exit')"
          v-html="icon('close')"
        ></button>
      </div>
    </header>
    <footer>
      <div class="caption" aria-live="polite" aria-atomic="true">
        <span>第 {{ state.index + 1 }} 站　/　共 {{ tourStops.length }} 站</span>
        <h2>{{ stop.name }}</h2>
        <p>{{ stop.text }}</p>
      </div>
      <div class="row">
        <div class="controls">
          <button aria-label="上一站" title="上一站 (←)" @click="$emit('select', state.index - 1)">
            <span class="flip" v-html="icon('chevron')"></span>
          </button>
          <button ref="play" :aria-label="label" :title="label" @click="$emit('toggle')">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path v-if="state.playing" d="M5 4h5v16H5zM14 4h5v16h-5z" />
              <path v-else d="M6 3L21 12 6 21Z" />
            </svg>
          </button>
          <button
            aria-label="下一站"
            title="下一站 (→)"
            @click="$emit('select', state.index + 1)"
            v-html="icon('chevron')"
          ></button>
        </div>
        <button class="land" @click="$emit('land')">从这里探索<span v-html="icon('arrow')"></span></button>
      </div>
      <nav aria-label="选择巡游地点">
        <button
          v-for="(item, i) in tourStops"
          :key="item.name"
          :aria-current="i === state.index ? 'step' : undefined"
          :aria-label="'前往巡游站点' + item.name"
          :title="item.name"
          @click="$emit('select', i)"
        >
          <span
            ><i
              :style="{
                transform: 'scaleX(' + (i < state.index ? 1 : i > state.index ? 0 : state.progress) + ')',
              }"
            ></i></span
          >{{ item.name }}
        </button>
      </nav>
    </footer>
  </section>
</template>
<script setup>
import { computed, onMounted, ref } from 'vue'
import { icon } from '../../features/campus3d/campus-data.js'
import { tourStops } from '../../features/campus3d/campus-tour.js'
const props = defineProps({ state: { type: Object, required: true }, time: { type: Object, required: true } })
const emit = defineEmits(['select', 'toggle', 'time', 'save', 'land', 'exit'])
const stop = computed(() => tourStops[props.state.index])
const label = computed(() => (props.state.ended ? '重新巡游' : props.state.playing ? '暂停巡游' : '播放巡游'))
const play = ref()
onMounted(() => play.value.focus({ preventScroll: true }))
let swipe = null
function startSwipe(e) {
  swipe = e.isPrimary && !e.target.closest('button') ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null
}
function endSwipe(e) {
  if (!swipe || swipe.id !== e.pointerId) return
  const dx = e.clientX - swipe.x,
    dy = e.clientY - swipe.y
  if (Math.abs(dx) > Math.max(52, Math.abs(dy) * 1.6)) emit('select', props.state.index - Math.sign(dx))
  swipe = null
}
</script>
<style scoped>
.tour {
  position: absolute;
  inset: 0;
  z-index: 7;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  touch-action: pan-y;
  color: white;
  background: linear-gradient(
    0deg,
    #091b2bf2,
    rgba(7, 23, 34, 0.44) 22%,
    transparent 49%,
    transparent 81%,
    #0c223581
  );
  padding: var(--top) var(--pad) var(--safe);
  user-select: none;
}
header,
.series,
.controls,
.row,
button {
  display: flex;
  align-items: center;
}
header,
.row {
  justify-content: space-between;
  gap: 8px;
}
.series {
  font-size: 15px;
  letter-spacing: 0.07em;
  font-weight: 600;
  gap: 10px;
  text-shadow: 0 1px 4px #142127;
}
.series i {
  width: 1px;
  height: 14px;
  background: #ffffff85;
}
.controls {
  padding: 3px;
  gap: 2px;
  border-radius: 28px;
  background: rgba(12, 31, 38, 0.63);
  box-shadow: inset 0 0 0 1px #ffffff36;
  backdrop-filter: blur(14px);
}
button {
  color: inherit;
  border: 0;
  background: transparent;
  border-radius: 24px;
  padding: 0 12px;
  min-height: 44px;
  font: inherit;
  cursor: pointer;
  justify-content: center;
}
button:hover {
  background-color: #ffffff24;
}
button:focus-visible {
  outline: 2px solid #ffe1ab;
  outline-offset: 2px;
}
.flip {
  transform: rotate(180deg);
}
.tour :deep(svg) {
  width: 20px;
  height: 20px;
  display: block;
}
footer {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: end;
  gap: 22px;
}
.caption {
  text-shadow: 0 2px 12px #061926bf;
}
.caption span {
  font-size: 13px;
  color: #ffefc5;
  letter-spacing: 0.08em;
}
h2 {
  font-size: clamp(26px, 3.6vw, 50px);
  font-weight: 620;
  letter-spacing: 0.06em;
  margin: 8px 0;
  line-height: 1.16;
}
p {
  margin: 0;
  font-size: 15px;
  line-height: 1.65;
}
.row {
  gap: 16px;
}
.land {
  background: #fff;
  color: #173242;
  font-size: 15px;
  font-weight: 650;
  padding: 0 20px;
  min-height: 48px;
  gap: 10px;
}
.land:hover {
  background: #f9e7c4;
}
nav {
  display: flex;
  grid-column: 1/-1;
  gap: 6px;
}
nav button {
  flex: 1;
  min-width: 0;
  display: block;
  font-size: 13px;
  white-space: nowrap;
  position: relative;
  color: #e6edf0b8;
  padding: 10px 0 0;
  border-radius: 3px;
}
nav span,
nav i {
  display: block;
  height: 3px;
  border-radius: 2px;
}
nav span {
  background: #ffffff44;
  position: absolute;
  inset: 1px 0 auto;
}
nav i {
  background: #ffdb90;
  transform-origin: left;
}
nav [aria-current] {
  color: white;
  font-weight: 600;
}
nav [aria-current] span {
  background: #ffe2a788;
}
@media (max-width: 960px) {
  footer {
    grid-template-columns: 1fr;
    gap: 12px;
  }
  .row {
    justify-content: space-between;
  }
  nav {
    gap: 3px;
  }
  nav button {
    font-size: 0;
    min-height: 24px;
    padding: 0;
  }
  nav span {
    top: 10px;
  }
  .series {
    font-size: 12px;
    gap: 6px;
  }
  .series span {
    display: none;
  }
  .controls button {
    padding: 0 10px;
    min-height: 40px;
  }
  .land {
    font-size: 14px;
    padding: 0 13px;
    min-height: 44px;
    gap: 4px;
  }
  p {
    font-size: 14px;
    max-width: 26em;
  }
  .tour {
    background: linear-gradient(0deg, #041323f5, #071b2abc 14%, transparent 50%, transparent 82%, #0c223581);
  }
}
@media (max-height: 510px) and (min-width: 570px) {
  footer {
    grid-template-columns: 1fr auto;
    gap: 4px;
  }
  .caption p {
    display: none;
  }
  .tour {
    padding-top: 10px;
    padding-bottom: 6px;
  }
  h2 {
    font-size: 24px;
  }
}
</style>
