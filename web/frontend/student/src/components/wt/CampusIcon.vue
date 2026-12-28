<script setup>
defineProps({ name: { type: String, required: true }, size: { type: Number, default: 18 }, filled: Boolean })
const paths = {
  calendar: 'M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3M8 2v6M16 2v6M3 11h18M8 15h.4m3.6 0h.4M8 18h.4',
  pin: 'M19.5 10C19.5 15 12 22 12 22S4.5 15 4.5 10a7.5 7.5 0 1 1 15 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  next: 'm9 6 6 6-6 6', prev: 'm15 6-6 6 6 6', arrow: 'M3 12h17m-6.5-6.5L20 12l-6.5 6.5',
  filter: 'M3 7h4m5 0h9M3 17h9m5 0h4M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  music: 'M9 18V6l12-3v13M9 18a3.4 2.8 0 1 1-6.8 0 3.4 2.8 0 1 1 6.8 0ZM21 16a3.4 2.8 0 1 1-6.8 0 3.4 2.8 0 1 1 6.8 0Z',
  heart: 'M20.8 5.9c-2.2-2.5-6.1-2.1-8.8.9-2.7-3-6.6-3.4-8.8-.9-3.4 4 .2 9.6 8.8 15 8.6-5.4 12.2-11 8.8-15Z',
  bookmark: 'M7 3h10q2 0 2 2v16l-7-4-7 4V5q0-2 2-2Z',
  swap: 'M3 8h17l-5-5m6 13H4l5 5',
  book: 'M4 19V5a3 3 0 0 1 3-3h13v16H7a2 2 0 1 0 0 4h13M9 7h6m-6 4h4',
  edit: 'm4 15-1 6 6-1L21 8l-5-5ZM13 6l5 5',
  chat: 'M21 11.5c0 5-4 8.5-9 8.5-2 0-3-.4-4.3-1L3 21l1-5c-1-1.6-1-3-1-4.5a9 8.5 0 0 1 18 0ZM8 12h.2m3.8 0h.2m3.8 0h.2',
  compass: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM16 8l-2.5 5.5L8 16l2.5-5.5Z',
  search: 'M21 21l-5.1-5.1M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
  plus: 'M4 12h16M12 4v16',
}
</script>

<template>
  <svg :width="size" :height="size" viewBox="0 0 24 24" :fill="filled ? 'currentColor' : 'none'"
    stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="paths[name]" />
  </svg>
</template>
