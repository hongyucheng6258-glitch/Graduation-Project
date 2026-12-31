import * as T from 'three'

const path = '/models/xmut/cycles/'

async function get(name, signal) {
  const response = await fetch(path + name, { signal, cache: 'no-cache' })
  if (!response.ok) throw new Error('校园光照资源读取失败 ' + name)
  return response
}

// The RGB values are linear illumination, not sRGB paint. Blender's UV origin
// is bottom-left. The orthographic terrain image has north on the first row.
async function texture(name, signal, keep, size, facade, compact) {
  const blob = await (await get(name, signal)).blob()
  const image = await createImageBitmap(blob, {
    colorSpaceConversion: 'none',
    imageOrientation: facade ? 'flipY' : 'none',
    ...(compact ? { resizeWidth: size / 2, resizeHeight: size / 2 } : {}),
  })
  if (signal.aborted || image.width !== (compact ? size / 2 : size) || image.width !== image.height) {
    image.close()
    throw new Error('校园光照图尺寸不匹配')
  }
  const map = new T.Texture(image)
  map.name = 'XMUT Cycles ' + name
  map.flipY = false
  // Filtering multiple atlas levels would bleed light between unrelated rooms.
  map.generateMipmaps = !facade
  map.minFilter = facade ? T.LinearFilter : T.LinearMipmapLinearFilter
  if (!facade) map.anisotropy = 4
  map.needsUpdate = true
  map.addEventListener('dispose', () => image.close())
  return keep(map)
}

export function decodeCoordinates(buffer) {
  const end = 4 + new DataView(buffer).getUint32(0, true)
  const { size, entries } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, end - 4)))
  const values = new Uint16Array(buffer.slice(end))
  let offset = 0
  for (const { start, count, sites } of Object.values(entries)) {
    if (start !== offset || !Number.isInteger(count) || count < 1 || !sites?.length)
      throw new Error('校园模型光照索引错误')
    offset += count
  }
  if (size !== 4096 || offset * 3 !== values.length) throw new Error('校园模型光照数据不完整')
  return { entries, values }
}

async function coordinates(signal) {
  const response = await get('facades-uv.bin', signal)
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'))
  return decodeCoordinates(await new Response(stream).arrayBuffer())
}

export async function loadDaylight(signal, keep, limit, touch) {
  // Fail independently, so missing files on an older deployment never block a walk.
  const full = limit >= 4096 && typeof DecompressionStream !== 'undefined'
  const [terrain, facades, groundSun, facadeSun] = await Promise.all([
    texture('terrain.webp', signal, keep, 3072, false, touch || limit < 3072).catch(() => null),
    full
      ? Promise.all([texture('facades.webp', signal, keep, 4096, true), coordinates(signal)])
          .then(([map, uv]) => ({ map, ...uv }))
          .catch(() => null)
      : null,
    texture('terrain-sun.webp', signal, keep, 1536, false, touch).catch(() => null),
    full ? texture('facades-sun.webp', signal, keep, 2048, true).catch(() => null) : null,
  ])
  return { terrain, facades, groundSun, facadeSun }
}

export function bindCoordinates(part, places, facades) {
  const record = facades?.entries[part.name]
  if (!record || record.count !== part.geometry.attributes.position.count) return false
  const { start, count, sites } = record
  if (sites.length !== places.length || sites.some((row, i) => row.some((v, j) => v !== places[i][j])))
    return false
  const uv = facades.values.subarray(3 * start, 3 * (start + count))
  part.geometry.setAttribute('campusUv', new T.BufferAttribute(uv, 3, true))
  // The instance order changes when distance culling compacts the draw list.
  part.geometry.setAttribute('campusSite', new T.InstancedBufferAttribute(new Float32Array(sites.length), 1))
  return true
}

export function lightingMode(maps, geometry, key, instanced) {
  if (maps?.facades && geometry?.attributes.campusUv) return 'facade'
  if (!maps?.terrain) return ''
  if (key.startsWith('XMUT surface ') && key !== 'XMUT surface ridge') return 'ground'
  return instanced ? 'prop' : ''
}

// 10:00, 12:15, 14:30. Use the same intensity as the live directional
// light. At low altitude the nearest anchor fades out with the sun.
export function solarWeights(target, hour, strength) {
  const t = T.MathUtils.clamp((hour - 12.25) / 2.25, -1, 1)
  return target.set(Math.max(0, -t), 1 - Math.abs(t), Math.max(0, t)).multiplyScalar(strength)
}

export const terrainUv = '(siteXZ + vec2(512.,768.)) / 1280.'

// Inject after the engine has evaluated sky and environment lighting. This
// leaves direct sunlight, moving shadows, night lamps and rain reflections live.
export function applyDaylight(shader, maps, mode, unlit) {
  if (!mode) return
  const facade = mode === 'facade'
  shader.uniforms.campusBounce = { value: facade ? maps.facades.map : maps.terrain }
  const coordinates = facade ? 'bounceUv' : terrainUv
  let light
  if (facade) {
    shader.vertexShader =
      'attribute vec3 campusUv; attribute float campusSite; varying vec2 bounceUv;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nbounceUv=campusUv.xy+vec2(campusSite*campusUv.z,0.);',
      )
    shader.fragmentShader = 'varying vec2 bounceUv; uniform sampler2D campusBounce;\n' + shader.fragmentShader
    light = `
      vec3 skyBounce=texture2D(campusBounce,bounceUv).rgb;
      // Compensate for the hemisphere already integrated by the standard BRDF.
      float openSky=.79+.21*normalize(campusNormal).y;
      vec3 ambientGain=clamp((vec3(.148,.16,.182)+.94*skyBounce)/openSky,.26,1.18);
    `
  } else if (mode === 'ground') {
    shader.fragmentShader = 'uniform sampler2D campusBounce;\n' + shader.fragmentShader
    light = `
      vec3 skyBounce=texture2D(campusBounce,${coordinates}).rgb;
      vec3 ambientGain=vec3(.17,.19,.215)+.89*skyBounce;
      // The covered passage has its own local lamp pools below the road.
      ambientGain=mix(ambientGain,vec3(1.),smoothstep(.15,1.2,-groundY));
    `
  } else {
    // The projected low-frequency bounce follows small props, grass and tree
    // trunks. Fade upwards so a crown cannot cast its own shade on its top.
    shader.vertexShader =
      'varying vec3 nearBounce; uniform sampler2D campusBounce;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec3 samplePoint=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
        vec2 siteXZ=samplePoint.xz;
        vec3 soilBounce=textureLod(campusBounce,${coordinates},1.).rgb;
        nearBounce=mix(vec3(1.),soilBounce,.52*(1.-smoothstep(.3,7.,samplePoint.y)));`,
      )
    shader.fragmentShader = 'varying vec3 nearBounce;\n' + shader.fragmentShader
    light = 'vec3 ambientGain=nearBounce;'
  }
  if (unlit) {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'outgoingLight*=mix(vec3(1.),nearBounce,.53*climateDay.x);\n#include <opaque_fragment>',
    )
    return
  }
  const sun = facade ? maps.facadeSun : mode === 'ground' && maps.groundSun
  if (sun) {
    shader.uniforms.reflectedSun = { value: sun }
    shader.fragmentShader =
      'uniform sampler2D reflectedSun; uniform vec3 solarMix;\n' + shader.fragmentShader
    light += `
      float solarBounce=dot(texture2D(reflectedSun,${coordinates}).rgb,solarMix);
      vec3 bounceTint=mix(vec3(1.12,.98,.81),vec3(1.35,.72,.38),climateDay.y);
      ambientGain+=bounceTint*solarBounce;
    `
  }
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <lights_fragment_end>',
    `#include <lights_fragment_end>
      ${light}
      ambientGain=mix(vec3(1.),ambientGain,.48+.52*climateDay.x);
      reflectedLight.indirectDiffuse*=ambientGain;
      reflectedLight.indirectSpecular*=mix(vec3(1.),ambientGain,.42);
    `,
  )
}
