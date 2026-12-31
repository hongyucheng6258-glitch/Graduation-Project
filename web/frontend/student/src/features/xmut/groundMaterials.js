import * as T from 'three'
import { roads, survey, randomSequence, elevation } from './grounds.mjs'

// R = contact shade, G = undisturbed turf, B = distance from road edges.
// Bake a metre-scale field once. No per-frame projections or extra shadow passes.
export function groundField(layout, baked = null, terrain = null) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1536
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.globalCompositeOperation = 'multiply'
  ctx.scale(1.25, 1.25)
  ctx.translate(384, 710)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  function path(points, close = false) {
    ctx.beginPath()
    for (const [x, z] of points) ctx.lineTo(x, z)
    if (close) ctx.closePath()
  }
  // The verge lies outside the sidewalk, while the gutter follows the kerb.
  // Separate passes leave the centre of intersecting lanes clean.
  for (const road of roads) {
    const extent = ['main', 'shade'].includes(road.kind)
      ? 3.6
      : ['circle', 'garden', 'footway'].includes(road.kind)
        ? 0
        : 1.32
    path(road.path)
    ctx.strokeStyle = '#ff65ff'
    ctx.lineWidth = road.width + extent * 2 + 1.15
    ctx.stroke()
    if (extent) {
      ctx.strokeStyle = '#ffff61'
      ctx.lineWidth = road.width + 0.8
      ctx.stroke()
    }
  }
  ctx.globalCompositeOperation = 'source-over'
  for (const road of roads) {
    path(road.path)
    ctx.lineWidth = road.width - 0.75
    ctx.strokeStyle = 'white'
    ctx.stroke()
  }
  ctx.globalCompositeOperation = 'multiply'
  // The baked image stores hemispherical visibility in R, with neutral G/B.
  // Incorporate it once here so paving needs no extra texture or render pass.
  const hasBake = !terrain && baked?.width === canvas.width && baked?.height === canvas.height
  if (hasBake) {
    ctx.save()
    ctx.resetTransform()
    ctx.drawImage(baked, 0, 0)
    ctx.restore()
    ctx.globalAlpha = 0.36
  }
  // With RGB irradiance in use, keep red neutral and paint only the two
  // landscape masks. Shadows on the direct sun are handled by the cascades.
  for (const { outline, holes } of terrain ? [] : survey.sites) {
    for (const loop of [outline, ...holes]) {
      path(loop, true)
      for (const [width, value] of [
        [11, 244],
        [5, 231],
        [2, 210],
        [0.95, 213],
      ]) {
        ctx.lineWidth = width
        ctx.strokeStyle = 'rgb(' + value + ',255,255)'
        ctx.stroke()
      }
    }
  }
  // A precomputed soft stamp avoids drawing thousands of gradients at startup.
  const stamp = document.createElement('canvas')
  stamp.width = stamp.height = 32
  const brush = stamp.getContext('2d')
  const shade = brush.createRadialGradient(16, 16, 0, 16, 16, 16)
  const red = terrain ? 255 : 96
  for (const [stop, alpha] of [[0, 1], [0.32, 0.39], [0.64, 0.16], [1, 0]])
    shade.addColorStop(stop, `rgba(${red},207,255,${alpha})`)
  brush.fillStyle = shade
  brush.fillRect(0, 0, 32, 32)
  // Shade within the footprint, not a second directional sun shadow.
  function dab(x, z, r) {
    ctx.drawImage(stamp, x - r, z - r, r * 2, r * 2)
  }
  for (const { x, z, banyan, scale, outer } of layout.trees)
    if (!outer) dab(x, z, scale * (banyan ? 6.2 : 4.3))
  for (const [type, x, z, , scale] of layout.placements) if (type === 'Palm') dab(x, z, 3.1 * (scale ?? 1))
  ctx.globalAlpha = 1
  const texture = new T.CanvasTexture(canvas)
  texture.flipY = false
  texture.name = hasBake ? 'XMUT Cycles ground contact' : 'XMUT ground contact'
  return texture
}

const passthrough = `
  #ifdef USE_MAP
    diffuseColor*=texture2D(map,vMapUv);
  #endif
`
const paint = {
  plain: passthrough,
  turf: passthrough,
  stone: `
    vec3 aggregate=texture2D(map,vMapUv).rgb;
    float damp=texture2D(roadNoise,siteXZ*.031).g;
    float grain=texture2D(roadNoise,siteXZ*.68).r;
    float tint=clamp(.84+grain*1.42+damp*.74,.74,1.13);
    // Break up the four metre repetition across the open entrance square.
    float patchTone=texture2D(roadNoise,mat2(.083,.036,-.036,.083)*siteXZ).r;
    float weathering=smoothstep(.025,.185,patchTone);
    vec3 slabs=mix(vec3(.86,.85,.81),vec3(1.05,1.04,1.02),weathering);
    diffuseColor.rgb*=aggregate*tint*contact.r*slabs;
  `,
  road: `
    vec2 uv=vMapUv;
    vec3 grain=texture2D(map,uv*1.57).rgb;
    vec3 wear=texture2D(map,mat2(.31,.86,-.86,.31)*uv).rgb;
    float age=smoothstep(.038,.11,texture2D(map,uv*.119).r);
    float gutter=(1.-contact.b)*(.61+.37*age);
    vec3 macadam=mix(grain,wear,.18+.54*age)*(.78+age*.32)+.017;
    diffuseColor.rgb*=macadam*mix(vec3(1.),vec3(.61,.50,.43),gutter)*contact.r;
  `,
  lawn: `
    vec2 uv=vMapUv;
    vec3 coarse=texture2D(map,uv).rgb;
    vec3 blades=texture2D(map,mat2(1.37,.41,-.68,3.54)*uv).rgb;
    float dry=texture2D(map,mat2(.097,.073,-.073,.097)*uv).g;
    float moisture=smoothstep(.05,.31,texture2D(map,uv*.361).g+.38*dry);
    float worn=smoothstep(.22,.83,1.-contact.g+.56*(dry-coarse.g));
    float grass=.34*coarse.g+.27*blades.g+.39*texture2D(map,mat2(.34,.45,-.45,.34)*uv).g;
    vec3 summer=mix(vec3(1.12,1.05,.76),vec3(.68,.89,.58),moisture);
    vec3 turf=mix(grass*summer,coarse*vec3(1.27,.91,.66),worn);
    diffuseColor.rgb*=turf*contact.r;
  `,
  planks: `
    // UV.x runs along each board. Both bridges and the curved deck share
    // continuous fibres, with a unique phase and patina for each plank.
    vec2 uv=vMapUv;
    float grain=texture2D(map,uv*vec2(.08,1.9)).g;
    float pores=texture2D(map,uv*vec2(.51,4.95)).r;
    float stain=texture2D(map,uv*.39).b;
    float edge=abs(fract(uv.y)-.5);
    float aa=max(fwidth(uv.y),.001);
    float bevel=smoothstep(.465-aa*.5,.497+aa*.5,edge)*(1.-smoothstep(.04,.22,aa));
    // Curved latewood lines give the planks a grain, attenuated before
    // their projected spacing would produce moire on a moving camera.
    float phase=uv.y*67.+1.6*sin(uv.x*1.89+uv.y*.31)+1.43*grain+.72*pores;
    float grainVisibility=1.-smoothstep(.8,3.7,fwidth(phase));
    float growth=sin(phase);
    float bands=(.015-.092*smoothstep(.42,.99,growth)+.035*sin(phase*.43))*grainVisibility;
    float fibres=clamp(.55+grain*3.66+pores*1.52+stain*.79+bands,.52,1.23);
    diffuseColor.rgb*=vec3(.74,.70,.76)*fibres*(1.-.33*bevel)*contact.r;
  `,
  ridge: `
    vec3 canopy=texture2D(map,vMapUv).rgb;
    float clearing=texture2D(map,vMapUv*.25).g;
    float spread=texture2D(map,mat2(.92,1.61,-1.61,.92)*vMapUv).g;
    vec3 woodland=mix(vec3(.43,.63,.69),vec3(.77,.89,.83),smoothstep(.04,.29,clearing));
    diffuseColor.rgb*=woodland*(.16+1.26*canopy.g+1.02*spread);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.67,.72),climateSurface.y*.5*smoothstep(.06,.24,clearing));
  `,
}

// Use the same weathered aggregate and bevels for colour and relief. Heights
// are in metres, so shadows stay attached as the viewer changes focal length.
const relief = {
  stone: '.0042*aggregate.g+.0028*grain',
  road: '.009*grain.r+.006*wear.g',
  planks: '.0015*fibres-.0026*bevel+.004*bands',
}

// Every strip mesh is in world coordinates. Separate program keys keep
// Three from sharing the first compiled shader across different surfaces.
export function dressSurface(mat, kind, field, road) {
  const ridge = kind === 'ridge'
  mat.customProgramCacheKey = () => 'XMUT surface ' + kind
  mat.onBeforeCompile = (shader) => {
    if (ridge) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <fog_vertex>',
        '#include <fog_vertex>\n#ifdef USE_FOG\nvFogDepth*=.43;\n#endif\n',
      )
    } else {
      shader.uniforms.basinField = { value: mat.userData.basins ?? road }
      shader.uniforms.siteField = { value: field }
      shader.uniforms.roadNoise = { value: road }
      shader.vertexShader =
        'varying vec2 siteXZ;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsiteXZ=position.xz;')
      shader.fragmentShader =
        'uniform sampler2D siteField; uniform sampler2D roadNoise; varying vec2 siteXZ;\n' +
        shader.fragmentShader
    }
    const lookup = ridge
      ? ''
      : 'vec3 contact=texture2D(siteField,(siteXZ+vec2(384.,710.))/vec2(819.2,1228.8)).rgb;\n'
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', lookup + paint[kind])
    if (relief[kind])
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if(cinema>.5) {
          float heightSample=${relief[kind]};
          vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition);
          vec3 tangentX=cross(dy,normal), tangentY=cross(normal,dx);
          float det=dot(dx,tangentX);
          vec3 gradient=dFdx(heightSample)*tangentX+dFdy(heightSample)*tangentY;
          gradient*=sign(det)/max(.0000001,abs(det));
          float detail=(1.-smoothstep(5.,24.,length(vViewPosition)))*(1.-.85*snowMask);
          normal=normalize(normal-detail*clamp(gradient,vec3(-.19),vec3(.19)));
        }`,
      )
    if (kind === 'lawn')
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <fog_fragment>',
        `
      #if defined(USE_FOG) && defined(FOG_EXP2)
        float haze=1.-exp(-.51*fogDensity*fogDensity*vFogDepth*vFogDepth);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,haze*.8);
      #endif
    `,
      )
  }
}

export function accessCovers(road, zebra, h, boxes, strip) {
  const rand = randomSequence(road.way || 582)
  for (let d = 27 + rand() * 16; d < road.length - 9; d += 40 + rand() * 29) {
    if (zebra.some((c) => Math.abs(c.d - d) < 8)) continue
    const [x, z, a] = road.sample(d, (rand() < 0.5 ? 1 : -1) * 1.49)
    if (elevation(x, z) > 0.002) continue
    // The vents are flush with the cast iron, just outside the wheel track.
    function ring(inner, outer, y, col) {
      strip(null, col, 1, 20, (t) =>
        [inner, outer].map((r) => [
          x + r * Math.sin(t * Math.PI * 2),
          z + r * Math.cos(t * Math.PI * 2),
          h + y,
        ]),
      )
    }
    ring(0.354, 0.41, 0.01, 0x777774)
    ring(0.325, 0.354, 0.012, 0x2c3130)
    ring(0, 0.325, 0.013, 0x545251)
    for (let i = -2; i <= 2; i++) {
      boxes.push([
        x + 0.084 * i * Math.sin(a),
        h + 0.017,
        z + 0.084 * i * Math.cos(a),
        0.38,
        0.007,
        0.026,
        a,
        0x6a6864,
      ])
    }
  }
}
