// The close-up uses a sculpted head, with its own jaw hinge and coat, mounted
// on a sampled skull position of the running animal. Units are metres.
import * as T from 'three'
import {PI,sin,cos,min,max,abs,sqrt,exp,rng,smooth,mix,curve} from './shot.js'
import {material,mesh,params} from './world.js'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const TAU=2*PI
const EYE=.055
const FACE=0, EAR=1, JAW=2, LIP=3, THROAT=4, IVORY=5, NOSE=6, EYEGLASS=7, WHISKER=8, INNER=9, NOSTRIL=10, TONGUE=11
const gauss=(x,y=0)=>exp(-x*x-y*y)
function profile(rows){
  // Piecewise cubic, with tangents in the same coordinates as the keys.
  return t=>{
    let i=1
    while(i<rows.length-1&&rows[i][0]<t)i++
    const a=rows[max(i-2,0)],b=rows[i-1],c=rows[i],d=rows[min(i+1,rows.length-1)]
    const dt=c[0]-b[0],f=(t-b[0])/dt
    const v=[]
    for(let k=1;k<b.length;k++){
      const db=(c[k]-a[k])/(c[0]-a[0]),dc=(d[k]-b[k])/(d[0]-b[0])
      v.push(mix(b[k],c[k],f*f*(3-2*f))+dt*f*(1-f)*(db*(1-f)-dc*f))
    }
    return v
  }
}
const skull=[
  [-.193,.025,.005,-.112],[-.145,.115,.053,-.163],[-.098,.139,.086,-.176],
  [-.038,.141,.098,-.166],[.01,.127,.104,-.135],[.052,.11,.094,-.113],
  [.078,.092,.084,-.082],[.099,.074,.072,-.068],[.117,.061,.046,-.073],
  [.133,.054,.015,-.081],[.155,.049,.001,-.083],[.181,.049,-.007,-.083],
  [.206,.041,-.009,-.08],[.224,.031,-.017,-.073],[.234,.016,-.028,-.066],[.237,0,-.043,-.048]
]
const mandible=[
  [.012,.005,-.065,-.091],[.067,.057,-.057,-.113],[.105,.052,-.059,-.124],
  [.146,.041,-.064,-.115],[.18,.034,-.075,-.11],[.202,.028,-.079,-.106],
  [.215,.019,-.081,-.101],[.221,.001,-.088,-.096]
]
function geometry(){
 const positions=[],normals=[],tag=[],tex=[],indices=[],hairRoots=[]
 const rand=rng(81395)
 const point=(p,n,k,b,u,v,r=0)=>{
    positions.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z)
    tag.push(k,b,r);tex.push(u,v)
 }
 function grid(kind,hinge,nu,nv,fn,orient,density=0){
   const first=positions.length/3
   for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
     const u=i/nu,v=j/nv,p=fn(u,v)
     const dx=fn(min(1,u+.0002),v).sub(fn(max(0,u-.0002),v))
     const dy=fn(u,min(1,v+.0002)).sub(fn(u,max(0,v-.0002)))
     const n=dx.cross(dy).normalize().multiplyScalar(orient)
     point(p,n,kind,hinge,u,v,rand())
     if(i&&j){
       let k=first+j*(nu+1)+i
       indices.push(k-nu-2,k-nu-1,k,k-nu-2,k,k-1)
     }
   }
   if(density){
     for(let i=0;i<density;i++){
       const u=rand(),v=rand(),p=fn(u,v)
       const dx=fn(u+.0002,v).sub(fn(u-.0002,v))
       const dy=fn(u,min(1,v+.0002)).sub(fn(u,max(0,v-.0002)))
       const n=dx.cross(dy).normalize().multiplyScalar(orient)
       hairRoots.push(p,n,kind,hinge,u,v)
     }
   }
 }
 function tube(kind,hinge,pts,sides=9){
   const path=new T.CatmullRomCurve3(pts.map(([x,y,z])=>V(x,y,z)))
   const steps=(pts.length-1)*4
   const {normals:nn,binormals:bb}=path.computeFrenetFrames(steps,false)
   for(let j=0;j<=steps;j++){
     let t=j/steps
     const p=path.getPoint(t),idx=min(pts.length-2,Math.floor(j/4))
     let r=mix(pts[idx][3],pts[idx+1][3],j/4-idx)
     for(let i=0;i<sides;i++){
       const a=TAU*i/sides
       const n=nn[j].clone().multiplyScalar(cos(a)).addScaledVector(bb[j],sin(a))
       let k=positions.length/3,l=i+1===sides?k+1-sides:k+1
       point(p.clone().addScaledVector(n,r),n,kind,hinge,i/sides,t)
       if(j)indices.push(k-sides,l-sides,k,k,l-sides,l)
     }
   }
 }
 function ellipsoid(k,b,x,y,z,rx,ry,rz){
   grid(k,b,40,20,(u,v)=>V(x+rx*cos(TAU*u)*sin(PI*v),y+ry*cos(PI*v),z+rz*sin(TAU*u)*sin(PI*v)),1)
 }
 function loft(rows,kind,hinge,count){
   const f=profile(rows)
   grid(kind,hinge,94,100,(u,v)=>{
     const a=TAU*u,z=mix(rows[0][0],rows.at(-1)[0],v)
     const [w,top,bottom]=f(z)
     const muzzle=smooth(.101,.155,z)
     const ring=cos(a)
     let y=mix(bottom,top,.5+.5*mix(ring,Math.sign(ring)*abs(ring)**.77,muzzle))
     let x=w*mix(sin(a),Math.sign(sin(a))*abs(sin(a))**.68,muzzle)
     if(kind===FACE){
       const dx=abs(x)-EYE
       const area=gauss((z-.111)/.041)
       const e=y-.012-dx*.41
       const orbital=gauss(dx/.023,e/.012)*area
       const brow=gauss(dx/.035,(e-.016)/.012)*area
       const cheek=gauss((z-.062)/.05,(y+.019)/.043)
       x*=1+.164*cheek+.107*brow-.112*orbital
       y+=.003*brow-.006*gauss(z/.057,x/.022)
       const bridge=gauss(x/.027,(z-.155)/.053)*smooth(-.027,.006,y)
       return V(x,y+.004*bridge,z+.008*brow-.009*orbital)
     }
     return V(x,y,z)
   },-1,count)
 }
 loft(skull,FACE,0,136000)
 loft(mandible,JAW,1,9900)
 // Dark oral cavity and pink tongue remain behind the cutting edges.
 ellipsoid(THROAT,.48,0,-.076,.151,.039,.024,.066)
 ellipsoid(TONGUE,1,0,-.076,.174,.025,.008,.044)
 for(const side of [-1,1]){
   const line=(k,b,pts,n)=>tube(k,b,pts.map(([x,y,z,r])=>[x*side,y,z,r]),n)
   line(LIP,0,[[.052,-.071,.117,.0002],[.043,-.074,.131,.0016],[.034,-.075,.15,.004],[.035,-.074,.18,.003],[.026,-.069,.213,.004],[0,-.071,.23,.003]])
   line(LIP,1,[[.053,-.076,.109,.0002],[.043,-.078,.131,.001],[.034,-.079,.165,.003],[.024,-.083,.205,.003],[0,-.087,.218,.002]])
   line(IVORY,0,[[.031,-.063,.19,.0062],[.031,-.073,.19,.0052],[.031,-.085,.187,.0037],[.030,-.092,.183,.00045]],12)
   line(IVORY,1,[[.022,-.093,.199,.0043],[.023,-.083,.202,.0033],[.023,-.076,.203,.0005]],10)
   for(let i=0;i<5;i++){
     let x=.037-.0015*i,z=.127+.011*i
     line(IVORY,0,[[x,-.062,z,.006],[x,-.071,z,.004],[x,-.078-(i%2)*.004,z-.002,.0003]])
   }
   for(let i=0;i<4;i++){
     const x=.0034+i*.0069,z=.225-.015*(i/3)**2
     line(IVORY,0,[[x,-.065,z,.0042],[x,-.073,z,.0037],[x,-.079-i*.0007,z-.001,.0013]])
     line(IVORY,1,[[x*.8,-.087,z-.011,.0037],[x*.8,-.079,z-.01,.0016]])
   }
   // The pinna curls toward the other ear and has a recessed, translucent bowl.
   function pinna(u,v){
     const a=u*TAU
     const w=.053*(1-v)**.82*(.96+.28*sin(v*PI))
     const x=.069+.016*v+.009*sin(PI*v)+w*sin(a)
     const y=.055+.134*v+.009*sin(a)*(1-v)
     const z=.012-.049*v+.019*sin(PI*v)+w*(.47*cos(a)-.4*sin(a))-.022*max(cos(a),0)*sin(v*PI)
     return V(side*x,y,z)
   }
   grid(EAR,0,52,41,pinna,side,14500)
   for(const u of [.845,.143]){
     let edge=[]
     for(let i=0;i<10;i++){
       const p=pinna(u,i/9)
       edge.push([p.x,p.y,p.z+.001,.0047*(1-i/9)+.0005])
     }
     tube(INNER,0,edge)
   }
   // Recessed eye, dark eyelid and brow. Its long axis slopes down to the nose.
   const eyePos=(a,b)=>{
     const dx=.0159*a
     return [EYE+dx,.011+dx*.505+b*.0104,.113-dx*.663-.0035*(a*a+b*b)]
   }
   grid(EYEGLASS,0,44,18,(u,v)=>{
     const a=u*2-1,b=(2*v-1)*sqrt(max(0,1-a*a))**1.31
     const [x,y,z]=eyePos(a,b)
     return V(x*side,y,z)
   },side)
   for(let k of [-1,1]){
     const edge=[]
     for(let j=0;j<=12;j++){
      const a=j/6-1
      const [x,y,z]=eyePos(a,k*(max(0,1-a*a)**.66))
      edge.push([x,y,z-.0005,.001+(k>0?.0021:.0011)*sin(PI*j/12)])
     }
     line(LIP,0,edge)
   }
   // Mystacial vibrissae fan out behind the muzzle.
   for(let j=0;j<16;j++){
     const y=-.034-rand()*.026,z=.165+rand()*.046
     const rise=.019-j*.0035,reach=.05+rand()*.064
     line(WHISKER,0,[[.035,y,z,.00057],[.057,y+rise*.31,z+.004,.00046],[.042+.63*reach,y+rise*.61,z-.009,.00028],[.042+reach,y+rise-.011,z-.028-rand()*.031,.00007]],4)
   }
 }
 // Soft triangular nose leather and paired nostrils.
 grid(NOSE,0,59,33,(u,v)=>{
    const a=u*TAU,b=v*PI
    const rim=sin(b)*cos(a),root=cos(b)
    const wing=.004*gauss((abs(rim)-.62)/.29,root/.51)
    return V(.0297*rim*(.999+.27*root),-.025+.022*cos(b)-.003*gauss(rim/.19)*max(0,-root),.22+.024*sin(b)*sin(a)+.002*root+wing)
 },1)
 for(let side of [-1,1])ellipsoid(NOSTRIL,0,side*.0154,-.023,.243,.0067,.0052,.0021)
 const base=new T.BufferGeometry()
 base.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 base.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 base.setAttribute('tag',new T.Float32BufferAttribute(tag,3))
 base.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
 base.setIndex(indices)
 return [base,coatGeometry(hairRoots,rand)]
}

// Each clump is made from tapered, bent ribbons. Roots stay attached to the
// skin while the tips can trail the head and separate in the slipstream.
function coatGeometry(samples,rand){
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,-.33,.51,0,.33,.51,0,0,1,0],3))
 g.setIndex([0,1,2,1,3,2,2,3,4])
 const roots=[],tangent=[],normal=[],tags=[]
 for(let i=0;i<samples.length;i+=6){
    const p=samples[i],n=samples[i+1],kind=samples[i+2],hinge=samples[i+3],u=samples[i+4],v=samples[i+5]
    const {x,y,z}=p,k=Math.sign(x)
    const orbit=gauss((abs(x)-EYE)/.023,(y-.011-(abs(x)-EYE)*.46)/.013)
    const clump=.52*sin(209*x+51*y+121*z)+.51*sin(126*y+161*z-123*x)+.39*sin(497*x+303*y)
    let d,length,width,shade=rand()
    if(kind===FACE){
      if(z>.087&&orbit>.36 || z>.216&&y>-.049)continue
      const ruff=(1-smooth(.02,.122,z))*(1-smooth(.092,.124,y))
      const cheek=gauss((z-.047)/.08,(y+.02)/.065)
      const brow=gauss((abs(x)-.05)/.031,(y-.034-(abs(x)-EYE)*.42)/.012)*smooth(.07,.095,z)
      const top=smooth(.02,.091,y)
      const nose=smooth(.131,.2,z)
      d=V(k*(.3+.49*cheek+.42*brow),-.24-.29*cheek+.77*top+.74*brow,-.75+.19*cheek)
      d.addScaledVector(n,.47+.21*clump+.16*ruff)
      length=(.009+ruff*.022+.012*cheek+.007*brow+.009*top)*(1-.69*nose)*(1-.83*orbit)
      const tuft=gauss((abs(x)-.113)/.037,(y-.055)/.043)*smooth(-.04,.04,z)
      d.y+=tuft*(.65+clump*.52)
      length*=1-.41*top+.64*tuft; width=.000573+.00034*ruff
    }else if(kind===EAR){
      const inner=cos(u*TAU)>.1
      d=V(-k*.05,.88,-.23).addScaledVector(n,inner?.18:.38)
      length=(inner?.016:.019)*(.45+.39*sin(v*PI)+.275*v*v)
      width=.00061
      shade+=inner?1:0
    }else{
      if(n.y>.25)continue
      d=V(k*.27,-.3,-.76).addScaledVector(n,.35)
      length=.009*(1-.62*smooth(.095,.221,z))
      width=.00056
    }
    const r=rand()
    length*=(.54+.42*r+.53*r**6)*(1+.236*clump)
    d.add(V((rand()-.5)*.31,.15*clump+(rand()-.5)*.34,(rand()-.5)*.31)).normalize().multiplyScalar(length)
    roots.push(x,y,z)
    tangent.push(d.x,d.y,d.z,width*(.67+.58*rand()))
    normal.push(n.x,n.y,n.z)
    tags.push(kind,hinge,shade)
 }
 for(const [name,a,n] of [['root',roots,3],['flow',tangent,4],['surface',normal,3],['tag',tags,3]])g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(a),n))
 g.instanceCount=roots.length/3
 return g
}
const vertex=`
 uniform float opening;
 attribute vec3 tag;
 varying vec3 vP,vN,vLocal,vTag;
 varying vec2 vTex;
 #ifdef HAIR
 attribute vec3 root,surface;
 attribute vec4 flow;
 #endif
 void main(){
   mat3 basis=mat3(modelMatrix);
   #ifdef HAIR
     vec3 p=root;
     vec3 n=surface;
     float t=position.y;
     vec3 delta=flow.xyz;
     vec3 eyeDir=normalize(cameraPosition-modelMatrix[3].xyz)*basis;
     vec3 side=normalize(cross(delta,eyeDir));
     float slack=sin(50.*root.z+14.*root.x+uTime*14.)*.043+sin(29.*root.y+uTime*7.)*.044;
     p+=delta*t+length(delta)*(n*t*(1.-t)*.32+vec3(slack,.52*slack,-.038)*t*t);
     p+=position.x*side*flow.w;
     vTex=vec2(t,0.);
   #else
     vec3 p=position;
     vec3 n=normal;
     vTex=uv;
   #endif
   float jaw=opening*tag.y;
   float c=cos(jaw),s=sin(jaw);
   p.yz=mat2(c,s,-s,c)*(p.yz-vec2(-.061,.069))+vec2(-.061,.069);
   vec4 world=modelMatrix*vec4(p,1.);
   vP=world.xyz;vLocal=p;vN=n;vTag=tag;
   gl_Position=projectionMatrix*viewMatrix*world;
 }`
const fragment=`
 varying vec3 vP,vN,vLocal,vTag;
 varying vec2 vTex;
 void main(){
   vec3 n=normalize(vN),p=vLocal;
   float x=abs(p.x),y=p.y,z=p.z;
   float kind=vTag.x;

   float top=smoothstep(.056,.106,y);
   float aft=1.-smoothstep(.065,.139,z);
   float light=max(0.,dot(n,normalize(vec3(.72,.87,-.4))));
   float moon=pow(light,2.)*smoothstep(-.08,.049,y);
   float cheek=exp(-pow((z-.039)*12.,2.)-pow((y+.002)*18.,2.));
   float edge=smoothstep(.077,.155,p.x)*cheek;
   float brow=exp(-pow((x-.055)*29.,2.)-pow((y-.034-(x-.055)*.38)*104.,2.))*smoothstep(.071,.095,z);
   float eyes=exp(-pow((x-.055)*38.,2.)-pow((y-.01-(x-.055)*.41)*51.,2.))*smoothstep(.086,.11,z);
   float flecks=noise(vec2(p.z*514.+p.y*969.,p.x*851.+p.y*534.));
   float inner=0.;
   vec3 night=vec3(.068,.116,.231);
   vec3 frost=vec3(.774,.842,.937);
   float coverage=.062*moon+.04*top+.023*light+.017*flecks;
   coverage+=.445*pow(top,5.4)*aft*sat(n.y+.14)*(.24+.76*light)+.46*edge;
   coverage+=.026*brow-.042*eyes;
   float arch=exp(-pow((x-.067)*143.,2.)-pow((y-.029-(x-.067)*.54)*249.,2.)-pow((z-.108)*49.,2.));
   coverage+=arch*.263;
   coverage+=.042*exp(-pow(x*43.,2.))*sat(n.y)*smoothstep(.1,.16,z);
   if(kind>.5 && kind<1.5){
     inner=smoothstep(.11,.77,n.z);
     coverage=.07+.468*smoothstep(.076,.147,y)*(.36+.651*inner)+.126*light;
   }
   vec3 color=night*(.81+.18*n.y+.16*flecks)+frost*coverage;
   color*=.65+.35*smoothstep(-.164,-.013,z);
   color+=vec3(.164,.014,.0)*eyes;
   color+=frost*.012*cheek;
   color+=frost*.22*smoothstep(.042,.103,p.x)*exp(-pow((z-.078)*13.,2.))*smoothstep(.1,.86,light);
   color+=frost*.12*smoothstep(.115,.22,z)*smoothstep(.11,.9,n.y)*smoothstep(.004,.045,p.x);
   #ifdef HAIR
      float t=vTex.x,k=fract(vTag.z);
      color*=.725+.39*k+.14*t;
      color+=frost*(.011+.041*light+.022*top+.083*edge)*t*t*(.69+.48*k);
      color+=frost*step(1.,vTag.z)*.081;
   #else
      if(kind>2.5&&kind<4.5)color=vec3(.025,.035,.081)+vec3(.013,.018,.046)*sat(n.y);
      if(kind>4.5&&kind<5.5)color=vec3(.22,.26,.36)*(.43+.23*n.z+.46*max(0.,n.x))*(1.-vTex.y*.22);
      if(kind>5.5&&kind<6.5){
        float glint=pow(max(dot(n,normalize(vec3(.45,.63,.61))),0.),18.);
        color=vec3(.018,.027,.056)+vec3(.117,.179,.226)*(.23*sat(n.y)+glint*.57)*(.52+.56*flecks);
        color*=.65+.35*smoothstep(0.,.002,x);
      }
      if(kind>6.5&&kind<7.5){
        float dx=(x-.055)*1.13;
        vec2 q=vec2(dx-.0013,y-.0113);
        float r=length(q);
        float pupil=1.-smoothstep(.0042,.0057,r);
        float iris=1.-smoothstep(.0108,.0147,r);
        float filaments=noise(vec2(atan(q.y,q.x)*31.,r*91.));
        vec3 fire=mix(vec3(.871,.093,.012),vec3(1.26,.369,.047),sat(.5-q.y*61.+filaments*.19));
        color=mix(vec3(.11,.012,.007),fire,iris);
        color*=.649+.351*smoothstep(.82,1.,1.-abs(vTex.y-.5)*.4);
        color=mix(color,vec3(.147,.022,.011),pupil);
        color+=vec3(1.,.785,.37)*(1.-smoothstep(.00023,.00115,length(q-vec2(.002,.0033))));
      }
      if(kind>7.5&&kind<8.5)color=mix(vec3(.054,.088,.167),vec3(.409,.522,.746),smoothstep(-.02,.08,p.x))*(1.-.36*vTex.y);
      if(kind>8.5&&kind<9.5)color=night+frost*(.04+.22*smoothstep(.091,.192,y));
      if(kind>9.5&&kind<10.5)color=vec3(.003,.006,.013);
      if(kind>10.5)color=vec3(.147,.089,.136);
   #endif
   gl_FragColor=vec4(color,.26);
 }`

export function portrait(scene,poses,stride,frames,anchor){
 const [base,hair]=geometry()
 const uniforms={...params,opening:{value:0}}
 const head=mesh(base,material(vertex,fragment,{uniforms,side:T.DoubleSide}),scene,4)
 const coat=mesh(hair,material(vertex,fragment,{uniforms,defines:{HAIR:1},side:T.DoubleSide}),scene,4)
 const group=new T.Group()
 scene.add(group)
 group.add(head,coat)
 group.visible=false
 const samples=(phase,k)=>{
    const f=((phase%1+1)%1)*frames
    return mix(poses[(stride*Math.floor(f)+anchor)*4+k],poses[((Math.floor(f)+1)%frames*stride+anchor)*4+k],f%1)/13000
 }
 return {
   hide(){group.visible=false},
   pose(view,px,y,z,scale,phase,turn,pitch,yaw){
      group.visible=true
      const t=view.t
      const h=samples(phase,1)-.013
      const a=samples(phase,2)-.109
      const dx=(a-.434)*sin(turn)*1.08,dz=(.434+(a-.434)*cos(turn))*1.105
      group.position.set(px+scale*(dx*cos(yaw)+dz*sin(yaw)),y+scale*(h+pitch*.063),-z+scale*(dx*sin(yaw)-dz*cos(yaw)))
      const tilt=curve(t,[[2.8,.016],[2.96,-.022],[3.16,.18,1.36],[3.61,.539],[3.85,.44,-.65],[4.23,.246],[4.58,.317],[4.8,.13],[5,.044]])
      const bank=.018*sin(t*5.6)+.006*sin(turn)+.023*sin((t-3.52)*4.88)
      group.rotation.set(tilt,PI-turn-yaw,bank,'YXZ')
      group.scale.setScalar(scale*1.122)
      group.updateMatrixWorld()
      const project=(x)=>V(x,.011,.114).applyMatrix4(group.matrixWorld)
      view.look={center:project(0),left:project(-EYE),right:project(EYE),
        // Screen-space blocking fitted to the source look and stride.
        x:curve(t,[[2.72,.248,.63],[2.96,.38,-.077],[3.33,.346,-.061],[3.56,.337],[3.8,.358,.155],[4.17,.418,.05],[4.39,.425],[4.59,.414,-.21],[4.79,.323,-.29],[4.9,.214,-1.46]]),
        y:curve(t,[[2.87,.408,.41],[3.06,.473,.236],[3.28,.552,.532],[3.52,.677,.36],[3.64,.707],[3.85,.589,-.958],[4.05,.38,-.965],[4.244,.282],[4.35,.345,.95],[4.58,.606,.845],[4.72,.658],[4.9,.688]]),
        weight:smooth(2.67,2.91,t)*(1-smooth(4.78,5.055,t))}
      uniforms.opening.value=curve(t,[[2.6,.021],[3.04,.048],[3.65,.006],[4.07,.086],[4.42,.076],[4.59,.104],[4.97,.035]])
   }
 }
}
