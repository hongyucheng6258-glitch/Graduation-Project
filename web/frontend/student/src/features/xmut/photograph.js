import * as T from 'three'
import { cinematicPass } from './cinema.js'

const { clamp, radToDeg } = T.MathUtils
const number = (value, fallback) => (Number.isFinite(Number(value)) ? Number(value) : fallback)

// Match the diagonal angle of view of a 36 × 24 mm sensor when the window
// rotates. A bookmarked lens therefore keeps its focal length across devices.
export function lensFov(focal, aspect) {
  const diagonal = Math.hypot(36, 24)
  const height = diagonal / Math.hypot(1, Math.max(0.1, number(aspect, 1)))
  return radToDeg(2 * Math.atan(height / (2 * clamp(number(focal, 24), 14, 100))))
}

// Optional full-resolution contact shadows. The automatic and mobile paths
// keep the native MSAA canvas and never allocate this depth/colour pair.
export function photographicPass(renderer, cinema = null) {
  const floating = renderer.extensions.has('EXT_color_buffer_float')
  const buffer = new T.WebGLRenderTarget(1, 1, {
    type: floating ? T.HalfFloatType : T.UnsignedByteType,
    samples: Math.min(2, renderer.capabilities.maxSamples),
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  })
  const scene = new T.Scene()
  const screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const geometry = new T.PlaneGeometry(2, 2)
  const settings = {
    frame: { value: buffer.texture },
    zMap: { value: buffer.depthTexture },
    pixel: { value: new T.Vector2() },
    clip: { value: new T.Vector2() },
    perspective: { value: new T.Vector2() },
    principal: { value: new T.Vector2() },
    frameRect: { value: new T.Vector4(0, 0, 1, 1) },
    focalPlane: { value: 18 },
    aperture: { value: 0 },
  }
  const film = cinema && floating ? cinematicPass(renderer, buffer, settings, cinema, geometry, screen) : null
  const mat = new T.ShaderMaterial({
    defines: { ...(cinema && { FILM_GRADE: 1 }), ...(film && { FILM_HDR: 1 }) },
    depthTest: false,
    depthWrite: false,
    uniforms: settings,
    vertexShader: `
      varying vec2 st;
      void main(){ st=uv; gl_Position=vec4(position.xy,0.,1.); }
    `,
    fragmentShader: `
      varying vec2 st;
      uniform sampler2D frame;
      uniform sampler2D zMap;
      uniform vec2 pixel;
      uniform vec2 clip;
      uniform vec2 perspective;
      uniform vec2 principal;
      uniform vec4 frameRect;
      uniform float focalPlane;
      uniform float aperture;
      #ifdef FILM_HDR
        uniform sampler2D halo, metered;
        uniform vec3 sunColour;
      #endif

      vec3 positionAt(vec2 uv) {
        float z=texture2D(zMap,uv).r;
        float d=clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
        return vec3((uv*2.-1.+principal)*perspective,-1.)*d;
      }

      // Estimate the local horizon along six azimuths. Reject foreground
      // silhouettes outside the 1.2 m shell, including background sky.
      float contact(vec3 p,vec3 normal) {
        if(-p.z>76.)return 1.;
        vec2 dir=vec2(.9428,.3333);
        float sum=0.;
        float radius=clamp(.42/(-p.z*perspective.y*pixel.y),3.,33.);
        #ifdef FILM_HDR
          const int sectors=8;
          const mat2 turn=mat2(.7071068,.7071068,-.7071068,.7071068);
        #else
          const int sectors=6;
          const mat2 turn=mat2(.5,.866025,-.866025,.5);
        #endif
        for(int k=0;k<sectors;k++){
          float horizon=0.;
          for(int j=1;j<=3;j++) {
            vec2 v=st+pixel*dir*(1.+float(j*j)*radius/9.);
            vec3 offset=positionAt(v)-p;
            float len=max(.003,length(offset));
            float angle=dot(normal,offset)/len-.085;
            horizon=max(horizon,angle*(1.-smoothstep(.08,1.2,len)));
          }
          sum+=horizon;
          dir=turn*dir;
        }
        return 1.-min(.38,1.14*sum/float(sectors))*(1.-smoothstep(38.,76.,-p.z));
      }

      // Depth-weighted disk samples keep foreground leaves and distant
      // windows separate. The default lens skips all additional texture taps.
      vec3 defocus(vec3 centre,float depth) {
        float radius=aperture*min(1.,abs(1.-focalPlane/depth));
        if(radius<.55) return centre;
        vec2 dir=vec2(.83,.55776);
        float weights=1.;
        vec3 sum=centre;
        for(int i=0;i<16;i++) {
          vec2 offset=dir*sqrt((float(i)+.5)/16.)*radius;
          vec2 uv=st+offset*pixel;
          float sampleDepth=-positionAt(uv).z;
          float w=smoothstep(.68,.97,sampleDepth/depth);
          sum+=texture2D(frame,uv).rgb*w;
          weights+=w;
          dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
        }
        return mix(centre,sum/weights,smoothstep(.55,1.7,radius));
      }

      void main(){
        vec3 p=positionAt(st);
        vec3 n=cross(dFdx(p),dFdy(p));
        n/=max(length(n),.00000001);
        vec3 center=texture2D(frame,st).rgb;
        vec3 x0=texture2D(frame,st-vec2(pixel.x,0.)).rgb;
        vec3 x1=texture2D(frame,st+vec2(pixel.x,0.)).rgb;
        vec3 y0=texture2D(frame,st-vec2(0.,pixel.y)).rgb;
        vec3 y1=texture2D(frame,st+vec2(0.,pixel.y)).rgb;
        vec3 lum=vec3(.2126,.7152,.0722);
        vec2 edge=vec2(dot(y0-y1,lum),dot(x1-x0,lum));
        float contrast=length(edge);
        vec2 stepUV=pixel*edge/max(contrast,.0001)*.67;
        vec3 aa=.5*(texture2D(frame,st+stepUV).rgb+texture2D(frame,st-stepUV).rgb);
        #ifdef FILM_HDR
          vec3 colour=mix(center,aa,.32*smoothstep(.07,.24,contrast));
        #else
          vec3 colour=mix(center,aa,.68*smoothstep(.034,.18,contrast));
        #endif
        if(aperture>0.) colour=defocus(colour,-p.z);
        colour*=contact(p,n);
        #ifdef FILM_HDR
          vec4 mist=texture2D(halo,st);
          colour+=mist.rgb*.048+mist.a*sunColour;
          colour*=exp2(texture2D(metered,vec2(.5)).r);
        #endif
        // Use full-image coordinates even on the edges of a capture tile.
        vec2 centre=frameRect.xy+st*frameRect.zw-.5;
        colour*=1.035-.255*dot(centre,centre);
        gl_FragColor=vec4(colour,1.);
        #include <tonemapping_fragment>
        #ifdef FILM_GRADE
          vec3 rgb=max(gl_FragColor.rgb,vec3(0.));
          float l=dot(rgb,lum);
          float shadows=1.-smoothstep(.025,.27,l);
          float highlights=smoothstep(.32,.87,l);
          rgb=mix(vec3(l),rgb,1.19);
          rgb*=vec3(1.)+shadows*vec3(-.063,.017,.081)+highlights*vec3(.048,.013,-.037);
          // Shape luminance without clipping dim parts of the night scene.
          float gain=mix(.77,1.18,smoothstep(.038,.47,l))+.22*(1.-smoothstep(.002,.055,l));
          gl_FragColor.rgb=clamp(rgb*gain+.0011,0.,1.);
        #endif
        #include <colorspace_fragment>
      }
    `,
  })
  scene.add(new T.Mesh(geometry, mat))
  return {
    cinema: !!cinema,
    render(world, view, lens) {
      const { width, height } = renderer.domElement
      buffer.setSize(width, height)
      settings.pixel.value.set(1 / width, 1 / height)
      settings.clip.value.set(view.near, view.far)
      const m = view.projectionMatrix.elements
      settings.perspective.value.set(1 / m[0], 1 / m[5])
      const v = view.view?.enabled ? view.view : null
      if (v)
        settings.frameRect.value.set(
          v.offsetX / v.fullWidth,
          1 - (v.offsetY + v.height) / v.fullHeight,
          v.width / v.fullWidth,
          v.height / v.fullHeight,
        )
      else settings.frameRect.value.set(0, 0, 1, 1)
      settings.focalPlane.value = clamp(number(lens?.focus, 18), 1, 300)
      const short = v ? Math.min(v.fullWidth, v.fullHeight) : Math.min(width, height)
      settings.aperture.value = clamp(number(lens?.blur, 0), 0, 1) * Math.min(25, short * 0.014)
      const exposure = renderer.toneMappingExposure
      const target = renderer.getRenderTarget?.() ?? null
      try {
        film?.begin(view)
        settings.principal.value.set(m[8], m[9])
        renderer.setRenderTarget(buffer)
        renderer.render(world, view)
        film?.process(view)
        renderer.setRenderTarget(target)
        if (lens) renderer.toneMappingExposure = exposure * 2 ** clamp(number(lens.ev, 0), -2, 2)
        renderer.render(scene, screen)
      } finally {
        film?.restore(view)
        renderer.toneMappingExposure = exposure
        if ((renderer.getRenderTarget?.() ?? buffer) !== target) renderer.setRenderTarget(target)
      }
    },
    dispose() {
      film?.dispose()
      buffer.dispose()
      geometry.dispose()
      mat.dispose()
    },
  }
}

// Each tile has an overlapping border wider than the largest screen-space
// sample kernel. Keep tile dimensions constant to reuse a single MSAA buffer.
function capture(renderer, scene, camera, pass, lens, edge, tileLimit) {
  const aspect = camera.aspect
  const width = Math.max(1, Math.round(edge * Math.min(1, aspect)))
  const height = Math.max(1, Math.round(edge / Math.max(1, aspect)))
  const image = document.createElement('canvas')
  image.width = width
  image.height = height
  const ctx = image.getContext('2d', { alpha: false, willReadFrequently: true })
  if (!ctx) throw new Error('浏览器无法创建照片')
  const margin = 40
  const maxCore = tileLimit - 2 * margin
  const w = Math.ceil(width / Math.ceil(width / maxCore))
  const h = Math.ceil(height / Math.ceil(height / maxCore))
  const bw = w + 2 * margin,
    bh = h + 2 * margin
  const view = camera.clone()
  const source = renderer.domElement
  const size = renderer.getSize(new T.Vector2())
  const ratio = renderer.getPixelRatio()
  const gl = renderer.getContext()
  try {
    renderer.setDrawingBufferSize(bw, bh, 1)
    if (gl.drawingBufferWidth !== bw || gl.drawingBufferHeight !== bh) throw new Error('超出设备绘制尺寸')
    for (let y = 0; y < height; y += h) {
      for (let x = 0; x < width; x += w) {
        view.setViewOffset(width, height, x - margin, y - margin, bw, bh)
        pass.render(scene, view, lens)
        if (gl.isContextLost()) throw new Error('图形设备已断开')
        const dx = Math.min(width - x, w),
          dy = Math.min(height - y, h)
        ctx.drawImage(source, margin, margin, dx, dy, x, y, dx, dy)
      }
    }
  } finally {
    renderer.setDrawingBufferSize(size.x, size.y, ratio)
    if (!gl.isContextLost()) pass.render(scene, camera, lens)
  }
  return image
}

function download(blob, width, height) {
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)
  link.download = '厦门理工学院-' + width + '×' + height + '-' + Date.now() + '.png'
  link.href = url
  try {
    document.body.appendChild(link)
    link.click()
  } finally {
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 15000)
  }
}

export async function savePhoto(renderer, scene, camera, pass, lens, longEdge = 3840, signal, draft = false) {
  const gl = renderer.getContext()
  const caps = gl.getParameter(gl.MAX_VIEWPORT_DIMS)
  const limited = Number(globalThis.navigator?.deviceMemory) <= 2
  const requested = Math.round(clamp(number(longEdge, 3840), 640, limited ? 1920 : 3840))
  const limit = Math.min(
    limited ? 896 : 1280,
    renderer.capabilities.maxTextureSize,
    gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
    caps[0],
    caps[1],
  )
  if (limit < 256) throw new Error('当前设备无法导出照片')
  for (const edge of [requested, ...[1920, 1280].filter((n) => n < requested)]) {
    if (signal?.aborted) throw new Error('已取消拍摄')
    if (gl.isContextLost()) throw new Error('图形设备已断开')
    let image
    try {
      image = capture(
        renderer,
        scene,
        camera,
        pass,
        lens,
        edge,
        edge === requested ? limit : Math.min(limit, 768),
      )
      const { width, height } = image
      const blob = await new Promise((resolve) => image.toBlob(resolve, draft ? 'image/jpeg' : 'image/png', 0.89))
      if (!blob?.size) continue
      if (signal?.aborted) throw new Error('已取消拍摄')
      if (draft) return { width, height, blob }
      download(blob, width, height)
      return { width, height }
    } catch (e) {
      if (signal?.aborted || gl.isContextLost()) throw e
    } finally {
      if (image) image.width = image.height = 1
    }
  }
  throw new Error('保存照片失败，请尝试降低分辨率')
}
