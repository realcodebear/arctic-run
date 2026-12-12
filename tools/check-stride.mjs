import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera} from 'three'
import {choreography} from '../src/animals.js'
import {pawGuides,plantPaws} from '../src/contacts.js'
import {lane,shot} from '../src/shot.js'
import {pack,track} from '../src/pack.js'

const data=readFileSync('public/wolf.bin')
const start=data.readUInt32LE()+data.byteOffset
const {n,stride,frames}=JSON.parse(data.subarray(4,data.readUInt32LE()))
const vertices=new Float32Array(data.buffer,start,n*5)
const poses=new Int16Array(data.buffer,start+vertices.byteLength,stride*frames*4)
const guide=pawGuides(vertices,poses,stride,frames)
const previous=new Map(),lanes=new Map()
let maxShift=0,contacts=0,maxAdjustment=0,adjustTime=null,view
const sink={begin(){},finish(){},put(){}}
const run=choreography({...sink,put(x,y,z,scale,phase,yaw,fly,tint,turn,pitch,dist,hero,track){
 if(view.t>=2.58&&view.t<=5.14&&track.i>0){
   const delta=x-lane(z)
   if(!lanes.has(track.i))lanes.set(track.i,delta)
   assert.ok(Math.abs(lanes.get(track.i)-delta)<.001,'A runner changed lanes during the slow-motion shot')
 }
 const solve=plantPaws(guide,track,{x,y,z,scale,phase,yaw,pitch,fly})
 for(let k=0;k<4;k++){
   const j=k*4,key=track.i*4+k
   const d=Math.hypot(solve[j],solve[j+1],solve[j+2])
   if(d>maxAdjustment){maxAdjustment=d;adjustTime=[view.t,track.i,k]}
   if(solve[j+3]<.99999){previous.delete(key);continue}
   // Independently project each locked pad back onto the snow in world space.
   const a=guide(k,phase)
   const u=1.115*(a[0]+solve[j]),v=a[1]+solve[j+1]-.48,w=1.105*(a[2]+solve[j+2])
   const f=w*Math.cos(pitch)-v*Math.sin(pitch)
   const px=x+scale*(f*Math.sin(yaw)-u*Math.cos(yaw))
   const pz=z+scale*(f*Math.cos(yaw)+u*Math.sin(yaw))
   const last=previous.get(key)
   if(last){
      maxShift=Math.max(maxShift,Math.hypot(px-last[0],pz-last[1]))
      contacts++
   }
   previous.set(key,[px,pz])
 }
}},sink)
const cam=new PerspectiveCamera(50,16/9,.079,3850)
for(let i=0;i<57*120;i++){
 view=shot(i/120,cam)
 if(view.t>43.1&&view.t<51.33){previous.clear();continue}
 run({...view,pan:0})
}
console.log('Tested '+contacts+' planted paw samples. Maximum horizontal drift '+(maxShift*1000).toFixed(3)+' mm. Largest correction '+maxAdjustment.toFixed(3)+' m at '+adjustTime[0].toFixed(2)+' s.')
assert.ok(contacts>10000&&maxShift<.0001)
assert.equal(lanes.size,7)

// Reconstruct past impacts from a stride fraction. A backwards interval
// in the launch easing makes the lookup ambiguous even if it lasts a frame.
const landings=new Set()
for(let i=0;i<pack.length;i++){
 const path=track(i)
 landings.add(path.land)
 let last=path.at(-55)
 let apex=-Infinity,descending=false
 for(let j=1;j<=486*16;j++){
   const s=j/16-55
   const p=path.at(s)
   assert.ok(p.phase>last.phase,'Reversed stride for wolf '+i+' at '+s)
   const hit=path.atPhase(p.phase)
   assert.ok(Math.hypot(hit.x-p.px,hit.z-p.z)<.0001)
   assert.ok(Math.abs(p.height-last.height)<.16,'Abrupt change of height at '+s)
   if(s>path.take+.56&&s<path.land-.18){
     apex=Math.max(apex,p.height)
     if(p.height<last.height)descending=true
     if(descending)assert.ok(p.height<=last.height,'Second jump before landing')
   }
   last=p
 }
 assert.ok(apex>20&&descending)
 const landed=path.at(path.land+.5)
 assert.ok(Math.abs(landed.height-landed.ground)<.09)
}
assert.equal(landings.size,pack.length)
console.log('All eight jumps have continuous forward strides and distinct landing times.')
