import { coverShader } from './shelter.js'
import * as T from 'three'
import { elevation, randomSequence, TAU } from './grounds.mjs'
import { tunnel } from './tunnel.mjs'
import { skyInputs } from './climateState.js'

// The lamp points follow the two Blender models, including the street lights'
// outboard arms. Bake terrain spill in one 384 KiB single-channel lookup.
export function lightField(placements) {
  const width = 512,
    height = 768
  const pixels = new Uint8Array(width * height)
  function pool(x, z, radius, gain) {
    const cx = (x + 384) * 0.625 - 0.5,
      cz = (z + 710) * 0.625 - 0.5,
      r = radius * 0.625
    for (let j = Math.max(0, Math.floor(cz - r)); j <= Math.min(height - 1, cz + r); j++) {
      for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(width - 1, cx + r); i++) {
        const t = 1 - ((i - cx) ** 2 + (j - cz) ** 2) / (r * r)
        if (t > 0) pixels[j * width + i] = Math.min(255, pixels[j * width + i] + gain * t * t * t)
      }
    }
  }
  const lights = []
  for (const [type, x, z, a, s = 1] of placements) {
    if (type !== 'Lamp' && type !== 'Streetlight') continue
    const street = type === 'Streetlight'
    const d = street ? 1.61 * s : 0
    const u = x + d * Math.sin(a),
      v = z + d * Math.cos(a)
    const y = elevation(x, z) + (street ? 8.52 : 4.13) * s
    lights.push(u, y, v, street ? 1 : 0)
    pool(u, v, street ? 11.6 : 7.5, street ? 198 : 157)
  }
  // Recessed wash lights below the south gate.
  for (const x of [-23, -14, 14, 23]) pool(x, 428 + x * 0.066, 9, 117)
  const texture = new T.DataTexture(pixels, width, height, T.RedFormat)
  texture.name = 'XMUT street lighting'
  texture.magFilter = texture.minFilter = T.LinearFilter
  texture.needsUpdate = true
  return { texture, lights }
}

// A single draw per effect. Repeated shapes share geometry and all animation
// happens on the GPU; the CPU changes instance limits only at quality switches.
function instances(group, uniforms, name, points, triangles, data, vertex, fragment, options = {}) {
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('anchor', new T.InstancedBufferAttribute(new Float32Array(data), 4))
  geo.setIndex(triangles)
  geo.instanceCount = data.length / 4
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: skyInputs + '\nattribute vec4 anchor; varying vec4 tint;\n' + vertex,
    fragmentShader: skyInputs + '\nvarying vec4 tint;\n' + fragment,
    side: T.DoubleSide,
    ...options,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.name = name
  mesh.frustumCulled = false
  group.add(mesh)
  return mesh
}
const shade = `
  void main() {
    gl_FragColor=tint;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function bulbs(group, u, lights) {
  return instances(
    group,
    u,
    'Lamp halos',
    [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0],
    [0, 1, 2, 0, 2, 3],
    lights,
    `
      void main(){
        vec4 point=viewMatrix*vec4(anchor.xyz,1.);
        float d=length(point.xyz);
        float visibility=1.-smoothstep(112.,152.+anchor.w*32.,d);
        float size=mix(.89,1.26,anchor.w)+.003*d;
        point.xy+=position.xy*size;
        point.z+=.31;
        gl_Position=projectionMatrix*point;
        tint=vec4(position.xy,climateDay.w*visibility,anchor.w);
      }
    `,
    `
      void main(){
        float rr=dot(tint.xy,tint.xy);
        float haze=climateWeather.w;
        float hot=1.-smoothstep(.004,.027,rr);
        float halo=exp(-(5.2-2.8*haze)*rr)*smoothstep(0.,.86,1.-rr);
        vec3 color=mix(vec3(1.,.54,.19),vec3(1.,.81,.55),tint.w);
        gl_FragColor=vec4(color*(.96+hot*1.45),tint.z*min(1.,hot+halo*.38));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    { transparent: true, blending: T.AdditiveBlending, depthWrite: false, forceSinglePass: true },
  )
}

// Use the same wrapped volume for either type of precipitation. Integrating
// the wind prevents gust controls from teleporting every drop at once.
function precipitation(group, u, snow) {
  const rand = randomSequence(snow ? 2417 : 5436)
  const coords = []
  const count = snow ? 8400 : 5300
  for (let i = 0; i < count; i++) coords.push(rand(), rand(), rand(), rand())
  const vertex = `
    ${coverShader}
    uniform vec3 observer;
    uniform vec4 walkerCanopy;
    uniform sampler2D streetField;
    varying float lampLight;
    void main(){
      float t=climateWind.x;
      float breeze=climateWind.y;
      float drift=climateWind.z*704.225;
      float seed=anchor.w;
      vec3 center=observer+vec3(0.,1.6,0.);
      ${
        snow
          ? `
      vec3 volume=vec3(27.,16.,27.);
      float phase=seed*398.+t*(.85+.83*seed);
      vec3 displacement=vec3(drift*1.94+.32*sin(phase)+.24*sin(t*.58+seed*107.),
        -t*(.56+1.03*seed)+.21*cos(phase*.46),drift*.53+.43*cos(phase*.79));
      `
          : `
      vec3 volume=vec3(24.,15.,24.);
      vec3 velocity=vec3(2.42*breeze,-5.9-4.7*seed,.75*breeze);
      vec3 displacement=vec3(2.42*drift,velocity.y*t,.75*drift);
      `
      }
      vec3 delta=mod(anchor.xyz*volume+displacement-center,volume)-volume*.5;
      vec3 p=center+delta;
      float d=length(p-observer);
      float radius=volume.x*.5;
      float visibility=smoothstep(.32,1.29,d)*(1.-smoothstep(.58*radius,radius,d))*
        (1.-smoothstep(.42,.5,abs(delta.y)/volume.y));
      float roof=coverHeight(p.xz);
      if (walkerCanopy.w > 0.) {
        vec2 offset = p.xz - walkerCanopy.xz;
        float radial = dot(offset,offset) / (walkerCanopy.w*walkerCanopy.w);
        if(radial < 1.) roof = max(roof,walkerCanopy.y - .24*radial);
      }
      lampLight=0.;
      if (climateDay.w>.01 && p.y<11.) {
        vec2 uv=(p.xz+vec2(384.,710.))/vec2(819.2,1228.8);
        lampLight=climateDay.w*textureLod(streetField,uv,0.).r*(1.-smoothstep(6.,11.,p.y));
      }
      visibility*=smoothstep(roof-.1,roof+.2,p.y);
      if(visibility<.001){gl_Position=vec4(2.,2.,2.,1.);return;}
      ${
        snow
          ? `
      vec4 view=viewMatrix*vec4(p,1.);
      float size=.011+.021*seed*seed;
      float blur=1.-smoothstep(.68,2.05,d);
      float span=max(size,.0017*abs(view.z))*(1.+blur*.76);
      float flutter=.55+.45*abs(cos(phase*2.6));
      vec2 q=position.xy*vec2(1.,flutter);
      view.xy+=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*q*span;
      float opacity=visibility*sqrt(climateSurface.x)*(.84+seed*.32)*(1.-blur*.63);
      tint=vec4(position.xy,opacity,seed);
      `
          : `
      vec3 trail=velocity*(.017+.014*seed+.012*climateSurface.w);
      vec4 view=viewMatrix*vec4(p+trail*position.y,1.);
      vec2 axis=(mat3(viewMatrix)*trail).xy;
      vec2 width=vec2(-axis.y,axis.x)/max(.024,length(axis));
      view.xy+=width*position.x*max(.0032,-.00057*view.z);
      float drop=(.35-.26*position.y)*(.63+seed*.61);
      tint=vec4(mix(vec3(.64,.79,.93),vec3(1.86,1.24,.67),lampLight),drop*visibility*climateWeather.y*(.92+.24*climateSurface.w));
      `
      }
      gl_Position=projectionMatrix*view;
    }
  `
  return instances(
    group,
    u,
    snow ? 'Snow' : 'Rain',
    snow ? [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0] : [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0],
    [0, 1, 2, 0, 2, 3],
    coords,
    vertex,
    snow
      ? `
      varying float lampLight;
      void main(){
        float rr=dot(tint.xy,tint.xy);
        float core=1.-smoothstep(.015,.75,rr);
        float halo=1.-smoothstep(.02,1.,rr);
        vec3 lit=mix(vec3(.38,.51,.73),vec3(1.46,1.54,1.69),climateDay.x);
        lit+=lampLight*vec3(1.59,.98,.43);
        gl_FragColor=vec4(lit*(.82+.38*tint.w),tint.z*(.67*core+.33*halo));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
      : shade,
    { transparent: true, depthWrite: false, forceSinglePass: true },
  )
}

function leafFall(group, u, trees) {
  const rand = randomSequence(73),
    leaves = []
  for (const t of trees) {
    if (t.outer) continue
    leaves.push(t.x, t.y ?? 0, t.z, rand())
  }
  // A folded leaf, pivoted on its midrib. Stagger release (including a long
  // rest period) so the canopy only sheds a handful at a time.
  return instances(
    group,
    u,
    'Windblown leaves',
    [
      0, 0, -1, -0.48, 0.19, -0.32, -0.31, 0.12, 0.49, 0, 0.31, 1, 0.36, 0.24, 0.49, 0.46, 0.11, -0.32, 0, 0,
      0.12,
    ],
    [0, 6, 1, 1, 6, 2, 2, 6, 3, 3, 6, 4, 4, 6, 5, 5, 6, 0],
    leaves,
    `
      void main(){
        float seed=anchor.w;
        float t=climateWind.x;
        float age=fract(seed+t*(.026+.012*seed))*4.1;
        float d=length(cameraPosition.xz-anchor.xz);
        if(age>1. || d>42.){gl_Position=vec4(2.,2.,2.,1.);return;}
        float phase=seed*154.7+t*1.68;
        float roll=phase*2.1;
        float scale=.092*smoothstep(0.,.11,age)*(1.-smoothstep(.91,1.,age))*
                    (1.-smoothstep(29.,42.,d));
        vec3 q=position*scale;
        q.xy=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*q.xy;
        q.yz=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*q.yz;
        vec3 p=anchor.xyz+vec3(1.75*sin(seed*173.)+.63*sin(phase)+age*climateWind.y*4.,
                         .24+6.3*(1.-age)+.13*sin(phase*1.3),1.95*cos(seed*93.)+.65*cos(phase));
        gl_Position=projectionMatrix*viewMatrix*vec4(p+q,1.);
        tint=vec4(climateTint*mix(vec3(.195,.151,.052),vec3(.52,.251,.037),seed),1.);
      }
    `,
    shade,
  )
}

function butterflies(group, u, bushes) {
  const rand = randomSequence(731),
    meadow = []
  for (const [x, y, z] of bushes) if (rand() < 0.032) meadow.push(x, y, z, rand())
  for (let j = 0; j < 7; j++) meadow.push(Math.cos(j * 4) * 7, 0.76, 431 + Math.sin(j * 7) * 2, rand())
  return instances(
    group,
    u,
    'Butterflies',
    [
      0, 0, -0.44, -1, 0, -0.61, -0.86, 0, 0.19, -0.36, 0, 0.49, 0, 0, 0.32, 1, 0, -0.61, 0.86, 0, 0.19, 0.36,
      0, 0.49,
    ],
    [0, 1, 2, 0, 2, 4, 2, 3, 4, 0, 5, 6, 0, 6, 4, 6, 7, 4],
    meadow,
    `
      void main(){
        float d=length(cameraPosition.xz-anchor.xz);
        if(d>32.){gl_Position=vec4(2.,2.,2.,1.);return;}
        float t=climateWind.x+97.*anchor.w;
        float flap=sin(38.*t)*.75+.42;
        float turn=t*1.38;
        vec3 q=vec3(position.x*cos(flap),abs(position.x)*sin(flap),position.z);
        q.xz=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*q.xz;
        vec3 p=anchor.xyz+vec3(1.27*sin(turn),.72+.36*sin(2.59*t)+.18*cos(6.*t),1.08*cos(turn));
        q*=.069*(1.-smoothstep(18.,32.,d));
        gl_Position=projectionMatrix*viewMatrix*vec4(p+q,1.);
        tint=vec4(mix(vec3(1.,.54,.11),vec3(1.,.95,.62),anchor.w)*climateTint,1.);
      }
    `,
    shade,
  )
}

function gulls(group, u) {
  const rand = randomSequence(52),
    birds = []
  const habitat = [
    [9, 29, 72],
    [72, 42, 376],
    [-166, 38, -244],
    [246, 62, -65],
    [-70, 48, 162],
    [91, 55, -404],
  ]
  for (let j = 0; j < 4; j++)
    for (const [x, y, z] of habitat) {
      birds.push(x + j * 4 + rand() * 2, y + rand() * 3.9, z + j * 2, rand())
    }
  return instances(
    group,
    u,
    'Circling gulls',
    [
      -0.85, 0, 0.14, -0.32, 0.14, -0.08, -0.32, 0.14, 0.14, 0, 0, -0.32, 0.32, 0.14, -0.08, 0.32, 0.14, 0.14,
      0.85, 0, 0.14, 0, -0.13, 0.09, -0.13, 0, 0.43, 0.13, 0, 0.43,
    ],
    [0, 1, 2, 1, 3, 2, 2, 3, 7, 3, 4, 5, 3, 5, 7, 4, 6, 5, 7, 8, 9],
    birds,
    `
      void main(){
        float t=climateWind.x;
        float phase=anchor.w*11.;
        float a=.108*t+anchor.z*.011+phase*.035;
        float beat=sin(t*12.4+phase)*smoothstep(-.5,.6,cos(t*.86+phase));
        float wing=abs(position.x);
        vec3 q=position;
        q.y+=wing*beat*(.34+.4*wing)+position.x*.22;
        q.x*=1.-.26*abs(beat);
        q.xz=mat2(-cos(a),-sin(a),sin(a),-cos(a))*q.xz;
        vec3 p=anchor.xyz+vec3(46.*cos(a),2.5*sin(.62*t+phase),36.*sin(a));
        gl_Position=projectionMatrix*viewMatrix*vec4(p+q*(.78+anchor.w*.32),1.);
        vec3 feathers=mix(vec3(.58,.61,.62),vec3(.049,.058,.065),smoothstep(.13,.69,wing));
        float d=length(cameraPosition-p);
        float fade=smoothstep(70.,270.,d);
        tint=vec4(mix(feathers*climateTint,climateHorizon,fade),1.);
        if(d>275.)gl_Position=vec4(2.,2.,2.,1.);
      }
    `,
    shade,
  )
}

export function climateScenery(scene, u, layout = {}) {
  const group = new T.Group()
  group.name = 'Campus weather'
  const { texture, lights } = lightField(layout.placements ?? [])
  u.streetField.value = texture
  const observer = new T.Vector3()
  const lamps = bulbs(group, u, lights)
  const uniforms = { ...u, observer: { value: observer } }
  const rain = precipitation(group, uniforms, false)
  const snow = precipitation(group, uniforms, true)
  // The mirror camera sees layer zero. Avoid double drawing drops in it.
  rain.layers.set(1)
  snow.layers.set(1)
  const leaves = leafFall(group, u, layout.trees ?? [])
  const birds = gulls(group, u)
  const wings = butterflies(group, u, layout.bushes ?? [])
  const leafCount = leaves.geometry.instanceCount
  const butterflyCount = wings.geometry.instanceCount
  scene.add(group)
  return {
    update(camera, level, time, life) {
      observer.copy(camera.position)
      const w = u.climateWeather.value
      const day = u.climateDay.value
      const layer = u.climateSurface.value
      const under =
        observer.y < 0 &&
        Math.abs(observer.z - tunnel.z) < 3.3 &&
        Math.abs(tunnel.along(observer.x) - tunnel.length * 0.5) < tunnel.bore * 0.5
      lamps.visible = day.w > 0.001
      rain.visible = w.y > 0.005 && !under
      rain.geometry.instanceCount = Math.round([560, 1180, 2100][level] * (1 + 1.5 * layer.w))
      snow.visible = layer.x > 0.005 && !under
      snow.geometry.instanceCount = Math.round([2200, 4700, 8400][level] * (0.32 + 0.68 * layer.x))
      const wintry = layer.x > 0.12 || layer.y > 0.18
      birds.visible = life && !wintry && day.x > 0.27 && w.y < 0.61 && w.w < 0.6 && !under
      birds.geometry.instanceCount = [6, 12, 24][level]
      leaves.visible =
        life &&
        !wintry &&
        w.y < 0.45 &&
        level > 0 &&
        observer.y < 23 &&
        !under &&
        u.climateWind.value.y > 0.035
      leaves.geometry.instanceCount = level === 2 ? leafCount : Math.ceil(0.54 * leafCount)
      wings.visible =
        life && !wintry && level > 0 && day.x > 0.79 && w.y < 0.1 && w.w < 0.34 && !under && observer.y < 18
      wings.geometry.instanceCount = level === 2 ? butterflyCount : Math.ceil(0.65 * butterflyCount)
    },
    dispose() {
      group.removeFromParent()
      for (const mesh of group.children) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
      texture.dispose()
      u.streetField.value = null
    },
  }
}
