<script setup>
import CampusSky from '../../../../shared/CampusSky.vue'

defineProps({
  hello: { type: String, required: true },
  description: { type: String, required: true },
  photoTo: { type: String, required: true },
  photoNote: { type: String, required: true },
  primary: { type: Object, required: true },
  secondary: { type: Object, required: true }
})
</script>

<template>
  <section class="campus-hero">
    <CampusSky />
    <div class="hero-copy">
      <p class="hello-line">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="#ffbd39" stroke="#e89a1e" stroke-width="1.8" stroke-linecap="round">
          <circle cx="12" cy="12" r="5" /><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M20 4l-1.5 1.5m-13 13L4 20" />
        </svg>
        <span>{{ hello }}</span>
      </p>
      <h1><slot /></h1>
      <p class="hero-description">{{ description }}</p>
      <div class="hero-actions">
        <RouterLink class="btn primary" :to="primary.to">
          {{ primary.label }}
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>
        </RouterLink>
        <RouterLink class="btn assistant" :to="secondary.to">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4c.9 6 2.8 8 9 9-6.2 1-8.1 3-9 9-1-6-3-8-9-9 6-1 8-3 9-9ZM19 2v6m-3-3h6"/></svg>
          {{ secondary.label }}
        </RouterLink>
      </div>
    </div>
    <RouterLink class="hero-3d" :to="photoTo">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 3 7v10l9 5 9-5V7L12 2Zm0 20V12L3 7m9 5 9-5" /></svg>
      {{ photoNote }}
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18 18 6M7 6h11v11" /></svg>
    </RouterLink>
  </section>
</template>

<style scoped>
.campus-hero {
  --haze: 236 246 255;
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  min-height: clamp(326px, 29vw, 368px);
  border-radius: var(--r-xl);
  overflow: hidden;
  background: var(--surface-2);
  box-shadow: var(--shadow-sm);
}
:global(html[data-theme="dark"] .campus-hero) { --haze: 7 20 57; }
.campus-hero::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  background: linear-gradient(90deg, rgb(var(--haze) / .95), rgb(var(--haze) / .79) 25%, transparent 58%);
}
.campus-sky { z-index: -2; --sky-position: 53% 32%; }
.hero-copy { padding: 32px clamp(26px, 4.2vw, 60px); max-width: 58%; }
.hello-line {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 14px;
  font-weight: 600;
  color: var(--ink-2);
  margin-bottom: 14px;
}
.hello-line span { white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
.hello-line svg { flex: none; width: 19px; height: 19px; }
h1 { font-size: clamp(38px, 3.6vw, 52px); line-height: 1.18; font-weight: 750; letter-spacing: .005em; }
h1 :slotted(em) { position: relative; color: var(--brand); font-style: normal; white-space: nowrap; }
h1 :slotted(em)::after {
  content: "";
  position: absolute;
  inset: auto 1% -.09em;
  height: .16em;
  background: #ffbd40;
  border-radius: 80% 50% 50% 70%;
  transform: rotate(-2deg);
  clip-path: polygon(0 57%, 16% 21%, 55% 2%, 91% 17%, 100% 78%, 78% 59%, 40% 79%, 12% 100%);
}
.hero-description { margin: 17px 0 24px; color: var(--ink-2); font-size: 16px; }
.hero-actions { display: flex; align-items: center; gap: 12px; }
.btn, .hero-3d {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: var(--ui-touch);
  padding: 0 20px;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 600;
  transition: transform .2s, background-color .2s;
}
.btn svg, .hero-3d svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.9; }
.primary { box-shadow: 0 6px 15px -5px #245bd677; }
.assistant { color: var(--ink); background: color-mix(in srgb, var(--surface) 90%, transparent); border-color: transparent; }
.assistant svg { color: var(--brand); }
.hero-3d {
  position: absolute;
  right: 22px;
  bottom: 20px;
  min-height: 40px;
  padding: 0 14px;
  border-radius: var(--r-pill);
  background: rgba(12,32,61,.66);
  backdrop-filter: blur(14px);
  border: 1px solid #fff6;
  color: white;
  font-size: 13px;
}
.hero-3d svg:last-child { width: 15px; }
.hero-3d:hover { background: rgba(12,32,61,.85); }
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .btn:hover, .hero-3d:hover { transform: translateY(-2px); }
}
@media (max-width: 900px) {
  .hero-copy { padding-inline: 28px; max-width: 65%; }
  .hero-description { font-size: 14px; }
  .campus-hero::before { background: linear-gradient(90deg, rgb(var(--haze) / .98), rgb(var(--haze) / .85) 33%, transparent 72%); }
}
@media (max-width: 680px) {
  .campus-hero { min-height: 325px; border-radius: 18px; align-items: flex-start; }
  .campus-sky { --sky-position: 60% center; }
  .campus-hero::before { background: linear-gradient(110deg, rgb(var(--haze) / .99) 2%, rgb(var(--haze) / .87) 33%, transparent 71%); }
  .hero-copy { padding: 24px 20px; max-width: 85%; }
  .hello-line { font-size: 13px; margin-bottom: 12px; }
  h1 { font-size: clamp(27px, 7.6vw, 35px); }
  .hero-description { display: none; }
  .hero-actions { margin-top: 23px; gap: 8px; }
  .btn { padding: 0 12px; font-size: 13px; gap: 5px; }
  .btn svg { width: 16px; height: 16px; }
  .hero-3d { right: 12px; bottom: 12px; min-height: 40px; font-size: 12px; }
}
@media (max-width: 360px) {
  .hero-copy { padding-inline: 15px; max-width: 100%; }
  .btn { padding-inline: 10px; }
}
</style>
