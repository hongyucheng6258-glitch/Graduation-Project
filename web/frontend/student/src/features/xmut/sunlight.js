import * as T from 'three'
import { atmosphere, applyAtmosphere, skyInputs } from './climateState.js'
import { applyDaylight, lightingMode } from './lightmaps.js'

// The two light projections surround the walker, not the centre of the map.
// A turn in place thus does not need to redraw either shadow atlas.
// The near cascade spans 66 m and 315 m of depth. Estimate blocker distance
// in metres, then project the solar disc onto the receiver for the PCF taps.
const blockerSearch = `
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS == 2
  float solarRadius(sampler2D atlas, vec3 uvz, float size, float bias) {
    vec2 ring=vec2(.71,.36);
    float total=0., blockers=0.;
    for(int tap=0;tap<8;tap++) {
      vec2 off=ring*(1.+.91*float(tap))/size;
      float d=unpackRGBAToDepth(texture2D(atlas,uvz.xy+off));
      float behind=(uvz.z+bias-d)*315.;
      float w=smoothstep(.085,.32,behind);
      blockers+=w;
      total+=w*behind;
      ring=mat2(-.737369,.67549,-.67549,-.737369)*ring;
    }
    float separation=total/max(1.,blockers);
    return clamp(.9+separation*.00465*size/66.,.9,4.6);
  }
  #endif
`
const atlasShader = T.ShaderChunk.lights_fragment_begin.replace(
  /directLight\.color \*= [^;]*getShadow\( directionalShadowMap\[ i \][^;]*;/,
  `#if NUM_DIR_LIGHT_SHADOWS == 2
    #if UNROLLED_LOOP_INDEX == 0
      if (directLight.visible && receiveShadow) {
        vec3 uvShadow=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;
        float edgeCascade=max(abs(uvShadow.x-.5),abs(uvShadow.y-.5));
        float fadeCascade=smoothstep(.405,.485,edgeCascade);
        float closeShade=1.;
        float farShade=1.;
        if(fadeCascade<1.) {
          float radius=directionalLightShadow.shadowRadius;
          if(cinema>.5) radius=solarRadius(directionalShadowMap[0],uvShadow,
            directionalLightShadow.shadowMapSize.x,directionalLightShadow.shadowBias);
          closeShade=getShadow(directionalShadowMap[0],directionalLightShadow.shadowMapSize,
            directionalLightShadow.shadowBias,radius,vDirectionalShadowCoord[0]);
        }
        if(fadeCascade>0.) farShade=getShadow(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,
          directionalLightShadows[1].shadowBias,directionalLightShadows[1].shadowRadius,vDirectionalShadowCoord[1]);
        directLight.color*=mix(closeShade,farShade,fadeCascade);
      }
    #endif
  #else
    $&
  #endif`,
)

// Preserve each material's shader and cache identity. Do not patch Three's
// global chunks, as the student app can mount other scenes on the same page.
export function useCascades(scene, root = scene) {
  const state = atmosphere(scene)
  root.traverse(({ material: m, name, geometry, isInstancedMesh }) => {
    // Blender exports quantized palm levels and bicycle rims on the same
    // material. Normalize a radial bend mask separately for each geometry.
    if (m?.userData?.windFrond && geometry && !geometry.attributes.frondWeight) {
      const p = geometry.attributes.position
      const weights = new Uint8Array(p.count)
      if (name.startsWith('SM_Palm_frond_')) {
        geometry.computeBoundingBox()
        const { max, min } = geometry.boundingBox
        const x = (max.x + min.x) * 0.5,
          z = (max.z + min.z) * 0.5
        const extent = Math.max(max.x - min.x, max.z - min.z) * 0.5
        for (let i = 0; i < p.count; i++) {
          const radial = Math.hypot(p.getX(i) - x, p.getZ(i) - z)
          weights[i] = 255 * T.MathUtils.smoothstep(radial, 0.16 * extent, 0.97 * extent)
        }
      }
      geometry.setAttribute('frondWeight', new T.Uint8BufferAttribute(weights, 1, true))
    }
    // Only tint cutout scenery. Labels and the navigation overlay stay legible.
    const unlit = m?.isMeshBasicMaterial && m.map && m.alphaTest > 0 && !m.transparent
    if (
      !m?.userData ||
      m.userData.cascades ||
      !(unlit || m.isMeshLambertMaterial || m.isMeshStandardMaterial || m.isMeshPhongMaterial)
    )
      return
    const key = m.customProgramCacheKey()
    const original = m.onBeforeCompile
    const mode = lightingMode(state.lightmaps, geometry, key, isInstancedMesh)
    m.customProgramCacheKey = () => key + '-campus-sun-' + mode
    m.onBeforeCompile = function (shader, renderer) {
      original.call(this, shader, renderer)
      if (!unlit)
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n' + blockerSearch)
          .replace('#include <lights_fragment_begin>', atlasShader)
      applyAtmosphere(shader, state, key, unlit)
      applyDaylight(shader, state.lightmaps, mode, unlit)
    }
    m.userData.cascades = true
  })
}

export function sunlight(scene) {
  // The second directional light supplies only a shadow matrix and a depth map.
  const lamps = [new T.DirectionalLight(0xffebce, 3.36), new T.DirectionalLight(0xffffff, 0)]
  const source = atmosphere(scene).uniforms.towardSun.value.clone()
  const right = new T.Vector3().crossVectors(T.Object3D.DEFAULT_UP, source).normalize()
  const up = new T.Vector3().crossVectors(source, right)
  const anchor = new T.Vector3()
  let stale = true
  const farCentre = new T.Vector2(Infinity, Infinity)
  for (const [i, lamp] of lamps.entries()) {
    scene.add(lamp, lamp.target)
    lamp.castShadow = true
    const s = lamp.shadow
    s.autoUpdate = false
    s.normalBias = i ? 0.098 : 0.023
    s.radius = i ? 1.33 : 1.64
    s.bias = i ? -0.00021 : -0.000095
  }
  function configure(level, ultra = false) {
    for (const [i, lamp] of lamps.entries()) {
      const s = lamp.shadow
      const radius = i ? 151 : level === 0 ? 39 : 33
      const size = i ? [512, 1024, 1536][level] : ultra ? 3072 : [1024, 1536, 2048][level]
      Object.assign(s.camera, {
        left: -radius,
        right: radius,
        top: radius,
        bottom: -radius,
        near: 3,
        far: i ? 560 : 318,
      })
      s.camera.updateProjectionMatrix()
      if (s.mapSize.width !== size) {
        s.map?.dispose()
        s.map = null
        s.mapSize.set(size, size)
      }
    }
    stale = true
  }
  function follow(x, z) {
    for (const [i, lamp] of lamps.entries()) {
      if (i) {
        if (!stale && (farCentre.x - x) ** 2 + (farCentre.y - z) ** 2 < 24 ** 2) continue
        farCentre.set(x, z)
      }
      const step = (lamp.shadow.camera.right * 2) / lamp.shadow.mapSize.width
      anchor.set(x, 0, z)
      for (const axis of [right, up]) {
        const d = axis.dot(anchor)
        anchor.addScaledVector(axis, Math.round(d / step) * step - d)
      }
      lamp.target.position.copy(anchor)
      lamp.position.copy(anchor).addScaledVector(source, i ? 290 : 170)
      lamp.shadow.needsUpdate = true
    }
    stale = false
  }
  return {
    lamps,
    follow,
    configure,
    // Quantize changes to the solar path as well as camera translation.
    // A stationary observer should not trigger two shadow passes every frame.
    orient(direction, x, z) {
      if (source.distanceToSquared(direction) < 0.00003) return false
      source.copy(direction)
      right.crossVectors(T.Object3D.DEFAULT_UP, source).normalize()
      up.crossVectors(source, right)
      stale = true
      follow(x, z)
      return true
    },
    invalidate() {
      stale = true
    },
    dispose() {
      for (const l of lamps) l.shadow.dispose()
    },
  }
}

// Match the brightest part of the existing panorama to the shadow direction.
// The sky stays at optical infinity in both the main view and reflection cameras.
export function horizon(scene, sky) {
  sky.wrapS = T.RepeatWrapping
  sky.needsUpdate = true
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { clouds: { value: sky }, ...atmosphere(scene).uniforms },
    vertexShader: `
      varying vec3 sight;
      void main(){
        sight=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
      }
    `,
    fragmentShader: `
      varying vec3 sight;
      uniform sampler2D clouds;
      ${skyInputs}
      float skyHash(vec2 p){
        vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      void main(){
        vec3 v=normalize(sight);
        float day=climateDay.x;
        float dusk=climateDay.y;
        float night=climateDay.z;
        float cover=climateWeather.x;
        float alignment=max(0.,dot(v,towardSun));
        float moonAngle=max(0.,dot(v,-towardSun));
        float height=clamp(v.y,0.,1.);
        float horizon=1.-smoothstep(-.035,.215,v.y);
        vec2 uv=vec2(atan(v.z,v.x)*.159154943+.5-.325,
                     asin(clamp(v.y,-1.,1.))*.318309886+.5);
        uv.y+=.032*pow(alignment,4.);
        uv.x+=climateWind.z;
        // A fixed LOD avoids a seam at longitude wrap.
        vec3 photo=textureLod(clouds,uv,0.).rgb*vec3(.91,1.025,1.13);
        float cloud=smoothstep(.128,.57,photo.r);
        float white=pow(max(0.,photo.r),2.);
        vec3 sky=photo;
        if(cover>.001) {
          float veil=textureLod(clouds,vec2(.37-uv.x*.999,uv.y*.87+.072),1.).r;
          vec3 highCloud=mix(vec3(.24,.318,.39),vec3(.71,.768,.81),clamp(.83*veil+.37*cloud,0.,1.));
          sky=mix(sky,highCloud*(1.-.35*climateWeather.y),cover);
          sky=mix(sky,vec3(.56,.64,.71),climateSurface.x*.52);
        }
        vec3 duskSky=mix(vec3(.122,.168,.34),vec3(.98,.375,.122),pow(1.-height,2.7));
        duskSky+=vec3(.62,.255,.094)*cloud*(1.-height);
        sky=mix(sky,duskSky,dusk*(1.-cover)*.84);
        if(cinema>.5) {
          // Keep the upper sky cool while lower clouds catch the setting sun.
          float edge=4.*cloud*(1.-cloud);
          float glow=dusk*(1.-cover);
          float air=exp(-height*3.8);
          sky*=mix(vec3(1.),vec3(.69,.84,.98),smoothstep(.08,.71,height)*(1.-cloud)*(1.-cover));
          sky+=vec3(.69,.215,.027)*glow*air*(.66+.58*cloud+alignment);
          sky+=vec3(.44,.224,.084)*edge*glow*(.17+.83*alignment);
          sky+=vec3(7.,4.96,2.8)*smoothstep(.999958,.999988,alignment)*(1.-cover);
        }
        vec3 midnight=mix(vec3(.019,.041,.105),vec3(.0016,.0042,.015),smoothstep(0.,.81,height));
        midnight+=vec3(.007,.012,.021)*cloud*(.4+.6*cover);
        sky=mix(midnight,sky,day);
        sky=mix(sky,climateHorizon,horizon*.66);
        sky+=mix(vec3(1.,.91,.74),vec3(1.,.43,.13),dusk)*day*(1.-cover)*
             (.17*white+.31*pow(alignment,13.)+2.6*pow(alignment,780.)+1.4*smoothstep(.99989,.99998,alignment));
        if(night>.001){
          // Stereographic projection, continuous over the zenith and longitude seam.
          vec2 cells=v.xz*119./(1.+height);
          float stars=skyHash(floor(cells));
          vec2 offset=fract(cells)-.5;
          float light=step(.971,stars)*exp(-220.*dot(offset,offset));
          vec3 glow=vec3(.23,.41,.76)*(.14*pow(moonAngle,88.)+1.8*smoothstep(.99976,.99994,moonAngle));
          sky+=night*(1.-cover)*(glow+light*(.42-.39*cloud)*smoothstep(.05,.33,height));
        }
        if(climateRainbow>.001){
          // A faint rain-cleared arc around the antisolar point.
          float a=dot(-towardSun,v);
          vec3 d=(vec3(.741,.753,.765)-a)*103.;
          sky+=.091*climateRainbow*exp(-d*d)*day*smoothstep(.01,.12,height);
        }
        sky=mix(sky,climateHorizon,climateWeather.w*(.36+.61*horizon));
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const dome = new T.Mesh(new T.BoxGeometry(2, 2, 2), mat)
  dome.frustumCulled = false
  dome.renderOrder = 1000
  scene.add(dome)
}
