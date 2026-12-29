<script setup>
import { characters, outfits, shoulders } from '../../features/xmut/walker.js'
defineProps({ value: { type: Object, required: true } })
const emit = defineEmits(['change', 'close'])
function dress(change) {
  emit('change', { third: true, ...change })
}
const colors = ['#e7dfcc', '#387461', '#bf584b', '#668eaf', '#36516a']
</script>

<template>
  <div class="toggle" aria-label="漫游视角">
    <button :aria-pressed="!value.third" @click="emit('change', { third: false })">第一人称</button>
    <button :aria-pressed="value.third" @click="dress({})">第三人称</button>
  </div>
  <h3>人物</h3>
  <div class="wardrobe" aria-label="人物选择">
    <button
      v-for="(label, id) in characters"
      :key="id"
      :aria-pressed="value.kind === id"
      @click="dress({ kind: id })"
    >
      <img :src="'/models/walker/' + id + '.webp'" alt="" />
      {{ label }}
    </button>
  </div>
  <h3>面容与发型</h3>
  <div class="toggle">
    <button v-for="i in 4" :key="i" :aria-pressed="value.look === i - 1" @click="dress({ look: i - 1 })">
      造型{{ i }}
    </button>
  </div>
  <h3>穿搭</h3>
  <div class="wardrobe fabrics">
    <button
      v-for="(label, id, i) in outfits"
      :key="id"
      :aria-pressed="value.outfit === id"
      @click="dress({ outfit: id })"
    >
      <i :style="{ backgroundColor: colors[i] }"></i>{{ label }}
    </button>
  </div>
  <label class="meter"
    >跟随距离 <small>{{ value.distance.toFixed(1) }} 米</small>
    <input
      aria-label="跟随距离"
      type="range"
      min="1.45"
      max="6.5"
      step=".05"
      :value="value.distance"
      @input="dress({ distance: Number($event.target.value) })"
    />
  </label>
  <details class="follow-options">
    <summary>
      步速与镜头<span
        >{{ value.run ? '跑步' : value.stroll ? '慢走' : '快走' }} · {{ shoulders[value.shoulder] }}</span
      >
    </summary>
    <h3>移动速度</h3>
    <div class="toggle" aria-label="移动速度">
      <button :aria-pressed="!value.run && value.stroll" @click="dress({ stroll: true, run: false })">
        慢走
      </button>
      <button :aria-pressed="!value.run && !value.stroll" @click="dress({ stroll: false, run: false })">
        快走
      </button>
      <button :aria-pressed="value.run" @click="dress({ run: true })">跑步</button>
    </div>
    <h3>跟随位置</h3>
    <div class="toggle" aria-label="跟随位置">
      <button
        v-for="(name, key) in shoulders"
        :key="key"
        :aria-pressed="value.shoulder === key"
        @click="dress({ shoulder: key })"
      >
        {{ name }}
      </button>
    </div>
    <label class="meter">
      视角灵敏度 <small>{{ Math.round(value.sensitivity * 100) }}%</small>
      <input
        type="range"
        aria-label="视角灵敏度"
        min=".5"
        max="2"
        step=".05"
        :value="value.sensitivity"
        @input="dress({ sensitivity: Number($event.target.value) })"
      />
    </label>
    <p class="note">收起面板后查看跟随位置。贴近墙面时镜头会自动收回。</p>
  </details>
  <p class="note">
    选择造型可进入第三人称。雨天自动撑伞，雪天换上冬装。<a
      href="/models/campus/CREDITS.txt"
      target="_blank"
      rel="noopener"
      >人物模型署名</a
    >
  </p>
  <button class="wide accent" :disabled="value.loading" @click="emit('close')">
    {{ value.loading ? '正在准备人物…' : '继续探索' }}
  </button>
</template>

<style scoped>
.follow-options {
  border-block: 1px solid #25544120;
  margin-top: 10px;
  padding: 11px 0;
}
.follow-options summary {
  color: #214c40;
  font-size: 13px;
  font-weight: 650;
  cursor: pointer;
}
.follow-options summary span {
  float: right;
  color: #356b5c;
  font-size: 12px;
  font-weight: 500;
}
.follow-options[open] summary {
  margin-bottom: 10px;
}
.wardrobe {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 7px;
}
.wardrobe button {
  background: #eaf0eb;
  color: #254839;
  border-radius: 12px;
  overflow: hidden;
  border: 2px solid transparent;
  font-size: 12px;
  flex-flow: column;
  padding: 0 0 6px;
  transition:
    background 0.16s,
    color 0.16s;
}
.wardrobe img {
  width: 100%;
  object-fit: cover;
  height: 78px;
}
.wardrobe button[aria-pressed='true'] {
  color: white;
  background: #15604f;
  border-color: #15604f;
}
.wardrobe.fabrics {
  grid-template-columns: repeat(5, 1fr);
  gap: 5px;
}
.fabrics button {
  padding: 6px 0;
  gap: 5px;
}
.fabrics i {
  display: block;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  box-shadow:
    0 0 0 1.5px #ffffffc7,
    inset 0 -4px 6px #13181625;
}
.wide.accent {
  margin: 0;
}
@media (max-width: 625px) and (orientation: portrait) {
  .wardrobe img {
    height: 57px;
  }
}
@media (max-height: 820px) {
  .wardrobe img {
    height: 60px;
  }
}
</style>
