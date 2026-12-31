import * as T from 'three'

// All passes operate in linear scene space until the final AgX display transform.
// Store positive view depth in history alpha so uncovering an object cannot drag
// its old colour onto the background.
const inputs = `
  varying vec2 st;
  uniform sampler2D source, zMap;
  uniform vec2 pixel, clip, perspective, principal;
  uniform mat4 eyeWorld;
  float viewDepth(vec2 uv) {
    // The ray may leave the viewport in a different iteration per pixel.
    // These render targets have one level, so no implicit gradients are needed.
    float z=textureLod(zMap,uv,0.).r;
    return clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
  }
  vec3 viewRay(vec2 uv) {
    return mat3(eyeWorld)*vec3((uv*2.-1.+principal)*perspective,-1.);
  }
  const vec3 weights=vec3(.2126,.7152,.0722);
`

const temporal =
  inputs +
  `
  uniform sampler2D previous;
  uniform mat4 lastView;
  uniform float valid;
  // Glass and puddles reserve part of the opaque alpha channel for a
  // reflection weight. Keep probe/planar colour on misses and at the border.
  vec2 projectEye(vec3 position) {
    return .5+.5*(position.xy/(-position.z*perspective)-principal);
  }
  vec3 screenReflection(vec3 p, vec3 n, vec3 base, float weight) {
    if(weight<.02 || -p.z>64. || dot(n,n)<1.e-15) return base;
    n=normalize(n);
    vec3 ray=reflect(normalize(p),n);
    p+=n*.053;
    float lo=.07;
    for(int i=1;i<=16;i++) {
      float hi=.14+float(i*i)*.115;
      vec3 q=p+ray*hi;
      if(q.z>-.2) break;
      vec2 uv=projectEye(q);
      float edge=max(abs(uv.x-.5),abs(uv.y-.5));
      if(edge>=.497) break;
      float gap=-q.z-viewDepth(uv);
      if(gap>0.) {
        if(gap>1.1+.16*hi) break;
        for(int k=0;k<4;k++) {
          float mid=(lo+hi)*.5;
          q=p+ray*mid;
          uv=projectEye(q);
          if(-q.z>viewDepth(uv)) hi=mid;
          else lo=mid;
        }
        float confidence=(1.-smoothstep(.38,.49,edge))*(1.-smoothstep(.13,.75,abs(-q.z-viewDepth(uv))));
        confidence*=smoothstep(.15,1.,hi)*(1.-smoothstep(17.,30.,hi));
        return mix(base,textureLod(source,uv,0.).rgb,confidence*weight);
      }
      lo=hi;
    }
    return base;
  }
  void main() {
    float d=viewDepth(st);
    vec4 material=texture2D(source,st);
    vec3 p=vec3((st*2.-1.+principal)*perspective,-1.)*d;
    vec3 c=screenReflection(p,cross(dFdx(p),dFdy(p)),material.rgb,clamp(1.-material.a,0.,.28));
    vec4 old=lastView*vec4(eyeWorld[3].xyz+viewRay(st)*d,1.);
    vec2 uv=old.xy/max(old.w,.001)*.5+.5;
    if(valid>.5 && old.w>0. && all(lessThan(abs(uv-.5),vec2(.5)))) {
      vec4 h=texture2D(previous,uv);
      float delta=abs(h.a-old.w);
      float trust=1.-smoothstep(.006,.033,delta/max(1.,old.w));
      vec3 a=texture2D(source,st+vec2(pixel.x,0.)).rgb;
      vec3 b=texture2D(source,st-vec2(pixel.x,0.)).rgb;
      vec3 e=texture2D(source,st+vec2(0.,pixel.y)).rgb;
      vec3 f=texture2D(source,st-vec2(0.,pixel.y)).rgb;
      vec3 lo=min(c,min(min(a,b),min(e,f)));
      vec3 hi=max(c,max(max(a,b),max(e,f)));
      vec3 history=clamp(h.rgb,lo,hi);
      float motion=length((uv-st)/pixel);
      float diff=abs(dot(history-c,weights))/(dot(c,weights)+.03);
      float keep=mix(.79,.40,smoothstep(1.,17.,motion))/(1.+diff*1.7);
      c=mix(c,history,trust*keep);
    }
    gl_FragColor=vec4(c,d);
  }
`

// Centre-weighted log luminance, reduced to one pixel on the GPU. Exposure
// evolves in stops and is frozen across all tiles of the same photograph.
const meter =
  inputs +
  `
  uniform sampler2D lastMeter;
  uniform float blend;
  uniform vec4 climateDay;
  void main() {
    float total=0., count=0.;
    for(int i=0;i<10;i++) for(int j=0;j<8;j++) {
      vec2 uv=(vec2(float(i),float(j))+.5)/vec2(10.,8.);
      float w=1.-1.9*dot(uv-.5,uv-.5);
      w*=mix(1.,.25,smoothstep(180.,350.,viewDepth(uv)));
      total+=w*log2(clamp(dot(texture2D(source,uv).rgb,weights),.017,2.2));
      count+=w;
    }
    float target=mix(-4.8,-1.95,climateDay.x);
    float ev=clamp((target-total/count)*.38,-.38,.79);
    float prior=texture2D(lastMeter,vec2(.5)).r;
    gl_FragColor=vec4(mix(prior,ev,blend),0.,0.,1.);
  }
`

// Integrate in-scattering along the eye ray up to the visible surface. Shadow
// lookups use the same two sun projections that illuminate the geometry.
const scatter =
  inputs +
  `
  #include <packing>
  uniform mat4 nearMatrix, farMatrix;
  uniform sampler2D nearAtlas, farAtlas;
  uniform vec4 climateWeather, climateDay;
  uniform vec3 towardSun;
  uniform float sunEnergy;
  float visibility(vec3 point) {
    vec3 q=(nearMatrix*vec4(point,1.)).xyz;
    float light=1.;
    if(max(abs(q.x-.5),abs(q.y-.5))<.49) {
      light=step(q.z-.00012,unpackRGBAToDepth(textureLod(nearAtlas,q.xy,0.)));
    } else {
      q=(farMatrix*vec4(point,1.)).xyz;
      if(max(abs(q.x-.5),abs(q.y-.5))<.49)
        light=step(q.z-.00031,unpackRGBAToDepth(textureLod(farAtlas,q.xy,0.)));
    }
    return light;
  }
  vec3 bright(vec2 uv) {
    vec3 c=texture2D(source,uv).rgb;
    float l=dot(c,weights);
    return min(c,vec3(8.))*smoothstep(.45,1.65,l+climateDay.w*.34);
  }
  void main() {
    vec2 off=pixel*.86;
    vec3 light=(bright(st+off)+bright(st-off)+bright(st+vec2(off.x,-off.y))+bright(st+vec2(-off.x,off.y)))*.25;
    float beam=0.;
    if(sunEnergy>.001) {
      vec3 ray=viewRay(st);
      float distanceToSurface=min(viewDepth(st)*length(ray),92.);
      ray=normalize(ray);
      float phase=pow(max(dot(ray,towardSun),0.),6.);
      float seed=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      float stride=distanceToSurface/16.;
      for(int i=0;i<16;i++) {
        float t=(float(i)+seed)*stride;
        vec3 point=eyeWorld[3].xyz+ray*t;
        float density=exp(-max(point.y-2.,0.)*.058-t*.019);
        beam+=density*visibility(point);
      }
      float haze=.00041+.00052*climateDay.y+.0032*climateWeather.w;
      beam*=stride*sunEnergy*haze*(.28+5.3*phase);
    }
    gl_FragColor=vec4(light,beam);
  }
`

const blur = `
  varying vec2 st;
  uniform sampler2D glow;
  uniform vec2 axis;
  void main() {
    vec4 value=texture2D(glow,st)*.20;
    value+=.26*(texture2D(glow,st-1.4*axis)+texture2D(glow,st+1.4*axis));
    value+=.115*(texture2D(glow,st-3.35*axis)+texture2D(glow,st+3.35*axis));
    value+=.025*(texture2D(glow,st-5.25*axis)+texture2D(glow,st+5.25*axis));
    gl_FragColor=value;
  }
`

// The subpixel sequence is centred so that a static camera stays on axis.
const offsets = [
  [0, -3],
  [-2, 1],
  [2, -1],
  [-3, -2],
  [1, 3],
  [-1, 2],
  [3, 0],
  [0, 0],
]

export function cinematicPass(renderer, buffer, settings, { uniforms, lamps }, geometry, screen) {
  const target = () => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  const history = [target(), target()]
  const meters = [target(), target()]
  const light = target()
  const temp = target()
  const u = {
    ...settings,
    source: { value: buffer.texture },
    climateDay: uniforms.climateDay,
    climateWeather: uniforms.climateWeather,
    towardSun: uniforms.towardSun,
    previous: { value: null },
    valid: { value: 0 },
    lastView: { value: new T.Matrix4() },
    eyeWorld: { value: new T.Matrix4() },
    lastMeter: { value: null },
    blend: { value: 1 },
    nearAtlas: { value: null },
    farAtlas: { value: null },
    nearMatrix: { value: lamps[0].shadow.matrix },
    farMatrix: { value: lamps[1].shadow.matrix },
    sunEnergy: { value: 0 },
    glow: { value: null },
    axis: { value: new T.Vector2() },
  }
  settings.halo = { value: light.texture }
  settings.metered = { value: null }
  settings.sunColour = { value: lamps[0].color }
  const passes = [temporal, meter, scatter, blur].map(
    (fragmentShader) =>
      new T.ShaderMaterial({
        uniforms: u,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        vertexShader: 'varying vec2 st; void main(){ st=uv; gl_Position=vec4(position.xy,0.,1.); }',
      }),
  )
  const quad = new T.Mesh(geometry, passes[0])
  quad.frustumCulled = false
  function draw(index, destination) {
    quad.material = passes[index]
    renderer.setRenderTarget(destination)
    renderer.render(quad, screen)
  }
  const projection = new T.Matrix4()
  const lastEye = new T.Vector3()
  const lastSun = new T.Vector3()
  let current = 0,
    sample = 0,
    time = 0
  return {
    begin(view) {
      if (view.view?.enabled) return
      projection.copy(view.projectionMatrix)
      const [x, y] = offsets[sample % offsets.length]
      view.projectionMatrix.elements[8] += (x * 0.25) / buffer.width
      view.projectionMatrix.elements[9] += (y * 0.25) / buffer.height
      view.projectionMatrixInverse.copy(view.projectionMatrix).invert()
    },
    restore(view) {
      if (view.view?.enabled) return
      view.projectionMatrix.copy(projection)
      view.projectionMatrixInverse.copy(projection).invert()
    },
    process(view) {
      const { width, height } = buffer
      u.eyeWorld.value.copy(view.matrixWorld)
      if (!view.view?.enabled) {
        const next = 1 - current
        const now = performance.now()
        const cut =
          !sample ||
          history[current].width !== width ||
          history[current].height !== height ||
          lastEye.distanceToSquared(view.position) > 16 ||
          lastSun.dot(u.towardSun.value) < 0.999 ||
          now - time > 500
        u.valid.value = Number(!cut)
        u.previous.value = history[current].texture
        history[next].setSize(width, height)
        draw(0, history[next])
        u.lastView.value.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse)
        lastEye.copy(view.position)
        lastSun.copy(u.towardSun.value)
        u.lastMeter.value = meters[current].texture
        u.blend.value = cut ? 1 : 1 - Math.exp(-(now - time) * 0.0018)
        draw(1, meters[next])
        settings.metered.value = meters[next].texture
        settings.frame.value = history[next].texture
        time = now
        current = next
        sample++
      } else {
        settings.frame.value = buffer.texture
      }
      u.nearAtlas.value = lamps[0].shadow.map?.texture ?? null
      u.farAtlas.value = lamps[1].shadow.map?.texture ?? null
      u.sunEnergy.value =
        u.nearAtlas.value && u.farAtlas.value && u.towardSun.value.y > 0 ? lamps[0].intensity / 3.36 : 0
      const w = Math.ceil(width / 3),
        h = Math.ceil(height / 3)
      light.setSize(w, h)
      temp.setSize(w, h)
      draw(2, light)
      u.glow.value = light.texture
      u.axis.value.set(1.6 / w, 0)
      draw(3, temp)
      u.glow.value = temp.texture
      u.axis.value.set(0, 1.6 / h)
      draw(3, light)
    },
    dispose() {
      for (const resource of [...history, ...meters, light, temp, ...passes]) resource.dispose()
    },
  }
}
