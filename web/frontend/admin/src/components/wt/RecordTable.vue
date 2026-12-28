<script setup>
// Keep the original cell slots and their actions on narrow screens. Element Plus
// supplies the same column labels used for the desktop table header.
const cellLabel = ({ column }) => ({ '--column-label': JSON.stringify(column.label || '') })
</script>
<template>
  <el-table class="record-table" :cell-style="cellLabel">
    <slot />
  </el-table>
</template>
<style scoped>
@media(max-width:940px) {
  .record-table :deep(.el-table__header-wrapper) { height:0; overflow:hidden; }
  .record-table :deep(.el-scrollbar__view), .record-table :deep(.el-table__body),
  .record-table :deep(tbody), .record-table :deep(.el-table__row) { display:block; width:100% !important; min-width:0 !important; }
  .record-table :deep(colgroup) { display:none; }
  .record-table :deep(.el-table__row) { padding:12px 16px; border-top:1px solid var(--line); }
  .record-table :deep(td.el-table__cell) {
    display:flex; gap:12px; justify-content:space-between; align-items:center; padding:5px 0; border:0;
    font-size:13px; text-align:right; position:static; background:transparent;
  }
  .record-table :deep(td.el-table-fixed-column--right) { position:static !important; box-shadow:none !important; }
  .record-table :deep(td.el-table-fixed-column--right::before) { display:none; }
  .record-table :deep(td::after) { order:-1; content:var(--column-label); flex:none; color:var(--ink-3); }
  .record-table :deep(td .cell) { white-space:normal; min-width:0; max-width:100%; width:auto !important; padding:0; overflow-wrap:anywhere; }
  .record-table :deep(td .cell .el-button) { min-height:34px; }
  .record-table :deep(.el-table__empty-block) { width:100% !important; }
}
@media(min-width:700px) and (max-width:940px) {
  .record-table :deep(tbody) { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); }
  .record-table :deep(.el-table__row:nth-child(even)) { border-left:1px solid var(--line); }
  .record-table :deep(.el-table__row:only-child) { grid-column:1/-1; }
}
</style>
