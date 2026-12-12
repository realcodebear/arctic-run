import {abs,cos,sin,rng,smooth,sat,lane,course} from './shot.js'

// The original shot contained 2,324 distant caribou and 36 close passes.
// Keep both reductions exact and independent of the camera angle.
export const herdCount=1180
export const passes=18
const origin=course(153)
const partWidth=6.76
const laneSlope=z=>.85*.083*cos(.083*z)+.46*.176*cos(.176*z)

export function makeHerd(){
 const random=rng(1072)
 const field=[]
 // Vary speed between lanes, but keep the runners within each lane in
 // order. Jitter their starting distances inside non-overlapping blocks.
 for(const side of [-1,1])for(let j=0;j<30;j++){
   const x=side*(11.75+3.56*j)
   const speed=.797+.065*random()
   const sway=6.28*random()
   for(let i=0;i<30;i++){
     const off=14+i*11.2+6.77*random()
     const patch=cos(x*.142+off*.055)+sin(off*.092-x*.04)
     field.push({
       priority:random()+(patch<-.88&&abs(x)>23?.92:0),x,off,speed,sway,
       seed:random()*67,size:.94+.32*random(),tint:.83+random()*.49
     })
   }
 }
 field.sort((a,b)=>a.priority-b.priority)
 field.length=herdCount-passes
 const pass=Array.from({length:passes},(_,i)=>({
   side:i%2===0?-1:1,off:25.55+i*4.48+1.37*random(),seed:random()*67,
   size:.951+.168*random(),tint:.914+.281*random()
 }))
 // Time the nearest overtakes outside the two side-on camera pans.
 pass[4].off-=4.75
 pass[6].off+=1.7
 pass[9].off-=3.57

 return function run(meters,put){
   const ds=meters-origin
   for(let i=0;i<field.length;i++){
     const a=field[i]
     const delta=a.speed*ds
     const f=delta*.073+a.sway,g=delta*.108+a.seed
     const z=origin+a.off+delta+.44*sin(g)
     const x=a.x+.57*sin(f)+.39*sin(g)
     const yaw=Math.atan((.57*.073*cos(f)+.39*.108*cos(g))/(1+.44*.108*cos(g)))
     put(x,z,a.size,delta*.214+a.seed,yaw,a.tint,i+20)
   }
   // Commit to a side before the pack reaches the animal. Follow the bend
   // of the trail, moving to the flank by the time the wolves draw level.
   // The position and its tangent depend only on travel, even during seeks.
   for(let i=0;i<pass.length;i++){
     const a=pass[i],delta=.783*ds
     const z=origin+a.off+delta
     const lead=z-meters
     const k=sat((21.2-lead)/14.3)
     const part=smooth(0,1,k)
     const bend=delta*.087+a.seed
     const x=.78*lane(z)+a.side*(1.47+partWidth*part)+.44*sin(bend)
     const outward=partWidth*6*k*(1-k)*.217/(14.3*.783)
     const yaw=Math.atan(.78*laneSlope(z)+a.side*outward+.44*.087*cos(bend))
     put(x,z,a.size,delta*.214+a.seed,yaw,a.tint,i+2800)
   }
 }
}
