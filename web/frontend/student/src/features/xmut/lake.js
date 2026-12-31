import { rippleShader } from './precipitation.js'
import * as T from 'three'
import { atmosphere, skyInputs } from './climateState.js'
import { terrainUv } from './lightmaps.js'
import { bridges, clamp, segment, survey, TAU } from './grounds.mjs'

const rings = [survey.lake, survey.pool]
const waterY = 0.068

// Two channels per texel: bank distance and light reaching the water below a
// bridge. Project only narrow strips around edges, once, in campus coordinates.
function shoreline() {
  const outline = rings.flat()
  const xs = outline.map((p) => p[0]),
    zs = outline.map((p) => p[1])
  const x0 = Math.floor(Math.min(...xs)) - 1,
    z0 = Math.floor(Math.min(...zs)) - 1
  const width = (Math.ceil(Math.max(...xs)) + 1 - x0) * 2
  const height = (Math.ceil(Math.max(...zs)) + 1 - z0) * 2
  const data = new Uint8Array(width * height * 2).fill(255)
  function paint(a, b, channel) {
    const radius = channel ? 3.8 : 7
    const line = segment(a, b)
    const left = Math.max(0, Math.floor((Math.min(a[0], b[0]) - radius - x0) * 2))
    const top = Math.max(0, Math.floor((Math.min(a[1], b[1]) - radius - z0) * 2))
    const right = Math.min(width, Math.ceil((Math.max(a[0], b[0]) + radius - x0) * 2))
    const bottom = Math.min(height, Math.ceil((Math.max(a[1], b[1]) + radius - z0) * 2))
    for (let j = top; j < bottom; j++)
      for (let i = left; i < right; i++) {
        const x = x0 + i * 0.5 + 0.25,
          z = z0 + j * 0.5 + 0.25
        const d = line.along(x, z)
        const dist = Math.sqrt(line.across(x, z) ** 2 + Math.max(0, -d, d - line.length) ** 2)
        const f = channel ? clamp((dist - 2.35) / 1.45, 0, 1) : Math.min(dist / 7, 1)
        const index = (j * width + i) * 2 + channel
        data[index] = Math.min(data[index], Math.round(255 * f))
      }
  }
  for (const ring of rings) ring.forEach((p, i) => paint(p, ring[(i + 1) % ring.length], 0))
  for (const b of bridges) paint(b.at(0), b.at(b.length), 1)
  const map = new T.DataTexture(data, width, height, T.RGFormat)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return { map, uv: new T.Vector4(x0, z0, 2 / width, 2 / height) }
}

// Two slopes of a periodic height field. Frequencies are integral cycles over
// the tile. Mipmapping the slopes filters out glitter at grazing angles.
function microWaves() {
  const n = 128
  const data = new Uint8Array(n * n * 2)
  const harmonics = [
    [1, 5, 1],
    [-2, 7, 0.81],
    [4, 9, 0.62],
    [-3, 12, 0.66],
    [6, 15, 0.46],
    [-7, 19, 0.36],
    [8, 28, 0.27],
    [3, 32, 0.21],
  ]
  const cosines = Array.from({ length: n }, (_, i) => Math.cos((TAU * i) / n))
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      let x = 0,
        y = 0
      for (let k = 0; k < harmonics.length; k++) {
        const [u, v, w] = harmonics[k]
        const slope = cosines[(u * i + v * j + 17 * k * k) & (n - 1)] * w
        x += (slope * u) / v
        y += slope
      }
      data[2 * (j * n + i)] = clamp(128 + 98 * x, 0, 255)
      data[2 * (j * n + i) + 1] = clamp(128 + 33 * y, 0, 255)
    }
  const tex = new T.DataTexture(data, n, n, T.RGFormat)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = tex.needsUpdate = true
  return tex
}

export function createLake(scene, ground, noise, clock, keep) {
  const state = atmosphere(scene)
  let reflectionRevision = -1
  const vertices = [],
    indices = []
  for (const ring of rings) {
    const start = vertices.length / 3
    for (const [x, z] of ring) vertices.push(x, waterY, z)
    for (const tri of T.ShapeUtils.triangulateShape(
      ring.map(([x, z]) => new T.Vector2(x, z)),
      [],
    ))
      indices.push(...tri.map((i) => start + i))
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(indices)
  const target = keep(new T.WebGLRenderTarget(1, 1))
  const bank = shoreline()
  const mirror = new T.PerspectiveCamera()
  const projection = state.uniforms.mirrorMatrix.value
  state.uniforms.pavementMirror.value = target.texture
  const material = new T.ShaderMaterial({
    uniforms: {
      ...state.uniforms,
      reflected: { value: target.texture },
      projection: { value: projection },
      noiseMap: { value: noise },
      slopes: { value: keep(microWaves()) },
      shore: { value: keep(bank.map) },
      bankLight: { value: state.lightmaps?.terrain ?? null },
      shoreUv: { value: bank.uv },
      clock,
      reflection: { value: 0 },
    },
    vertexShader: `
      varying vec3 surface;
      void main(){
        surface=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      ${skyInputs}
      ${rippleShader}
      uniform sampler2D reflected;
      uniform sampler2D noiseMap;
      uniform sampler2D slopes;
      uniform sampler2D shore;
      uniform sampler2D bankLight;
      uniform vec4 shoreUv;
      uniform mat4 projection;
      uniform float reflection;
      uniform float clock;
      varying vec3 surface;
      void main(){
        vec2 p=surface.xz;
        vec3 eye=cameraPosition-surface;
        float dist=max(.01,length(eye));
        vec3 view=eye/dist;
        vec2 bank=texture2D(shore,(p-shoreUv.xy)*shoreUv.zw).rg;
        float depth=smoothstep(.025,.94,bank.r);
        float shade=mix(.48,1.,bank.g)*mix(.63,1.,smoothstep(.04,.19,bank.r));
        vec2 broad=texture2D(slopes,p*.079+clock*vec2(.003,-.026)).rg-.502;
        vec2 fine=texture2D(slopes,mat2(.134,.104,-.104,.134)*p+clock*vec2(-.024,-.055)).rg-.502;
        vec2 swell=texture2D(slopes,p*.021+clock*vec2(-.002,-.009)).rg-.502;
        // Local gusts break up repeated ripple bands, especially along the shallow bank.
        float fetchWave=smoothstep(-.27,.32,swell.x+.32*broad.y);
        float glintDetail=1.-smoothstep(19.,94.,dist);
        vec2 slope=(broad+mix(.18,.46,glintDetail)*fine+.38*swell)
          *mix(.39,1.,depth)*mix(.71,1.08,fetchWave);
        slope*=.51+1.4*climateWind.y+.12*climateWeather.y;
        if(cinema>.5) {
          vec2 capillary=texture2D(slopes,p*.52+fine*.08+clock*vec2(.046,-.081)).rg-.502;
          slope+=capillary*glintDetail*(.074+.23*climateWind.y);
        }
        if (climateWeather.y>.001 && dist<43.) {
          vec2 crest=rainRing(p*1.26,clock*1.53).xy;
          if(climateSurface.w>.01)crest+=climateSurface.w*rainRing(p.yx*1.94,clock*1.75).yx;
          slope+=bank.g*climateWeather.y*.38*crest*(1.-smoothstep(14.,43.,dist));
        }
        vec3 n=normalize(vec3(slope.x*.13,1.,slope.y*.16));
        float grazing=1.-clamp(dot(n,view),0.,1.);
        float fresnel=.042+.77*pow(grazing,4.2);
        // The cached mirror is wider than the player camera. Project the
        // distorted ray into it, fading uncovered edges during fast pans.
        vec4 pos=projection*vec4(surface,1.);
        vec2 uv=pos.xy/max(.001,pos.w)*.5+.5;
        vec2 perturb=vec2(dot(slope,vec2(view.z,-view.x)),dot(slope,view.xz));
        uv+=perturb*vec2(.009,.035)*smoothstep(.6,5.,dist);
        float margin=max(abs(uv.x-.5),abs(uv.y-.5));
        float valid=reflection*(1.-smoothstep(.45,.50,margin))*step(.0,pos.w);
        vec3 sky=mix(vec3(.15,.29,.38)*climateTint,texture2D(reflected,uv).rgb,valid);
        // Opaque shallow-water approximation. The continuous terrain below
        // the lake must stay hidden even when the viewer looks straight down.
        float grit=texture2D(noiseMap,p*.8+slope*.025).r;
        vec3 bed=vec3(.115,.134,.068)*(.65+min(.65,grit*4.2));
        vec3 silt=mix(bed,vec3(.052,.146,.114),smoothstep(.01,.33,depth));
        vec3 water=mix(silt,vec3(.019,.082,.075),smoothstep(.09,.97,depth));
        if(cinema>.5){
          // Optical distance increases at grazing angles. Red attenuates first.
          float path=(.055+2.2*depth)*inversesqrt(1.-.56*grazing*(2.-grazing));
          vec3 through=exp(-vec3(1.86,.83,.67)*path);
          float focus=pow(max(0.,1.-abs(broad.x+fine.y+swell.x)*3.7),4.);
          float shafts=focus*climateDay.x*(1.-climateWeather.x)*glintDetail;
          water=mix(vec3(.009,.066,.064),bed*(1.+.79*shafts),through);
          fresnel=.026+.91*pow(grazing,4.35);
        }
        water*=1.+.21*swell.x+.11*broad.y;
        water*=climateTint;
        ${state.lightmaps?.terrain ? `
          vec2 siteXZ=surface.xz;
          water*=mix(vec3(1.),texture2D(bankLight,${terrainUv}).rgb,.64*climateDay.x);
        ` : ''}
        vec3 sun=towardSun.y<-.06?-towardSun:towardSun;
        float glitter=pow(max(0.,dot(n,normalize(sun+view))),480.);
        glitter+=cinema*climateDay.x*pow(max(0.,dot(n,normalize(sun+view))),3200.)*4.2;
        vec3 col=mix(water,sky*vec3(.81,.9,.92),fresnel)+mix(vec3(.11,.19,.32),vec3(1.,.84,.59),climateDay.x)*glitter*.92*(1.-climateWeather.x);
        col=mix(col,climateHorizon,climateWeather.w*smoothstep(6.,90.,dist));
        gl_FragColor=vec4(col*shade,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: T.DoubleSide,
  })
  const lake = new T.Mesh(geo, material)
  scene.add(lake)
  let last = -1
  const prior = new T.Matrix4()
  const view = new T.Matrix4()
  const frustum = new T.Frustum()
  // Use the actual flat shorelines: a sphere can still intersect the frustum
  // when the camera faces inland or looks up at the library.
  const outlines = rings.map((ring) => ring.map(([u, v]) => new T.Vector3(u, waterY, v)))
  function inView(points) {
    for (const plane of frustum.planes) {
      let outside = true
      for (const point of points)
        if (plane.distanceToPoint(point) >= -0.02) {
          outside = false
          break
        }
      if (outside) return false
    }
    return true
  }
  return (renderer, camera, quality, time, immediate = false) => {
    const { x, y, z } = camera.position
    const distance = Math.min(Math.hypot(x, z - 73), Math.hypot(x - 178, z + 5) + 99)
    const strength = quality > 0 ? clamp((172 - distance) / 22, 0, 1) : 0
    material.uniforms.reflection.value = strength
    // The lake and the campus roads share a near-zero water line. Even
    // away from the lake, one throttled mirror can serve all visible pools.
    const u = state.uniforms
    const pooling =
      quality > 0 &&
      u.climateSurface.value.z > 0.06 &&
      y > 0.32 &&
      y < 6 &&
      camera.rotation.x < (camera.fov * Math.PI) / 360
    u.mirrorWeight.value = pooling && last >= 0 ? 1 : 0
    if (!strength && !pooling) return
    const interval = strength ? (quality === 2 ? 0.067 : 0.125) : quality === 2 ? 0.09 : 0.15
    if (!immediate && last >= 0 && time - last < interval) return
    camera.updateMatrixWorld()
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    // Match portrait, landscape and ultrawide without allocating a full
    // size framebuffer. On medium keep a smaller reflection pixel budget.
    const aspect = clamp(camera.aspect, 0.4, 2.5)
    const pixels = strength ? (quality === 2 ? 530000 : 214000) : quality === 2 ? 216000 : 96000
    const width = Math.round(Math.sqrt(pixels * aspect)),
      height = Math.round(Math.sqrt(pixels / aspect))
    if (
      last >= 0 &&
      // Gestures, umbrella and clothes can change with a stationary camera.
      (!state.walkerVisible || (!immediate && time - last < 0.16)) &&
      reflectionRevision === state.revision &&
      prior.equals(view) &&
      target.width === width &&
      target.height === height &&
      !renderer.shadowMap.needsUpdate
    )
      return
    frustum.setFromProjectionMatrix(view)
    if (!pooling && !outlines.some(inView)) return
    u.mirrorWeight.value = pooling ? 1 : 0
    target.setSize(width, height)
    reflectionRevision = state.revision
    prior.copy(view)
    last = time
    mirror.position.set(x, 2 * waterY - y, z)
    mirror.rotation.set(-camera.rotation.x, camera.rotation.y, 0, 'YXZ')
    mirror.fov = camera.fov + 10
    mirror.aspect = camera.aspect
    mirror.updateProjectionMatrix()
    mirror.updateMatrixWorld()
    projection.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
    // Keep the shadow update for the main view, which includes bridges and planters.
    const previous = renderer.getRenderTarget?.() ?? null
    const showGround = ground.visible
    const refreshShadows = renderer.shadowMap.needsUpdate
    renderer.shadowMap.needsUpdate = false
    lake.visible = ground.visible = false
    try {
      renderer.setRenderTarget(target)
      renderer.render(scene, mirror)
    } finally {
      renderer.setRenderTarget(previous)
      renderer.shadowMap.needsUpdate = refreshShadows
      lake.visible = true
      ground.visible = showGround
    }
  }
}
