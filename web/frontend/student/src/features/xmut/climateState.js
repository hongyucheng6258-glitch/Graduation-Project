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
    uniforms: {
      towardSun: { value: sun },
      climateTint: { value: new T.Color(1, 1, 1) },
      climateHorizon: { value: new T.Color(0.57, 0.704, 0.798) },
      // day, golden hour, full night, lamps
      climateDay: { value: new T.Vector4(1, 0, 0, 0) },
      // clouds, rain, wetness, fog
      climateWeather: { value: new T.Vector4(0, 0, 0, 0) },
      // seconds, wind strength, integrated cloud drift, motion scale
      climateWind: { value: new T.Vector4(0, 0.35, 0, 1) },
      climateRainbow: { value: 0 },
      streetField: { value: null },
    },
  }
  states.set(scene, state)
  return state
}

export const skyInputs = `
  uniform vec3 towardSun;
  uniform vec3 climateTint;
  uniform vec3 climateHorizon;
  uniform vec4 climateDay;
  uniform vec4 climateWeather;
  uniform vec4 climateWind;
  uniform float climateRainbow;
`

// Reuse the world-space contact UVs on flat roads, sloped walks and bridges.
// The pavement retains its original rough diffuse component even in the rain.
function pavement(shader, lawn) {
  shader.fragmentShader =
    'uniform sampler2D streetField;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      if (climateDay.w>.001) {
        float spill=texture2D(streetField,(siteXZ+vec2(384.,710.))/vec2(819.2,1228.8)).r;
        outgoingLight+=climateDay.w*spill*(diffuseColor.rgb+.095)*vec3(1.19,.793,.389);
      }
      ${
        lawn
          ? ''
          : `
      if (climateWeather.z>.001) {
        vec3 wPos=(vec4(-vViewPosition,0.)*viewMatrix).xyz;
        vec3 direction=normalize(wPos);
        float plane=1.-smoothstep(.2,.95,abs((vec4(normal,0.)*viewMatrix).y-1.));
        float outdoors=smoothstep(-.5,.0,wPos.y+cameraPosition.y);
        float film=climateWeather.z*plane*outdoors;
        float graze=pow(clamp(1.+direction.y,0.,1.),4.);
        float damp=texture2D(roadNoise,siteXZ*.127).g;
        float smoothness=smoothstep(.043,.164,damp);
        vec3 bounce=climateHorizon*(.56+.44*contact.r);
        vec3 reflected=direction*vec3(1.,-1.,1.);
        float sheen=pow(max(0.,dot(reflected,towardSun)),53.)*climateDay.x*(1.-climateWeather.x);
        outgoingLight*=1.-film*.28;
        outgoingLight+=film*(bounce*(.033+.32*graze)+vec3(1.,.79,.46)*.67*sheen)*(.21+.79*smoothness);
      }
      `
      }
      #include <opaque_fragment>`,
    )
}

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
    pavement(shader, key === 'XMUT surface lawn')
  }
}
