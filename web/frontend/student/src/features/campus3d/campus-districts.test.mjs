import test from 'node:test'
import assert from 'node:assert/strict'
import {buildings} from './campus-layout.js'
import {DISTRICTS} from './campus-districts.js'
import {QUALITY} from './campus-rendering.js'
import {createLakeWater,reedGeometry} from './campus-landscape.js'
test('the four remaining building identities match existing physical locations',()=>{
 assert.deepEqual(Object.keys(DISTRICTS).sort(),buildings.filter(p=>p.id!=='library').map(p=>p.id).sort())
 assert.equal(new Set(Object.values(DISTRICTS).map(d=>d.accent)).size,4)
 for(const p of buildings.filter(p=>p.id!=='library'))assert.equal(DISTRICTS[p.id].frontage,p.name)
})
test('campus district details are lower-cost outside the viewing range',()=>{
 assert.equal(QUALITY.low.detailDistance,0)
 assert.ok(QUALITY.balanced.detailDistance>0)
 assert.ok(QUALITY.high.detailDistance>QUALITY.balanced.detailDistance)
})
test('water supports a bounded low quality mode and a locally generated reed mesh',()=>{
 const material=createLakeWater({keep:x=>x})
 assert.equal(material.uniforms.time.value,0)
 assert.equal(material.uniforms.quality.value,1)
 material.uniforms.quality.value=0
 assert.equal(material.uniforms.quality.value,0)
 assert.ok(material.uniforms.sun.value.length()>0.99)
 material.dispose()
 const g=reedGeometry()
 assert.equal(g.getAttribute('position').count,24)
 assert.ok([...g.getAttribute('normal').array].every(Number.isFinite))
 g.dispose()
})
