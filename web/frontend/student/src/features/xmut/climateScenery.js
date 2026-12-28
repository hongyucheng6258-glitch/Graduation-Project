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

function rainCloud(group, u) {
  const rand = randomSequence(5436)
  const coords = []
  for (let i = 0; i < 2100; i++) coords.push(rand() * 24, rand() * 15, rand() * 24, rand())
  // World-space wrap keeps rain stationary relative to buildings even when
  // running. Fade the boundary to conceal the seam on the camera's far side.
  return instances(
    group,
    u,
    'Rain',
    [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0],
    [0, 1, 2, 0, 2, 3],
    coords,
    `
      uniform vec3 observer;
      void main(){
        float t=climateWind.x;
        vec3 velocity=vec3(2.42*climateWind.y,-5.9-4.7*anchor.w,.75*climateWind.y);
        vec3 volume=vec3(24.,15.,24.);
        vec3 center=observer+vec3(0.,2.7,0.);
        vec3 delta=mod(anchor.xyz+t*velocity-center,volume)-volume*.5;
        vec3 p=center+delta+velocity*position.y*(.013+.015*anchor.w);
        vec4 view=viewMatrix*vec4(p,1.);
        float d=length(delta);
        view.x+=position.x*max(.004,-.00054*view.z);
        float fade=smoothstep(.6,2.4,d)*(1.-smoothstep(6.,12.,d));
        float drop=(.39-.27*position.y)*(.63+anchor.w*.54);
        tint=vec4(.64,.79,.93,drop*fade*climateWeather.y);
        gl_Position=projectionMatrix*view;
      }
    `,
    shade,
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
  const rain = rainCloud(group, { ...u, observer: { value: observer } })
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
      const under =
        observer.y < 0 &&
        Math.abs(observer.z - tunnel.z) < 3.3 &&
        Math.abs(tunnel.along(observer.x) - tunnel.length * 0.5) < tunnel.bore * 0.5
      lamps.visible = day.w > 0.001
      rain.visible = w.y > 0.005 && !under
      rain.geometry.instanceCount = [540, 1180, 2100][level]
      birds.visible = life && day.x > 0.27 && w.y < 0.61 && w.w < 0.6 && !under
      birds.geometry.instanceCount = [6, 12, 24][level]
      leaves.visible = life && level > 0 && observer.y < 23 && !under && u.climateWind.value.y > 0.035
      leaves.geometry.instanceCount = level === 2 ? leafCount : Math.ceil(0.54 * leafCount)
      wings.visible =
        life && level > 0 && day.x > 0.79 && w.y < 0.1 && w.w < 0.34 && !under && observer.y < 18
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
