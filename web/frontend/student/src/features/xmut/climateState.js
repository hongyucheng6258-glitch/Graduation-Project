import { pavement } from './precipitation.js'
import * as T from 'three'

// One set of uniforms per walk. Material callbacks are also run when rendering
// to an offscreen target, or after another batch of buildings has streamed in.
const states = new WeakMap()

export function atmosphere(scene) {
  let state = states.get(scene)
  if (state) return state
  const sun = new T.Vector3(-78, 71, 48).normalize()
  state = {
    revision: 0,
    walkerVisible: false,
    uniforms: {
      cinema: { value: 0 },
      towardSun: { value: sun },
      solarMix: { value: new T.Vector3(0, 0, 1) },
      climateTint: { value: new T.Color(1, 1, 1) },
      climateHorizon: { value: new T.Color(0.57, 0.704, 0.798) },
      // day, golden hour, full night, lamps
      climateDay: { value: new T.Vector4(1, 0, 0, 0) },
      // clouds, rain, wetness, fog
      climateWeather: { value: new T.Vector4(0, 0, 0, 0) },
      // falling snow, settled snow, pooled water, downpour intensity
      climateSurface: { value: new T.Vector4(0, 0, 0, 0) },
      // seconds, wind strength, integrated cloud drift, motion scale
      climateWind: { value: new T.Vector4(0, 0.35, 0, 1) },
      climateRainbow: { value: 0 },
      // Moving umbrella centre and radius in world space, separate from the static roof atlas.
      walkerCanopy: { value: new T.Vector4(0, 0, 0, 0) },
      streetField: { value: null },
      shelterMap: { value: null },
      soleMap: { value: null },
      soleWindow: { value: new T.Vector4(0, 0, 0, 0) },
      stepWaves: { value: Array.from({ length: 3 }, () => new T.Vector3(0, 0, 1)) },
      pavementMirror: { value: null },
      mirrorMatrix: { value: new T.Matrix4() },
      mirrorWeight: { value: 0 },
    },
  }
  states.set(scene, state)
  return state
}

export const skyInputs = `
  uniform float cinema;
  uniform vec3 towardSun;
  uniform vec3 climateTint;
  uniform vec3 climateHorizon;
  uniform vec4 climateDay;
  uniform vec4 climateWeather;
  uniform vec4 climateSurface;
  uniform vec4 climateWind;
  uniform float climateRainbow;
`

// Three preserves uniform objects by reference. No recompilation is needed
// when switching seasons of light or weather, including mid-frame reflections.
export function applyAtmosphere(shader, state, key, unlit) {
  Object.assign(shader.uniforms, state.uniforms)
  shader.vertexShader = skyInputs + shader.vertexShader
  shader.fragmentShader = skyInputs + shader.fragmentShader
  if (unlit) {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'outgoingLight*=climateTint;\n#include <opaque_fragment>',
    )
  } else if (key.startsWith('XMUT surface ') && key !== 'XMUT surface ridge') {
    pavement(shader, key.slice('XMUT surface '.length))
  }
}
