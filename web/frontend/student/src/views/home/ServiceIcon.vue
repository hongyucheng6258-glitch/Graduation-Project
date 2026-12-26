<script setup>
import { useId } from 'vue'
defineProps({ name: { type: String, required: true } })
const id = useId()
</script>

<template>
  <svg class="service-art" viewBox="0 0 56 56" aria-hidden="true" :data-name="name" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <defs>
      <linearGradient :id="id" x1="0" y1="0" x2=".8" y2="1">
        <stop stop-color="var(--tint)" />
        <stop offset="1" stop-color="var(--tone)" />
      </linearGradient>
    </defs>
    <g :fill="`url(#${id})`">
      <g v-if="name === 'calendar'" transform="rotate(-7 28 28)">
        <rect x="8" y="10" width="40" height="38" rx="10" />
        <rect x="11" y="20" width="34" height="25" rx="7" fill="white" fill-opacity=".9" />
        <path d="M19 7v8M36 7v8" stroke="var(--tone)" stroke-width="4" />
        <path d="m20 32 5 5 11-11" fill="none" stroke="var(--tone)" stroke-width="4" />
      </g>
      <g v-else-if="name === 'bag'" transform="rotate(7 28 28)">
        <path d="M18 21v-5a10 10 0 0 1 20 0v5" fill="none" stroke="var(--tone)" stroke-width="4" />
        <path d="M9 20q.4-5 6-5h26q5.6 0 6 5l2 21q0 7-8 7H15q-8 0-8-7z"/>
        <path d="M19 27c0 11 18 11 18 0" stroke="white" stroke-width="3.5" fill="none" />
      </g>
      <g v-else-if="name === 'lost'">
        <path d="m36 35 11 12" stroke="var(--tone)" stroke-width="8"/>
        <circle cx="24" cy="24" r="18" />
        <circle cx="24" cy="24" r="13" fill="#fff" fill-opacity=".87" />
        <path d="M19 21a5 5 0 1 1 8 4q-3 1-3 3m0 4v.3" stroke="var(--tone)" stroke-width="3.5" fill="none" />
      </g>
      <g v-else-if="name === 'people'">
        <g fill="var(--tint)"><circle cx="37" cy="18" r="9"/><path d="M26 44V32c12-9 26-1 26 9q0 3-4 3Z"/></g>
        <circle cx="20" cy="19" r="11" stroke="var(--surface)" stroke-width="2" />
        <path d="M4 44c0-18 33-18 33 0q0 4-5 4H9q-5 0-5-4Z" stroke="var(--surface)" stroke-width="2" />
      </g>
      <g v-else-if="name === 'chat'">
        <path d="M20 35q0 14 18 11l9 4-1-8c10-11 1-23-12-22Z" fill="var(--tint)" />
        <path d="M10 35C0 24 6 8 24 8c20 0 24 23 8 30-4 2-9 2-14 1l-10 5Z" stroke="var(--surface)" stroke-width="2" />
        <path d="M15 24h.1m7.5 0h.1m7.5 0h.1" stroke="white" stroke-width="4" />
      </g>
      <g v-else>
        <path d="M23 9Q26 9 27 16Q29 25 40 27Q47 30 40 33Q29 35 27 45Q24 54 21 45Q18 35 8 33Q1 30 8 27Q18 25 21 15Q22 9 23 9Z"/>
        <path d="M42 3q2 8 10 10-8 2-10 10-2-8-10-10 8-2 10-10" fill="var(--tint)" />
        <path d="M44 37q1 5 7 7-6 1-7 7-2-6-7-7 5-2 7-7" />
      </g>
    </g>
  </svg>
</template>

<style scoped>
.service-art {
  --tone: #3267f1;
  --tint: #8abfff;
  width: 46px;
  height: 46px;
  filter: drop-shadow(0 4px 4px color-mix(in srgb, var(--tone) 20%, transparent));
}
[data-name="bag"] { --tone: #04ad89; --tint: #73dfbf; }
[data-name="lost"] { --tone: #ef861f; --tint: #ffd776; }
[data-name="people"] { --tone: #7051ec; --tint: #b5a3ff; }
[data-name="chat"] { --tone: #ee5873; --tint: #ffa58d; }
[data-name="spark"] { --tone: #4054ef; --tint: #5ed6ff; }
</style>
