import * as T from 'three'
import { shadeTextiles } from './campus-textiles.js'
import { castSource, bindCast, shadeCast } from './campus-performance.js'

// The existing mixers and seat/bicycle solvers own the pose. Bind the Blender
// rest mesh directly to those bones, without cloning a second armature.
export function compatiblePortrait(model, rig) {
  const source = model?.scene.getObjectByProperty('isSkinnedMesh', true)
  if (!source || !rig || source.material?.name !== 'Portrait') return null
  const attrs = source.geometry.attributes
  if (!attrs.uv || !attrs.normal || !attrs.color || !attrs.skinIndex || !attrs.skinWeight) return null
  const joints = source.skeleton.bones
  if (joints.length !== rig.bones.length || joints.some((bone, i) => bone.name !== rig.bones[i].name))
    return null
  return source.geometry
}

export function makePortrait(art, model, actor, kind, style, blink = { value: 0 }, variant = 0, mid, look = 0) {
  const base = actor.getObjectByProperty('isSkinnedMesh', true)
  const medium = castSource(mid, base?.skeleton, look)
  const cast = castSource(model, base?.skeleton, look) || medium
  const gaze = { value: new T.Vector2() }
  const geometry = cast?.geometry || compatiblePortrait(model, base?.skeleton)
  if (!geometry) return
  const top =
    style.Jacket_Denim ??
    style.Sweater_Cream ??
    style.Stripe_Navy ??
    (kind === 'student' ? 0xe6decf : kind === 'cream' ? 0xeee2cc : 0x485675)
  const trousers =
    style.Jeans_Black ?? style.Denim_Dark ?? style.Leggings_Grey ?? (kind === 'cream' ? 0x526479 : 0x262633)
  const dye = {
    topDye: { value: new T.Color(top) },
    legDye: { value: new T.Color(trousers) },
    bagDye: { value: new T.Color(style.Backpack_Orange ?? 0x37404a) },
    skinTone: { value: new T.Color([0xfffbff, 0xf5e7e6, 0xfffaff, 0xefd7cd, 0xf9f5f1, 0xe6cdbd][variant % 6]) },
    hairTone: { value: new T.Color([0xf9efe8, 0xd3c3ba, 0xd2d7e3, 0xffd4a2, 0xbaa69b, 0xf9b89b][variant % 6]) },
    eyelid: blink,
  }
  const mat = art.mat(0xffffff, { vertexColors: true, roughness: 0.76, envMapIntensity: 0.54 })
  mat.customProgramCacheKey = () => (cast ? 'campus-cast' : 'campus-legacy')
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, dye)
    shader.vertexShader =
      'uniform vec3 topDye,legDye,bagDye,skinTone,hairTone;uniform float eyelid;varying vec3 fabricCoord;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
       #include <begin_vertex>
       float region=floor(uv.x*8.+.5);
       if(region==1.)vColor.rgb*=skinTone;
       if(region==2.)vColor.rgb*=topDye;
       if(region==3.)vColor.rgb*=legDye;
       if(region==4.)vColor.rgb*=bagDye;
       ${cast ? '' : 'if(region==5.)transformed.y-=eyelid*(1.-uv.y)*.0198;'}
       if(region==6.)vColor.rgb*=hairTone;
       fabricCoord=vec3(position.x+position.z*.52,position.y,region);
     `,
      )
    shader.fragmentShader =
      'varying vec3 fabricCoord;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
       #include <color_fragment>
       if(fabricCoord.z>=2.&&fabricCoord.z<=4.){
         vec2 f=fabricCoord.xy;
         vec2 thread=f*vec2(1350.,1710.);
         vec2 detail=1.-smoothstep(vec2(.9),vec2(3.),fwidth(thread));
         diffuseColor.rgb*=1.+dot(sin(thread),detail)*.076;
         diffuseColor.rgb*=.98+.037*sin(f.x*102.+f.y*38.)+.028*sin(f.y*215.+sin(f.x*37.)*4.);
       }
     `,
      )
    if (cast) {
      shadeCast(shader, gaze)
      if (art.maps?.textiles) shadeTextiles(shader, art.maps.textiles, kind)
    }
  }
  if (cast) return bindCast(art, base, cast, medium, mat, gaze)
  const mesh = new T.SkinnedMesh(geometry, mat)
  mesh.bind(base.skeleton, base.bindMatrix)
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  return mesh
}

export function wearPortrait(actor, mesh) {
  const parts = []
  actor.traverse((node) => {
    if (node.isSkinnedMesh) parts.push(node)
  })
  parts[0].parent.add(mesh)
  for (const p of parts) p.removeFromParent()
}
