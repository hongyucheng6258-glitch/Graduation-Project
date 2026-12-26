import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const files = {
  plane: 'plane-tree-0',
  avenue: 'plane-tree-2',
  beech: 'european-beech-2',
  student: 'man-with-backpack',
  denim: 'woman-in-denim-jacket',
  cream: 'woman-in-oversized-sweater',
  hoodie: 'casual-walker-1',
}

// Meshes in the same GLB can share skeletons, texture sources and materials.
function resources(scene) {
  const all = new Set(),
    bitmaps = new Set()
  scene.traverse((node) => {
    if (!node.isMesh) return
    all.add(node.geometry)
    if (node.skeleton) all.add(node.skeleton)
    for (const material of [node.material].flat()) {
      all.add(material)
      for (const map of Object.values(material)) {
        if (!map?.isTexture) continue
        all.add(map)
        if (map.image?.close) bitmaps.add(map.image)
      }
    }
  })
  for (const bitmap of bitmaps) all.add({ dispose: () => bitmap.close() })
  return all
}

export async function loadCampusModels(art) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const controller = new AbortController()
  const { signal } = controller
  art.keep({ dispose: () => controller.abort() })
  const models = {}
  await Promise.all(
    Object.entries(files).map(async ([key, file]) => {
      const path = '/models/campus/' + file + '.glb'
      const request = new AbortController()
      const timeout = setTimeout(() => request.abort(), 12000)
      const cancel = () => request.abort()
      signal.addEventListener('abort', cancel)
      try {
        const response = await fetch(path, { signal: request.signal })
        if (!response.ok) throw new Error(String(response.status))
        const model = await loader.parseAsync(await response.arrayBuffer(), '')
        let valid = true
        model.scene.traverse((node) => {
          if (node.material?.name?.includes('leaves') && !node.material.map) valid = false
        })
        for (const resource of resources(model.scene)) {
          if (signal.aborted || !valid) resource.dispose()
          else art.keep(resource)
        }
        if (!valid) throw new Error('缺少树叶贴图')
        if (!signal.aborted) models[key] = model
      } catch (error) {
        if (!signal.aborted) console.warn('校园模型加载失败', file, error)
      } finally {
        clearTimeout(timeout)
        signal.removeEventListener('abort', cancel)
      }
    }),
  )
  return models
}

// The main tree grows out of the raised bed. Bend all three parts in the same
// space so the lowest branches stay joined to the trunk.
function broadenTrunk(part) {
  const local = part.matrixWorld.clone().invert()
  const geo = part.geometry
  const pos = geo.attributes.position
  const points = new T.Float32BufferAttribute(new Float32Array(pos.count * 3), 3)
  const point = new T.Vector3()
  for (let i = 0; i < pos.count; i++) {
    point.fromBufferAttribute(pos, i).applyMatrix4(part.matrixWorld)
    const y = point.y
    const spread = 1 + 0.47 * Math.exp(-y * 0.45) + 0.24 * Math.exp(-Math.pow((y - 4.8) * 0.51, 2))
    point.x = point.x * spread + 0.39 * Math.sin(y * 0.65)
    point.z = point.z * spread + 0.15 * Math.sin(y * 0.87)
    point.y += 0.31 * Math.sin(point.z * 1.04) * Math.min(1, y / 6)
    point.applyMatrix4(local)
    points.setXYZ(i, point.x, point.y, point.z)
  }
  geo.setAttribute('position', points)
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
}

// Backlighting at the edges, cooler green in the shade. Evaluate sunlight per
// vertex to keep the fragment cost down where many layers of leaves overlap.
function foliage(art, source, time) {
  const mat = art.keep(
    new T.MeshBasicMaterial({
      map: source.map,
      alphaTest: 0.59,
      side: T.DoubleSide,
    }),
  )
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.campusTime = time
    shader.vertexShader =
      'uniform float campusTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
      float spread=length(position.xz);
      float mottling=sin(dot(p,vec3(2.1,3.,.74)))+sin(dot(p,vec3(4.61,.4,2.3)))+.7*sin(dot(p,vec3(-7.,6.,4.)));
      float sunlit=smoothstep(-.55,1.7,mottling*.73+spread*1.35-position.x*.47);
      vColor*=mix(vec3(.37,.54,.49),vec3(3.57,2.48,1.34),sunlit);
      float gust=sin(p.x*.48+campusTime*1.14)+.42*sin(p.z*1.02+campusTime*1.94);
      transformed.x+=gust*.0032*spread;
    `,
      )
  }
  return mat
}

export function plantTrees(world, art, trees, models) {
  const time = { value: 0 }
  const avenue = models.avenue || models.beech || models.plane
  if (!avenue) return false
  const blocks = new Map()
  for (const tree of trees) {
    const { x, z, main, angle } = tree
    const beech = !main && models.beech && Math.sin(angle * 7) > 0.33
    const model = main ? models.plane || avenue : beech ? models.beech : avenue
    // Nearby groves share one draw per material. Keep each grove small enough for frustum culling.
    const id = main ? 'plaza' : [model.scene.uuid, Math.floor(x / 32), Math.floor(z / 32)].join('/')
    if (!blocks.has(id)) blocks.set(id, { model, instances: [] })
    blocks.get(id).instances.push(tree)
  }
  const obj = new T.Object3D()
  const mats = new Map()
  // A thinner canopy in the depth pass lets small pools of light reach the path.
  const leafDepth = art.keep(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }))
  leafDepth.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <alphatest_fragment>',
      'if (diffuseColor.a < .955) discard;',
    )
  }
  for (const { model, instances } of blocks.values()) {
    model.scene.updateMatrixWorld(true)
    model.scene.traverse((part) => {
      if (!part.isMesh) return
      const source = part.material
      const leaf = source.name.includes('leaves')
      if (!mats.has(source)) {
        const mat = leaf ? foliage(art, source, time) : art.keep(source.clone())
        if (!leaf) {
          mat.envMapIntensity = 0.78
          mat.color.setRGB(1.49, 1.19, 0.92)
        }
        mats.set(source, mat)
      }
      if (model === models.plane && instances[0].main) broadenTrunk(part)
      const mesh = art.keep(new T.InstancedMesh(part.geometry, mats.get(source), instances.length))
      mesh.castShadow = true
      mesh.receiveShadow = true
      if (leaf) mesh.customDepthMaterial = leafDepth
      instances.forEach(({ x, z, size, main, angle }, i) => {
        const beech = model === models.beech
        const width = main ? 1.19 : (0.44 + 0.045 * Math.cos(angle * 5)) * size
        obj.scale.set(width, main ? 0.73 : (beech ? 0.39 : 0.43) * size, width * 0.96)
        obj.rotation.y = main ? 2.1 : angle
        obj.position.set(x, main ? 0.39 : -0.045, z)
        obj.updateMatrix()
        mesh.setMatrixAt(i, obj.matrix.multiply(part.matrixWorld))
        if (leaf) {
          const tone = new T.Color(main ? 0xffd785 : 0xfff8e3)
          tone.multiplyScalar(main ? 1.21 : 0.74 + 0.25 * Math.sin(angle * 4))
          if (!main && angle < 1.1) tone.multiply(new T.Color(0xffcb72))
          mesh.setColorAt(i, tone)
        }
      })
      world.add(mesh)
    })
  }
  return (seconds) => {
    time.value = seconds
  }
}
