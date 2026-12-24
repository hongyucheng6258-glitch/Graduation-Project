import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {SERVICES,getRoomProfile} from './campus-data.js'
import {INTERIOR_DESIGNS,STUDY_STATIONS,interiorWalkable,interiorEntry} from './campus-interior-designs.js'
import {buildRoom} from './campus-room.js'

// DOM/GPU-independent material shim; real browser tests separately render and click the real objects.
function testArt(){
 const resources=new Set()
 const keep=x=>{resources.add(x);return x}
 const mat=(color,options={},unlit=false)=>keep(new (unlit?T.MeshBasicMaterial:T.MeshStandardMaterial)({color,...options}))
 const noop=()=>{}
 return {keep,mat,paint:()=>keep(new T.Texture()),image:()=>keep(new T.Texture()),
  tiled:()=>mat(0xffffff),label:()=>mat(0xffffff,{},true),
  batch:()=>({box:noop,cylinder:noop,beam:noop,put:noop,flush:noop}),
  mesh(parent,geometry,m,x,y,z){keep(geometry);const object=new T.Mesh(geometry,m.isMaterial?m:mat(m));object.position.set(x,y,z);parent.add(object);return object},
  dispose(){resources.forEach(x=>x.dispose())}}
}
test('thirteen real service rooms have thirteen unique architectural layout identities',()=>{
 assert.deepEqual(Object.keys(INTERIOR_DESIGNS).sort(),SERVICES.filter(x=>x.id!=='partner').map(x=>x.id).sort())
 const layouts=[...Object.values(INTERIOR_DESIGNS).map(x=>x.layout),'study-collaboration']
 assert.equal(new Set(layouts).size,13)
 for(const s of SERVICES){
  const names=s.id==='partner'?STUDY_STATIONS:INTERIOR_DESIGNS[s.id].stations
  assert.equal(new Set(names).size,3)
  assert.deepEqual([...names].sort(),[...getRoomProfile(s.id).facilities].sort())
  const spawn=interiorEntry(s.id);assert(interiorWalkable(spawn.x,spawn.z))
 }
})
test('rooms are created lazily, cache on return, and all stations are service-specific',()=>{
 const art=testArt(),manager=buildRoom(art)
 assert.equal(manager.loadedCount,0)
 assert.equal(manager.targets.length,0)
 let firstScene
 SERVICES.forEach((service,i)=>{
  manager.present(service)
  assert.equal(manager.loadedCount,i+1)
  if(i===0)firstScene=manager.scene
  const stationMap=new Map(manager.targets.map(t=>[t.userData.station.id,t.userData.station]))
  assert.equal(stationMap.size,3,service.id)
  for(const s of stationMap.values())assert.equal(s.serviceId,service.id)
 })
 manager.present(SERVICES[0])
 assert.equal(manager.scene,firstScene)
 assert.equal(manager.loadedCount,SERVICES.length)
 manager.setQuality({detail:false,shadow:0})
 art.dispose()
})
test('room position contract preserves the central walkthrough and rejects objects/walls',()=>{
 assert.equal(interiorWalkable(0,3.4),true)
 assert.equal(interiorWalkable(1.8,0),true)
 assert.equal(interiorWalkable(3.2,0),false)
 assert.equal(interiorWalkable(0,-3),false)
 assert.equal(interiorWalkable(0,5.8),false)
})
