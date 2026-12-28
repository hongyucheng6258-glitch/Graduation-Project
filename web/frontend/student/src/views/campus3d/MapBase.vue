<script>
import {
  survey,
  roads,
  randomSequence,
  overpass,
  residenceBounds,
  residencePaths,
} from '../../features/xmut/grounds.mjs'
import { tunnel, viaducts, westLanding } from '../../features/xmut/tunnel.mjs'
import residence from '../../features/xmut/residence.json'
import phaseSix from '../../features/xmut/phaseSix.json'
const trace = (ring) =>
  'M' + ring.map(([x, z]) => Math.round(x * 10) / 10 + ',' + Math.round(z * 10) / 10).join('L')
const polygon = (ring) => trace(ring) + 'Z'
function rectangle({ x, z, w, d, a = 0 }) {
  const c = Math.cos(a),
    s = Math.sin(a)
  return polygon(
    [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [-w / 2, d / 2],
    ].map(([u, v]) => [x + c * u + s * v, z + c * v - s * u]),
  )
}
const blocks =
  survey.sites.map((s) => polygon(s.outline) + (s.holes || []).map(polygon).join('')).join('') +
  polygon(survey.gate) +
  residence.map(([, x, z, a]) => rectangle({ x, z, a, w: 62, d: 16 })).join('') +
  rectangle(phaseSix) +
  rectangle({ x: 312, z: -259, a: 0.76, w: 25, d: 23 })
const roadsByWidth = Object.entries(
  roads.reduce((o, r) => {
    ;(o[Math.ceil(r.width)] ??= []).push(r)
    return o
  }, {}),
).map(([width, rows]) => ({ width: +width, d: rows.map((r) => trace(r.path)).join('') }))
const trees = []
const rand = randomSequence(51)
for (const road of roads) {
  if (road.width < 5) continue
  for (let t = 10; t < road.length; t += 14)
    for (const side of [-1, 1]) {
      const [x, z] = road.sample(t, side * (road.width / 2 + 3.5)),
        r = 1.8 + rand() * 2.1
      trees.push(
        'M' + x.toFixed(0) + ' ' + z.toFixed(0) + 'm-' + r.toFixed(1) + ' 0a4 4 0 1 0 7 0a4 4 0 1 0-7 0',
      )
    }
}
export default {
  setup: () => ({
    boundary: polygon(survey.bounds),
    residenceBoundary: polygon(residenceBounds),
    approach: trace(residencePaths[0].path),
    viaducts: viaducts.map(({ ends }) => trace(ends)).join(''),
    overpass: trace([overpass.at(0), overpass.at(overpass.length)]),
    paved:
      survey.paved.map(polygon).join('') +
      rectangle(westLanding) +
      rectangle({ x: -105, z: -621, w: 86, d: 100 }),
    lake: polygon(survey.lake) + polygon(survey.pool),
    blocks,
    roadsByWidth,
    trees: trees.join(''),
    fields: survey.fields.map((r) => polygon(r.outline)).join(''),
    bridges: survey.bridges.map(trace).join(''),
    tunnel: trace([tunnel.at(0), tunnel.at(tunnel.length)]),
  }),
}
</script>
<template>
  <g v-once stroke-linejoin="round" stroke-linecap="round">
    <rect x="-2250" y="-2000" width="4500" height="4000" fill="#f1f0e8" />
    <path :d="residenceBoundary" fill="#dbe8d3" stroke="#b5d0b7" stroke-width="2" />
    <path :d="boundary" fill="#dbe9d2" stroke="#b5d0b7" stroke-width="2" />
    <path
      d="M-236-100Q-124-334-61-257Q97-245 106-119L-69-78Z M296-293L412-143L386-12L282 80Z M-373 170L-294 312L-327 100L-278-89Z"
      fill="#c0dcb8"
    />
    <path :d="paved" fill="#eae4d6" />
    <path :d="fields" stroke="#f5f1dd" stroke-width="3" fill="#93c5ad" />
    <path :d="lake" fill="#88cbd5" stroke="#68b9c9" stroke-width="1.7" />
    <g fill="none">
      <path :d="viaducts" stroke="#b7c0b2" stroke-width="12.8" stroke-linecap="butt" />
      <path :d="viaducts" stroke="#e7e7df" stroke-width="10.5" stroke-linecap="butt" />
      <path v-for="r in roadsByWidth" :key="r.width" :d="r.d" stroke="#ccd2bd" :stroke-width="r.width + 2" />
      <path v-for="r in roadsByWidth" :key="r.width" :d="r.d" stroke="#fffdf7" :stroke-width="r.width" />
      <path d="M0 484V392" stroke="#fffdf7" stroke-width="11" />
      <path :d="overpass" stroke="#fffdf7" stroke-width="6" />
      <path :d="approach" stroke="#94af9d" stroke-width="1.5" stroke-dasharray="3 4" />
      <path :d="tunnel" stroke="#809384" stroke-width="6" stroke-dasharray="8 6" />
      <path :d="bridges" stroke="#fff7ea" stroke-width="6" />
      <circle r="38" fill="#f0e8d4" stroke="#fffaf1" stroke-width="6" /><circle
        r="26"
        stroke="#b0cea0"
        stroke-width="6"
      />
      <path d="M-4 421V152 M5 421V152" stroke="#fffdf7" stroke-width="6" />
    </g>
    <path :d="trees" fill="#9fc39a" opacity=".72" />
    <g fill-rule="evenodd">
      <path :d="blocks" transform="translate(2 3)" fill="#99b0a2" />
      <path :d="blocks" fill="#f8f3e9" stroke="#b6bcb0" stroke-width="1.65" />
    </g>
  </g>
</template>
