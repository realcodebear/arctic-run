import {abs,cos,sin,mix,snow,smooth} from './shot.js'

// The four channels follow the same limb order as tools/bake.mjs.
export const stance=[.632,-.009,.72,.079]
const plantWindow=.072
export function pawGuides(vertices,poses,stride,frames){
 const samples=Array.from({length:4},()=>[])
 for(let i=0;i<vertices.length;i+=5){
   if(vertices[i+1]>.048)continue
   const leg=(vertices[i]>0?2:0)+(vertices[i+2]>0?0:1)
   samples[leg].push(i/5)
 }
 // Follow the pad centroid in XZ and the lowest part of the sole in Y.
 const pads=samples.map(leg=>Array.from({length:frames},(_,frame)=>{
   let x=0,y=32767,z=0
   for(const i of leg){
     const k=4*(frame*stride+i)
     x+=poses[k];y=Math.min(y,poses[k+1]);z+=poses[k+2]
   }
   return [x/leg.length/13000,y/13000,z/leg.length/13000]
 }))
 return function guide(leg,phase){
   const f=(phase-Math.floor(phase))*frames
   const a=pads[leg][Math.floor(f)],b=pads[leg][(Math.floor(f)+1)%frames]
   return [mix(a[0],b[0],f%1),mix(a[1],b[1],f%1),mix(a[2],b[2],f%1)]
 }
}

export function pointOfContact(track,leg,cycle,scale){
 const front=leg%2===0
 const root=track.atPhase(cycle+stance[leg])
 const across=(leg<2?1:-1)*(front?.094:.107)*scale
 const along=(front?.346:-.337)*scale
 const x=root.x+across*cos(root.yaw)+along*sin(root.yaw)
 const z=root.z+along*cos(root.yaw)-across*sin(root.yaw)
 return {x,z,y:snow(x,z)-.022,yaw:root.yaw,airborne:root.jump>.085}
}

// Solve the animated pad position in the wolf's own coordinates. Once
// planted, it stays at a fixed world point even when its body banks or turns.
export function plantPaws(guide,track,pose,contacts){
 const {phase,scale,yaw,pitch,fly,x,y,z}=pose
 const out=new Float32Array(16)
 // The reach can be almost complete while the chest is still in the air.
 const contactWeight=(1.-smooth(.041,.148,y-snow(x,z)))*(1.-smooth(0,.085,fly))
 if(contactWeight<=0)return out
 const c=cos(yaw),s=sin(yaw),cp=cos(pitch),sp=sin(pitch)
 for(let leg=0;leg<4;leg++){
    const cycle=Math.round(phase-stance[leg])
    const elapsed=abs(phase-stance[leg]-cycle)
    const lock=(1-smooth(leg%2?.059:plantWindow,leg%2?.137:.15,elapsed))*contactWeight
    if(lock<=0)continue
    const hit=pointOfContact(track,leg,cycle,scale)
    if(hit.airborne)continue
    const dx=(hit.x-x)/scale,dz=(hit.z-z)/scale,dy=(hit.y-y)/scale-.48
    const fwd=dx*s+dz*c
    const base=guide(leg,phase)
    const offset=leg*4
    out[offset]=lock*((-dx*c+dz*s)/1.115-base[0])
    out[offset+1]=lock*(dy*cp-fwd*sp+.48-base[1])
    out[offset+2]=lock*((fwd*cp+dy*sp)/1.105-base[2])
    out[offset+3]=lock
    if(contacts)contacts.push([hit.x,hit.z,hit.y+.022,.352*scale,.64*lock])
 }
 return out
}
