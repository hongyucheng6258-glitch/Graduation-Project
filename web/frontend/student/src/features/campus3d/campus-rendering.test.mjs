import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {QUALITY,qualityFor,createSkyMaterial} from './campus-rendering.js'
import {routeVisual} from './campus-route-visual.js'

test('campus quality uses monotonic pixel and shadow budgets with a safe fallback',()=>{
  assert.equal(qualityFor('unknown'),QUALITY.balanced)
  assert.ok(QUALITY.low.pixels<QUALITY.balanced.pixels&&QUALITY.balanced.pixels<QUALITY.high.pixels)
  assert.equal(QUALITY.low.shadow,0)
  assert.ok(QUALITY.balanced.shadow<QUALITY.high.shadow)
  assert.equal(QUALITY.low.normals,false)
  assert.equal(QUALITY.low.detail,false)
  assert.equal(QUALITY.high.normals,true)
  const sky=createSkyMaterial()
  assert.equal(sky.side,T.BackSide)
  assert.ok(sky.uniforms.sun.value.length()-1<1e-6)
  sky.dispose()
})

test('route arrows follow waypoints, are bounded, and disappear on cancel or entry',()=>{
  const group=new T.Group()
  const resources=[]
  const art={
    keep(asset){resources.push(asset);return asset},
    mat(color,options){const m=new T.MeshBasicMaterial({color,...options});resources.push(m);return m},
  }
  const guide=routeVisual(group,art)
  const mesh=group.children[0]
  assert.equal(mesh.visible,false)
  guide.show([{x:0,z:0},{x:0,z:-5},{x:8,z:-5}])
  assert.ok(mesh.count>=6)
  assert.equal(mesh.visible,true)
  const v=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3()
  const m=new T.Matrix4()
  mesh.getMatrixAt(0,m);m.decompose(v,q,s)
  assert.ok(Math.abs(v.x)<1e-5 && v.z<0 && v.y>0)
  assert.ok(new T.Vector3(0,1,0).applyQuaternion(q).z<-.9)
  mesh.getMatrixAt(mesh.count-1,m);m.decompose(v,q,s)
  assert.ok(v.x>0 && Math.abs(v.z+5)<1e-5)
  assert.ok(new T.Vector3(0,1,0).applyQuaternion(q).x>.9)
  guide.show([{x:0,z:0},{x:1000,z:0}])
  assert.equal(mesh.count,180)
  guide.hide()
  assert.equal(mesh.count,0)
  assert.equal(mesh.visible,false)
  resources.forEach(x=>x.dispose())
})
