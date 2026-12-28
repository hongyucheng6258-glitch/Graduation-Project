<template>
  <div class="draw-guess-page">
    <header class="lobby-header">
      <img class="lobby-sketch" src="./sketch.svg" alt="" />
      <h1 class="campus-heading">你画我猜</h1>
      <p>轮流当画手，看看谁最懂你的画。</p>
      <div class="lobby-actions">
        <button type="button" class="entry-toggle primary-action" aria-controls="create-game"
          :aria-expanded="activeEntry === 'create'" @click="toggleEntry('create')">＋ 创建房间</button>
        <button type="button" class="entry-toggle" aria-controls="join-game"
          :aria-expanded="activeEntry === 'join'" @click="toggleEntry('join')">输入房间码加入</button>
      </div>
    </header>

    <section v-show="activeEntry" class="entry-panel" aria-label="加入或创建游戏房间">
      <form v-show="activeEntry === 'join'" id="join-game" class="entry-card" @submit.prevent="joinByCode">
        <div class="entry-heading">
          <h2>加入同学的房间</h2>
          <p>输入六位房间码，和朋友汇合。</p>
        </div>
        <div class="entry-fields">
          <label class="field-label" for="room-code">房间码</label>
          <input
            id="room-code"
            v-model="roomCode"
            class="room-code-input"
            type="text"
            autocomplete="off"
            autocapitalize="characters"
            maxlength="6"
            placeholder="例如 ABCD23"
            aria-describedby="join-help"
            @input="roomCode = roomCode.replace(/[^a-z\d]/gi, '').toUpperCase()"
          />
          <span id="join-help" class="input-help">私密房间请一并填写房间密码</span>
          <input v-model="joinPassword" class="plain-input" type="password" autocomplete="off" maxlength="32" placeholder="房间密码（公开房间留空）" aria-label="房间密码" />
          <button class="action-button secondary-action" type="submit" :disabled="joining || roomCode.length !== 6">
            {{ joining ? '正在加入…' : '加入房间' }} <span aria-hidden="true">→</span>
          </button>
          <p v-if="joinError" class="form-error" role="alert">{{ joinError }}</p>
        </div>
      </form>

      <form v-show="activeEntry === 'create'" id="create-game" class="entry-card" @submit.prevent="createRoom">
        <div class="entry-heading">
          <h2>创建房间</h2>
          <p>设置人数和轮数，再把房间码分享给伙伴。</p>
        </div>
        <div class="entry-fields">
          <label class="field-label" for="room-title">房间名称</label>
          <input id="room-title" v-model.trim="form.title" class="plain-input" type="text" maxlength="40" placeholder="比如：周五下课来画画" />
          <div class="select-row">
            <label class="select-field">
              <span class="field-label">房间人数</span>
              <select v-model.number="form.maxPlayers" class="plain-input">
                <option v-for="count in [2, 3, 4, 5, 6]" :key="count" :value="count">{{ count }} 人</option>
              </select>
            </label>
            <label class="select-field">
              <span class="field-label">每人轮数</span>
              <select v-model.number="form.roundsPerPlayer" class="plain-input">
                <option v-for="count in [1, 2, 3, 4]" :key="count" :value="count">{{ count }} 轮</option>
              </select>
            </label>
          </div>
          <label class="private-toggle">
            <input v-model="form.privateRoom" type="checkbox" />
            <span><b>设为私密房</b><small>需要房间码和密码才能加入</small></span>
          </label>
          <input v-if="form.privateRoom" v-model="form.password" class="plain-input" type="password" autocomplete="new-password" minlength="4" maxlength="32" placeholder="设置 4–32 位房间密码" aria-label="设置房间密码" />
          <button class="action-button primary-action" type="submit" :disabled="creating || (form.privateRoom && form.password.length < 4)">
            {{ creating ? '正在创建…' : '创建游戏房' }} <span aria-hidden="true">→</span>
          </button>
          <p v-if="createError" class="form-error" role="alert">{{ createError }}</p>
        </div>
      </form>
    </section>

    <section class="list-section" aria-labelledby="public-rooms-title">
      <header class="section-heading">
        <div>
          <h2 id="public-rooms-title">公开房间</h2>
        </div>
        <button class="refresh-button" type="button" :disabled="loadingRooms" @click="loadRooms">
          <el-icon><Refresh /></el-icon> {{ loadingRooms ? '刷新中' : '刷新房间' }}
        </button>
      </header>
      <div v-if="roomError" class="state-panel error-panel" role="alert">
        <span>{{ roomError }}</span><button class="text-action" type="button" @click="loadRooms">再试一次</button>
      </div>
      <div v-else-if="loadingRooms && !rooms.length" class="room-grid" aria-label="正在加载房间">
        <div v-for="item in 3" :key="item" class="room-skeleton" />
      </div>
      <div v-else-if="rooms.length" class="room-grid">
        <article v-for="room in rooms" :key="room.id" class="room-card">
          <div class="room-card-top">
            <span class="room-avatar" aria-hidden="true"><el-icon><EditPen /></el-icon></span>
            <div class="room-card-label">
              <h3>{{ room.title || '校园画画房' }}</h3>
              <span class="room-badge">公开</span>
              <span class="room-badge room-badge-neutral">等待玩家</span>
            </div>
          </div>
          <div class="room-card-meta">
            <span>玩家 {{ room.playerCount }}/{{ room.maxPlayers }}</span>
            <span>房间码 <b class="room-code">{{ room.roomCode }}</b></span>
            <span>{{ room.roundsPerPlayer }} 轮 / 人</span>
            <span>{{ room.onlineCount }} 人在线</span>
          </div>
          <button class="room-join primary-action" type="button" :disabled="joiningRoomId === room.id" @click="joinPublicRoom(room)">
            {{ joiningRoomId === room.id ? '加入中…' : '加入房间' }}
          </button>
        </article>
      </div>
      <div v-else class="state-panel empty-panel">
        <span class="empty-doodle" aria-hidden="true"><el-icon><EditPen /></el-icon></span>
        <div><b>现在还没有公开房间</b><p>创建一间，等同学来一起画。</p></div>
      </div>
    </section>

    <section v-if="recentRooms.length" class="list-section compact-section" aria-labelledby="recent-rooms-title">
      <header class="section-heading">
        <div><h2 id="recent-rooms-title">最近的房间</h2></div>
      </header>
      <div class="recent-strip">
        <button v-for="room in recentRooms" :key="room.id" class="recent-room" type="button" @click="openRoom(room)">
          <el-icon><Clock /></el-icon>
          <span class="recent-room-text"><b>{{ room.title || '校园画画房' }}</b><small>{{ room.roomCode }} · {{ room.status === 'PLAYING' ? '游戏进行中' : room.status === 'FINISHED' ? '已结束' : '等待中' }}</small></span>
          <span class="recent-arrow" aria-hidden="true">→</span>
        </button>
      </div>
    </section>

    <section class="list-section gallery-section" aria-labelledby="gallery-title">
      <header class="section-heading">
        <div><h2 id="gallery-title">校园画廊</h2></div>
        <span v-if="gallery.length" class="gallery-note">点开作品看大图</span>
      </header>
      <div v-if="galleryError" class="state-panel error-panel" role="alert">
        <span>{{ galleryError }}</span><button class="text-action" type="button" @click="loadGallery">再试一次</button>
      </div>
      <div v-else-if="gallery.length" class="gallery-grid">
        <article v-for="record in gallery" :key="record.roundId" class="art-card">
          <div class="art-image" :aria-label="`预览 ${record.drawerNickname} 保存的作品`">
            <el-image class="art-preview" :src="record.snapshotUrl" :preview-src-list="[record.snapshotUrl]" fit="contain" :alt="`${record.drawerNickname} 的你画我猜作品`" loading="lazy" />
            <span class="art-word">{{ record.word }}</span>
          </div>
          <div class="art-caption"><b>{{ record.drawerNickname }}</b><span>{{ record.title || '校园画画房' }} · 第 {{ record.turnNumber }} 题</span></div>
        </article>
      </div>
      <div v-else class="gallery-empty"><el-icon><Picture /></el-icon><p>画作保存后，会在这里和大家见面。</p></div>
    </section>
  </div>
</template>

<script setup>
import { Clock, EditPen, Picture, Refresh } from '@element-plus/icons-vue'
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { createDrawGuessRoom, joinDrawGuessRoom, listDrawGuessRooms, listRecentDrawGuessRooms, listDrawGuessRecords } from '../../api/drawGuess'

const router = useRouter()
const rooms = ref([])
const recentRooms = ref([])
const gallery = ref([])
const activeEntry = ref('')
const roomCode = ref('')
const joinPassword = ref('')
const loadingRooms = ref(false)
const joining = ref(false)
const creating = ref(false)
const joiningRoomId = ref(null)
const roomError = ref('')
const galleryError = ref('')
const joinError = ref('')
const createError = ref('')
const form = reactive({ title: '', maxPlayers: 6, roundsPerPlayer: 1, privateRoom: false, password: '' })

function toggleEntry(entry) {
  activeEntry.value = activeEntry.value === entry ? '' : entry
}

async function loadRooms() {
  loadingRooms.value = true
  roomError.value = ''
  try {
    const data = await listDrawGuessRooms()
    rooms.value = Array.isArray(data) ? data : []
  } catch (error) {
    roomError.value = error.message || '房间暂时无法加载，请稍后重试。'
  } finally {
    loadingRooms.value = false
  }
}

async function loadGallery() {
  galleryError.value = ''
  try {
    const data = await listDrawGuessRecords()
    gallery.value = Array.isArray(data) ? data : []
  } catch (error) {
    galleryError.value = error.message || '作品墙暂时无法加载。'
  }
}

async function loadRecent() {
  try {
    const data = await listRecentDrawGuessRooms()
    recentRooms.value = Array.isArray(data) ? data : []
  } catch {
    recentRooms.value = []
  }
}

async function joinByCode() {
  if (roomCode.value.length !== 6) return
  joining.value = true
  joinError.value = ''
  try {
    const room = await joinDrawGuessRoom(roomCode.value, { password: joinPassword.value || undefined })
    router.push(`/draw-guess/room/${room.id}`)
  } catch (error) {
    joinError.value = error.message || '没有加入成功，请检查房间码和密码。'
  } finally {
    joining.value = false
  }
}

async function joinPublicRoom(room) {
  joiningRoomId.value = room.id
  try {
    const joined = await joinDrawGuessRoom(room.roomCode)
    router.push(`/draw-guess/room/${joined.id}`)
  } catch (error) {
    ElMessage.error(error.message || '加入失败，房间可能已经开始或满员。')
    loadRooms()
  } finally {
    joiningRoomId.value = null
  }
}

async function createRoom() {
  creating.value = true
  createError.value = ''
  try {
    const room = await createDrawGuessRoom({
      title: form.title || undefined,
      maxPlayers: form.maxPlayers,
      roundsPerPlayer: form.roundsPerPlayer,
      privateRoom: form.privateRoom,
      password: form.privateRoom ? form.password : undefined
    })
    ElMessage.success(`房间已创建，房间码 ${room.roomCode}`)
    router.push(`/draw-guess/room/${room.id}`)
  } catch (error) {
    createError.value = error.message || '创建失败，请稍后再试。'
  } finally {
    creating.value = false
  }
}

function openRoom(room) {
  router.push(`/draw-guess/room/${room.id}`)
}

onMounted(() => {
  loadRooms()
  loadRecent()
  loadGallery()
})
</script>

<style scoped>
.draw-guess-page { display: grid; grid-template-columns: minmax(0, 1fr); gap: 28px; }
.lobby-header {
  position: relative;
  isolation: isolate;
  padding: clamp(24px, 3vw, 42px) clamp(24px, 4vw, 54px);
  border-radius: var(--r-lg);
  background: radial-gradient(#c79a3227 1px, transparent 1px) 0 0 / 17px 17px,
    color-mix(in srgb, var(--gold-soft) 80%, var(--sun) 20%);
}
.lobby-sketch { position: absolute; right: 6%; bottom: 5%; width: 45%; height: 90%; object-fit: contain; z-index: -1; }
.lobby-header h1 { font-size: clamp(28px, 3vw, 38px); line-height: 1.2; }
.lobby-header p { margin: 7px 0 20px; color: var(--ink-2); }
.lobby-actions, .room-card-top, .section-heading, .select-row, .private-toggle,
.recent-room, .art-caption, .state-panel, .gallery-empty { display: flex; align-items: center; gap: 12px; }
button, input, select { font: inherit; color: var(--ink); }
button { border: 0; background: transparent; padding: 0; cursor: pointer; font-size: var(--fs-sm); }
button:disabled { cursor: not-allowed; opacity: .55; }
.entry-toggle, .action-button, .room-join, .refresh-button, .text-action {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  min-height: var(--ui-touch); border-radius: var(--r-pill); font-weight: 620;
}
.entry-toggle, .action-button { padding-inline: 22px; background: var(--surface); color: var(--brand-strong); }
.primary-action, .secondary-action { background: var(--brand); color: var(--brand-ink); }
.entry-toggle[aria-expanded="true"] { outline: 2px solid var(--brand); outline-offset: 3px; }
.entry-toggle:hover:enabled, .action-button:hover:enabled, .room-join:hover:enabled { background: var(--brand-strong); color: var(--brand-ink); }
.entry-panel, .room-card, .recent-room, .gallery-empty, .state-panel {
  border: 1px solid var(--line); background: var(--surface); border-radius: var(--r-md);
}
.entry-panel { padding: clamp(18px, 2.6vw, 32px); margin-top: -12px; }
.entry-card { display: grid; grid-template-columns: minmax(220px, 1fr) minmax(0, 2fr); gap: 18px; }
h2 { font-size: var(--fs-h2); font-weight: 700; }
.entry-heading p, .input-help, .private-toggle small, .state-panel p,
.gallery-note, .recent-room small, .art-caption span { color: var(--ink-3); font-size: var(--fs-xs); }
.entry-heading p { margin-top: 5px; }
.entry-fields { display: grid; gap: 10px; min-width: 0; }
.plain-input, .room-code-input {
  width: 100%; min-width: 0; border: 1px solid var(--line-strong); border-radius: var(--r-sm);
  background: var(--surface); padding-inline: 12px; min-height: var(--ui-touch);
}
.room-code-input { font: 650 18px var(--font-mono); letter-spacing: .12em; }
.room-code-input::placeholder { font: 400 16px var(--font-sans); letter-spacing: 0; }
.field-label, .private-toggle b { font-size: var(--fs-sm); font-weight: 630; }
.select-field { flex: 1; }
.select-field span, .private-toggle small { display: block; }
.select-field span { margin-bottom: 6px; }
.private-toggle { cursor: pointer; }
.private-toggle input { margin: 0; width: 18px; height: 18px; accent-color: var(--brand); }
.entry-fields .action-button { justify-self: start; }
.form-error, .error-panel { color: var(--error); font-size: var(--fs-sm); }
.section-heading { justify-content: space-between; margin-bottom: 14px; }
.section-heading h2 { font-size: clamp(19px, 2vw, 23px); }
.refresh-button { color: var(--ink-3); font-weight: 500; }
.refresh-button:hover, .text-action, .recent-arrow { color: var(--brand); }
.refresh-button .el-icon { font-size: 18px; }
.room-grid, .recent-strip, .gallery-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; }
.room-card, .room-skeleton { padding: 20px; display: grid; gap: 18px; }
.room-card-top { align-items: start; }
.room-avatar, .empty-doodle {
  flex: none; display: grid; place-items: center; width: 46px; height: 46px;
  background: var(--brand-soft); color: var(--brand); border-radius: 50%; font-size: 23px;
}
.room-card:nth-child(3n + 2) .room-avatar { background: var(--gold-soft); color: var(--gold-strong); }
.room-card:nth-child(3n + 3) .room-avatar { background: var(--info-soft); color: var(--info); }
.room-card-label { min-width: 0; }
.room-card h3 { overflow-wrap: anywhere; font-size: 17px; line-height: 1.45; }
.room-badge { font-size: var(--fs-xs); color: var(--brand); }
.room-badge-neutral { color: var(--ink-3); }
.room-badge-neutral::before { content: '·'; margin: 0 7px; }
.room-card-meta { display: grid; grid-template-columns: repeat(2, auto); justify-content: space-between; gap: 6px 10px; font-size: var(--fs-sm); color: var(--ink-2); }
.room-code { font-family: var(--font-mono); color: var(--ink); }
.room-join { background: var(--brand-soft); color: var(--brand); }
.state-panel, .gallery-empty { min-height: 125px; justify-content: center; padding: 20px; }
.empty-panel p { margin-top: 4px; }
.gallery-empty { color: var(--ink-3); font-size: var(--fs-sm); }
.gallery-empty .el-icon { font-size: 24px; }
.recent-room { padding: 14px 18px; text-align: left; }
.recent-room .el-icon { font-size: 21px; color: var(--brand); }
.recent-room:hover { border-color: var(--brand-line); background: var(--brand-soft); }
.recent-room-text { flex: 1; min-width: 0; }
.recent-room-text b, .recent-room-text small, .art-caption span, .art-caption b { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.recent-room-text small { margin-top: 3px; }
.recent-arrow { font-size: 20px; }
.gallery-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.art-image { position: relative; aspect-ratio: 1.55; background: #fffdf7; border: 1px solid var(--line); border-radius: var(--r-md); }
.art-preview { display: block; width: 100%; height: 100%; border-radius: inherit; }
.art-word { position: absolute; top: 10px; left: 10px; padding: 3px 9px; color: var(--gold-strong); background: var(--gold-soft); border-radius: 6px; font-weight: 650; font-size: var(--fs-xs); pointer-events: none; }
.art-caption { justify-content: space-between; gap: 8px; margin-top: 9px; font-size: var(--fs-sm); }
.art-caption b { max-width: 47%; flex: none; }
.room-skeleton { min-height: 214px; background: var(--surface-3); border-radius: var(--r-md); animation: room-pulse 1.2s ease-in-out infinite alternate; }
@keyframes room-pulse { to { opacity: .4; } }
@media (prefers-reduced-motion: reduce) {
  .room-skeleton { animation: none; }
}
@media (max-width: 1000px) {
  .room-grid, .recent-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .gallery-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 740px) {
  .lobby-sketch { right: 2%; width: 39%; }
  .entry-card { grid-template-columns: minmax(0, 1fr); }
  .entry-fields .action-button { width: 100%; }
  .room-grid, .recent-strip, .gallery-grid { gap: 12px; }
  .gallery-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .room-card { padding: 16px; }
}
@media (max-width: 630px) {
  .draw-guess-page { gap: 20px; }
  .lobby-header { padding: 20px 16px 16px; }
  .lobby-header p { max-width: 47%; font-size: var(--fs-xs); margin-bottom: 14px; }
  .lobby-sketch { top: 8px; width: 49%; height: 62%; }
  .lobby-actions { gap: 8px; }
  .entry-toggle { padding-inline: 5px; font-size: 13px; flex: 1; }
  .section-heading { margin-bottom: 9px; }
  .room-grid, .recent-strip { grid-template-columns: minmax(0, 1fr); }
  .room-card { gap: 12px; }
  .art-caption { display: block; }
  .art-caption b { max-width: none; }
  .art-caption span { font-size: var(--fs-cap); }
}
</style>
