<template>
  <div aria-hidden="true" class="campus-sky"></div>
</template>

<style scoped>
.campus-sky {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: #cde6ff url('./campus-day.webp') var(--sky-position, center) / cover no-repeat;
}
:global(html[data-theme="dark"] .campus-sky), .campus-sky.evening {
  background-color: #122148;
  background-image: url('./campus-night.webp');
}
</style>
