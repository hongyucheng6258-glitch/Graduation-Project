import * as T from 'three'

// The interval is a minimum delay between moving frames. RequestAnimationFrame
// still synchronises the display. DPR and pixel budgets apply independently.
export const QUALITY = Object.freeze({
  low: { pixels: 640000, dpr: 1, shadow: 0, detail: false, detailDistance: 0, normals: false, interval: 30 },
  balanced: {
    pixels: 1536000,
    dpr: 1.4,
    shadow: 2048,
    detail: true,
    detailDistance: 46,
    normals: true,
    interval: 15,
  },
  high: {
    pixels: 2592000,
    dpr: 1.85,
    shadow: 3072,
    detail: true,
    detailDistance: 71,
    normals: true,
    interval: 10,
  },
  ultra: {
    pixels: 4608000,
    dpr: 2.5,
    shadow: 4096,
    detail: true,
    detailDistance: 98,
    normals: true,
    interval: 7,
  },
})
export const qualityFor = (key) => (Object.hasOwn(QUALITY, key) ? QUALITY[key] : QUALITY.balanced)
export const SUN_POSITION = new T.Vector3(-56, 44, -24)

// Colours are encoded in sRGB and converted to linear light at the material boundary.
const LIGHTING = {
  dawn: {
    position: new T.Vector3(46, 24, -39),
    key: 0xffdaaa,
    power: 3.45,
    sky: 0xd0dffd,
    bounce: 0xd9a988,
    fill: 0.64,
    altitude: 0x789ecd,
    horizon: 0xffdfbe,
    cloud: 0xfff3d9,
    fog: 0xf2e0cb,
    haze: 0.009,
    environment: 0.82,
    lamps: 0.05,
    night: 0,
    dusk: 0.19,
  },
  day: {
    position: SUN_POSITION,
    key: 0xffdfb6,
    power: 4.18,
    sky: 0xe1eaff,
    bounce: 0xd9b094,
    fill: 0.68,
    altitude: 0x638fdf,
    horizon: 0xd6e5f4,
    cloud: 0xfff9f0,
    fog: 0xc7d6e2,
    haze: 0.00685,
    environment: 0.86,
    lamps: 0,
    night: 0,
    dusk: 0,
  },
  dusk: {
    position: new T.Vector3(-55, 22, -27),
    key: 0xffac6b,
    power: 2.94,
    sky: 0xc3d0ff,
    bounce: 0xef9c74,
    fill: 0.61,
    altitude: 0x40518c,
    horizon: 0xffac7e,
    cloud: 0xffbc97,
    fog: 0xe5ad92,
    haze: 0.007,
    environment: 0.5,
    lamps: 0.62,
    night: 0,
    dusk: 1,
  },
  night: {
    position: new T.Vector3(20, 38, -54),
    key: 0xb7d9ff,
    power: 0.71,
    sky: 0x9fb1d9,
    bounce: 0xcba182,
    fill: 0.5,
    altitude: 0x091633,
    horizon: 0x405783,
    cloud: 0x586893,
    fog: 0x37486f,
    haze: 0.009,
    environment: 0.157,
    lamps: 1,
    night: 1,
    dusk: 0,
  },
}
export const lightPalette = (key) => (Object.hasOwn(LIGHTING, key) ? LIGHTING[key] : LIGHTING.day)

export function createSkyMaterial() {
  const day = LIGHTING.day
  return new T.ShaderMaterial({
    name: 'campus-sky',
    side: T.BackSide,
    depthWrite: false,
    toneMapped: true,
    uniforms: {
      time: { value: 0 },
      sun: { value: day.position.clone().normalize() },
      altitude: { value: new T.Color(day.altitude) },
      horizon: { value: new T.Color(day.horizon) },
      cloudTint: { value: new T.Color(day.cloud) },
      key: { value: new T.Color(day.key) },
      night: { value: 0 },
      dusk: { value: 0 },
    },
    vertexShader:
      'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      varying vec3 v;
      uniform vec3 sun,altitude,horizon,cloudTint,key;
      uniform float time,night,dusk;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(v);
        float y=max(0.,d.y), angle=clamp(dot(d,sun),0.,1.);
        vec3 col=mix(horizon,altitude,smoothstep(.0,.72,y));
        if(night>.5){
          vec2 site=d.xz/(.14+y)*154.;
          float star=smoothstep(.984,.999,h(floor(site)));
          star*=1.-smoothstep(.0,.22,length(fract(site)-.5));
          col+=vec3(.79,.9,1.)*star*smoothstep(.06,.46,y);
        }
        vec2 p=d.xz/(.24+y)*3.+time*vec2(.006,.001);
        float cloud=n(p)*.53+n(p*2.03+3.)*.28+n(p*4.13-7.)*.13+n(p*8.17)*.06;
        float vapor=smoothstep(.49,.76,cloud)*smoothstep(.025,.19,y);
        col+=key*(.23+.39*dusk-.17*night)*pow(angle,9.);
        col+=key*(1.8-night)*pow(angle,1250.);
        col+=key*smoothstep(1.-.00045,1.-.00030,angle)*2.;
        col=mix(col,cloudTint+key*pow(angle,10.)*.18,vapor*(.32+.13*dusk));
        col=mix(col,horizon*.32,smoothstep(.01,.30,-d.y));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

// Only rough reflections use the irradiance map. Pre-filter a small latitudinal
// gradient once instead of rendering the sky sphere and cloud noise six times.
function reflectionMap(renderer) {
  const w = 256,
    h = 128
  const pixels = new Uint8Array(w * h * 4)
  const horizon = new T.Color(LIGHTING.day.horizon)
  const sky = new T.Color(LIGHTING.day.altitude)
  const ground = new T.Color(0x817f76)
  const row = new T.Color()
  for (let y = 0; y < h; y++) {
    const f = Math.sin(Math.PI * ((y + 0.5) / h - 0.5))
    row.copy(horizon).lerp(f > 0 ? sky : ground, T.MathUtils.smoothstep(Math.abs(f), 0, f > 0 ? 0.75 : 0.27))
    for (let i = y * w * 4; i < (y + 1) * w * 4; i += 4) {
      pixels[i] = 255 * row.r
      pixels[i + 1] = 255 * row.g
      pixels[i + 2] = 255 * row.b
      pixels[i + 3] = 255
    }
  }
  const texture = new T.DataTexture(pixels, w, h)
  texture.magFilter = texture.minFilter = T.LinearFilter
  texture.mapping = T.EquirectangularReflectionMapping
  texture.needsUpdate = true
  const pmrem = new T.PMREMGenerator(renderer)
  try {
    return pmrem.fromEquirectangular(texture)
  } catch {
    return null
  } finally {
    texture.dispose()
    pmrem.dispose()
  }
}

export function configureRendering(renderer, world) {
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.13
  const sun = new T.DirectionalLight()
  const ambient = new T.HemisphereLight()
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 175 })
  sun.shadow.normalBias = 0.024
  sun.shadow.bias = -0.00018
  sun.shadow.radius = 2
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  world.add(ambient, sun)
  world.fog = new T.FogExp2()
  world.background = new T.Color()
  const env = reflectionMap(renderer)
  world.environment = env?.texture ?? null
  const baseIntensity = new WeakMap()
  function setTimeOfDay(value) {
    const palette = lightPalette(value)
    sun.position.copy(palette.position)
    sun.color.setHex(palette.key)
    sun.intensity = palette.power
    ambient.color.setHex(palette.sky)
    ambient.groundColor.setHex(palette.bounce)
    ambient.intensity = palette.fill
    world.background.setHex(palette.fog)
    world.fog.color.copy(world.background)
    world.fog.density = palette.haze
    world.traverse((node) => {
      const material = node.material
      if (material?.name === 'campus-sky') {
        node.renderOrder = 1
        const u = material.uniforms
        u.sun.value.copy(palette.position).normalize()
        u.horizon.value.setHex(palette.horizon)
        u.altitude.value.setHex(palette.altitude)
        u.cloudTint.value.setHex(palette.cloud)
        u.key.value.setHex(palette.key)
        u.night.value = palette.night
        u.dusk.value = palette.dusk
      } else if (material?.isMeshStandardMaterial) {
        if (!baseIntensity.has(material)) baseIntensity.set(material, material.envMapIntensity)
        material.envMapIntensity = baseIntensity.get(material) * palette.environment
      }
    })
    renderer.shadowMap.needsUpdate = true
  }
  setTimeOfDay('day')
  function setQuality(profile) {
    renderer.shadowMap.enabled = !!profile.shadow
    const size = Math.min(renderer.capabilities.maxTextureSize, profile.shadow || 1024)
    if (sun.shadow.mapSize.width !== size || !profile.shadow) {
      sun.shadow.mapSize.set(size, size)
      sun.shadow.map?.dispose()
      sun.shadow.map = null
    }
    renderer.shadowMap.needsUpdate = true
  }
  return {
    setQuality,
    setTimeOfDay,
    dispose() {
      env?.dispose()
      sun.shadow.dispose()
    },
  }
}
