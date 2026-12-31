import * as T from 'three'
import { randomSequence } from './grounds.mjs'
import { coverShader } from './shelter.js'

// Seamless shallow depressions. Keeping their heights fixed in world space
// lets the water line recede without swimming as the observer moves.
export function basinMap() {
  const n = 256
  const random = randomSequence(8157)
  const values = new Float32Array(n * n)
  const pixels = new Uint8Array(n * n)
  const smooth = (x) => x * x * (3 - 2 * x)
  for (const [size, weight] of [
    [8, 0.46],
    [16, 0.26],
    [32, 0.15],
    [64, 0.085],
    [128, 0.045],
  ]) {
    const tile = Float32Array.from({ length: size * size }, random)
    const scale = size / n
    for (let j = 0; j < n; j++) {
      const v = j * scale,
        y = Math.floor(v),
        f = smooth(v - y)
      const row = y * size,
        next = ((y + 1) % size) * size
      for (let i = 0; i < n; i++) {
        const u = i * scale,
          x = Math.floor(u),
          g = smooth(u - x),
          right = (x + 1) % size
        const a = tile[row + x] * (1 - g) + tile[row + right] * g
        const b = tile[next + x] * (1 - g) + tile[next + right] * g
        values[i + j * n] += (a * (1 - f) + b * f) * weight
      }
    }
  }
  for (let i = 0; i < values.length; i++) pixels[i] = Math.round(255 * values[i])
  const map = new T.DataTexture(pixels, n, n, T.RedFormat)
  map.name = 'XMUT surface relief'
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = map.needsUpdate = true
  return map
}

// A stochastic, bounded ring in each cell. Offset the centres and restart
// their clocks at different times, including a quiet interval between drops.
export const rippleShader = `
  vec3 rainRing(vec2 p,float time) {
    vec2 cell=floor(p);
    vec3 seed=fract(cell.xyx*vec3(.1031,.103,.0973));
    seed+=dot(seed,seed.yzx+33.33);
    vec3 rnd=fract((seed.xxy+seed.yzz)*seed.zyx);
    vec2 delta=fract(p)-.5-(rnd.xy-.5)*.38;
    float r=max(length(delta),.0001);
    float t=fract(time*(.79+.46*rnd.y)+rnd.z);
    float radius=(.24+.085*rnd.x)*t;
    float dx=r-radius;
    float fade=(1.-smoothstep(.32,.87,t))*smoothstep(0.,.058,t);
    float wave=sin(dx*128.)*(1.-smoothstep(.0,.074,abs(dx+.025)))*fade;
    float hit=(1.-smoothstep(.008,.047,r))*(1.-smoothstep(.0,.15,t));
    return vec3(delta/r*wave,hit+(.1+.23*rnd.z)*max(0.,wave));
  }
`

// Applied after the base surface shader. The lawn absorbs water, wooden
// planks drain between boards, and hard surfaces collect water by the kerb.
export function pavement(shader, kind) {
  const lawn = kind === 'lawn' || kind === 'turf'
  const wood = kind === 'planks'
  const road = kind === 'road'
  const underSnow = lawn ? '.38' : road ? '.65' : wood ? '.57' : '.61'
  const retention = lawn ? '0.' : wood ? '.23' : '1.'
  shader.fragmentShader =
    `
    uniform sampler2D streetField;
    uniform sampler2D soleMap;
    uniform vec4 soleWindow;
    uniform vec3 stepWaves[3];
    uniform sampler2D basinField;
    uniform sampler2D pavementMirror;
    uniform mat4 mirrorMatrix;
    uniform float mirrorWeight;
    ${coverShader}
    ${rippleShader}
    ` +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      float weatherExposure=0.;
      float snowMask=0.;
      float trough=0.;
      float reliefNoise=0.;
      float flatGround=0.;
      vec3 viewRay=(vec4(-vViewPosition,0.)*viewMatrix).xyz;
      float groundY=viewRay.y+cameraPosition.y;
      if (climateWeather.z>0. || climateSurface.y>0.) {
        float up=abs((vec4(normalize(vNormal),0.)*viewMatrix).y);
        float topFace=smoothstep(.55,.91,up);
        flatGround=smoothstep(.988,.9992,up);
        float skyGap=groundY-coverHeight(siteXZ);
        weatherExposure=topFace*smoothstep(-2.,-.28,skyGap);
        vec2 broad=siteXZ*vec2(.031,.043);
        float hollow=texture2D(basinField,broad).r;
        float detail=texture2D(basinField,mat2(.043,.109,-.109,.043)*siteXZ).r;
        float pores=texture2D(roadNoise,siteXZ*.81).r;
        reliefNoise=clamp((pores-.083)*3.,-.3,.37);
        trough=.68*hollow+.32*detail+.12*(1.-contact.b)+.086*reliefNoise;
        float wet=climateWeather.z*weatherExposure;
        diffuseColor.rgb*=1.-wet*${lawn ? '.20' : road ? '.46' : '.49'}*(.71+.52*trough);
        if (climateSurface.y>.001){
          float settle=climateSurface.y*(${lawn ? '.92' : '.595'}+.095*contact.r)+.075*smoothstep(.02,.5,climateSurface.y);
          float windrow=.78*(detail-.5)+.78*(hollow-.5)+.22*reliefNoise+.165*(1.-contact.b);
          float opacity=smoothstep(${underSnow}-.16,${underSnow}+.23,settle+windrow);
          snowMask=weatherExposure*opacity*smoothstep(.012,.32,climateSurface.y)*${lawn ? '.94' : road ? '.70' : wood ? '.68' : '.82'};
          vec3 frost=vec3(.79,.895,.998)*(.68+.29*detail+.24*reliefNoise+.2*hollow);
          frost*=mix(.45,1.,contact.r);
          if (soleWindow.w>0.) {
            vec2 pos=(siteXZ-soleWindow.xy)*soleWindow.z;
            vec2 border=abs(pos-.5);
            float fade=1.-smoothstep(.41,.5,max(border.x,border.y));
            float press=textureLod(soleMap,pos,0.).r*fade;
            frost*=1.-.39*press;
            snowMask*=1.-.48*press;
          }
          diffuseColor.rgb=mix(diffuseColor.rgb,frost,snowMask);
        }
      }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      float screenGloss=0.;
      vec2 streetUV=(siteXZ+vec2(384.,710.))/vec2(819.2,1228.8);
      if (climateDay.w>.001) {
        float spill=texture2D(streetField,streetUV).r;
        outgoingLight+=climateDay.w*spill*(diffuseColor.rgb+.095)*vec3(1.19,.793,.389);
      }
      ${
        lawn
          ? ''
          : `
      if(climateWeather.z>.001 && weatherExposure>.01){
        float range=max(.05,length(viewRay));
        vec3 ray=viewRay/range;
        float close=1.-smoothstep(24.,72.,range);
        float waterLevel=climateSurface.z;
        float film=climateWeather.z*weatherExposure*(1.-snowMask);
        float flood=trough+.288*waterLevel;
        float depth=smoothstep(.763,.816,flood)*flatGround*smoothstep(.015,.44,waterLevel)*${retention};
        float grazing=pow(clamp(1.+ray.y,0.,1.),3.);
        float fresnel=.12+.83*grazing;
        screenGloss=cinema*film*close*(.044+.24*depth)*fresnel;
        vec3 skyLight=climateHorizon*(.38+.46*contact.r);
        vec3 reflected=skyLight;
        float impact=0.;
        if (depth>.001 && close>.0) {
          vec2 ripples=vec2(.0);
          float drizzle=climateWeather.y*(1.-smoothstep(8.,23.,range));
          if(drizzle>.001){
            vec3 wave=rainRing(siteXZ*1.51,climateWind.x*1.7);
            if(climateSurface.w>.01)wave+=.83*climateSurface.w*rainRing(siteXZ.yx*2.24+83.,climateWind.x*2.12).yxz;
            ripples=wave.xy*drizzle;
            impact=wave.z*drizzle;
          }
          if(range<7.){
            for(int i=0;i<3;i++){
              float age=stepWaves[i].z;
              if(age>=1.)continue;
              vec2 offset=siteXZ-stepWaves[i].xy;
              float r=length(offset);
              float front=r-.062-.78*age;
              float wave=sin(68.*front)*(1.-smoothstep(.015,.136,abs(front+.03)))*(1.-age);
              ripples+=wave*offset/max(.001,r);
              impact+=.51*max(0.,wave);
            }
          }
          // Use the same cached world-space mirror as the lake. Fade to
          // skylight outside the reflected frustum, or on raised surfaces.
          vec4 clip=mirrorMatrix*vec4(siteXZ.x,.068,siteXZ.y,1.);
          vec2 uv=clip.xy/max(.01,clip.w)*.5+.5;
          float edge=max(abs(uv.x-.5),abs(uv.y-.5));
          float valid=mirrorWeight*(1.-smoothstep(.427,.5,edge))*step(.01,clip.w)*
            (1.-smoothstep(.14,.7,abs(groundY-.068)));
          vec2 wobble=vec2(reliefNoise,trough-.5)*vec2(.01,.024)+ripples*vec2(.009,.028);
          vec3 mirror=texture2D(pavementMirror,uv+wobble).rgb;
          reflected=mix(skyLight,mirror,valid*close);
          if(climateDay.w>.0){
            vec2 d=ray.xz/vec2(819.2,1228.8);
            float glow=texture2D(streetField,streetUV+d*min(16.,range*2.4)).r;
            reflected+=glow*climateDay.w*vec3(1.21,.57,.19)*(.76+1.65*impact);
          }
        }
        float sheen=pow(max(0.,dot(ray*vec3(1.,-1.,1.),towardSun)),68.)*climateDay.x*(1.-climateWeather.x);
        vec3 damp=outgoingLight+skyLight*(.021+.108*grazing)*film;
        vec3 pool=outgoingLight*.42+reflected*(.24+.76*fresnel);
        pool+=vec3(.56,.74,.88)*impact*(.1+.34*climateDay.x);
        outgoingLight=mix(damp,pool,depth*film*(.47+.53*close));
        outgoingLight+=vec3(1.,.79,.46)*(.46+depth)*film*sheen;
      }
      `
      }
      #include <opaque_fragment>
      gl_FragColor.a=1.-screenGloss;`,
      )
}
