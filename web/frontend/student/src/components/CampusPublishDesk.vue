<template>
  <section class="publish campus-publish">
    <header class="publish-head">
      <h1 class="campus-heading">{{ title }}</h1>
      <RouterLink class="text-btn" :to="channel.path">
        <CampusIcon name="prev" :size="15" />返回{{ channel.name }}
      </RouterLink>
    </header>
    <div class="desk">
      <div class="editor">
        <slot />
      </div>
      <aside class="side">
        <section v-if="ready" class="preview" aria-label="发布预览">
          <header><CampusIcon :name="channel.icon" />{{ label }}<small>发布预览</small></header>
          <h2>{{ form.title?.trim() || channel.prompt }}</h2>
          <p v-if="form.description">{{ form.description }}</p>
          <dl>
            <template v-if="kind === 'idle'">
              <dt>想换</dt>
              <dd>{{ form.expectItem || '待商量' }}</dd>
            </template>
            <template v-else>
              <dt>时间</dt>
              <dd>{{ (form.happenTime || form.startTime)?.slice(0, 16).replace('T', ' ') || '待定' }}</dd>
              <dt>地点</dt>
              <dd>{{ form.location || '待定' }}</dd>
            </template>
            <template v-if="form.images?.length"><dt>配图</dt><dd>{{ form.images.length }} 张</dd></template>
          </dl>
        </section>
        <slot name="tools" />
      </aside>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import CampusIcon from './wt/CampusIcon.vue'

const props = defineProps({
  title: { type: String, required: true },
  kind: { type: String, required: true },
  form: { type: Object, required: true },
  ready: { type: Boolean, default: true }
})

const channels = {
  activity: { name: '校园活动', path: '/activity', icon: 'calendar', prompt: '给活动起个名字' },
  idle: { name: '闲置互换', path: '/idle', icon: 'swap', prompt: '你打算交换什么？' },
  lostfound: { name: '失物招领', path: '/lostfound', icon: 'search', prompt: '写下物品名称' }
}
const channel = computed(() => channels[props.kind])
const label = computed(() => props.kind === 'lostfound'
  ? (props.form.type === 0 ? '寻物' : '拾到')
  : props.form.category || channel.value.name)
</script>

<style scoped>
.publish { max-width: 1110px; margin-inline: auto; container-type: inline-size; }
.publish-head, .preview header {
  display: flex; align-items: center; justify-content: space-between;
  gap: 9px; flex-wrap: wrap;
}
.publish-head { margin-bottom: 22px; }
.publish-head .text-btn { gap: 3px; font-size: 14px; }
.desk { display: grid; grid-template-columns: minmax(0, 1fr) minmax(300px, 33%); align-items: start; gap: 24px; }
.editor, .side, .preview { min-width: 0; }
.editor { border: 1px solid var(--line); border-radius: 19px; background: var(--surface); padding: clamp(18px, 2.4vw, 32px); }
.side { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; }
.side:empty { display: none; }
.preview {
  background: var(--brand-soft); padding: 20px 23px; border-radius: 18px;
  overflow-wrap: anywhere;
}
.preview header { justify-content: start; font-size: 14px; font-weight: 630; color: var(--brand-strong); }
.preview small { margin-left: auto; font-size: 13px; color: var(--ink-3); font-weight: 450; }
.preview h2 { font-size: 21px; line-height: 1.48; margin: 21px 0 13px; }
.preview p {
  font-size: 14px; color: var(--ink-2); white-space: pre-wrap;
  display: -webkit-box; -webkit-line-clamp: 5; -webkit-box-orient: vertical; overflow: hidden;
}
.preview dl {
  display: grid; grid-template-columns: max-content 1fr; gap: 5px 14px;
  margin: 18px 0 0; padding-top: 14px;
  border-top: 1.5px dashed var(--brand-line); font-size: 14px; color: var(--ink-3);
}
.preview dd { margin: 0; color: var(--ink); }
.editor :deep(.el-alert) { padding: 11px 14px; border-radius: 12px; }
.editor :deep(.el-form) { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 18px; }
.editor :deep(.el-form > :not(.half)) { grid-column: 1 / -1; }
.editor :deep(.el-form-item) { min-width: 0; }
.editor :deep(.el-form-item .el-form-item__label) {
  display: block; width: 100%; min-height: 0; height: auto; line-height: 1.5;
  margin-bottom: 7px; padding: 0; color: var(--ink); font-size: 14px; text-align: left;
}
.editor :deep(.el-date-editor.el-input) { width: 100%; }
.editor :deep(.el-input__wrapper), .editor :deep(.el-select__wrapper), .editor :deep(.el-textarea__inner) {
  min-height: 44px; border-radius: 11px; background: var(--surface-2);
}
.editor :deep(.el-input__wrapper:not(.is-focus)), .editor :deep(.el-select__wrapper:not(.is-focused)),
.editor :deep(.el-textarea__inner:not(:focus)) { box-shadow: none; }
.editor :deep(.el-input__count-inner) { background: transparent; }
.editor :deep(.el-textarea__inner) { padding: 10px 14px; }
.editor :deep(.el-form-item__content) { row-gap: 6px; }
.editor :deep(.upload-img) { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; }
.editor :deep(.preview-list) { margin-top: 0; }
.editor :deep(.preview-item), .editor :deep(.preview-img) { width: 72px; height: 72px; border-radius: 12px; }
.editor :deep(.el-upload .el-button) { border: 1px dashed var(--brand); min-height: 54px; color: var(--brand); background: var(--brand-soft); }
.editor :deep(.publish-actions .el-form-item__content) { justify-content: end; }
.editor :deep(.publish-actions .el-button) { border-radius: var(--r-pill); height: 44px; padding-inline: 22px; }
.side :deep(.ai-assist) { margin: 0; padding: 18px; background: var(--surface); border: 1px solid var(--line); border-radius: 18px; min-width: 0; }
.side :deep(.ai-assist-head), .side :deep(.ai-extra) { flex-wrap: wrap; }
.side :deep(.ai-extra .el-input) { min-width: 130px; }
.side :deep(.ai-result) { background: var(--surface-2); }
.side :deep(.ai-extra .el-button), .side :deep(.ai-actions .el-button) { min-height: var(--ui-touch); }
@container (max-width: 850px) {
  .desk { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .publish-head { margin-bottom: 14px; }
  .preview { display: none; }
}
@container (max-width: 540px) {
  .editor { padding: 16px 14px; }
  .editor :deep(.el-form) { grid-template-columns: minmax(0, 1fr); }
  .editor :deep(.publish-actions .el-button) { flex: 1 0 auto; margin: 0; padding-inline: 13px; }
  .editor :deep(.publish-actions .el-form-item__content) { gap: 8px; }
}
</style>

