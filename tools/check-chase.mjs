import {strict as assert} from 'node:assert'
import {PerspectiveCamera} from 'three'
import {shot} from '../src/shot.js'
import {choreography} from '../src/animals.js'
import {makeHerd} from '../src/herd.js'

// Test the actual animation paths, including animals outside the camera frustum.
const camera=new PerspectiveCamera(50,16/9,.079,3850)
const wolves=[],deer=[],previous=new Map()
const sink={begin(){},finish(){},put(){}}
const animate=choreography({...sink,put(x,y,z){wolves.push({x,z,id:-1-wolves.length})}},sink)
const herd=makeHerd()
function record(x,z,scale,phase,yaw,tint,id){deer.push({x,z,id})}
const fps=60
let checks=0,minWolfSpeed=Infinity
for(let frame=12*fps;frame<43.1*fps;frame++){
 const t=frame/fps
 const v=shot(t,camera)
 wolves.length=0
 deer.length=0
 // Looking straight down the course keeps all eight pack members submitted.
 animate({...v,pan:0})
 if(v.mark<=109)continue
 herd(v.s,record)
 assert.equal(wolves.length,8)
 assert.equal(deer.length,1180)
 assert.equal(deer.filter(a=>a.id>=2800).length,18)
 // For each body, only neighbors within three metres along the course
 // can touch. Keep extra space on each side for swinging legs and antlers.
 const bodies=deer.concat(wolves).sort((a,b)=>a.z-b.z)
 for(let i=0;i<bodies.length;i++){
   const a=bodies[i]
   if(t>=20.8&&t<=42.8){
     const speed=(a.z-previous.get(a.id))*fps
     if(a.id<0)minWolfSpeed=Math.min(speed,minWolfSpeed)
     if(speed<=8)assert.fail('Runner '+a.id+' slowed to '+speed+' m/s at '+t+'s')
   }
   previous.set(a.id,a.z)
   for(let j=i-1;j>=0&&a.z-bodies[j].z<3;j--){
     const b=bodies[j]
     const bothWolves=a.id<0&&b.id<0
     if(Math.abs(a.x-b.x) >= (bothWolves?1.05:1.25))continue
     if(bothWolves&&a.z-b.z>=2.6)continue
     assert.fail('Overlapping paths for runners '+a.id+' and '+b.id+' at '+t+'s')
   }
 }
 checks++
}
assert.ok(checks>1500&&Number.isFinite(minWolfSpeed))
console.log('Chase checks passed for '+checks+' frames with 1,180 reindeer and eight wolves. Minimum wolf speed during the pursuit was '+minWolfSpeed.toFixed(1)+' m/s.')
