import * as T from 'three'
import { coverShader } from './shelter.js'

// World units survive gltfpack's per-part translation and quantisation matrix.
// Planar coordinates follow the individual facade, even on the angled wings.
function facadeCoordinates(shader) {
  shader.vertexShader =
    'varying vec3 campusPoint; varying vec3 campusNormal;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
    campusPoint = (instanceMatrix*vec4(transformed,1.)).xyz;
    campusNormal = inverseTransformDirection(transformedNormal,viewMatrix);`,
    )
  shader.fragmentShader =
    `
    varying vec3 campusPoint;
    varying vec3 campusNormal;
    float bayRand(vec2 p) {
      vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    vec3 acrossFace(vec3 n) {
      return abs(n.y)>.92 ? vec3(1.,0.,0.) : normalize(vec3(n.z,0.,-n.x));
    }
  ` + shader.fragmentShader
}

export function masonry(maps) {
  const wall = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.015,
    envMap: maps.sky || null,
    envMapIntensity: 0.35,
  })
  wall.onBeforeCompile = (shader) => {
    facadeCoordinates(shader)
    // The mast is part of the merged library mesh. Move the flag and its
    // embroidered stars together in world space after GLB dequantization.
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      #include <project_vertex>
      if (abs(campusPoint.z-4.5)<.43 && campusPoint.y>19.2 && campusPoint.y<23.
          && campusPoint.x>.05 && campusPoint.x<4.8) {
        float u=max(0.,campusPoint.x-.088);
        float wave=sin(2.58*u+.49*campusPoint.y-climateWind.x*3.45);
        float lower=cos(1.4*u-.4*campusPoint.y-climateWind.x*2.46);
        vec3 shift=vec3(-.035*wave*wave,.055*wave+.055*lower,.35*wave+.12*lower);
        gl_Position+=projectionMatrix*viewMatrix*vec4(shift*climateWind.y*min(2.,.57*u),0.);
      }
    `,
    )
    shader.uniforms.finishMap = { value: maps.mineral || maps.road }
    shader.uniforms.nativeGrain = { value: maps.mineral ? 1 : 0 }
    shader.uniforms.granite = { value: maps.stone }
    shader.uniforms.grit = { value: maps.road }
    shader.fragmentShader =
      `
      ${coverShader}
      uniform sampler2D finishMap;
      uniform float nativeGrain;
      uniform sampler2D granite;
      uniform sampler2D grit;
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
      vec3 nWall=normalize(campusNormal);
      vec3 uWall=acrossFace(nWall);
      vec2 uvWall=vec2(dot(uWall,campusPoint),abs(nWall.y)>.92?campusPoint.z:campusPoint.y);
      float heightWall=campusPoint.y;
      float rangeWall=length(vViewPosition);
      float vertical=1.-smoothstep(.12,.8,abs(nWall.y));
      float surfaceLuma=dot(diffuseColor.rgb,vec3(.21,.72,.07));
      float stoneWall=smoothstep(.28,.55,surfaceLuma);
      float nearWall=1.-smoothstep(28.,88.,rangeWall);
      vec2 moduleSize=vec2(1.23,.62);
      // Keep courses parallel along a bay and filter thin joints in the distance.
      vec2 courses=uvWall/moduleSize;
      vec2 edgeWall=abs(fract(courses+.5)-.5)*moduleSize;
      vec2 footprint=max(fwidth(uvWall),vec2(.001));
      vec2 groove=1.-smoothstep(vec2(.001),vec2(.005)+.68*footprint,edgeWall);
      groove*=min(vec2(1.),.012/footprint)*nearWall*vertical;
      float pointing=max(groove.x,groove.y);
      float panel=bayRand(floor(courses))-.5;
      // Narrow darkening under the horizontal return of each cladding panel.
      float drip=(1.-smoothstep(.006,.047+footprint.y,mod(uvWall.y,moduleSize.y)))
         *nearWall*vertical*stoneWall*min(1.,.027/footprint.y);
      vec2 st=uvWall*vec2(.47,.42);
      vec3 mineral=texture2D(grit,st).rgb;
      float granules=texture2D(finishMap,uvWall/2.4).r;
      float aggregate=(granules-mix(.095,.5,nativeGrain));
      float patina=texture2D(granite,uvWall*vec2(.083,.036)).g;
      float streak=texture2D(grit,uvWall*vec2(.433,.039)).g;
      float dust=1.-smoothstep(.13,1.38,heightWall+1.9*streak-.5*patina);
      float rough=clamp((mineral.g-.095)*2.9+aggregate*1.18,-.27,.27);
      vec3 worn=mix(vec3(1.),vec3(.65,.595,.49),dust*vertical);
      diffuseColor.rgb*=worn*(.998+.52*rough+.088*panel*nearWall*vertical-.23*pointing-.071*drip);
      diffuseColor.rgb*=clamp(1.01+.24*(patina-.19)+.31*(streak-.1),.87,1.09);
      // Exposed eaves, roofs and horizontal ledges. Let rain streak down
      // the walls without coating vertical facades or covered floors in snow.
      float roofSnow=0.;
      if(climateSurface.y>.01 && nWall.y>.46){
        float exposed=smoothstep(-1.45,-.22,heightWall-coverHeight(campusPoint.xz));
        roofSnow=exposed*smoothstep(.46,.92,nWall.y)*smoothstep(.14,.96,climateSurface.y+.65*rough);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.86,.97)*(.94+.26*rough),.92*roofSnow);
      }
      diffuseColor.rgb*=1.-climateWeather.z*(1.-roofSnow)*(.078+.14*streak);
      float relief=.0016*rough+.0023*aggregate-.0028*pointing;
      if(cinema>.5){
        float seep=smoothstep(.095,.23,streak+.36*patina)*vertical;
        float moisture=seep*(.16+.55*climateWeather.z)+.24*dust;
        diffuseColor.rgb*=1.-moisture*vec3(.15,.16,.18);
        relief=relief*1.47+.00084*mineral.b-.0016*seep;
      }
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
      roughnessFactor=clamp(.84-.14*stoneWall+.32*rough+.13*pointing-.13*climateWeather.z+.22*roofSnow,.4,.95);
      roughnessFactor-=cinema*stoneWall*(.064+.14*climateWeather.z)*(1.-roofSnow);
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
          // Attenuate the static daytime sky probe. Warm grazers wash the
          // southwest portal, particularly the stone below the calligraphy.
          outgoingLight*=mix(vec3(.54,.63,.75),vec3(1.),climateDay.x);
          if (climateDay.w>.001 && abs(campusPoint.z-426.)<8. && abs(campusPoint.x)<38.) {
            float beam=.35+.65*pow(.5+.5*cos(campusPoint.x*.58),1.8);
            float wash=.15+.73*smoothstep(.1,13.,heightWall);
            outgoingLight+=climateDay.w*diffuseColor.rgb*vec3(.91,.56,.21)*wash*beam;
          }
          #include <opaque_fragment>`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
      // Perturb in view space without tangent attributes on every GLB.
      vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
      vec3 r1=cross(sy,normal),r2=cross(normal,sx);
      float det=dot(sx,r1);
      vec3 grad=(dFdx(relief)*r1+dFdy(relief)*r2)*sign(det)/max(abs(det),.000001);
      normal=normalize(normal-clamp(grad,vec3(-.22),vec3(.22))*nearWall);
    `,
        )
  }
  return wall
}

// Render a real environment around the lake and another under the boulevard
// canopy. Each is captured only at startup, without sampling its own target.
export function captureCampus(renderer, scene, keep, quality) {
  const hdr = renderer.extensions.has('EXT_color_buffer_float')
  const cached = renderer.shadowMap.needsUpdate
  renderer.shadowMap.needsUpdate = true
  function photo(x, y, z) {
    const rt = keep(
      new T.WebGLCubeRenderTarget(quality === 0 ? 96 : 320, {
        type: hdr ? T.HalfFloatType : T.UnsignedByteType,
        generateMipmaps: true,
        minFilter: T.LinearMipmapLinearFilter,
      }),
    )
    const lens = new T.CubeCamera(0.6, 1200, rt)
    lens.position.set(x, y, z)
    lens.update(renderer, scene)
    return rt.texture
  }
  try {
    const shore = photo(10, 6, 79)
    renderer.shadowMap.needsUpdate = false
    const trees = quality === 0 ? shore : photo(7, 5.8, 189)
    return { shore, trees, hdr }
  } finally {
    renderer.shadowMap.needsUpdate = cached
  }
}

// A small local cube augments the two campus-wide probes. Work on one face
// per frame and publish only a complete cube, never the active render target.
export function localReflections(scene, renderer, probes, u) {
  probes.local = { value: null }
  probes.anchor = { value: new T.Vector4() }
  const eye = new T.Vector3(), source = new T.Vector3(), weather = new T.Vector4()
  const delta = new T.Vector4()
  const buffers = []
  let face = 0, next = 0, lens
  function dispose() {
    probes.local.value = null
    probes.anchor.value.w = 0
    for (const rt of buffers) rt.dispose()
    buffers.length = face = next = 0
    lens = null
  }
  function update(camera) {
    if (!u.cinema.value) {
      if (lens) dispose()
      return
    }
    const position = camera.position
    if (position.y > 36) return
    if (!face) {
      if (lens && eye.distanceToSquared(position) < 28 ** 2 && source.dot(u.towardSun.value) > .998 &&
          delta.copy(weather).sub(u.climateWeather.value).lengthSq() < .055) return
      if (!lens) {
        for (let i = 0; i < 2; i++)
          buffers.push(new T.WebGLCubeRenderTarget(160, {
            type: renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType,
          }))
        lens = new T.CubeCamera(.85, 590, buffers[0])
        lens.coordinateSystem = renderer.coordinateSystem
        lens.updateCoordinateSystem()
      }
      eye.copy(position)
      source.copy(u.towardSun.value)
      weather.copy(u.climateWeather.value)
      lens.position.copy(eye)
      lens.position.y += 2.3
      lens.updateMatrixWorld(true)
    }
    const cached = renderer.shadowMap.needsUpdate
    const target = renderer.getRenderTarget()
    try {
      renderer.shadowMap.needsUpdate = false
      renderer.setRenderTarget(buffers[next], face)
      renderer.render(scene, lens.children[face])
    } finally {
      renderer.setRenderTarget(target)
      renderer.shadowMap.needsUpdate = cached
    }
    if (++face === 6) {
      probes.local.value = buffers[next].texture
      probes.anchor.value.set(lens.position.x, lens.position.y, lens.position.z, 1)
      next = 1 - next
      face = 0
    }
  }
  return { update, dispose }
}

export function glazing(maps) {
  const glass = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.18 })
  glass.onBeforeCompile = (shader) => {
    facadeCoordinates(shader)
    shader.uniforms.waterfront = maps.probes.shore
    shader.uniforms.greens = maps.probes.trees
    shader.uniforms.loaded = maps.probes.ready
    shader.uniforms.streetCube = maps.probes.local ?? { value: null }
    shader.uniforms.streetAnchor = maps.probes.anchor ?? { value: new T.Vector4() }
    shader.fragmentShader =
      'uniform samplerCube streetCube; uniform vec4 streetAnchor;\n' +
      'uniform samplerCube waterfront; uniform samplerCube greens; uniform float loaded;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 N=normalize(campusNormal);
      vec3 along=acrossFace(N);
      vec3 dir=normalize(cameraPosition-campusPoint);
      float incidence=clamp(dot(N,dir),.0,1.);
      vec2 pane=vec2(dot(campusPoint,along)/1.62,campusPoint.y/3.76);
      vec2 bay=floor(pane);
      float pick=bayRand(bay);
      vec3 ray=reflect(-dir,N);
      ray.xz+=along.xz*(pick-.5)*.018;
      ray.xz += .003*vec2(sin(13.*pane.x+5.*pane.y),cos(16.*pane.x));
      float garden=smoothstep(116.,217.,campusPoint.z);
      vec3 reflection=mix(textureCube(waterfront,ray,.25).rgb,textureCube(greens,ray,.15).rgb,garden);
      vec3 offset=campusPoint-streetAnchor.xyz;
      float localWeight=cinema*streetAnchor.w*(1.-smoothstep(19.,53.,length(offset)));
      vec3 localLight=vec3(0.);
      if(localWeight>.001){
        // Intersect the reflected ray with a street-sized box for parallax.
        vec3 extent=vec3(55.,42.,55.);
        vec3 side=(extent-sign(ray)*offset)/max(abs(ray),vec3(.0001));
        vec3 hit=offset+ray*max(0.,min(side.x,min(side.y,side.z)));
        localLight=textureCube(streetCube,hit).rgb*vec3(.73,.88,1.);
      }
      // Separate reflection from the attenuated light behind the window.
      vec2 back=fract(pane-vec2(dot(dir,along),dir.y)*vec2(.17,.095)/max(incidence,.31));
      float distanceFade=1.-smoothstep(26.,99.,length(vViewPosition));
      float curtain=smoothstep(.54,.64,pick)*step(back.x,.44+.18*pick)*distanceFade;
      float shade=smoothstep(.78,.795,back.y)*step(.47,pick)*distanceFade;
      float roomFade=1.-smoothstep(28.,62.,length(vViewPosition));
      vec3 room=vec3(.038,.035,.026)*(.76+.24*sin(back.x*52.))*curtain;
      room+=vec3(.045,.043,.039)*shade;
      float fresnel=pow(1.-incidence,4.);
      float grayGlass=dot(vec3(.22,.68,.1),reflection);
      vec3 coolSky=mix(vec3(.087,.146,.16),vec3(.37,.53,.66),smoothstep(-.24,.56,ray.y));
      vec3 tinted=mix(mix(vec3(grayGlass),reflection,.53)*vec3(.65,.82,.95),coolSky,.38)*(.89+.19*pick);
      vec3 insideGlass=outgoingLight*(.54+.45*pick)+room*roomFade*climateTint;
      // Recessed sills and a curtain track stay aligned as the viewpoint moves.
      float frameDist=min(min(back.x,1.-back.x),min(back.y,1.-back.y)*2.3);
      float reveal=(1.-smoothstep(.012,.086,frameDist))*distanceFade;
      insideGlass*=1.-.34*reveal;
      float ratio=clamp(.29+.53*fresnel+.13*smoothstep(1.,6.,campusPoint.y)
        +.095*(pick-.5)-.06*curtain,.18,.88);
      vec3 surroundings=mix(tinted*climateTint,localLight,.83*localWeight);
      outgoingLight=mix(insideGlass,surroundings,loaded*ratio);
      if (climateDay.w>.001) {
        // Light adjacent panes as one room, with stochastic occupancy and
        // warm or cool interiors behind curtains. Preserve silhouettes.
        float roomId=bayRand(floor(pane/vec2(2.3,1.))+vec2(3.,17.));
        float lit=step(.61,roomId)*smoothstep(.46,2.2,campusPoint.y)*climateDay.w;
        vec3 glow=mix(vec3(1.,.62,.26),vec3(.77,.84,1.),step(.91,roomId));
        float strip=.83+.32*smoothstep(.42,.87,back.y);
        outgoingLight+=lit*glow*(.23+.32*pick)*strip*(1.-.67*curtain)*(1.-.84*fresnel);
      }
      #include <opaque_fragment>
      gl_FragColor.a=1.-cinema*loaded*(.064+.17*fresnel)*(1.-.75*climateDay.w);`,
      )
  }
  return glass
}
