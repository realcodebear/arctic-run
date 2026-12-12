import * as T from 'three'
import {PI,sin,cos,mix,abs,min,max,snow,banks,course,lane,smooth,rng} from './shot.js'
import {params,mesh,material} from './world.js'

// Branch masks carry the amount of snow, not the final lighting.
function masks(){
 const rand=rng(499)
 const canvas=(w,h)=>{const c=document.createElement('canvas'); c.width=w;c.height=h;return c.getContext('2d')}
 function stroke(c,x,y,a,b,w,k){
  c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.lineWidth=w
  c.strokeStyle='rgb('+k+','+k+','+k+')';c.lineCap='round';c.stroke()
 }
 const branches=[]
 for(let i=0;i<4;i++){
  const c=canvas(512,256)
  const yt=x=>61+109*x*x+8*sin(x*6+i)
  for(let j=0;j<48;j++){
    const f=j/48
    stroke(c,f*490,yt(f),f*490+15,yt(f+.03),12-10*f,42)
  }
  for(let j=0;j<82;j++){
    const x=rand()*.95,y=yt(x)
    const len=(.52+rand()*.47)*(84+138*x)*(1-x)+13
    const a=x*490,b=y+len*.16,cx=a+len*(.42+rand()*.55),cy=b+len*(rand()*.76+.2)
    const base=34+rand()*85
    stroke(c,a,y,cx,cy,6,base)
    for(let q=0;q<26;q++){
     const t=rand(),u=mix(a,cx,t),v=mix(y,cy,t)
     stroke(c,u,v,u+rand()*18-5,v+rand()*25+2,1.1+rand()*2,base*(rand()*.66+.57))
    }
    if(rand()>.22){
      stroke(c,a,y-3,cx-4,cy-12,11+rand()*8,base+56)
      stroke(c,a,y-9,cx-6,cy-17,6+rand()*5,base+97)
    }
  }
  for(let j=0;j<48;j++){
    const t=j/48,a=t*490,b=yt(t)
    const l=7+rand()*(1-t)*25
    stroke(c,a,b+1,a+17,b+1+4*t,l+11,150)
    stroke(c,a,b-6,a+19,b-5+3*t,l,199+rand()*56)
  }
  branches.push(c.canvas)
 }
 // Four fir silhouettes share the right half of the branch atlas.
 // Vary where the trunk is exposed and where heavy branches collect snow.
 const sheet=canvas(1024,1024)
 branches.forEach((c,i)=>sheet.drawImage(c,0,i*256))
 for(let variant=0;variant<4;variant++){
   const fir=canvas(256,512)
   const count=[15,23,13,19][variant]
   const bare=[.24,.09,.34,.14][variant]
   const width=[76,93,68,98][variant]
   const sway=rand()*12.-6.
   stroke(fir,128+sway,6,128,502,3.1,52)
   stroke(fir,128,312,128,502,5.6,65)
   for(let j=count;j>0;j--){
     const f=j/count,y=9+f*(1.-bare)*421+rand()*8
     const w=width*f**.72*(.7+.41*rand())+6
     const base=128+sway*(1.-y/502)
     for(let k=0;k<7;k++){
       const dx=(k%2?1:-1)*(.49+rand()*.67)
       const length=(k<2?.94:1)*w
       fir.save()
       fir.translate(base,y+rand()*10.)
       fir.scale(dx,1)
       fir.rotate((rand()-.24)*.182)
       fir.drawImage(branches[(j+k)%4],-1,-length*.133,length+3,length*.48+5)
       fir.restore()
     }
   }
   sheet.drawImage(fir.canvas,512+256*(variant%2),512*(variant>>1))
 }
 const map=new T.CanvasTexture(sheet.canvas)
 map.flipY=false;map.anisotropy=4
 return map
}
function pine(level){
 const rand=rng(301+level),p=[],uv=[],a=[],idx=[]
 function vertex(x,y,z,u,v,k,nx,ny,nz){
   p.push(x,y,z);uv.push(u,v);a.push(k,nx,ny,nz)
 }
 function quad(k){idx.push(k,k+1,k+2,k,k+2,k+3)}
 // Bark and individual drooping boughs in the foreground.
 if(level<2){
  const N=level?5:10
  for(let i=0;i<N;i++){
    const a0=2*PI*i/N,a1=a0+2*PI/N, k=p.length/3
    for(const [a,y] of [[a0,-.03],[a1,-.03],[a1,1],[a0,1]]){
      const r=y<0?.0178:.0014
      vertex(r*cos(a),y,r*sin(a),a,y,-1,cos(a),.02,sin(a))
    }
    quad(k)
  }
  const levels=level?16:27
  for(let j=0;j<levels;j++){
    let f=(j+.2)/levels
    const count=level?5:8
    for(let b=0;b<count;b++){
      let angle=b*2*PI/count+2.4*j+rand()*.44
      let x=cos(angle),z=sin(angle),w=(.021+.138*f**.61)*(.76+rand()*.44)
      let y=1-.88*f+rand()*.04
      let row=Math.floor(rand()*4)
      const h=w*(.55+rand()*.31)
      // Two angled planes form a ridge with a snow shelf on each limb.
      for(let m=0;m<(level?1:2);m++){
       const k=p.length/3,cross=m===0?(.13+rand()*.36):-.83
       for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
         const d=(v-.28)*h,side=cross*d
         vertex(x*w*u-z*side,y-d*(m?.72:1)-.1*w*u,z*w*u+x*side,
           .002+u*.495,(row+.01+v*.98)*.25,1,x,.39+rand()*.44,z)
       }
       quad(k)
      }
    }
  }
 }else{
   for(let m=0;m<(level===2?2:1);m++){
     const k=p.length/3,b=m*PI/2
     for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
       const x=(u-.5)*.528
       vertex(x*cos(b),1-v,x*sin(b),.501+.498*u,v,2,cos(b)*(u-.5)*2,.4,sin(b)*(u-.5)*2)
     }
     quad(k)
   }
 }
 const g=new T.InstancedBufferGeometry()
 for(const [name,values,size] of [['position',p,3],['uv',uv,2],['branch',a,4]])g.setAttribute(name,new T.Float32BufferAttribute(values,size))
 g.setIndex(idx)
 return g
}
export function forest(scene){
 const map=masks()
 const rand=rng(337)
 const trees=[]
 const add=(x,s,h)=>trees.push([x,snow(x,s)+banks(x,s)-.16,-s,h,1.52*rand()+5.03*rand(),.86+rand()*.32,.74+rand()*.39])
 for(let s=-134;s<course(113);s+=1.94){
   for(let sign of [-1,1]){
    const t=s+rand()*1.3
    let corridor=3.14+1.05*sin(s*.39)+2.5*smooth(course(61),course(103),s)
    if(t<course(-32)&&t>course(-82))corridor+=11*smooth(course(-32),course(-51),t)*smooth(course(-82),course(-68),t)
    if(t>course(20)&&t<course(36))corridor=max(corridor,4.55)
    for(let j=0;j<12;j++){
      let off=corridor+(j+rand())*4.06
      if(rand()>.62 || rand()<smooth(course(75),course(117),t)*.93) continue
      add(lane(t)+sign*off,t+1.28*sin(j*9.2+t),7+rand()*14)
    }
    if(rand()<.46&&(t>course(-35)||t<course(-70)))add(lane(t)+sign*(2.11+rand()*4),t,1.1+rand()*3.7)
   }
 }
 // Groups of young firs and well-spaced foreground trunks break the line
 // of the older canopy. Leave the glade and the look back unobstructed.
 const thicket=rng(524)
 for(let i=0;i<248;i++){
   const s=thicket()*193-73
   if(s< -49||s>22&&s<50||s>96&&thicket()<.47)continue
   const sign=thicket()<.5?-1:1
   const x=lane(s)+sign*(2.4+thicket()**1.7*15)
   add(x,s,.98+thicket()**1.35*5.7)
 }
 for(const [d,side,w,h] of [[10.68,-1,2.39,19.4],[15.3,1,3.51,16.3],[21.86,-1,2.66,17.1],[26.2,1,2.78,16.4],[55.34,1,2.7,17.7],[58.42,-1,3.29,19.7],[65.43,1,2.89,16.41],[-14.46,1,2.7,19.63],[-6.5,-1,2.41,17.3]]){
   add(lane(d)+side*w,d,h)
 }
 // Leave a clear gap for the rising sun and the moon above the final glade.
 for(const a of trees){
   const d=-a[2]-course(-54)
   if(d>0 && d<60 && abs(a[0]-lane(course(-54))+d*.266)<.16*a[3]+.062*d)a[3]*=.26
   const ray=-a[2]-course(61.3)
   if(ray>0&&ray<54&&abs(a[0]-lane(course(61.3))-ray*.443)<.147*a[3]+.54)a[3]*=.2
   if(-a[2]>course(22)&&-a[2]<course(46)&&a[0]<0&&a[0]>-9.2)a[3]=0
 }
 for(const [x,s,h] of [[-9.42,40,5.3],[-11.7,46.5,6.4],[-7.8,43.8,4.7],[-8.52,37.43,5.37],[-14.31,43.15,9.77],[-12.8,41.4,3.7]])add(x,s,h)
 // Stands of firs follow the two sides of the open snowfield. Keep the
 // reindeer channels open and leave breaks between groups of trees.
 const grove=rng(77312)
 for(const side of [-1,1]){
   for(let i=0;i<68;i++){
     const center=course(147)+grove()*550
     const across=i<24?27+grove()*31:89+grove()*142
     const density=i<24?4+grove()*7:13+grove()*32
     const canopy=i<24?4.7+grove()*4.42:5.23+grove()*6.29
     for(let j=0;j<density;j++){
       const z=center+(grove()-.5)*43
       const x=across+9.6*sin(z*.038+side)+4.4*sin(z*.072)+(grove()-.5)*(i<24?9:28)
       if(x<18||z<course(147))continue
       add(side*x,z,canopy*(.37+.7*grove()**.8))
     }
   }
 }
 for(let i=0;i<21540;i++){
   const s=70+rand()*830,x=(rand()-.5)*1280
   if(abs(x)<187&&s<course(494))continue
   const patch=cos(x*.038+s*.018)+.77*sin(s*.075)+.6*sin(x*.044-s*.037)
   if(patch<.4||abs(x)>150 && cos(x*.094+s*.05)+sin(s*.06)<-.44)continue
   add(x,s,2.7+rand()*7.89)
   trees.at(-1)[1]-=.39
 }
 const mat=material(`
 attribute vec4 tree,branch;
 attribute vec3 form;
 varying vec3 vP,vNormal;
 varying vec2 vUv;
 varying vec3 vInfo;
 void main(){
   vec3 local=position;
   float angle=form.x;
   #ifdef DISTANT
   angle=atan(cameraPosition.z-tree.z,cameraPosition.x-tree.x)+1.571;
   #endif
   float c=cos(angle),s=sin(angle);
   mat2 m=mat2(c,s,-s,c);
   float k=sin(tree.x*38.3+tree.z*73.22);
   float wave=sin(tree.z*42.1);
   float height=local.y;
   if(branch.x>0. && branch.x<1.5){
     float sag=(.86+.23*k)*(.63+.37*sin(tree.x*16.2));
     local.y-=sag*.071*(1.-local.y);
     local.xz*=.921+.131*wave+.096*sin(35.*height+tree.x);
   }else if(branch.x<0.){
     local.xz*=1.04+.22*wave;
   }
   local.xz=m*local.xz*form.z;
   local.xz+=height*vec2(.059*k,.071*wave)+.008*sin(height*6.)*vec2(wave,k);
   if(branch.x<1.5 && branch.x>0.)local.y+=.0018*sin(tree.x+uTime*1.2+local.y*18.)*uv.x;
   vP=local*tree.w+tree.xyz;
   vUv=uv;
   if(branch.x>1.5){
     vec2 cell=vec2(step(0.,wave),step(0.,k));
     vUv=vec2(.5,0.)+.5*(uv-vec2(.5,0.))+vec2(.25,.5)*cell;
   }
   vNormal=branch.yzw;
   vNormal.xz=m*vNormal.xz;
   vInfo=vec3(branch.x,form.y,local.y);
   gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
 }`,`
 uniform sampler2D atlas;
 varying vec3 vP,vNormal,vInfo;
 varying vec2 vUv;
 void main(){
    float k=vInfo.x,coat;
    if(k<0.){
      float root=1.-smoothstep(.014,.045,vInfo.z);
      coat=.025+fbm(vUv*vec2(31.,25.))*.16+root*.44;
    }else{
      vec4 tex=texture2D(atlas,vUv);
      if(tex.a<(k>1.5?.281:.365))discard;
      coat=tex.r;
      if(k>1.5){
        float boughs=.5+.5*sin(vInfo.z*87.+vInfo.y*171.);
        coat=sat(.071+coat*1.08+.159*boughs+.085*vInfo.z);
      }
    }
    float d=length(vP-cameraPosition);
    float facing=dot(normalize(vNormal),uDir);
    float sun=smoothstep(-.45,.92,facing)*(.7+.3*vInfo.z);
    vec3 color=mix(vec3(.013,.025,.073),vec3(.085,.15,.317),coat);
    color=mix(color,vec3(.026,.057,.135)+vec3(.12,.2,.32)*coat*(.6+.4*sun),1.-uNight);
    vec3 blue=mix(vec3(.071,.086,.147),vec3(.39,.466,.606),coat);
    vec3 amber=mix(vec3(.247,.18,.137),vec3(1.07,.862,.705),coat);
    vec3 lit=mix(blue,amber,sun*(.38+.62*uSun));
    if(k>1.5){
      float shelf=smoothstep(.32,.82,coat);
      lit=mix(lit,vec3(.91,.797,.714)*(.81+.23*sun),.583*shelf*uSun);
    }
    color=mix(color,lit,uLight)*vInfo.y;
    color*=.67+.33*smoothstep(.04,.55,vInfo.z);
    color*=1.-.262*(1.-uLight)*smoothstep(.06,.19,vInfo.z)*(1.-sat(facing));
    vec3 fog=mist(color,vP);
    if(d>90. && uNight<.4){
      float haze=min(.822,1.-exp(-d*.0037));
      fog=mix(fog,mix(color,air(normalize(vP-cameraPosition)),haze),smoothstep(90.,235.,d)*uSun);
    }
    gl_FragColor=vec4(fog,1.);
 }`,{side:T.DoubleSide,uniforms:{...params,atlas:{value:map}}})
 const groups=[130,430,2500,15000].map((cap,i)=>{
   const g=pine(i)
   g.setAttribute('tree',new T.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage))
   g.setAttribute('form',new T.InstancedBufferAttribute(new Float32Array(cap*3),3).setUsage(T.DynamicDrawUsage))
   const m=i===3?new T.ShaderMaterial({uniforms:mat.uniforms,vertexShader:mat.vertexShader,fragmentShader:mat.fragmentShader,side:T.DoubleSide,defines:{DISTANT:1}}):mat
   const obj=mesh(g,m,scene,3)
   if(i<3)obj.layers.enable(1)
   return g
 })
 return view=>{
  groups.forEach(g=>g.instanceCount=0)
  const far=view.night>.7?100:view.mark<60?210:930
  for(let k=0;k<trees.length;k++){
    const a=trees[k],dx=a[0]-view.x,dz=a[2]+view.s
    const d2=dx*dx+dz*dz
    if(a[3]<.1||d2>far*far || (d2>3200 && (dx*sin(view.pan)-dz*cos(view.pan))<.23*Math.sqrt(d2)))continue
    const level=d2<340?0:d2<1810?1:d2<17400?2:3
    const g=groups[level],i=g.instanceCount
    if(i>=g.attributes.tree.count)continue
    g.attributes.tree.setXYZW(i,a[0],a[1],a[2],a[3])
    g.attributes.form.setXYZ(i,a[4],a[5],a[6])
    g.instanceCount++
  }
  for(const g of groups)for(const attr of ['tree','form']){
    const a=g.attributes[attr];a.clearUpdateRanges()
    if(g.instanceCount){a.addUpdateRange(0,g.instanceCount*a.itemSize);a.needsUpdate=true}
  }
 }
}
