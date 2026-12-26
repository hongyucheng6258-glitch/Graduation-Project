import * as T from 'three'

// Stable quality presets: no expensive screen-space ray tracing.  Pixel budgets cap HiDPI cost.
export const QUALITY = Object.freeze({
  low: { pixels: 640000, dpr: 1, shadow: 0, detail: false, detailDistance: 0, normals: false, interval: 110 },
  balanced: { pixels: 1650000, dpr: 1.45, shadow: 2048, detail: true, detailDistance: 52, normals: true, interval: 50 },
  high: { pixels: 2800000, dpr: 2, shadow: 3072, detail: true, detailDistance: 82, normals: true, interval: 33 },
})
export const qualityFor = (value) => QUALITY[value] || QUALITY.balanced
export const SUN_POSITION = new T.Vector3(-52, 43, -19)
const SUN_DIRECTION = SUN_POSITION.clone().normalize()

// The sky is evaluated in linear light, so the same scene can also be filtered into a
// precomputed (PMREM) environment map for roughness-dependent reflections.
export function createSkyMaterial() {
  return new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    toneMapped: true,
    uniforms: { sun: { value: SUN_DIRECTION } },
    vertexShader: 'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      varying vec3 v; uniform vec3 sun;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(v);
        float y=max(0.,d.y), angle=max(0.,dot(d,sun));
        vec3 col=mix(vec3(.67,.76,.87),vec3(.125,.31,.73),smoothstep(.0,.72,y));
        vec2 p=d.xz/(.24+y)*3.;
        float cloud=n(p)*.53+n(p*2.03+3.)*.28+n(p*4.13-7.)*.13+n(p*8.17)*.06;
        float vapor=smoothstep(.54,.75,cloud)*smoothstep(.025,.19,y);
        col=mix(col,vec3(1.0,.96,.90)+(pow(angle,10.)*.25),vapor*.24);
        col+=vec3(1.,.61,.28)*(.22*pow(angle,9.)+2.1*pow(angle,1300.));
        col=mix(col,vec3(.22,.22,.19),smoothstep(.01,.30,-d.y));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

export function configureRendering(renderer, world) {
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.13
  const sun = new T.DirectionalLight(0xffdfad, 3.45)
  sun.position.copy(SUN_POSITION)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 175 })
  sun.shadow.normalBias = 0.024
  sun.shadow.bias = -0.00018
  sun.shadow.radius = 2
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  world.add(new T.HemisphereLight(0xe0e9ff, 0xcca77f, 0.70), sun)
  world.fog = new T.FogExp2(0xcbd8d8, 0.005)
  world.background = new T.Color(0xcbd8d8)

  // Entire lighting asset is generated locally; no network textures or real-time reflection pass.
  const pmrem = new T.PMREMGenerator(renderer)
  const environment = new T.Scene()
  const geometry = new T.SphereGeometry(25, 32, 20)
  const material = createSkyMaterial()
  environment.add(new T.Mesh(geometry, material))
  let env
  try {
    env=pmrem.fromScene(environment,.04,.1,60)
    world.environment=env.texture
  } catch (_) {
    // Direct lighting remains usable if this WebGL driver cannot create the cube render target.
    world.environment=null
  } finally {
    geometry.dispose(); material.dispose(); pmrem.dispose()
  }

  function setQuality(profile) {
    renderer.shadowMap.enabled = !!profile.shadow
    const size = profile.shadow || 1024
    if (sun.shadow.mapSize.width !== size) {
      sun.shadow.mapSize.set(size, size)
      sun.shadow.map?.dispose()
      sun.shadow.map = null
    }
    renderer.shadowMap.needsUpdate = true
  }
  return {
    setQuality,
    dispose() { env?.dispose(); sun.shadow.dispose() },
  }
}
