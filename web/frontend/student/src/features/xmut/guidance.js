import * as T from 'three'
import { inside, survey } from './grounds.mjs'
import { places } from './places.mjs'

// A single ribbon hugs the same walking surface as the camera. UV.y stores
// route metres, so the paint and chevrons retain their size at any speed.
export function guidance(ground, floorHeight) {
  let mesh
  function clear() {
    if (!mesh) return
    ground.remove(mesh)
    mesh.geometry.dispose()
    mesh.material.dispose()
    mesh = null
  }
  function paint(track) {
    clear()
    if (!track?.length) return
    const vertices = [],
      coords = [],
      indices = []
    let n = 0
    const row = (x, z, px, pz, s) => {
      for (const side of [-1, 1]) {
        const a = x + side * px,
          b = z + side * pz
        vertices.push(a, floorHeight(a, b) + 0.117, b)
        coords.push(side, s)
      }
      if (n) indices.push(n - 2, n - 1, n, n, n - 1, n + 1)
      n += 2
    }
    const points = track.samples
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1],
        q = points[i],
        d = q.s - p.s
      const length = Math.ceil(d / 0.52)
      for (let j = i === 1 ? 0 : 1; j <= length; j++) {
        const t = j / length,
          s = p.s + t * d,
          b = track.at(s + 0.26),
          a = track.at(s - 0.26)
        const r = 0.43 / Math.max(0.01, Math.hypot(b.z - a.z, b.x - a.x))
        row(p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t, (b.z - a.z) * r, (a.x - b.x) * r, s)
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
    geo.setIndex(indices)
    const mat = new T.ShaderMaterial({
      uniforms: { progress: { value: 0 }, elapsed: { value: 0 } },
      vertexShader: `
        varying vec2 st;
        void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,
      fragmentShader: `
        varying vec2 st;
        uniform float progress,elapsed;
        void main(){
          float dx=abs(st.x),d=st.y-progress;
          float edge=1.-smoothstep(.84,.99,dx);
          float arrow=abs(fract((st.y+.32*dx-elapsed*.86)/3.8)-.5)*3.8;
          float ink=(1.-smoothstep(.085,.135,arrow))*(1.-smoothstep(.49,.68,dx));
          float fade=(1.-smoothstep(52.,85.,d))*smoothstep(-1.,0.,d);
          vec3 color=mix(vec3(.007,.41,.33),vec3(.15,.88,.69),smoothstep(.68,.8,dx));
          gl_FragColor=vec4(mix(color,vec3(1.),ink),edge*fade*(.72+.27*ink));
          #include <colorspace_fragment>
        }`,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    })
    mat.forceSinglePass = true
    mesh = new T.Mesh(geo, mat)
    mesh.renderOrder = 6
    ground.add(mesh)
  }
  return {
    paint,
    dispose: clear,
    update(s, time, visible) {
      if (!mesh) return
      mesh.visible = visible
      mesh.material.uniforms.progress.value = s
      mesh.material.uniforms.elapsed.value = time
    },
  }
}

// Pick only actual architectural geometry. Instanced blocks can contain
// several buildings, so disambiguate their hit points with map footprints.
export function buildingAt(scene, camera, canvas, event) {
  const rect = canvas.getBoundingClientRect()
  const ray = new T.Raycaster()
  ray.setFromCamera(
    {
      x: (2 * (event.clientX - rect.left)) / rect.width - 1,
      y: 1 - (2 * (event.clientY - rect.top)) / rect.height,
    },
    camera,
  )
  const candidates = []
  scene.traverseVisible((o) => {
    if (
      o.isInstancedMesh &&
      /^SM_/.test(o.name) &&
      !/^SM_(Palm|Banyan|Tree|Urn|Bin|Bench|Bike|Lamp|Streetlight|Wayfinding|Stop|Shuttle)_/.test(o.name)
    )
      candidates.push(o)
  })
  const hit = ray.intersectObjects(candidates, false)[0]
  if (!hit) return
  const key = hit.object.name.split('_')[1],
    { x, z } = hit.point
  const direct = {
    Gate: 'gate',
    Motto: 'motto',
    Pavilion: 'bee',
    PhaseSix: 'phaseSix',
    Third: 'third',
    Residence: 'residence',
    Apartments: 'residence',
    Library: 'library',
    Rotunda: 'rotunda',
    Tower: 'tower',
    Gym: 'gym',
    Arena: 'arena',
  }[key]
  if (direct) return places.find((p) => p.id === direct)
  const sites = survey.sites.filter((b) => b.kit === key)
  const exact = sites.find((b) => inside(b.outline, x, z))
  if (exact?.name) {
    const site = places.find((p) => p.site === exact.name)
    if (site) return site
  }
  const list = sites.length ? places.filter((p) => p.site && sites.some((b) => b.name === p.site)) : places
  let best,
    min = 100
  for (const p of list) {
    const d = Math.hypot(x - p.buildingX, z - p.buildingZ)
    if (d < min) {
      min = d
      best = p
    }
  }
  return best
}
