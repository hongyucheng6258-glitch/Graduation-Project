import * as T from 'three'
import { buildStudyRoom } from './campus-study-room.js'
import { buildFunctionalRoom } from './campus-interiors.js'
import { interiorWalkable,interiorEntry } from './campus-interior-designs.js'

// Lazy per-service spaces. Shared geometry/materials live in createArt and are disposed
// once by the owning renderer. A single reparented interior key light avoids twelve shadow maps.
export function buildRoom(art) {
 const cache=new Map()
 let current=null,currentId=null,quality={detail:true,shadow:1536}
 const lamp=new T.SpotLight(0xffe3b6,26,14,1.06,.52,1.55)
 lamp.position.set(-2.7,3.95,2.9)
 lamp.target.position.set(.35,0,-1.8)
 lamp.castShadow=true
 lamp.shadow.mapSize.set(1024,1024)
 lamp.shadow.normalBias=.023
 lamp.shadow.bias=-.0002
 art.keep(lamp.shadow)
 function present(service){
  if(!cache.has(service.id))cache.set(service.id,service.id==='partner'?buildStudyRoom(art):buildFunctionalRoom(art,service))
  current=cache.get(service.id);currentId=service.id
  if(service.id!=='partner'){
   lamp.color.set(current.design.key);lamp.castShadow=!!quality.shadow
   current.scene.add(lamp,lamp.target)
  }else{
   lamp.removeFromParent();lamp.target.removeFromParent()
  }
  current.setQuality?.(quality)
 }
 return {
  get scene(){return current?.scene},get targets(){return current?.targets||[]},
  get id(){return currentId},get layout(){return currentId==='partner'?'study-collaboration':current?.design?.layout},
  get loadedCount(){return cache.size},walkable:interiorWalkable,entry(){return interiorEntry(currentId)},present,
  setQuality(profile){quality=profile;lamp.castShadow=!!profile.shadow;for(const item of cache.values())item.setQuality?.(profile)}
 }
}
