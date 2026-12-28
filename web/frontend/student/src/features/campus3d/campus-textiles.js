import * as T from 'three'

// Start with a flat normal so slow texture decoding cannot delay exploration.
// URL imports let Vite fingerprint the local decoder for offline deployments.
export function loadTextiles(art, renderer, invalidate) {
  const flat = art.keep(new T.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1))
  flat.needsUpdate = true
  const atlas = (art.maps.textiles = { value: flat })
  let disposed = false
  art.keep({
    dispose() {
      disposed = true
    },
  })
  async function load() {
    const [{ KTX2Loader }, { default: script }, { default: wasm }] = await Promise.all([
      import('three/addons/loaders/KTX2Loader.js'),
      import('three/examples/jsm/libs/basis/basis_transcoder.js?url'),
      import('three/examples/jsm/libs/basis/basis_transcoder.wasm?url'),
    ])
    if (disposed) return
    const manager = new T.LoadingManager()
    manager.setURLModifier((url) =>
      url === 'basis_transcoder.js' ? script : url === 'basis_transcoder.wasm' ? wasm : url,
    )
    const loader = new KTX2Loader(manager).detectSupport(renderer).setWorkerLimit(1)
    try {
      const texture = await loader.loadAsync('/models/campus/relief.ktx2')
      if (disposed) {
        texture.dispose()
        return
      }
      texture.colorSpace = T.NoColorSpace
      atlas.value = art.keep(texture)
      invalidate()
    } finally {
      loader.dispose()
    }
  }
  return () =>
    load().catch(() => {
      if (!disposed) console.warn('人物细节贴图不可用，已使用基础材质')
    })
}

// Packed tangent offsets (RG) and cavity (B). Sample with continuous gradients
// across tile boundaries. Face coordinates stay in bind space while the head turns.
export function shadeTextiles(shader, atlas, kind) {
  shader.uniforms.relief = atlas
  shader.uniforms.weave = { value: kind === 'cream' ? 1 : kind === 'denim' ? 2 : 3 }
  shader.fragmentShader =
    'uniform sampler2D relief;uniform float weave;\n' +
    shader.fragmentShader
      .replace(
        '#include <roughnessmap_fragment>',
        `
      float clothZone=part==1.?0.:(part==2.?weave:2.);
      vec2 tile=vec2(mod(clothZone,2.),1.-floor(clothZone*.5));
      vec2 clothUV=fabricCoord.xy*(part==1.?15.:3.65);
      vec2 dx=dFdx(clothUV), dy=dFdy(clothUV);
      vec3 texel=vec3(0.);
      float nearFade=1.-smoothstep(2.6,6.1,length(vViewPosition));
      if(part>=1. && part<=4. && nearFade>0.){
        vec2 atlasUV=(tile+.014+.972*fract(clothUV))*.5;
        texel=(textureGrad(relief,atlasUV,.486*dx,.486*dy).rgb-.502)*nearFade;
        diffuseColor.rgb*=1.+texel.b*(part==1.?.23:.88);
      }
      #include <roughnessmap_fragment>
      if(part==1.){
        roughnessFactor=.58-.27*texel.b;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.29,.55,.16))),.095);
      }
      if(part==2.)roughnessFactor=.84-.14*texel.b;
    `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      vec3 ax=dFdx(-vViewPosition),ay=dFdy(-vViewPosition);
      vec3 across=cross(ay,normal),along=cross(normal,ax);
      vec3 tx=across*dx.x+along*dy.x,ty=across*dx.y+along*dy.y;
      float scale=inversesqrt(max(max(dot(tx,tx),dot(ty,ty)),1.e-15));
      normal=normalize(normal+(tx*texel.r-ty*texel.g)*scale*(part==1.?.24:.43));
    `,
      )
      .replace(
        '#include <lights_fragment_end>',
        `
      #include <lights_fragment_end>
      // A narrow wrap term at the skin terminator approximates warm scattered light.
      // Scale with received irradiance, preserving tree shadows and night exposure.
      #if NUM_DIR_LIGHTS > 0
        float ndl=dot(normal,directionalLights[0].direction);
        float edge=1.-saturate(dot(normal,normalize(vViewPosition)));
        if(part==1. || part==7.){
          float wrap=(1.-smoothstep(.02,.58,abs(ndl)))*.21;
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*directionalLights[0].color*
            vec3(.103,.055,.037)*(wrap+edge*edge*.31);
          reflectedLight.directDiffuse*=.89;
        }else if(part==6.||part==2.||part==3.){
          reflectedLight.indirectDiffuse+=directionalLights[0].color*
            (diffuseColor.rgb+.038)*edge*edge*max(0.,.18-ndl)*.13;
        }
      #endif
    `,
      )
}
