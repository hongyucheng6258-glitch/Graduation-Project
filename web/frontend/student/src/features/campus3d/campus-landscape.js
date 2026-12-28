import * as T from 'three'
import { SUN_POSITION, lightPalette } from './campus-rendering.js'

// Continuous ridges beyond the tree line. The same low-detail mesh forms both
// the ground-level skyline and the terrain visible behind the campus from above.
export function ridgeline(art, parent) {
  const sectors = 176,
    rings = 16
  const geo = new T.BufferGeometry()
  const vertices = [],
    colors = [],
    index = [],
    uv = []
  const pine = new T.Color(0x344f47),
    slate = new T.Color(0x617c97)
  for (let j = 0; j <= rings; j++) {
    const r = 98 + 7 * j + 0.78 * j * j
    for (let i = 0; i < sectors; i++) {
      const a = (2 * Math.PI * i) / sectors,
        x = r * Math.cos(a),
        z = r * Math.sin(a)
      const plateau = T.MathUtils.smoothstep(r, 100, 178)
      const crest =
        0.46 +
        0.22 * Math.sin(5 * a + r * 0.042) +
        0.12 * Math.sin(12 * a - r * 0.073) +
        0.08 * Math.sin(19 * a + 0.02 * z) +
        0.042 * Math.sin(x * 0.26 + z * 0.43)
      const elevation = plateau * (6 + crest * 21 + Math.sin(r * 0.084) * 4) - 0.46
      vertices.push(x, elevation, z)
      uv.push(x / 29, z / 29)
      pine
        .clone()
        .lerp(slate, 0.72 * T.MathUtils.smoothstep(r, 108, 264) + 0.21 * crest)
        .multiplyScalar(0.91 + 0.12 * Math.sin(x * 0.19 + z * 0.15))
        .toArray(colors, colors.length)
      if (j < rings) {
        const u = j * sectors + i,
          v = j * sectors + ((i + 1) % sectors)
        index.push(u, v, u + sectors, v, v + sectors, u + sectors)
      }
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  let seed = 547
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const canopy = art.paint(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#a2bb9a'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 3100; i++) {
      const x = rng() * w,
        y = rng() * h,
        r = 1 + rng() * 6
      const light = 38 + rng() * 52
      for (const dx of [0, x < r ? w : -w])
        for (const dy of [0, y < r ? h : -h]) {
          if (x + dx < -r || x + dx > w + r || y + dy < -r || y + dy > h + r) continue
          ctx.fillStyle = 'hsla(96,14%,' + light + '%,.73)'
          ctx.beginPath()
          ctx.arc(x + dx, y + dy, r, 0, 2 * Math.PI)
          ctx.fill()
        }
    }
  })
  const hills = art.mesh(parent, geo, art.mat(0xe0efff, { map: canopy, vertexColors: true }, true), 0, 0, 0)
  hills.castShadow = hills.receiveShadow = false
}

// Bounded procedural surface: Fresnel reflection, multi-frequency wave normals and shallow water.
// The reflection probe comes from bake-shore.cjs. A cylinder corrects for parallax
// as the camera moves around the boardwalk. No extra scene pass during play.
export function setLakeTime(water, value) {
  const palette = lightPalette(value)
  const u = water.uniforms
  u.sun.value.copy(palette.position).normalize()
  u.horizon.value.setHex(palette.horizon)
  u.sky.value.setHex(palette.altitude)
  u.key.value.setHex(palette.key)
  u.fogTint.value.setHex(palette.fog)
  u.brightness.value = palette.environment
  u.lamps.value = palette.lamps
}

export function createLakeWater(art) {
  const day = lightPalette('day')
  const shoreReady = { value: false }
  const shore = art.image?.('/models/campus/shore.webp', undefined, () => {
    shoreReady.value = true
  })
  if (shore) {
    shore.wrapT = T.ClampToEdgeWrapping
    shore.anisotropy = 1
  }
  return art.keep(
    new T.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        sun: { value: SUN_POSITION.clone().normalize() },
        quality: { value: 1 },
        shoreReady,
        shoreMap: { value: shore ?? null },
        horizon: { value: new T.Color(day.horizon) },
        sky: { value: new T.Color(day.altitude) },
        key: { value: new T.Color(day.key) },
        fogTint: { value: new T.Color(day.fog) },
        brightness: { value: 1 },
        lamps: { value: 0 },
      },
      vertexShader: `
      varying vec3 vWorld; varying vec2 vLocal;
      void main(){
        vec4 wp=modelMatrix*vec4(position,1.);
        vWorld=wp.xyz;
        vLocal=position.xy;
        gl_Position=projectionMatrix*viewMatrix*wp;
      }
    `,
      fragmentShader: `
      uniform float time;
      uniform vec3 sun, horizon, sky, key, fogTint;
      uniform float brightness,lamps;
      uniform float quality;
      uniform sampler2D shoreMap;
      uniform bool shoreReady;
      varying vec3 vWorld;
      varying vec2 vLocal;
      void main(){
        vec2 p=vWorld.xz;
        p+=.25*vec2(sin(.37*p.y+.14*p.x),cos(.61*p.x-.39*p.y));
        float a=dot(p,vec2(2.8,1.1))+.67*sin(dot(p,vec2(.28,.41))+time*.24)+time*.78;
        float b=dot(p,vec2(-1.8,3.6))+.53*sin(dot(p,vec2(.41,-.33))-time*.19)+time*.91;
        float c=dot(p,vec2(6.2,-2.3))+time*1.26;
        float d=dot(p,vec2(-5.6,-7.1))-time*.64;
        vec2 slope=.007*cos(a)*vec2(2.8,1.1)+.004*cos(b)*vec2(-1.8,3.6);
        slope+=quality*(.0015*cos(c)*vec2(6.2,-2.3)+.0009*cos(d)*vec2(-5.6,-7.1));
        float micro=sin(dot(p,vec2(27.4,-8.7))+.75*sin(a)+time*1.16);
        slope+=quality*.008*vec2(micro*cos(c),sin(d+micro));
        float fine=sin(dot(p,vec2(7.3,23.5))+.93*sin(c*.87)+time*1.38);
        float distanceFade=1.-smoothstep(16.,58.,distance(cameraPosition,vWorld));
        slope*=.54;
        slope+=quality*distanceFade*.009*vec2(fine*cos(a+micro),micro*sin(b+fine));
        vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
        vec3 V=normalize(cameraPosition-vWorld);
        vec3 R=reflect(-V,N);
        float y=max(0.,R.y);
        float fres=0.025+.975*pow(1.-clamp(dot(N,V),0.,1.),5.);
        vec3 reflection=mix(horizon,sky,smoothstep(.0,.84,y));
        // Vary the tree line with the reflected azimuth to catch ripples at grazing angles.
        float shore=.19+.055*sin(R.x*23.)+.031*cos(R.z*39.+R.x*9.);
        reflection=mix(vec3(.077,.148,.107)*brightness,reflection,smoothstep(shore-.11,shore+.16,R.y));
        if (shoreReady && quality>.0 && cameraPosition.y<36.) {
          vec2 origin=vec2(vLocal.x,-vLocal.y);
          float v=dot(origin,R.xz);
          float leg=max(.0001,dot(R.xz,R.xz));
          float t=(sqrt(v*v+leg*(20.8*20.8-dot(origin,origin)))-v)/leg;
          vec2 hit=origin+t*R.xz;
          float u=atan(hit.x,-hit.y)*.159154943;
          float h=y*t/(20.8*.72);
          // Use a fixed level to avoid a seam where the azimuth wraps around.
          vec3 bank=textureLod(shoreMap,vec2(u,h),.35).rgb;
          vec3 tint=mix(vec3(.67,.71,.76),vec3(.81,.49,.33),lamps);
          tint=mix(tint,vec3(.07,.106,.224),smoothstep(.64,1.,lamps));
          float fade=(1.-smoothstep(.73,.97,h))*(1.-smoothstep(12.,36.,cameraPosition.y));
          reflection=mix(reflection,bank*tint+vec3(.011,.032,.041)*brightness,fade);
        }
        if (lamps>.0) {
          vec2 base=vec2(vLocal.x,-vLocal.y);
          float v=dot(base,R.xz),leg=max(.0001,dot(R.xz,R.xz));
          float t=(sqrt(max(0.,v*v+leg*(16.6*16.6-dot(base,base))))-v)/leg;
          vec2 hit=base+t*R.xz;
          float strip=pow(max(0.,cos(atan(hit.x,hit.y)*12.)),54.);
          reflection+=lamps*vec3(1.,.51,.21)*strip*(1.-smoothstep(.0,2.56,abs(t*R.y-.94)));
        }
        float radius=length(vLocal)/16.6;
        float shallow=smoothstep(.79,.98,radius);
        float bottom=.045*cos(a+b)+.025*sin(c-b);
        float caustic=.11*quality*pow(max(0.,.35+.33*sin(a+d)+.31*cos(b-c)),5.);
        bottom+=caustic;
        vec3 deep=mix(vec3(.019,.083,.105),vec3(.091,.169,.118),shallow);
        deep+=vec3(.12,.16,.10)*bottom*(.3+.7*shallow);
        float shine=pow(clamp(dot(R,sun),0.,1.),mix(46.,87.,quality));
        float sparkle=quality*pow(clamp(dot(R,sun),0.,1.),180.);
        float ripple=mix(.007,.001,smoothstep(9.,50.,cameraPosition.y))*(sin(a)*cos(b)+.56*cos(c)+.35*sin(d));
        vec3 col=mix(deep*brightness,reflection,min(.87,fres*.84+.19))+key*(shine*.38+sparkle*.39);
        col+=quality*vec3(.13,.16,.14)*smoothstep(.933,.99,radius)*caustic;
        col+=vec3(ripple,ripple,ripple*.7)*brightness;
        col=mix(col,vec3(.28,.34,.20)*brightness,smoothstep(.988,.998,radius)*.35);
        float altitude=smoothstep(15.,88.,cameraPosition.y);
        float fog=1.-exp(-mix(.000025,.000002,altitude)*dot(cameraPosition-vWorld,cameraPosition-vWorld));
        col=mix(col,fogTint,fog);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    }),
  )
}

// Original, metrically aligned sports-field map. The campus space is a compact training pitch,
// not a regulation-sized competition stadium; lanes and field markings have consistent scale.
export function createTrackTexture(art) {
  return art.paint(1536, 1728, (c, actualW, actualH) => {
    const w = 1024,
      h = 1152
    c.scale(actualW / w, actualH / h)
    let seed = 497
    const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const stadium = (inset) => {
      c.beginPath()
      c.roundRect(19 + inset, 19 + inset, w - 38 - 2 * inset, h - 38 - 2 * inset, (w - 38 - 2 * inset) / 2)
    }
    c.fillStyle = '#729272'
    c.fillRect(0, 0, w, h)
    stadium(0)
    c.fillStyle = '#a74e42'
    c.fill()
    const count = 6,
      lane = 25
    for (let i = 0; i < count; i++) {
      stadium(i * lane)
      c.fillStyle = i % 2 ? '#a74d43' : '#b25648'
      c.fill()
    }
    stadium(count * lane)
    c.fillStyle = '#5d824e'
    c.fill()
    c.save()
    stadium(count * lane)
    c.clip()
    for (let j = 0; j < 11; j++) {
      c.fillStyle = j % 2 ? '#547b45' : '#61854d'
      c.fillRect(0, (j * h) / 11, w, h / 11)
    }
    for (let i = 0; i < 28000; i++) {
      c.fillStyle = i % 2 ? '#d4dc9b20' : '#1e482a22'
      c.fillRect(rnd() * w, rnd() * h, 0.7 + rnd() * 2.3, 1 + rnd() * 3.1)
    }
    c.restore()
    // Fine rubber aggregate is restricted to the running lanes.
    c.save()
    stadium(0)
    c.clip()
    for (let i = 0; i < 26000; i++) {
      const x = rnd() * w,
        y = rnd() * h,
        dx = Math.abs(x - w / 2),
        dy = Math.max(0, Math.abs(y - h / 2) - (h - w) / 2)
      const r = Math.hypot(dx, dy)
      if (r > (w - 38) / 2 - count * lane && r < (w - 38) / 2) {
        c.fillStyle = i % 3 ? '#f2b8901c' : '#391f201b'
        c.fillRect(x, y, 1 + rnd() * 1.8, 1 + rnd() * 1.8)
      }
    }
    c.restore()
    c.strokeStyle = '#f5eee1'
    c.lineWidth = 3.1
    for (let i = 0; i <= count; i++) {
      stadium(i * lane)
      c.stroke()
    }
    // Start/finish line and lane numbers on the near straight.
    c.strokeStyle = '#f5eee1'
    c.lineWidth = 4
    c.beginPath()
    c.moveTo(20, h / 2 + 38)
    c.lineTo(20 + count * lane, h / 2 + 38)
    c.stroke()
    c.fillStyle = '#f3e8d6'
    c.font = '600 19px sans-serif'
    for (let i = 0; i < count; i++) c.fillText(String(6 - i), 25 + i * lane, h / 2 + 27)
    const x = 280,
      y = 235,
      pw = w - 2 * x,
      ph = h - 2 * y
    c.strokeStyle = '#f1efdf'
    c.lineWidth = 3
    c.strokeRect(x, y, pw, ph)
    c.beginPath()
    c.moveTo(x, h / 2)
    c.lineTo(w - x, h / 2)
    c.stroke()
    c.beginPath()
    c.arc(w / 2, h / 2, 75, 0, Math.PI * 2)
    c.stroke()
    c.fillStyle = '#f1efdf'
    c.beginPath()
    c.arc(w / 2, h / 2, 4, 0, Math.PI * 2)
    c.fill()
    for (const end of [-1, 1]) {
      const gy = end < 0 ? y : h - y
      const sign = end < 0 ? 1 : -1
      c.strokeRect(w / 2 - 146, Math.min(gy, gy + sign * 95), 292, 95)
      c.strokeRect(w / 2 - 66, Math.min(gy, gy + sign * 37), 132, 37)
      c.beginPath()
      c.arc(w / 2, gy + sign * 75, 3.5, 0, Math.PI * 2)
      c.fill()
    }
  })
}

// Leaf blades are real meshes, not image planes. All near reeds share a tiny geometry and material.
export function reedGeometry() {
  const g = new T.BufferGeometry()
  const v = []
  const edges = (t) => {
    const width = 0.018 * (1 - t) ** 0.7
    return [
      [0.05 * t * t - width, 0.85 * t, 0.16 * t * t],
      [0.05 * t * t + width, 0.85 * t, 0.16 * t * t],
    ]
  }
  for (let i = 0; i < 4; i++) {
    const [l, r] = edges(i / 4),
      [ll, rr] = edges((i + 1) / 4)
    v.push(...l, ...r, ...ll, ...r, ...rr, ...ll)
  }
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  g.computeVertexNormals()
  return g
}
