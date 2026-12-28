<script>
const paths = {
  map: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
  tour: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16.7 7.3l-3 6.4-6.4 3 3-6.4z',
  fly: 'M9 9L5 5M15 9l4-4M9 15l-4 4M15 15l4 4M8 4.7A3.4 3.4 0 1 0 4.7 8M16 4.7A3.4 3.4 0 1 1 19.3 8M4.7 16A3.4 3.4 0 1 0 8 19.3M19.3 16A3.4 3.4 0 1 1 16 19.3M9 9h6v6H9Z',
  photo:
    'M3 6.5h4L9 4h6l2 2.5h4a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7.5a1 1 0 0 1 1-1M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
  moon: 'M20.6 14A9 9 0 0 1 10 3.4 9.1 9.1 0 1 0 20.6 14z',
  cloudy:
    'M11 10a4.5 4.5 0 1 1 6.7 3M15 2V1M22 8h1M20 3l1-1M4 19a3.5 3.5 0 0 1 0-7 5.5 5.5 0 0 1 10.6 1h1.2a3 3 0 0 1 0 6z',
  overcast: 'M6 18a4 4 0 0 1-.5-8 6 6 0 0 1 11.7.8A3.6 3.6 0 1 1 18 18z',
  rain: 'M4 15a3.8 3.8 0 0 1 1-7 6 6 0 0 1 11.8.6 3.7 3.7 0 0 1 2.6 6.7M9 14l-2 5M14 14l-3 8M18 17l-1.5 4',
  fog: 'M5 11a3.2 3.2 0 0 1 1-5 6 6 0 0 1 11 1 3 3 0 0 1 2 4M3 15h14M7 19h14M19 15h2M3 19h1',
  after: 'M2 18a10 10 0 0 1 20 0M6 18a6 6 0 1 1 12 0M10 18a2 2 0 1 1 4 0',
  noise: 'M2 9h4l6-5v16l-6-5H2zM16 9q3 3 0 6M19 6q6 6 0 12',
  silent: 'M2 9h4l6-5v16l-6-5H2zM16 9l6 6M16 15l6-6',
  close: 'M6 6l12 12M6 18L18 6',
  back: 'M20 12H4m7-7-7 7 7 7',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  play: 'M7 4l13 8-13 8z',
  pause: 'M8 5v14M16 5v14',
  locate: 'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M12 2v4m0 12v4M2 12h4m12 0h4M11 12h2',
  pin: 'M20 10q0 5-8 12-8-7-8-12a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  go: 'M3 10l18-7-7 18-3-8z',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  up: 'M12 21V3M5 10l7-7 7 7',
  down: 'M12 3v18m-7-7 7 7 7-7',
  mark: 'M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4z',
  orbit: 'M5 5l-.3 5.6L10 10M5 10a8 8 0 1 1 1 7M12 11a1 1 0 1 1 0 2 1 1 0 0 1 0-2',
  hide: 'M3 3l18 18M9 5q8-2 13 7l-2.5 3M5 7L2 12q5 9 14 6M10 10a3 3 0 0 0 4 4',
  expand: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  walk: 'M14 4a1.4 1.4 0 1 1-2.8 0A1.4 1.4 0 1 1 14 4M6 12l1-3 5-2 4 5h3m-7-5-2 8 4 2 2 5M9 18l-4 4',
}
export default {
  props: { name: String },
  setup() {
    return { paths }
  },
}
</script>
<template>
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="wi"
  >
    <path :d="paths[name]" />
  </svg>
</template>
<style scoped>
.wi {
  width: 1.35em;
  height: 1.35em;
  display: inline-block;
  vertical-align: middle;
  flex: none;
}
</style>
