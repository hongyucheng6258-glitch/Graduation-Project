import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { shadeCast } from '../campus3d/campus-performance.js'
import { loadTextiles, shadeTextiles } from '../campus3d/campus-textiles.js'
import { useCascades } from './sunlight.js'
import { atmosphere } from './climateState.js'
import { poseRig } from './walkerPose.js'
import { walkerSplash } from './walkerSplash.js'
import { walkerShadow } from './walkerShadow.js'

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const dyes = {
  ivory: [0xfff8df, 0x43536a, 0x345564],
  pine: [0x387461, 0x3a424c, 0xc38c54],
  berry: [0xbf584b, 0x354b60, 0x414352],
  sea: [0x668eaf, 0x424a54, 0x714c3c],
  coat: [0x36516a, 0x243342, 0x72482b],
}

async function read(url, signal) {
  const response = await fetch('/models/' + url + '.glb', { signal })
  if (!response.ok || response.headers.get('content-type')?.includes('text/html'))
    throw Error('人物资源不可用')
  const { scene } = await loader.parseAsync(await response.arrayBuffer(), '')
  signal.throwIfAborted()
  scene.traverse((o) => {
    if (!o.isMesh) return
    o.material.dispose()
    o.frustumCulled = false
    o.receiveShadow = true
  })
  return scene
}

export async function pedestrianModel(kind, signal) {
  const root = await read('campus/atelier-' + kind + '-mid', signal)
  skins(root)
  return root
}

function finishes(keep, kind, atlas) {
  const uniforms = {
    topDye: { value: new T.Color() },
    legDye: { value: new T.Color() },
    bagDye: { value: new T.Color() },
    exposure: { value: new T.Vector2() },
    packed: { value: 0 },
    inertia: { value: new T.Vector3() },
    gaze: { value: new T.Vector2() },
  }
  function material(actor) {
    const mat = keep(
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.79,
        side: actor ? T.FrontSide : T.DoubleSide,
      }),
    )
    mat.customProgramCacheKey = () => (actor ? 'Walker portrait' : 'Walker clothing')
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      if (actor) {
        shader.vertexShader =
          `
       uniform vec3 topDye,legDye,bagDye, inertia;
       varying vec3 fabricCoord;
       uniform float packedCoat;
      ` +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
        #include <begin_vertex>
        float region=floor(uv.x*8.+.5);
        fabricCoord=vec3(position.x+position.z*.52,position.y,region);
        if(region==2.){
          vColor.rgb*=topDye;
          transformed-=normal*.011*packedCoat;
          float hem=(1.-smoothstep(.93,1.11,position.y))*climateWind.y;
          transformed.z+=hem*.008*sin(climateWind.x*3.4+position.x*10.);
          transformed.z-=inertia.y*.008*(1.-smoothstep(.91,1.23,position.y));
          transformed.x+=inertia.x*.009*(1.-smoothstep(.94,1.38,position.y));
        }
        if(region==3.)vColor.rgb*=legDye;
        if(region==4.)vColor.rgb*=bagDye;
        if((region==4.||region==0.)&&position.z<-.17&&position.y<1.5){
          float flex=1.-smoothstep(1.,1.44,position.y);
          transformed.x+=inertia.x*flex*.015;
          transformed.y+=inertia.z*flex*.009;
        }
        if(region==6.){
          // The fibre overlay lives in joint space; only the tips move.
          #ifndef USE_SKINNING
            float falloff=smoothstep(.15,1.,1.-uv.y);
            transformed.x+=inertia.x*falloff*.006;
            transformed.z-=inertia.y*falloff*.003;
          #endif
        }
      `,
          )
        shader.uniforms.packedCoat = uniforms.packed
        shader.fragmentShader = 'varying vec3 fabricCoord;\n' + shader.fragmentShader
        shadeCast(shader, uniforms.gaze)
        shadeTextiles(shader, atlas, kind)
      }
      shader.vertexShader =
        'varying vec3 wearer;varying float garmentHeight;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
      #include <project_vertex>
      garmentHeight=position.y;
      wearer=(modelMatrix*vec4(transformed,1.)).xyz;
    `,
        )
      shader.fragmentShader =
        'varying vec3 wearer;varying float garmentHeight;uniform vec2 exposure;uniform sampler2D streetField;\n' +
        shader.fragmentShader
          .replace(
            '#include <roughnessmap_fragment>',
            `
        #include <roughnessmap_fragment>
        float upward=max(0.,(vec4(normalize(vNormal),0.)*viewMatrix).y);
        float coatWeight=${actor ? '(part==1.||part==5.||part==7.?0.:1.)' : '1.'};
        float frost=smoothstep(.27,.96,upward)*exposure.y*coatWeight;
        float darken=exposure.x*(.23+.31*upward+.25*(1.-smoothstep(.06,.38,garmentHeight)));
        diffuseColor.rgb*=1.-darken*coatWeight;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.77,.87,.96),.76*frost);
        roughnessFactor=clamp(roughnessFactor-.3*exposure.x+.16*frost,.31,.98);
      `,
          )
          .replace(
            '#include <opaque_fragment>',
            `
        if(climateDay.w>.001){
          float lamp=texture2D(streetField,(wearer.xz+vec2(384.,710.))/vec2(819.2,1228.8)).r;
          outgoingLight+=(diffuseColor.rgb+.02)*climateDay.w*(.089+lamp)*vec3(1.16,.76,.39);
        }
        #include <opaque_fragment>
      `,
          )
    }
    return mat
  }
  return { uniforms, body: material(true), extra: material(false) }
}

function skins(scene) {
  const options = scene.getObjectsByProperty('isSkinnedMesh', true)
  if (options.length !== 4) throw Error('人物造型不完整')
  return options.sort((a, b) => a.userData.look - b.userData.look)
}
function attachSkin(mesh, base) {
  if (mesh.skeleton.bones.some((b, i) => b.name !== base.skeleton.bones[i]?.name))
    throw Error('人物骨架不匹配')
  mesh.bind(base.skeleton, base.bindMatrix)
}

// Hysteresis prevents repeated LOD switches when the follow camera bobs.
export function walkerTier(pixels, level, photo, previous = -1) {
  const above = (tier, boundary) => pixels > boundary * (previous >= tier ? 0.88 : 1)
  if (photo || (level === 2 && above(3, 535))) return 3
  if (level && above(2, level === 1 ? 355 : 245)) return 2
  return above(1, 93) ? 1 : 0
}

export function wardrobe({ scene, renderer, keep, signal, layout, camera, maps }) {
  const art = { keep, maps: {} }
  const state = atmosphere(scene)
  const u = state.uniforms
  const shadow = walkerShadow(scene, layout, u, keep)
  const splash = walkerSplash(scene, layout, maps?.basins, keep)
  loadTextiles(art, renderer, () => {
    state.revision++
  })()
  const catalog = new Map()
  let equipment,
    disposed = false
  async function build(kind) {
    equipment ??= read('walker/gear', signal).catch((e) => {
      equipment = null
      throw e
    })
    const [root, medium, coat, props] = await Promise.all([
      read('campus/atelier-' + kind, signal),
      read('campus/atelier-' + kind + '-mid', signal).catch(() => null),
      read('walker/' + kind, signal),
      equipment,
    ])
    signal.throwIfAborted()
    const near = skins(root),
      mid = medium ? skins(medium) : near
    const jacket = coat.getObjectByProperty('isSkinnedMesh', true)
    const { body, extra, uniforms } = finishes(keep, kind, art.maps.textiles)
    root.name = 'Campus walker'
    root.visible = false
    const parent = near[0].parent
    for (const m of [...near, ...mid]) {
      m.material = body
      if (m.parent !== parent) {
        attachSkin(m, near[0])
        parent.add(m)
      }
    }
    attachSkin(jacket, near[0])
    parent.add(jacket)
    jacket.material = extra
    const get = (name) => {
      const o = props.getObjectByName(name).clone()
      o.material = extra
      root.add(o)
      return o
    }
    const umbrella = get('Umbrella'),
      phone = get('Phone'),
      watch = get('Watch'),
      patch = get('Patch')
    const rig = poseRig(near[0], root)
    const bone = rig.joints
    // Wrist and strap accessories stay in their local bind frames.
    bone.LowerArm_L.add(watch)
    watch.position.copy(bone.Hand_L.position).multiplyScalar(0.88)
    watch.rotation.set(0, 1.48, 0.7, 'ZXY')
    bone.Chest.add(patch)
    patch.position.set(0, 0.004, -0.244)
    patch.visible = kind === 'student'
    // The scene releases attached geometry on exit. Retain only the shared
    // skeleton of a complete character, so a failed retry can't pin meshes.
    keep(near[0].skeleton)
    scene.add(root)
    useCascades(scene, root)
    // Load optional end tiers only when visited. On failure keep the nearest
    // resident model without hiding the character or blocking the controller.
    let far,
      fibres,
      farRequest,
      hairRequest,
      tier = -1
    async function supplement(groom) {
      try {
        const pack = await read('walker/' + (groom ? 'groom-' : 'far-') + kind, signal)
        if (disposed || signal.aborted) return
        const models = groom
          ? pack.getObjectsByProperty('isMesh', true).sort((a, b) => a.userData.look - b.userData.look)
          : skins(pack)
        if (models.length !== 4) throw Error('人物细节不完整')
        for (const m of models) {
          m.visible = false
          m.material = body
          if (groom) bone.Head.add(m)
          else {
            attachSkin(m, near[0])
            parent.add(m)
          }
        }
        if (groom) fibres = models
        else far = models
        state.revision++
      } catch (error) {
        if (!signal.aborted) console.warn('人物附加细节暂不可用', error)
      }
    }
    const tip = new T.Vector3()
    const canopy = u.walkerCanopy.value
    let lastDye = '',
      drag = 0,
      flutter = 0,
      snow = 0,
      wet = 0,
      elapsed = 0
    function update({ p, options, gait, dt, level, time, photo, air, covered, reduced, previewYaw }) {
      elapsed += dt
      state.walkerVisible = true
      root.position.set(p.x, gait.floor - 0.004, p.z)
      const weather = u.climateWeather.value,
        surface = u.climateSurface.value
      splash.tick(
        dt,
        gait.contact,
        surface,
        u.climateDay.value.x,
        !air && !reduced && !covered && level > 0 && !gait.reset,
      )
      const rain = weather.y > 0.37 && !covered
      const winter = options.outfit === 'coat' || surface.x > 0.25 || surface.y > 0.45
      jacket.visible = winter
      const color = winter ? 'coat' : options.outfit
      if (color !== lastDye) {
        const [top, leg, bag] = dyes[color]
        uniforms.topDye.value.set(top)
        uniforms.legDye.value.set(leg)
        uniforms.bagDye.value.set(bag)
        lastDye = color
      }
      uniforms.packed.value = Number(winter)
      wet = T.MathUtils.damp(wet, rain ? 0.35 : covered ? 0 : weather.y, 2.1, dt)
      snow = T.MathUtils.damp(snow, covered ? 0 : surface.y, 1.6, dt)
      uniforms.exposure.value.set(wet, snow)
      // Saccades pause between fixations. Portrait mode keeps the gaze near the lens.
      const focus = photo || previewYaw !== undefined
      const beat = Math.floor(time * 0.81)
      const lookX = reduced || focus ? 0 : 0.93 * Math.sin(beat * 2.36) - (gait.turn || 0) * 1.21
      const lookY =
        options.pose === 'phone' && photo ? -2.3 : reduced || focus ? -0.12 : 0.41 * Math.sin(beat * 4.35)
      const gaze = uniforms.gaze.value
      gaze.x = T.MathUtils.damp(gaze.x, lookX, 32, dt)
      gaze.y = T.MathUtils.damp(gaze.y, lookY, 28, dt)
      const bend = reduced ? 0 : (gait.turn || 0) + Math.sin(3.44 * time) * 0.22 * u.climateWind.value.y
      if (gait.reset || reduced) drag = flutter = 0
      drag = T.MathUtils.damp(drag, bend, 8, dt)
      flutter = T.MathUtils.damp(flutter, gait.weight * (0.29 + 0.71 * gait.run), 11, dt)
      uniforms.inertia.value.set(drag, flutter, reduced ? 0 : Math.sin(12.566 * gait.phase - 0.5) * flutter)
      const distance = camera
        ? Math.hypot(camera.position.x - p.x, camera.position.y - gait.floor - 0.95, camera.position.z - p.z)
        : options.distance || 1.45
      const pixels =
        (renderer.domElement.height * 0.87) /
        (Math.max(distance, 0.35) * Math.tan(((camera?.fov ?? 56) * Math.PI) / 360))
      tier = walkerTier(pixels, level, focus && !air, tier)
      if (tier === 0) farRequest ??= supplement(false)
      if (tier === 3) hairRequest ??= supplement(true)
      const selected = (tier >= 2 ? near : tier === 0 && far ? far : mid)[options.look]
      watch.visible = tier > 0
      patch.visible = kind === 'student' && tier > 0
      for (let i = 0; i < 4; i++) {
        near[i].visible = selected === near[i]
        mid[i].visible = selected === mid[i]
        if (far) far[i].visible = selected === far[i]
        if (fibres) fibres[i].visible = tier === 3 && options.look === i
      }
      const pose = previewYaw !== undefined ? 'portrait' : photo ? options.pose : 'auto'
      const b = rig.animate(
        gait,
        dt,
        time,
        pose,
        rain,
        u.climateWind.value.y,
        reduced,
        previewYaw ?? p.yaw,
        selected,
      )
      const hand = (object, name, amount) => {
        object.visible = amount > 0.48
        if (!object.visible) return
        root.worldToLocal(bone[name].getWorldPosition(object.position))
        object.scale.setScalar(T.MathUtils.smoothstep(amount, 0.45, 0.96))
      }
      hand(umbrella, 'Fingers_R', b.grip)
      umbrella.rotation.set(-0.19 + 0.017 * Math.sin(time * 2), 0.076 * Math.sin(time), -0.16)
      if (umbrella.visible) {
        umbrella.localToWorld(tip.set(0, 0.937, 0))
        canopy.set(tip.x, tip.y, tip.z, 0.664 * umbrella.scale.x)
      } else canopy.w = 0
      hand(phone, 'Fingers_L', b.phone)
      phone.rotation.set(-0.43, -0.12, -0.09)
      phone.position.y += 0.035
      if (!air) shadow.paint(root, bone, elapsed, covered ? 0 : 1, umbrella)
      else shadow.mesh.visible = false
    }
    return {
      root,
      update,
      preparePortrait() {
        return (hairRequest ??= supplement(true))
      },
      hide() {
        if (root.visible) state.revision++
        state.walkerVisible = root.visible = shadow.mesh.visible = false
        canopy.w = 0
        splash.hide()
      },
    }
  }
  return {
    obtain(kind) {
      if (!catalog.has(kind))
        catalog.set(
          kind,
          build(kind).catch((e) => {
            catalog.delete(kind)
            throw e
          }),
        )
      return catalog.get(kind)
    },
    dispose() {
      disposed = true
      splash.dispose()
      shadow.mesh.removeFromParent()
    },
  }
}
