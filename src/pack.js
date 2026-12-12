import {sin,cos,min,max,sat,snow,course,lane,smooth,mix,curve} from './shot.js'

export const pack=[
 // left/right offset, lead, leap X, leap lead, landing mark, pace
 [-1.75,1.9,-3.087,4.13,150.48,1.04],
 [1.64,2.05,3.216,4.56,149.63,1.01],
 [.41,5.58,.504,11.91,146.98,1.02],
 [-2.48,6.44,-2.082,8.42,148.02,.96],
 [-3.31,2.33,-4.992,5.837,148.91,1.03],
 [3.2,5.28,5.586,5.221,150.04,.99],
 [1.25,9.14,4.88,12.42,144.35,.96],
 [-1.12,10.2,-4.08,12.71,145.47,1.04]
]

// Each runner has its own place in the landing sequence. Mark is the
// distance coordinate of the shot, so all the poses respect the time ramp.
const impulse=[6.25,8.65,12.37,10.62,9.03,8.08,1.18,2.44]

// Space the animation by travelled distance, including overtakes and turns.
// Use a continuous route across the loop, even while the glade is hidden.
function path(i,s){
   const meters=course(s)
   const x=lane(meters)+.27*sin(.17*meters)*smooth(99,115,s)
   const close=smooth(18,27.8,s)*(1-smooth(30.4,39.7,s))
   const ascent=smooth(112,130,s)
   const spread=ascent*(1.-smooth(161,190,s))
   const fan=smooth(135,152,s)*(1.-smooth(160,183,s))
  const [offset,ahead,jumpX,jumpS]=pack[i]
  let lead=ahead+sin(.149*s+i*3.34)*.94
  const swing=sin(.196*s+i*4.23)
  const chase=smooth(154,185,s)
  let lat=offset*(1+.34*chase)+swing*(.29+.29*chase)
  // Give runners fixed places during the slow-motion glance. No pan or
  // camera-relative offsets are applied to the pack in front of the viewer.
  const forest=smooth(34,99,s)
  if(i===0){
    lead=curve(s,[[-56,-1.41],[-52,2.48,1.31],[-44,7.41],[-17,8.24],[0,8.8],[7,7.41,-.41],[16,2.4,-.74],[22,-.7],[27.8,.08],[31,.12],[42,2.63],[77,3.52],[105,1.29],[126,1.93],[169,3.15],[225,1.43],[266,2.98],[298,4.21],[326,1.6],[372,3.83],[429,2.44]])
    lat=mix(mix(-.43,lat,smooth(-49,-28,s)),-1.82,close)
  }else{
    // Slow motion scales the entire run, keeping relative speed intact.
    const files=[null,[1.57,7.42],[.08,12.63],[-1.84,13.97],[-2.23,18.32],[2.17,11.98],[1.19,17.28],[-.81,21.23]]
    const [across,ahead]=files[i]
    const breathe=1-smooth(10,21,s)+smooth(36,53,s)
    const file=ahead+.69*sin(.124*s+3.4*i)*breathe
    if(i===1)lead+=curve(s,[[50,.69],[89,-.63],[129,.24],[199,-.81],[254,1.9],[316,.42],[388,-.54],[425,1.7]])
    if(i===2)lat-=(.56+.36*swing)*chase
    if(i===3){lead+=.81*chase;lat-=.58*chase}
    if(i===4)lat-=1.08*chase
    if(i===5){lead+=.86*chase;lat+=.33*chase}
    if(i>=6)lead+=.89*chase
    lead=mix(file,lead,forest)
    lat=mix(across+.157*swing*breathe,lat,forest)
    if(i===1)lead-=12.4*(1-smooth(-41,-5,s))
    // Leave a lateral gap when the outside runner passes the third lane.
    const overtake=smooth(52,69,s)*(1-smooth(108,122,s))
    if(i===3)lat+=.632*overtake
    if(i===4){
      lat-=.376*overtake
      lead+=2.2*forest*(1.-smooth(98,116,s))
    }
    if(i===6||i===7)lead+=4.25*(1-smooth(-36,14,s))
  }
  // The lead animals reach the lip before the POV clears it.
  const launch=smooth(129.71-jumpS,132.98-.58*jumpS,s)
  const touch=smooth(148.28-.33*jumpS,152.18-.28*jumpS,s)
  const jump=launch*(1-touch)
  const lip=i===0?1.01:i===1?.93:0.
  const far=i>5
  const aheadAtLip=jumpS+lip+.231*sin(i*1.8)*sin(.51*(s-128))
  lead=mix(lead,aheadAtLip,spread)+fan*(2.15+1.72*sin(i*.71)**2)+(far?3.22*spread:0)
  const z=meters+lead
  const dx=mix(lane(z)+lat-x,lat,i===0?close:0)
  const drift=(s-133)*.03*sin(i*1.41)*jump
  const px=x+mix(dx,jumpX+drift,spread)+jumpX*.26*fan
  if(i===0&&s< -39){
    // This runner enters from outside the glade while the POV accelerates.
    // The two splines are in world coordinates. He banks into the trail
    // and takes the lead before the last bend of the forest.
    const glideX=curve(s,[[-56,-11],[-54,-5.34,3.62],[-53.56,-2.55,4.63],[-53.02,-.399,3.32],[-52.372,1.394,2.184],[-51.25,2.93,.42],[-50.33,3.104],[-48.993,2.85,-.28],[-46.61,1.97,-.376],[-39,-.21,-.16]])
    const glideZ=curve(s,[[-56,-82],[-54,-73.936,4.24],[-53.56,-70.52,4.11],[-53.02,-68.756,2.713],[-52.372,-67.174,2.5],[-51.25,-64.36,2.48],[-50.145,-61.69,2.248],[-48.993,-59.16,2.042],[-46.61,-54.51,1.752],[-39,-44.18,1.31]])
    const join=smooth(-46.57,-39,s)
    return [mix(glideX,px,join),mix(glideZ,z,join)]
  }
  return [px,z]
}

const start=-56, resolution=16, count=(436-start)*resolution+1
const index=s=>Math.max(0,Math.min(count-1.000001,(s-start)*resolution))
const sample=(array,u)=>mix(array[u|0],array[(u|0)+1],u%1)

export function track(i){
 const x=new Float64Array(count),z=x.slice(),yaw=x.slice(),phase=x.slice(),air=x.slice(),lean=x.slice()
 const rate=.221*pack[i][5]
 for(let j=0;j<count;j++){
   const point=path(i,start+j/resolution)
   x[j]=point[0];z[j]=point[1]
   if(j)phase[j]=phase[j-1]+rate*Math.hypot(x[j]-x[j-1],z[j]-z[j-1])
 }
 // Average over part of a body length to remove tiny steering twitches.
 for(let j=0;j<count;j++){
   const width=j<index(-46)?1:7
   const a=max(0,j-width),b=min(count-1,j+width)
   yaw[j]=Math.atan2(x[b]-x[a],Math.max(.01,z[b]-z[a]))
 }
 // Preserve the portrait beat and ease the last bound into slow motion.
 const anchor=sample(phase,index(28.55))-(28.55*.246*pack[i][5]+i*.41+.097)
 // Solve the lip crossing from the animal's actual forward path. Sample
 // both endpoints on the terrain, independent of the moving POV camera.
 const edge=course(130)+2.94
 const j=z.findIndex(value=>value>=edge)
 const take=start+(j-1+(edge-z[j-1])/(z[j]-z[j-1]))/resolution
 const land=pack[i][4]
 const floorAt=s=>snow(sample(x,index(s)),sample(z,index(s)))-.024
 const top=floorAt(take),bottom=floorAt(land)
 const atLip=sample(phase,index(take))-anchor
 const stride=Math.round(atLip-.126)
 const push=stride+.129+.014*sin(i*2.7)
 const glide=stride+.348+.036*sin(i*3.62)
 const landed=stride+.586+.016*cos(i*2.13)
 const after=sample(phase,index(land))
 const pace=2*(sample(phase,index(land+.5))-after)
 const launchRate=min(.168,.81*(glide-.027-push))
 const poseKeys=[[take,push,launchRate],[take+3.2,glide-.027,.01],[land-4.03,glide+.065,.005],[land-.525,landed-.08,.024],[land,landed,pace]]
 for(let j=0;j<count;j++){
   const s=start+j/resolution
   air[j]=smooth(take-.34,take+1.83,s)*(1.-smooth(land-2.37,land+.165,s))
   // Banking follows change of heading per metre. The shoulders anticipate
   // the bend and progressively straighten as the hindquarters catch up.
   const a=max(0,j-10),b=min(count-1,j+16)
   const turn=(yaw[b]-yaw[a])/Math.hypot(x[b]-x[a],z[b]-z[a])
   lean[j]=.242*Math.tanh(22*turn)
   if(s<take)phase[j]+=(push-atLip)*smooth(94,take,s)-anchor
   else if(s<land)phase[j]=curve(s,poseKeys)
   else phase[j]+=landed-after
 }
 return {
   i,rate,take,land,
   at(s){
     const u=index(s)
     // Roll off the downward velocity over the last two frames before
     // the weight settles onto the front paws. Keep the arc continuous.
     const settle=.157
     const remaining=land-s
     const toGo=remaining>=settle?remaining:max(0,remaining+settle)**2/(4*settle)
     const flight=sat(1-toGo/(land-take))
     const arc=mix(top,bottom,flight*flight)+impulse[i]*flight*(1.-flight)
     const px=sample(x,u),forward=sample(z,u),ground=snow(px,forward)
     const release=smooth(take-.28,take+.47,s)*(1.-smooth(land+.15,land+.78,s))
     const compress=.049*Math.exp(-(((s-land-.325)/.41)**2))
     const spring=.026*Math.exp(-(((s-land-1.13)/.52)**2))
     const height=mix(ground-.024,arc,release)-compress+spring
     const jump=sample(air,u)
     const bank=sample(lean,u)*(1-jump)
     const steer=(-pack[i][2]*(i<2?.185:.071)+.068*sin(i*4.22))*(1.-.86*smooth(.35,.94,flight))
     const heading=sample(yaw,u)
     return {px,z:forward,yaw:heading,facing:mix(heading,steer,jump),jump,phase:sample(phase,u),flight,height,ground,bank}
   },
   atPhase(target){
     let a=0,b=count-1
     while(b-a>1){
       const m=(a+b)>>1
       if(phase[m]<target)a=m
       else b=m
     }
     const u=a+Math.min(1,Math.max(0,(target-phase[a])/(phase[b]-phase[a])))
     return {x:sample(x,u),z:sample(z,u),yaw:sample(yaw,u),jump:sample(air,u)}
   }
 }
}
