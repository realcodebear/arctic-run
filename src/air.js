import {pointOfContact,stance as wolfStance} from './contacts.js'
import * as T from 'three'
import {sin,cos,rng,snow,smooth,max,min,abs,course} from './shot.js'
import {mesh,material} from './world.js'

function sprites(scene,count,vert,frag,order){
 const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 for(const name of ['center','info'])g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(4*count),4).setUsage(T.DynamicDrawUsage))
 g.instanceCount=0
 mesh(g,material('attribute vec4 center,info;varying vec4 vInfo;varying vec2 vUv;'+vert,
 'varying vec4 vInfo;varying vec2 vUv;'+frag,{transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}),scene,order)
 return {
   reset(){g.instanceCount=0},
   add(x,y,z,w,a,b,c,d){
     if(g.instanceCount>=count)return
     const i=g.instanceCount++
     g.attributes.center.setXYZW(i,x,y,z,w)
     g.attributes.info.setXYZW(i,a,b,c,d)
   },
   done(){
    for(const v of [g.attributes.center,g.attributes.info]){
      v.clearUpdateRanges()
      if(g.instanceCount){v.addUpdateRange(0,g.instanceCount*4);v.needsUpdate=true}
    }
   }
 }
}
export function atmosphere(scene){
 // Each print stays at its original stance point on the snow. A soft
 // berm catches the low sun while the toe and pad depressions stay cool.
 const prints=sprites(scene,288,`
   varying vec3 vP;
   void main(){
     vUv=uv;vInfo=info;
     float c=cos(info.y),s=sin(info.y);
     vec2 offset=mat2(c,s,s,-c)*(center.w*position.xy*vec2(.276,.351));
     vP=center.xyz+vec3(offset.x,dot(info.zw,offset),offset.y);
     gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
   }`,`
   varying vec3 vP;
   float trackShape(vec2 p){
     float pad=length((p+vec2(0.,.088))*vec2(.83,1.23))-.136;
     vec2 q=vec2(abs(p.x),p.y);
     float inner=length((q-vec2(.068,.126))*vec2(1.33,.883))-.079;
     float outer=length((q-vec2(.193,.058))*vec2(1.13,.896))-.067;
     return min(pad,min(inner,outer));
   }
   void main(){
     vec2 p=vUv-.5;
     float granular=noise(vP.xz*71.)-.5;
     float r=trackShape(p)+.028*granular;
     float outline=length(p*vec2(.89,1.))+.059*granular;
     float lip=14.*(outline-.291);
     float bevel=exp(-lip*lip);
     float hollow=1.-smoothstep(-.02,.045,r);
     float edge=smoothstep(-.12,.165,dot(p,vec2(-.47,-.88)));
     float depression=1.-smoothstep(.1,.28,outline);
     vec3 dark=mix(vec3(.029,.06,.135),vec3(.179,.235,.358),uLight);
     vec3 ice=mix(vec3(.194,.297,.501),vec3(1.,.829,.667),uSun);
     float bank=bevel*edge*(.33+.66*uSun);
     float opacity=.39*hollow+.27*depression+.46*bank;
     gl_FragColor=vec4(mist(mix(dark,ice,bank),vP),vInfo.x*opacity*(.68+.32*uSun));
   }`,4)
 const contact=sprites(scene,320,`
  void main(){
    vUv=uv;vInfo=info;
    vec3 p=center.xyz;
    vec2 spread=center.w*position.xy*vec2(1.21,1.95);
    p.xz+=spread;
    p.y+=dot(spread,info.yz);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`,`
  void main(){
    float k=(1.-smoothstep(0.,.5,length(vUv-.5)));
    gl_FragColor=vec4(.071,.097,.188,k*vInfo.x);
  }`,5)
 const shade=sprites(scene,3200,`
  void main(){
    vUv=uv;vInfo=info;
    vec3 p=center.xyz;
    p.xz+=center.w*(position.x*vec2(.95,.42)*1.02+position.y*vec2(-.42,.95)*3.28+vec2(-.535,1.27));
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`,`
  void main(){
    float k=(1.-smoothstep(.155,.445,length(vUv-.5)));
    gl_FragColor=vec4(.144,.204,.43,k*vInfo.x);
  }`,5)
 const spray=sprites(scene,2304,`
  varying vec3 vP;
  void main(){
   vUv=uv;vInfo=info; vP=center.xyz;
   vec4 mv=viewMatrix*vec4(vP,1.);
   mv.xy+=position.xy*center.w*vec2(1.28,.86+.36*info.w);
   gl_Position=projectionMatrix*mv;
  }`,`
  varying vec3 vP;
  void main(){
    vec2 p=vUv-.5;
    float alpha=1.-smoothstep(.081,.492,length(p));
    alpha*=smoothstep(-.5,-.24,p.y);
    float billow=fbm(p*4.46+vInfo.y*153.+vec2(vInfo.x*.63,-vInfo.x*1.102));
    float den=smoothstep(.173,.754,billow);
    float facing=spec(normalize(vP-cameraPosition));
    vec3 c=mix(vec3(.19,.291,.485),vec3(.73,.707,.781),uLight);
    c=mix(c,vec3(1.,.816,.627),uSun*(.34+.66*pow(facing,4.)));
    c+=vec3(.123,.092,.043)*uSun*pow(facing,16.);
    c*=.962+p.y*.315;
    c+=.23*(billow-.38);
    c=mix(c,vec3(.16,.253,.466),uNight);
    gl_FragColor=vec4(c,alpha*den*vInfo.z);
  }`,6)
 // Backlit snow billows. Shade a rounded volume inside each projected
 // disc, keeping the crests warm and recesses in blue reflected light.
 const cloud=sprites(scene,1180,`
   varying vec3 vP;
   varying vec2 vLight;
   void main(){
     vUv=uv;vInfo=info;vP=center.xyz;
     vec4 view=viewMatrix*vec4(vP,1.);
     vLight=normalize((viewMatrix*vec4(uDir,0.)).xy+vec2(0.,.64));
     view.xy+=position.xy*center.w;
     gl_Position=projectionMatrix*view;
   }`,`
   varying vec2 vLight;
   varying vec3 vP;
   void main(){
     vec2 p=vUv-.5;
     float radius=length(p);
     if(radius>.496)discard;
     vec2 q=p*5.8+vInfo.y*31.+vec2(0.,-uTime*(.41+.46*vInfo.y));
     float swell=fbm(q);
     float tuft=fbm(q*2.45+swell*3.);
     float grit=noise(q*14.+tuft*3.);
     float textureHeight=.58*swell+.34*tuft+.08*grit;
     float d=radius+.227*(.5-textureHeight);
     float a=(1.-smoothstep(.266,.355,d))*(1.-smoothstep(.38,.49,radius));
     float crown=sqrt(max(0.,1.-6.93*d*d));
     // Self-shadow from the neighbouring ridge, facing the sun. Keep
     // the low, fast snow darker than the powder hanging in the air.
     float neighbour=fbm(q+.37*vLight);
     float carve=clamp(1.92*(swell-neighbour),-.32,.32);
     float diffuse=dot(vLight,p)*2.59+.24*crown;
     float top=smoothstep(-.14,.71,diffuse+carve+.54*(tuft-.48));
     float incident=spec(normalize(vP-cameraPosition));
     float rim=smoothstep(.227,.328,d)*smoothstep(.038,.35,dot(vLight,p));
     float fill=.118+.45*top+.15*vInfo.z+.23*p.y+.297*(textureHeight-.49);
     fill+=.45*pow(incident,5.)*(.41+.59*rim)+.285*rim+.36*carve;
     vec3 c=mix(vec3(.275,.265,.357),vec3(1.038,.868,.694),sat(fill));
     c+=vec3(.193,.162,.138)*(tuft-.43)+.038*(grit-.5);
     float depth=length(vP-cameraPosition);
     float haze=.229*smoothstep(45.,271.,depth)+.117*vInfo.w;
     c=mix(c,air(normalize(vP-cameraPosition)),haze);
     gl_FragColor=vec4(c,a*vInfo.x);
   }`,5)
 const flake=sprites(scene,5800,`
   void main(){
     vUv=uv;vInfo=info;
     vec4 p=viewMatrix*vec4(center.xyz,1.);
     vec2 axis=normalize(p.xy+vec2(.00001));
     float size=center.w*max(1.,-p.z*.091);
     p.xy+=mat2(axis.x,axis.y,-axis.y,axis.x)*position.xy*size*vec2(1.+info.z*min(3.,length(p.xy)*.5),1.);
     gl_Position=projectionMatrix*p;
   }`,`
   void main(){
     float k=1.-smoothstep(vInfo.y,.5,length(vUv-.5));
     gl_FragColor=vec4(mix(vec3(.83,.92,1.),vec3(1.,.961,.84),uLight),vInfo.x*k);
   }`,8)
 const rand=rng(124)
 const specks=Array.from({length:2850},()=>[rand(),rand(),rand(),rand(),rand()])
 const puffs=Array.from({length:317},()=>[rand(),rand(),rand(),rand()])
 // Generate in world coordinates. Broad, higher clouds hang above the
 // slope, tighter curls follow the toe, and wisps outrun the front.
 const bank=[]
 for(const [layer,count] of [[3,73],[2,109],[1,181],[0,213]]){
   for(const side of [-1,1]){
     for(let i=0;i<count;i++){
       const along=227+((i+rand())/count)*467
       bank.push([layer,side,along,rand(),rand(),rand(),rand()])
     }
   }
 }

 return (v,{plumes,shadows,contacts})=>{
   const {t,s,speed,pan,x,y,light,night,sun,leap,halo}=v
   for(const b of [spray,shade,cloud,flake,contact,prints])b.reset()
   for(const [px,z,h,r,power]of contacts){
     const dx=(snow(px+.3,z)-snow(px-.3,z))/.6
     const dz=(snow(px,z-.3)-snow(px,z+.3))/.6
     const visibility=(1.-smooth(8,22,Math.hypot(px-x,z-s)))*(1.-.62*halo)
     contact.add(px,h+.019,-z,r,power*(1.-night*.66)*visibility,dx,dz,0)
   }
   for(const [px,z,h,r]of shadows){
     const d=Math.hypot(px-x,z-s)
     shade.add(px,h+.115,-z,r,min(.425,.21+.207*leap)*(1-smooth(70,175,d))*smooth(12,32,d),0,0,0)
   }
   // Work backwards from the gait, so each impact stays at its landing
   // point in the snow. This also works after seeking and in slow motion.
   const lightFactor=(.44+.56*light+.37*halo)*(1-.87*v.close)
   for(const [px,z,phase,id,size,yaw,cadence,wolf,track] of plumes){
     const vx=sin(yaw),vz=cos(yaw)
     const energy=(wolf?.697:.614)*lightFactor*(.43+.57*sun)*(1.-.67*smooth(30.7,32,t)*(1.-smooth(33.,34.2,t)))*(1.-.55*smooth(36.,36.77,t)*(1.-smooth(38.19,39.11,t)))
     const cycle=1./cadence
     const cull=Math.hypot(px-x,z-s)
     if(cull>23||v.close>.92)continue
     for(let paw=0;paw<4;paw++){
       const side=paw<2?1:-1,front=paw%2===0
       const stance=wolf?wolfStance[paw]:(front?.655:.274)+side*.056
       if(wolf&&v.close<.68&&cull<21){
         const last=Math.floor(phase-stance+.055)
         for(let n=0;n<7;n++){
           const hit=pointOfContact(track,paw,last-n,size)
           if(hit.airborne)continue
           const along=hit.z-s,across=hit.x-x
           if(along*cos(pan)+across*sin(pan)<-.3)continue
           const dist=Math.hypot(along,across)
           if(dist>16)continue
           const w=smooth(0,.095,phase-stance+.055-last+n)*(1.-smooth(6,16,dist))
           const dx=(snow(hit.x+.12,hit.z)-snow(hit.x-.12,hit.z))/.24
           const dz=(snow(hit.x,hit.z-.12)-snow(hit.x,hit.z+.12))/.24
           prints.add(hit.x,hit.y+.034,-hit.z,size,w*(.62+.26*light),hit.yaw,dx,dz)
         }
       }
       const since=phase-stance-(front?-.016:.031)
       const step=Math.floor(since)
       const seed=id*233+paw*71+step*17+62546
       const edge=(wolf?.096:.129)*side*size
       const toe=(front?.34:wolf?-.408:-.577)*size
       const hits=front||cull>15?1:2
       for(let j=0;j<hits;j++){
         const age=since-step+j
         const dt=age*cycle/(wolf?15.46:13.26)
         const until=front?.972:1.94
         const push=age*cycle+(front?.65:1.28)*dt
         const hit=wolf?pointOfContact(track,paw,step-j,size):null
         if(hit?.airborne)continue
         const footX=hit?hit.x-vx*dt:px+edge*vz+vx*(toe-push*.69)
         const footZ=hit?hit.z-vz*dt:z-edge*vx+vz*toe-push
         const d=Math.hypot(footX-x,footZ-s)
         if(d<.42||d>23.5)continue
         const strength=energy*smooth(.42,1.83,d)*(1-smooth(14,23.5,d))*(front?.74:1)
         const fixed=seed-17*j
         const count=front?3:5
         for(let i=0;i<count;i++){
            const [a,b,c,r]=puffs[(fixed+i*29)%317]
            const delay=.136*a
            const tau=age-delay
            if(tau<0)continue
            const opacity=strength*(.51+.42*b)*smooth(0,.055,tau)*(1-smooth(until*.17,until,tau))
            const spread=.103+dt*(.815+1.67*c)
            const xx=footX+spread*(a-.5)+side*dt*(.23+.37*r)
            const zz=footZ+(b-.5)*.455-dt*(.46+2.52*r)
            const rise=(front?1.42:2.29)*(.39+.95*c)*dt*(1.-.63*dt)
            const h=snow(xx,zz)+.031+rise
            const width=(.134+Math.sqrt(tau)*.515+tau*.467)*size*(.74+.45*r)
            spray.add(xx,h,-zz,width,age,r,opacity,c)
         }
         if(d>14||j>0)continue
         // Separate bright ice clumps leave the fluid column, then fall
         // along short ballistic arcs with the same horizontal momentum.
         for(let i=0;i<(front?6:13);i++){
           const [a,b,c,r]=puffs[(fixed+i*23)%317]
           const flight=dt-.046*r
           if(flight<=0)continue
           const h=flight*(.87+3.02*a-4.905*flight)
           if(h<0)continue
           const xx=footX+(b-.5)*(.14+3.6*flight)
           const zz=footZ-flight*(.9+4.2*c)
           const size1=(.008+.041*r**3)*size
           flake.add(xx,snow(xx,zz)+h,-zz,size1,strength*(1.-smooth(.42,1.,age)),.091,.695,0)
         }
       }
     }
   }
   // The leading edge collapses into powder just after the pack clears it.
   for(const [start,z0] of [[14.076,course(131.08)],[20.41,course(152.96)]]){
     const since=t-start
     if(since<0||since>1.65)continue
     const land=start>20
     for(let i=0;i<92;i++){
       const [a,b,c,r]=puffs[i]
       const age=since-.19*b
       if(age<=0)continue
       const xx=x+(i%2?1:-1)*(1.29+(land?5.43:2.18)*a)+sin(7*r)*age
       const zz=z0+(b-.19)*(land?11.1:1.6)-age*3.92*r
       const width=(.27+age*(land?2.963:3.721))*(1.+r)
       const h=snow(xx,zz)+.05+age*(.92+2.76*c)*max(.1,1.-age*.6)
       const d=Math.hypot(xx-x,zz-s)
       const opacity=(land?.322:.717)*smooth(.25,1.53,d)*smooth(0,.068,age)*(1.-smooth(.15,1.27,age))
       spray.add(xx,h,-zz,width,age,r,opacity,.77)
     }
   }
   if(t>29.55&&t<43.47){
     const wash=1.-smooth(42.86,43.46,t)
     const advance=smooth(30.53,43.47,t)
     const ridge=smooth(31.49,36.77,t)
     const vf=cos(pan),vs=sin(pan)
     for(const [layer,side,along,a,b,c,k] of bank){
       const progress=t-.48*sin(.04*along+side*3.)-.37*cos(.088*along+4.)+.52*side
       const onset=smooth(29.09+.39*layer,32.6+.74*layer,progress)*wash
       if(onset<.001)continue
       const fold=.61*sin(along*.044+side)+.39*cos(along*.097+.46)
       const curl=sin(1.13*t+c*17.+.047*along)
       const f=.66+.5*a+.156*curl
       const surge=1.-smooth(37.,42.98,t)
       const run=14+219*(1-advance)-15*smooth(41.96,43.24,t)
       const front=run+(19*surge+3.4)*fold+.09*max(0,along-579)
       const lift=1-.74*smooth(37.39,42.7,t)
       const wall=layer===3?1:layer===2?.62:layer===1?.24:0
       const radius=([14,26,41,56][layer]*f+4)*(.79+.24*ridge)
       const depth=wall*(60+45*b)*lift
       const shoulder=(.63+.39*k+.18*fold)*ridge*lift
       const high=wall*shoulder*(33+7*side)+radius*(.132+.156*b)
       const rise=layer===0?.86+.136*radius+1.7*curl:high+curl*2.34
       const roll=side*(front+depth+.254*radius+8.34*c+curl*2.76)
       const z=along+.09*(t-37)*radius+sin(t*.61+k*4.31)*3.54
       const dx=roll-x,dz=z-s
       const depthView=dx*vs+dz*vf
       if(depthView<max(1.1,radius*.126)||abs(dx*vf-dz*vs)>depthView*1.15+radius*.5)continue
       const fade=smooth(.19,.62,depthView/radius)*(1-smooth(614,706,z))
       const opacity=onset*fade*(layer===0?.412:.908)
       if(opacity<.009)continue
       cloud.add(roll,rise,-z,radius,opacity,k,wall,surge)
     }
   }
   const motion=min(1,speed/10)
   const frost=.15+.85*(1-night)
   for(let i=0;i<specks.length;i++){
     const [a,b,c,k,l]=specks[i]
     const u=(a*42+t*.57+1.1*sin(k*40+t*.39))%42-21
     const z=((b*42-s+1050)%42)-8.
     const h=((c*15-.79*t+75)%15)-3.
     const d=Math.hypot(u,z,h)
     if(d<.37||u*sin(pan)+z*cos(pan)<.23)continue
     const strength=(.21+.69*k)*smooth(.37,1.65,d)*(1-smooth(14,29,d))
     const size=(.018+.065*l**3)*(.69+1.37*halo)
     if(i<1000||halo>.01||v.storm>.01)flake.add(x+u,y+h,-s-z,size,strength*frost*(i<1000?1:min(1,halo+v.storm)),.16*k,motion*(1-v.close),0)
   }
   for(const b of [spray,shade,cloud,flake,contact,prints])b.done()
 }
}
