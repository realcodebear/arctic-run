import {pawGuides,plantPaws} from './contacts.js'
import {pack,track} from './pack.js'
import * as T from 'three'
import {makeHerd} from './herd.js'
import {portrait} from './portrait.js'
import {PI,sin,cos,mix,abs,max,min,sqrt,sat,smooth,rng,curve,snow,course,route,shutter} from './shot.js'
import {mesh,params,material} from './world.js'

const skin=`
 uniform highp isampler2D frames;
 uniform int frameCount,stride;
 uniform mat4 uPast;
 uniform float uTravel;
 #ifdef WOLF
 uniform vec2 tailBase[TAIL_FRAMES];
 attribute float tailWeight;
 attribute vec4 travel;
 attribute vec3 bound;
 attribute vec4 paw0,paw1,paw2,paw3;
 #endif
 attribute vec4 place,pose;
 attribute vec3 shape;
 varying vec3 vP,vN,vRest;
 varying vec2 vMotion;
 varying vec2 vUv;
 varying float vTint,vStrand,vPortrait;
 #ifdef FUR
 attribute vec4 guides;
 attribute vec4 strand;
 #endif
 mat2 rotate2(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
 vec3 unpackNormal(int q){
   vec2 xy=vec2(float(q&255),float((q>>8)&255))*(1./127.)-1.;
   vec3 n=vec3(xy,1.-abs(xy.x)-abs(xy.y));
   n.xy-=sign(xy)*max(0.,-n.z);
   return normalize(n);
 }
 ivec4 samplePose(int id,int f){
   int k=id+f*stride;
   return texelFetch(frames,ivec2(k%2048,k/2048),0);
 }
 void animate(int id,float f,out vec3 p,out vec3 n,out vec3 velocity){
   int a=int(f),b=(a+1)%frameCount;
   ivec4 v=samplePose(id,a),w=samplePose(id,b);
   p=mix(vec3(v.xyz),vec3(w.xyz),fract(f))/13000.;
   velocity=vec3(w.xyz-v.xyz)*(float(frameCount)/13000.);
   n=normalize(mix(unpackNormal(v.w),unpackNormal(w.w),fract(f)));
 }
 void main(){
   float f=fract(pose.x)*float(frameCount);
   vec3 p,n,velocity;
   #ifdef FUR
     animate(int(guides.x),f,p,n,velocity);
     vec3 p2,n2,v2;
     animate(int(guides.y),f,p2,n2,v2);
     vec3 p3,n3,v3;
     animate(int(guides.z),f,p3,n3,v3);
     velocity+=(v2-velocity)*strand.x+(v3-velocity)*strand.y;
     p+=(p2-p)*strand.x+(p3-p)*strand.y;
     n=normalize(n+(n2-n)*strand.x+(n3-n)*strand.y);
   #else
     animate(gl_VertexID,f,p,n,velocity);
   #endif
   vRest=position;vPortrait=shape.z;
   vUv=uv;vTint=pose.w;vStrand=0.;
   #ifdef WOLF
     // Turn the skull and ears together while the shoulders keep running.
     float turn=shape.x*smoothstep(.216,.508,position.z)*smoothstep(.47,.67,position.y);
     vec2 pivot=vec2(0.,.434);
     p.xz=pivot+rotate2(turn)*(p.xz-pivot);
     n.xz=rotate2(turn)*n.xz;
     // Rotate only skin influenced by the tail joints. The hocks pass
     // through the same rest-space Z range, so a position mask lifts paws.
     vec2 root=mix(tailBase[int(f)],tailBase[(int(f)+1)%frameCount],fract(f));
     float gait=6.2831853*fract(pose.x);
     root.y+=.093+.064*cos(gait-2.419);
     float tip=tailWeight*(1.-smoothstep(.21,.69,position.y));
     float stream=tailWeight*(.81+.105*sin(gait-1.7)+.24*pose.z)+.074*tip;
     p.zy=root+rotate2(-stream)*(p.zy-root);
     n.zy=rotate2(-stream)*n.zy;
     float descent=smoothstep(.33,.95,bound.x);
     float balance=.112*sin(5.2*bound.x+pose.w*19.)-.178*bound.z;
     p.x+=tip*(.093*sin(gait-.48)+.074*sin(gait+pose.w*15.)+pose.z*balance);
     p.y+=tip*pose.z*(.135*descent-.053);
     p.z-=tip*(.092+.038*pose.z);
     // Compression travels down the spine. The neck counter-rotates
     // to keep the eyes stable as the feet strike.
     float freeRun=(1.-pose.z)*(1.-shape.z*uFlash);
     float body=mix(smoothstep(.08,.47,position.y),1.,tailWeight);
     float extend=cos(gait-2.35);
     float bend=.104*sin(gait-1.47)*body*freeRun;
     float chest=smoothstep(-.21,.197,position.z);
     float haunch=1.-chest;
     float neck=smoothstep(.368,.631,position.z);
     float center=1.-smoothstep(.042,.39,abs(position.z));
     p.z+=.048*extend*(chest-haunch)*body*freeRun;
     p.y+=.033*freeRun*center*(1.-extend)*body;
     // The shoulder blades slide over the rib cage on alternating beats.
     float shoulder=exp(-pow(abs(position.z-.176)*8.,2.))*smoothstep(.26,.56,position.y);
     float side=clamp(position.x*12.,-1.,1.);
     float reach=cos(gait-2.866-.294*side);
     p.z+=.041*reach*shoulder*freeRun;
     p.y+=.019*shoulder*freeRun*cos(gait-4.29-.294*side);
     p.x+=side*shoulder*.016*(1.+reach)*freeRun;
     p.y+=bend*(.43-.86*chest+.41*neck);
     p.y-=.041*neck*body*freeRun;
     p.y+=.039*sin(gait-.82)*haunch*body*freeRun;
     p.x+=.023*sin(gait+.16)*body*freeRun*(chest-.47);
     p.y+=.019*clamp(position.x*9.,-1.,1.)*sin(gait-1.6)*body*freeRun*(1.-neck);
     n.zy=rotate2(-bend*1.6)*(n.zy);
     float feet=(1.-smoothstep(.04,.47,position.y))*(1.-tailWeight);
     float front=smoothstep(-.095,.061,position.z);
     float fly=pose.z;
     // Extend from the shoulder and trail the hocks behind the pelvis.
     float wrist=1.-smoothstep(.032,.226,position.y);
     float leadLeg=sign(position.x);
     float kick=sin(29.23*pose.w+leadLeg*1.631);
     float stretch=smoothstep(.015,.276,bound.x)*(1.-smoothstep(.39,.794,bound.x));
     float gather=smoothstep(.26,.69,bound.x)*(1.-smoothstep(.67,.94,bound.x));
     float brace=smoothstep(.67,.93,bound.x);
     // The carpus uncurls after the push. Draw the hocks under the body
     // during descent and reach down with the leading paw before impact.
     float fold=fly*(.77+.23*kick)*gather;
     p.z+=feet*fold*mix(.241,-.058,front);
     p.y+=feet*fly*(.104*gather*(1.-front)-.131*front*brace);
     p.y-=front*wrist*fly*.068*(1.-stretch);
     p.z+=front*wrist*fly*(.073*stretch-.061*gather);
     p.y+=neck*fly*(.053*descent-.029*stretch);
     p.z+=fly*feet*mix(-.219-.07*kick,.003+.084*kick+.053*stretch,front);
     p.z+=wrist*fly*front*(.041-.036*kick);
     p.x+=fly*feet*leadLeg*(.042+.028*kick);
     float elbow=smoothstep(.077,.246,position.y)*(1.-smoothstep(.252,.47,position.y))*(1.-tailWeight);
     p.z-=elbow*.068*freeRun*front*max(0.,sin(gait+.44));
     p.z+=elbow*.051*freeRun*(1.-front)*max(0.,cos(gait+.53));
     p.y+=elbow*.05*freeRun*max(0.,cos(gait+.382));
     p.y+=feet*fly*mix(.016+.052*stretch,.091+.108*stretch,front);
     p.y+=elbow*front*fly*.049;
     p.y-=wrist*front*fly*(.083+.045*kick);
     p.y+=.086*fly*feet*kick*(1.-front);
     p.y+=fly*(position.z-.1)*.081;
     p.y-=fly*smoothstep(.44,.751,position.z)*.056;
     // Rotate the shoulders and hips over the legs. Leave the pads fixed
     // and let the neck counterbalance so the gaze stays level.
     float bank=bound.z*body*(1.-.45*neck);
     p.xy=rotate2(bank)*(p.xy-vec2(0.,.155))+vec2(0.,.155);
     n.xy=rotate2(bank)*n.xy;
     vec4 pad=position.x<0.?(position.z>0.?paw0:paw1):(position.z>0.?paw2:paw3);
     float footBlend=(1.-smoothstep(.059,.449,position.y))*(1.-tailWeight);
     p+=footBlend*pad.xyz;
     p.z*=1.105;
     p.x*=1.115;
   #else
     float strideAngle=6.2831853*fract(pose.x);
     float body=smoothstep(.06,.58,position.y);
     float rocking=.101*sin(strideAngle-.82)*body;
     p.y+=.055*body*sin(strideAngle*2.-1.52)+rocking*(position.z+.055);
     p.z+=.038*body*cos(strideAngle+1.8)*smoothstep(-.2,.2,position.z);
     float freeRun=1.;
     // Heavier winter pelage over the rump. Rack height, sweep and span
     // vary per runner, with the beam base kept at the existing head joint.
     float flank=body*(1.-smoothstep(.15,.45,position.z));
     p.x*=1.+.16*flank;
     p.y-=.021*flank;
     if(uv.x<-.5){
       float rack=smoothstep(1.18,1.87,position.y);
       float mature=.5+.5*sin(119.4*pose.w);
       p.x*=1.+(.19*mature-.23)*rack;
       p.y-=rack*(.278-.241*mature);
       p.z+=rack*(.083*sin(221.7*pose.w)-.072);
     }
   #endif
   #ifdef FUR
     float k=guides.w;
     float t=1.-abs(strand.w);
     float clump=sin(position.x*121.+position.z*77.+position.y*172.);
     float drag=.104*sin(uTime*33.+position.z*29.+4.*position.x)*freeRun;
     float collar=smoothstep(.08,.31,position.z)*(1.-smoothstep(.34,.56,position.z));
     float yFlow=-.32-.29*collar+.17*clump+drag;
     vec3 sweep=vec3(.18*sin(k*128.)+.16*clump,yFlow+.37*(k-.5),-.88+.21*sin(83.*k));
     vec3 dir=normalize(n*(.68+.31*k+.16*clump)+sweep);
     #ifdef WOLF
       dir=normalize(mix(dir,n*.86+vec3(.129*clump,-.16,-1.),tailWeight));
     #endif
     vec3 cam=normalize(cameraPosition-place.xyz);
     cam.xz=-rotate2(-pose.y)*cam.xz;
     vec3 tangentAcross=normalize(cross(dir,cam));
     float width=(.00078+.00072*k)*mix(1.22,.54,uFlash);
     p+=dir*strand.z*t+tangentAcross*(width*strand.w);
     vStrand=.06+k*.74+t*.2;
     n=normalize(n+dir*.15);
   #endif
   p.zy=rotate2(shape.y)*(p.zy-vec2(0.,.48))+vec2(0.,.48);
   n.zy=rotate2(shape.y)*n.zy;
   mat2 rot=rotate2(pose.y);
   p.xz=rot*(-p.xz);
   n.xz=rot*(-n.xz);
   vP=p*place.w+place.xyz;
   vN=n;
   gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
   #ifdef WOLF
     // Project the previous root and orientation, including lateral travel
     // and the change of heading during this exposure.
     vec3 shift=vec3(travel.x,bound.y,-travel.y);
     vec2 prior=rotate2(travel.z)*p.xz;
     shift.xz+=(p.xz-prior)*place.w;
     velocity.xz=rot*(-velocity.xz*vec2(1.115,1.105));
     shift+=velocity*place.w*travel.w;
     shift*=1.-pad.w*footBlend;
   #else
     float advance=uTravel*.812;
     velocity.xz=rot*(-velocity.xz);
     vec3 shift=velocity*place.w*(advance*.214);
     shift+=vec3(sin(pose.y),0.,-cos(pose.y))*advance;
   #endif
   vec4 past=uPast*vec4(vP-shift,1.);
   vMotion=.5*(gl_Position.xy/max(.03,gl_Position.w)-past.xy/max(.03,past.w));
 }`
const coat=`
 uniform sampler2D fur;
 varying vec3 vP,vN,vRest;
 varying vec2 vMotion;
 varying vec2 vUv;
 varying float vTint,vStrand,vPortrait;
 void main(){
   vec3 ray=normalize(vP-cameraPosition);
   vec3 n=normalize(vN);
   float light=dot(uDir,n);
   float facing=abs(dot(-ray,n));
   float rim=pow(1.-facing,2.45)*smoothstep(-.51,.52,light)*smoothstep(-.5,.33,n.y);
   vec3 raw=texture2D(fur,vUv).rgb;
   float value=dot(raw,vec3(.31,.56,.13));
   vec3 q=vec3(abs(vRest.x),vRest.yz);
   float l=length(vP-cameraPosition);
   float fleck=noise(vec2(q.z+q.y*.31,q.y+q.x)*vec2(86.,370.));
   vec3 base;
   float eye=0.,lid=0.,iris=0.,nose=0.;
   #ifdef WOLF
    if(vPortrait>.5 && vRest.z>.449 && vRest.y>.43)discard;
    float mask=smoothstep(.32,.5,q.z);
    float stripe=smoothstep(.301,.81,q.y);
    float albedo=.865+value*.18-.056*stripe+.096*(fleck-.5);
    nose=smoothstep(.734,.755,q.z)*mask*(1.-smoothstep(.15,.54,value));
    float lips=(1.-smoothstep(.073,.29,value))*smoothstep(.6,.689,q.z)*(1.-smoothstep(.705,.737,q.y));
    vec2 e=vec2((q.z-.645)-.52*(q.x-.045),q.y-.799);
    e.y+=.27*e.x;
    e.x*=.912;
    float eyeLen=length(e);
    float front=smoothstep(.02,.036,q.x);
    lid=(1.-smoothstep(.012,.024,eyeLen))*front;
    iris=(1.-smoothstep(.0069,.0093,eyeLen))*front;
    eye=iris*smoothstep(.0026,.0039,eyeLen);
    base=mix(vec3(.91,.94,1.),vec3(1.01,.967,.92),uLight)*albedo;
    base*=1.-.85*max(lid,max(nose,lips));
   #else
    base=mix(raw,vec3(.772,.68,.585),.22);
    base=mix(base,vec3(.94,.867,.745),smoothstep(.71,.97,value)*.69);
    float bib=smoothstep(.11,.39,q.z)*smoothstep(.46,.75,q.y)*(1.-smoothstep(.88,1.13,q.y));
    float rump=(1.-smoothstep(-.64,-.493,q.z))*(1.-smoothstep(.1,.206,q.x))*(1.-smoothstep(.89,.987,q.y));
    float frost=0.5+.5*sin(49.2*vTint);
    base=mix(base,vec3(.932,.861,.736),sat(.51*bib+.62*rump+frost*.184));
    base*=.897+.123*fleck;
    if(vUv.x<-.5)base=vec3(.332,.244,.168);
   #endif
   float day=max(uSun,smoothstep(5.,7.3,uTime)*(1.-smoothstep(8.1,10.,uTime))*.43);
   float sunlit=smoothstep(-.18,.56,light)*(.64+.36*sat(light));
   vec3 dark=mix(vec3(.199,.274,.43),vec3(.067,.112,.21),uNight);
   vec3 ambient=mix(dark,vec3(.411,.443,.531),uLight);
   vec3 lit=ambient*(.82+.19*n.y)+vec3(.764,.526,.288)*sunlit*day;
   lit+=sunlit*mix(vec3(.137,.179,.246),vec3(.057,.062,.085),uLight);
   lit+=mix(vec3(.2,.28,.39),vec3(.58,.457,.293),uLight)*rim*(.84+.14*day);
   vec3 col=lit*base*vTint;
   col+=base*(1.-day)*uLight*.04;
   #ifdef WOLF
     float wild=1.-smoothstep(4.65,5.1,uTime);
     vec3 ember=vec3(1.,.235,.037);
     col+=wild*(eye*ember+exp(-eyeLen*eyeLen*1150.)*front*ember*.16);
     col+=vec3(1.,.84,.5)*wild*front*(1.-smoothstep(.0009,.0024,length(e-vec2(.003,.0038))));
     col+=vec3(.066,.08,.1)*nose*pow(sat(dot(n,normalize(uDir-ray))),11.);
     float mantle=smoothstep(.765,.85,vRest.y);
     float guard=pow(sat(n.y),2.8)*mantle;
     float above=exp(-pow(abs(vRest.y-.85)*17.,2.));
     float leg=smoothstep(.09,.19,vRest.z)*(1.-smoothstep(.35,.57,vRest.y));
     guard+=leg*(.046+1.03*pow(sat(n.y-.28*n.z+.16*n.x),2.4))+.27*above;
     guard+=.47*smoothstep(.58,.85,vRest.y)*pow(sat(n.y),3.);
     vec3 blueFur=vec3(.062,.11,.213)*(.86+.17*fleck+.194*n.y)+vec3(.556,.625,.735)*guard;
     float dawn=smoothstep(5.1,6.1,uTime)*(1.-smoothstep(8.4,10.6,uTime));
     col*=1.-.58*dawn;
     float bounce=pow(sat(dot(n,normalize(vec3(1.,.4,-.16)))+.186),1.26);
     col+=base*vec3(.498,.343,.174)*bounce*uSun;
     col+=base*vec3(.097,.066,.033)*uSun*smoothstep(.19,.85,n.y);
     col+=uSun*vec3(.136,.102,.059)*rim;
     col+=uSun*vec3(.056,.033,.008)*(1.-rim);
     col+=vec3(1.,.58,.27)*dawn*pow(sat(light+.07),2.)*(.36+.47*rim);
     col=mix(col,blueFur,uFlash*vPortrait);

   #endif
   #ifdef FUR
    col*=.817+.318*vStrand;
    col+=(.036+.065*vStrand)*rim*vec3(1.,.84,.64);
    col+=.081*sunlit*day*vStrand*vec3(1.,.84,.66);
   #endif
   motionBuffer=vec4(clamp(.5+vMotion*4.,.001,.999),1.,1.);
   gl_FragColor=vec4(mix(mist(col,vP),col,uFlash*.84*vPortrait),.26);
 }`

// Area-weighted sampling puts hair roots inside the skinned triangles. A
// stochastic undercoat and longer guard hairs share the same animated roots.
function tuftGeometry(vertices,index,weights){
 const wolf=!!weights
 const rand=rng(1459),count=wolf?64300:32500
 const cumulative=new Float32Array(index.length/3)
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
 let area=0
 for(let j=0;j<index.length;j+=3){
   a.fromArray(vertices,index[j]*5);b.fromArray(vertices,index[j+1]*5);c.fromArray(vertices,index[j+2]*5)
   const y=a.y,z=a.z
   const select=.22+.78*smooth(.18,.47,y)
   const coverage=wolf?1-.82*smooth(.53,.714,z):(vertices[index[j]*5+3]<0?0:1-smooth(1.08,1.25,y))
   area+=b.sub(a).cross(c.sub(a)).length()*select*coverage
   cumulative[j/3]=area
 }
 const capacity=count*3,tailWeights=wolf?new Float32Array(capacity):null
 const pos=new Float32Array(capacity*3),uv=new Float32Array(capacity*2)
 const guides=new Float32Array(capacity*4),strand=new Float32Array(capacity*4)
 let cursor=0
 for(let i=0;i<count;i++){
   const dart=rand()*area
   let lo=0,hi=cumulative.length-1
   while(lo<hi){
     const k=(lo+hi)>>1
     if(cumulative[k]<dart)lo=k+1
     else hi=k
   }
   const x0=index[lo*3],x1=index[lo*3+1],x2=index[lo*3+2]
   let r=rand(),s=rand()
   if(r+s>1){r=1-r;s=1-s}
   const get=k=>vertices[x0*5+k]*(1-r-s)+vertices[x1*5+k]*r+vertices[x2*5+k]*s
   const x=get(0),y=get(1),z=get(2),u=get(3),v=get(4)
   if(y<.133||z>.68||wolf&&z>.582&&abs(y-.799)<.032)continue
   if(!wolf&&(u<0||y>1.25||y<.34))continue
   const collar=smooth(.06,.27,z)*(1-smooth(.38,.57,z))
   const flank=smooth(.22,.57,y)
   const tail=wolf?(weights[x0]*(1-r-s)+weights[x1]*r+weights[x2]*s)/255:0
   const k=rand(),long=rand()>.75
   const track=1+.24*sin(99*z+176*y+112*x)*sin(78*z-113*y)
   const mane=wolf?.013+.036*flank+.024*collar+.021*tail:.011+.017*flank+.021*collar
   const length=mane*(1-.67*smooth(.443,.648,z))*track*(.54+.44*k+(long?.37:0))
   for(let m=0;m<3;m++){
     if(wolf)tailWeights[cursor]=tail
     pos[cursor*3]=x;pos[cursor*3+1]=y;pos[cursor*3+2]=z
     uv[cursor*2]=u;uv[cursor*2+1]=v
     guides[cursor*4]=x0;guides[cursor*4+1]=x1;guides[cursor*4+2]=x2;guides[cursor*4+3]=k
     strand[cursor*4]=r;strand[cursor*4+1]=s;strand[cursor*4+2]=length;strand[cursor*4+3]=m-1
     cursor++
   }
 }
 const g=new T.InstancedBufferGeometry()
 for(const [name,data,size] of [['position',pos,3],['uv',uv,2],['guides',guides,4],['strand',strand,4]])
   g.setAttribute(name,new T.BufferAttribute(data.subarray(0,cursor*size),size))
 if(wolf)g.setAttribute('tailWeight',new T.BufferAttribute(tailWeights.subarray(0,cursor),1))
 return g
}
async function species(scene,name,url){
 const isWolf=name==='wolf'
 const [data,map]=await Promise.all([
    fetch(url(name+'.bin')).then(r=>r.arrayBuffer()),new T.TextureLoader().loadAsync(url(name+'.jpg'))
 ])
 map.flipY=false
 let ptr=new DataView(data).getUint32(0,true)
 const {n,counts,frames,stride,tailBase}=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,ptr-4)))
 const verts=new Float32Array(data,ptr,n*5);ptr+=verts.byteLength
 const poses=new Int16Array(data,ptr,stride*frames*4);ptr+=poses.byteLength
 const tex=new T.DataTexture(poses,2048,stride*frames/2048,T.RGBAIntegerFormat,T.ShortType)
 tex.internalFormat='RGBA16I';tex.needsUpdate=true
 const stream=new T.InterleavedBuffer(verts,5)
 const uniforms={...params,fur:{value:map},frames:{value:tex},frameCount:{value:frames},stride:{value:stride}}
 if(isWolf)uniforms.tailBase={value:Float32Array.from(tailBase)}
 const make=fur=>material(skin,coat,{uniforms,defines:{...(isWolf?{WOLF:1,TAIL_FRAMES:frames}:{}),...(fur?{FUR:1}:{})},side:T.DoubleSide})
 const body=make(false)
 const guide=isWolf?pawGuides(verts,poses,stride,frames):null
 const attrs=[['pose',4],['place',4],['shape',3]]
 if(isWolf)attrs.push(['travel',4],['bound',3])
 if(isWolf)for(let k=0;k<4;k++)attrs.push(['paw'+k,4])
 const geo=[]
 function add(g,level,hair=false){
   const cap=isWolf?10:[26,140,540,3300][level]
   for(const [att,size]of attrs)g.setAttribute(att,new T.InstancedBufferAttribute(new Float32Array(cap*size),size).setUsage(T.DynamicDrawUsage))
   const o=mesh(g,hair?make(true):body,scene,4)
   if(!hair && level<=2)o.layers.enable(1)
   geo.push(g)
 }
 for(let j=0;j<counts.length;j++){
   const g=new T.InstancedBufferGeometry()
   const index=new Uint16Array(data,ptr,counts[j]);ptr+=index.byteLength
   g.setIndex(new T.BufferAttribute(index,1))
   g.setAttribute('position',new T.InterleavedBufferAttribute(stream,3,0))
   g.setAttribute('uv',new T.InterleavedBufferAttribute(stream,2,3))
   add(g,j)
 }
 let face
 if(isWolf){
   let closest=Infinity,key=0
   for(let i=0;i<n;i++){
      const d=(verts[5*i]-.04)**2+(verts[5*i+1]-.8)**2+(verts[5*i+2]-.645)**2
      if(d<closest){closest=d;key=i}
   }
   face=portrait(scene,poses,stride,frames,key)
 }
 const weights=isWolf?new Uint8Array(data,ptr,n):null
 if(weights){
   const attr=new T.BufferAttribute(weights,1,true)
   for(const g of geo)g.setAttribute('tailWeight',attr)
 }
 add(tuftGeometry(verts,geo[0].index.array,weights),0,true)
 return {
   begin(){face?.hide();for(const g of geo)g.instanceCount=0},
   put(x,y,s,scale,phase,yaw,fly,tint,turn,pitch,dist,hero,track,contacts,travel,bound){
     const pads=isWolf?plantPaws(guide,track,{x,y,z:s,scale,phase,yaw,pitch,fly},contacts):null
     if(hero)face.pose(hero,x,y,s,scale,phase,turn,pitch,yaw)
     let level=isWolf?(dist<15?0:1):dist<10?0:dist<31?1:dist<74?2:3
     function queue(g){
       let i=g.instanceCount
       if(i>=g.attributes.place.count)return
       g.attributes.place.setXYZW(i,x,y,-s,scale)
       g.attributes.pose.setXYZW(i,phase,yaw,fly,tint)
       g.attributes.shape.setXYZ(i,turn,pitch,hero?1:0)
       if(travel)g.attributes.travel.setXYZW(i,...travel)
       if(bound)g.attributes.bound.setXYZ(i,...bound)
       if(pads)for(let k=0;k<4;k++){
         const j=k*4
         g.attributes['paw'+k].setXYZW(i,pads[j],pads[j+1],pads[j+2],pads[j+3])
       }
       g.instanceCount++
     }
     queue(geo[level])
     if(dist<(isWolf?8.25:13.2))queue(geo[4])
   },
   finish(){
    for(const g of geo)if(g.instanceCount)for(const [key] of attrs){
       const a=g.attributes[key]
       a.clearUpdateRanges();a.addUpdateRange(0,g.instanceCount*a.itemSize);a.needsUpdate=true
    }
   }
 }
}
export async function wildlife(scene,url){
 const [wolves,deer]=await Promise.all([species(scene,'wolf',url),species(scene,'deer',url)])
 return choreography(wolves,deer)
}

export function choreography(wolves,deer){
 const herd=makeHerd(),tracks=pack.map((_,i)=>track(i))
 return view=>{
   const {t,s:meters,mark:s,x,pan,close}=view
   wolves.begin();deer.begin()
   const plumes=[],shadows=[],contacts=[]
   function visible(dx,ds,r=1){return dx*sin(pan)+ds*cos(pan)>-r}
   const low=t<43.1
   const previous=route((t-shutter(view)+57)%57)

   for(let i=0;i<pack.length;i++){
     if(t>=43.1&&t<51.34)continue
     const {px,z,phase,jump,facing:yaw,flight,ground:under,height,bank}=tracks[i].at(s)
     const lead=z-meters
     const aim=curve(t,[[2.65,0],[2.97,.834,2.33],[3.31,1.37,1.08],[3.62,1.514],[4.17,1.521],[4.53,1.558,-.12],[4.68,1.132,-4.5],[4.91,0]])
     const y=height+.072*close
     const edgeZ=s<137?min(course(130)+3.11,z):z
     const flyAngle=curve(flight,[[0,.151],[.134,.245],[.32,.14,-.75],[.63,-.225,-.96],[.83,-.392],[1,-.28]])
     const pitch=mix(Math.atan(snow(px,edgeZ+.5)-snow(px,edgeZ-.5)),flyAngle+.052*sin(1.61*i),jump)
     // Trails can still be in frame after the animal has crossed the camera.
     const size=i===0?1.12:1.04+.053*cos(i)
     if(jump<.18)plumes.push([px,z,phase,i,size,yaw,tracks[i].rate,true,tracks[i]])
     if(!visible(px-x,lead,2.4)&&!jump)continue
     const dist=Math.hypot(px-x,lead)
     const old=tracks[i].at(previous)
     const travel=[px-old.px,z-old.z,old.facing-yaw,phase-old.phase]
     const bound=[flight,height-old.height,bank*(1.-close)]
     wolves.put(px,y,z,size,phase,yaw,jump,1.06+.065*sin(i),i===0?aim:0,pitch,dist,i===0&&t>2.35&&t<5.22?view:null,tracks[i],contacts,travel,bound)
     if(visible(px-x,lead)&&jump<.18){
       contacts.push([px,z,under,1.18,.539])
     }
   }
   if(s>109&&low){
     const forwardX=sin(pan),forwardS=cos(pan)
     function reindeer(px,z,scale,phase,yaw,tint,id){
       const dz=z-meters
       const dx=px-x,depth=dx*forwardX+dz*forwardS
       if(depth< -4||abs(dx*forwardS-dz*forwardX)>max(5,depth*1.47+3))return
       const dist=Math.sqrt(dx*dx+dz*dz+(view.y-1)**2)
       if(dist>365||dist<.79||z<course(143))return
       const y=snow(px,z)
       deer.put(px,y-.013,z,scale,phase,yaw,0,tint,0,0,dist)
       if(dist<22){plumes.push([px,z,phase,id,scale,yaw,.214,false]);contacts.push([px,z,y,scale,.472])}
       if(dist<176)shadows.push([px,z,y,scale])
     }
     herd(meters,reindeer)
   }
   wolves.finish();deer.finish()
   return {plumes,shadows,contacts}
 }
}
