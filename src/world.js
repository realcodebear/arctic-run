import * as T from 'three'
import {banks,snow,PI,sin,cos,mix,abs,max,min,sat,smooth,rng} from './shot.js'

export function noiseMap(){
 const rand=rng(918),size=512, data=new Uint8Array(size*size*4)
 for(let i=0;i<data.length;i++)data[i]=rand()*256
 const tex=new T.DataTexture(data,size,size)
 tex.minFilter=T.LinearMipMapLinearFilter
 tex.magFilter=T.LinearFilter
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.generateMipmaps=true
 tex.needsUpdate=true
 return tex
}
export const params={
 uPast:{value:new T.Matrix4()},uTravel:{value:0},uTime:{value:0},uLight:{value:0},uSun:{value:0},uFog:{value:0},uNight:{value:1},
 uDir:{value:new T.Vector3()},uNoise:{value:noiseMap()},uMap:{value:null},uShadow:{value:new T.Matrix4()},
 uShadowSize:{value:2048},uFlash:{value:0},uHalo:{value:0}
}
export const common=`
 uniform float uTime,uLight,uSun,uNight,uFog,uFlash,uHalo,uShadowSize;
 uniform vec3 uDir;
 uniform mat4 uShadow;
 uniform sampler2D uNoise;
 uniform highp sampler2DShadow uMap;
 float sat(float a){return clamp(a,0.,1.);}
 vec4 noise4(vec2 p){return texture2D(uNoise,(p+.5)/512.);}
 float noise(vec2 p){return noise4(p).x;}
 float fbm(vec2 p){
    mat2 m=mat2(1.72,1.21,-1.21,1.72);
    return noise(p)*.52+noise(m*p)*.26+noise(m*m*p)*.14+noise(m*m*m*p)*.08;
 }
 float ice(float f){return f*f*f*f;}
 float spec(vec3 ray){return sat(dot(ray,uDir));}
 vec3 air(vec3 dir){
   float a=spec(dir);
   vec3 cold=mix(vec3(.311,.427,.638),vec3(.144,.227,.415),uNight);
   vec3 warm=mix(vec3(.548,.514,.558),vec3(.918,.72,.548),pow(a,6.));
   vec3 fog=mix(cold,warm,uLight);
   float dawn=smoothstep(5.,7.,uTime)*(1.-smoothstep(10.1,13.4,uTime));
   fog=mix(fog,mix(vec3(.394,.354,.422),vec3(.97,.673,.422),pow(a,8.)),dawn*(.29+.48*max(dir.y,0.)));
   float after=smoothstep(47.2,51.1,uTime)*(1.-smoothstep(52.2,53.91,uTime));
   fog=mix(fog,vec3(.259,.38,.593),after);
   return fog+mix(vec3(.257,.19,.137),vec3(.101,.066,.041),uLight)*pow(a,42.)*(1.-uNight);
 }
 vec3 mist(vec3 col,vec3 p){
   vec3 v=p-cameraPosition;
   float d=length(v);
   vec3 dir=v/d;
   float k=mix(.018,.0068,uLight)+.023*uNight+.032*uHalo+uFog*.18;
   k+=.158*smoothstep(51.42,52.66,uTime)*(1.-smoothstep(53.02,54.3,uTime));
   k+=.014*smoothstep(5.3,7.4,uTime)*(1.-smoothstep(8.4,11.6,uTime));
   float haze=1.-exp(-d*k*(.86+.52*spec(dir)));
   vec3 airColor=air(dir);
   airColor+=uFlash*vec3(.034,.049,.064);
   return mix(col,airColor,min(.99,haze));
 }
 float vis(vec3 p){
   vec3 v=(uShadow*vec4(p,1.)).xyz*.5+.5;
   float border=max(abs(v.x-.5),abs(v.y-.5));
   if(border>=.5 || v.z>1. || v.z<0.)return 1.;
   float h=1.05/uShadowSize;
   vec3 base=v-vec3(0.,0.,.0013);
   float f=texture(uMap,base+vec3(.29*h,1.1*h,0.))+texture(uMap,base+vec3(-1.1*h,.29*h,0.));
   f+=texture(uMap,base+vec3(-.29*h,-1.1*h,0.))+texture(uMap,base+vec3(1.1*h,-.29*h,0.));
   return mix(f*.25,1.,smoothstep(.425,.5,border));
 }
`
export function material(vertexShader,fragmentShader,options={}){
 // Attachment 1 carries animal velocity. Static surfaces use depth reprojection
 // and transparent spray leaves the underlying motion unchanged.
 const motion='layout(location=1) out highp vec4 motionBuffer;\n'
 if(!fragmentShader.includes('motionBuffer='))
   fragmentShader=fragmentShader.replace('void main(){','void main(){motionBuffer=vec4(0.);')
 return new T.ShaderMaterial({uniforms:params,vertexShader:common+vertexShader,fragmentShader:common+motion+fragmentShader,...options})
}
export function mesh(g,m,scene,order=0){
 const o=new T.Mesh(g,m)
 o.renderOrder=order
 o.frustumCulled=false
 scene.add(o)
 return o
}

export function sky(scene){
 const dome=mesh(new T.SphereGeometry(3500,32,20),material(`
 varying vec3 vRay;
 void main(){vRay=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}
 `,`
 varying vec3 vRay;
 void main(){
   vec3 ray=normalize(vRay);
   float a=spec(ray),h=smoothstep(-.06,.407,ray.y);
   vec3 sky=mix(air(ray),mix(vec3(.11,.21,.403),vec3(.298,.372,.555),uLight),h);
   vec2 uv=ray.xz/max(.06,ray.y+.14)*1.93;
   float cirrus=fbm(uv*vec2(.46,1.8)+uTime*.018);
   sky+=max(0.,cirrus-.46)*.21;
   float glow=pow(a,5.)*.226+pow(a,29.)*.281+pow(a,135.)*.27;
   sky=mix(sky,mix(vec3(.7,.824,1.),vec3(1.,.776,.614),uLight),sat(glow)*(1.-uNight));
   sky+=vec3(1.,.93,.82)*smoothstep(.99986,.999948,a);
   gl_FragColor=vec4(sky,1.);
 }`,{side:T.BackSide,depthWrite:false}),scene,-10)
 return dome
}

// High frequency displacement near the trail, progressively coarser away from it.
export function terrain(scene){
 const xs=[]
 for(let x=0;x<910;x+=x<12?.23:x<60?1.2:x<150?4:12)xs.push(x)
 xs.unshift(...xs.slice(1).reverse().map(x=>-x))
 const pos=[],idx=[],w=xs.length
 let j=0
 for(let s=-150;s<1500;s+=s<620?.64:12,j++){
   for(let i=0;i<w;i++){
    const x=xs[i],k=i+j*w
    pos.push(x,snow(x,s)+banks(x,s),-s)
    if(i&&j)idx.push(k-w-1,k-w,k,k-w-1,k,k-1)
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setIndex(idx)
 g.computeVertexNormals()
 return mesh(g,material(`
 varying vec3 vP,vN;
 void main(){
   vP=position;vN=normal;
   gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
 }`,`
 varying vec3 vP,vN;
 float hollows(vec2 p){
   vec2 tile=floor(p);
   vec4 r=noise4(tile);
   vec2 d=(fract(p)-.5+(r.xy-.5)*.54)*vec2(1.3,.92);
   return (1.-smoothstep(.01,.185,length(d)))*smoothstep(.32,.6,r.z);
 }
 void main(){
   vec3 ray=normalize(vP-cameraPosition);
   float d=length(vP-cameraPosition);
   float sh=vis(vP);
   vec2 p=vP.xz;
   float wind=fbm(p*vec2(.53,1.8));
   vec4 detail=noise4(p*52.);
   float trample=uSun*(1.-smoothstep(25.,38.,d));
   float rough=(hollows(p*vec2(2.1,1.32)+wind*.34)+.53*hollows(p*vec2(3.2,3.3)-wind*.42))*trample*.614;
   float trail=p.x-.85*sin(-p.y*.083)-.46*sin(-p.y*.176);
   float path=trail-.21*sin(p.y*.95);
   float tracks=hollows(vec2(path*1.497+sin(p.y)*.19,p.y*1.32)+.25*wind);
   rough+=.24*tracks*(1.-smoothstep(2.,5.,abs(trail)))*(1.-smoothstep(7.,18.,d))*(1.-trample);
   float scud=fbm(vec2(p.x*2.1,p.y*.26)+wind*.37);
   float drift=smoothstep(.36,.7,scud);
   float ripple=noise(p*vec2(3.1,7.4)+wind*2.);
   float micro=wind*.55+drift*.195+ripple*.224+detail.x*.093-.49*rough;
   float dx=dFdx(micro),dy=dFdy(micro);
   float bump=clamp((dx+dy*.42)*4.7,-.34,.34)*(1.-smoothstep(5.,38.,d));
   float cosL=dot(vN,uDir);
   float eclipse=smoothstep(30.9,32.,uTime)*(1.-smoothstep(33.48,34.64,uTime));
   eclipse+=smoothstep(35.88,36.81,uTime)*(1.-smoothstep(38.08,39.44,uTime));
   float exposure=.517+.37*drift+.39*(wind-.5)+cosL*.84+bump;
   float clouds=fbm(p*vec2(.036,.012)+.1*wind);
   float light=sh*sat(exposure)*mix(.36,1.,smoothstep(.218,.614,clouds));
   // Sun grazes the snow at a shallow angle. Ridges stay warm, and
   // their lee sides fall into blue shadow during the two side views.
   float ripples=fbm(p*vec2(.73,2.37)+vec2(scud,drift)*.92);
   float lee=smoothstep(.348,.731,ripples+.126*(wind-.5));
   light*=1.-eclipse*(.727-.51*lee);
   light+=.099*lee*sh*eclipse;
   light=mix(light,mix(sh,.76,uNight*.64)*(.8+.13*wind),1.-uSun);
   float day=uSun+(1.-uSun)*(.183*smoothstep(5.8,7.5,uTime)*(1.-smoothstep(8.5,10.,uTime))+.77*uHalo*uLight);
   vec3 shadow=mix(vec3(.178,.28,.475),vec3(.324,.409,.583),uLight);
   shadow=mix(shadow,vec3(.083,.155,.337)+uFlash*vec3(.05,.069,.097),uNight);
   vec3 lit=mix(vec3(.626,.637,.725),vec3(.852,.688,.569),uSun);
   vec3 col=mix(shadow,lit,light*day);
   col+=.097*vec3(.64,.8,1.)*(1.-uLight)*light*(1.-uNight*.79);
   col*=1.-.151*(1.-sh)*uNight*(1.-uFlash);
   col*=1.-(1.-sh)*uSun*vec3(.22,.186,.127)*(1.-smoothstep(14.,42.,d));
   col+=vec3(.048,.036,.017)*sh*eclipse*lee;
   col+=uNight*vec3(.006,.019,.045)*(1.-uFlash);
   col=mix(col,vec3(.119,.209,.416)+vec3(.06,.06,.1)*(wind-.46),uFlash*.71);
   col+=vec3(.029,.04,.068)*(drift-.47)*uNight;
   col+=vec3(1.,.523,.167)*smoothstep(5.67,7.,uTime)*(1.-smoothstep(8.15,9.,uTime))*pow(spec(ray),9.)*sh*(.13+.089*wind);
   col+=(micro-.5)*mix(.09,.215,uLight)+bump*.156*(1.-uNight*.75);
   col+=light*day*vec3(.065,.049,.026)*pow(spec(ray),19.);
   float valley=smoothstep(12.8,14.58,uTime)*(1.-smoothstep(20.44,22.,uTime));
   col=mix(col,col*vec3(1.21,1.125,1.)+vec3(.046,.041,.012),valley*.82);
   col+=smoothstep(.852,.962,detail.b)*.39*sh*day;
   col-=rough*mix(.047,.087,uLight);
   gl_FragColor=vec4(mist(col,vP),1.);
 }`),scene,2)
}

function value(x,y){
 const hash=(a,b)=>{
   let k=Math.imul(a,1442695041)^Math.imul(b,1597334677)
   k=Math.imul(k^(k>>>16),0x21f0aaad)
   return ((k^(k>>>15))>>>0)/4294967296
 }
 let a=Math.floor(x),b=Math.floor(y)
 x=smooth(0,1,x-a);y=smooth(0,1,y-b)
 return mix(mix(hash(a,b),hash(a+1,b),x),mix(hash(a,b+1),hash(a+1,b+1),x),y)
}
// A folded, glaciated ridge surrounds the valley. Erosion is strongest on
// faces perpendicular to the ridge line, preserving sharp spurs in silhouette.
export function mountains(scene){
 const rand=rng(324)
 const peaks=[[-1.79,.39,.3],[-1.51,.31,.2],[-1.28,.455,.28],[-1.16,.39,.13],[-.93,.335,.21],[-.751,.42,.232],[-.636,.326,.202],[-.419,.315,.303],[-.31,.258,.15],[-.17,.212,.16],[-.03,.165,.11],[.121,.17,.213],[.215,.14,.08],[.73,.29,.21],[.88,.371,.24],[1.06,.41,.16],[1.24,.34,.19],[1.46,.44,.25],[1.6,.32,.19],[1.88,.41,.19]]
 for(let i=0;i<75;i++){
   const a=rand()*5-2.5
   if(a<.225||a>.63)peaks.push([a,(.08+rand()*.24)*(.56+.44*smooth(.02,.57,abs(a-.32))),.065+rand()*.12])
 }
 const pos=[],ix=[],N=1300,M=188
 for(let i=0;i<=N;i++){
  let a=(i/N-.5)*5.1,dx=sin(a),dz=-cos(a)
  for(let j=0;j<=M;j++){
   let r=j/M,b=(r-.625),rho=399+1490*r
   const warp=value(a*13+31,b*6)*.046+value(a*52,b*23)*.011-.028
   let h=.019
   const angle=a+warp
   for(const [x,y,w] of peaks){
     if(abs(angle-x)>w+.055)continue
     const delta=b+.15*sin(x*21)+.05*cos(x*39)
     const fall=abs(angle-x)/(w*1.195), ridge=Math.sqrt(fall*fall+delta*delta*1.71)
     h=max(h,y*(1-.875*ridge))
   }
   let f=0
   for(let o=0,k=1;o<6;o++,k*=2.05){
     let q=value(k*(a*9+warp*4+b*.5)+o*55,k*b*4.8)
     f+=(.55-abs(q*2-1))*(.082/k**.83)
   }
   const l=smooth(.023,.22,h)
   let elev=(h*.824+f*l*.91+.018*value(a*25,r*20))*smooth(.01,.47,r)
   let skirt=(.075+.055*value(a*6,r*7)+.017*value(a*30,r*21)+f*.31)*smooth(.06,.45,r)
   skirt*=.1+.9*smooth(.08,.4,abs(a-.416))
   elev=max(elev,skirt)+min(.017,abs(elev-skirt)*.3)*.08
   const massif=smooth(.12,.72,abs(a-.415))
   pos.push(dx*rho,elev*(705+470*massif)-4,dz*rho-277)
   const k=i*(M+1)+j
   if(i&&j)ix.push(k-M-2,k-1,k,k-M-2,k,k-M-1)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals()
 mesh(g,material(`
 varying vec3 vP,vN;
 void main(){ vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }
 `,`
 varying vec3 vP,vN;
 void main(){
   vec3 dir=normalize(vP-cameraPosition),n=normalize(vN);
   if(n.y<0.)n=-n;
   vec2 uv=vec2(vP.x-vP.z*.54+vP.y*.28,vP.y);
   float cut=fbm(uv*vec2(.052,.087));
   float grit=noise(uv*.42);
   float slope=n.y+cut*.55+grit*.17-smoothstep(47.,294.,vP.y)*.21;
   float snow=smoothstep(.536,.781,slope);
   vec3 sunDir=normalize(vec3(.77,.4,-.56));
   float l=dot(n,sunDir)+.58*(cut-.5);
   float k=smoothstep(-.04,.19,l)*(.43+.57*sat(l));
   float occlusion=smoothstep(23.,180.,vP.y+66.*cut-17.);
   vec3 rock=mix(vec3(.119,.138,.223),vec3(.476,.348,.327),k*occlusion);
   vec3 ice=mix(vec3(.247,.285,.435),vec3(.934,.729,.616),k*occlusion);
   vec3 c=mix(rock,ice,snow)+.194*(cut-.5)+.119*(grit-.5);
   c*=.63+.37*max(0.,n.x+n.y*.58);
   c+=vec3(.195,.139,.075)*smoothstep(30.,120.,vP.y)*smoothstep(.6,.9,-dir.x)*(.51+.49*n.y);
   float haze=.26+.545*exp(-max(0.,vP.y)*.0083)+.319*pow(spec(dir),8.);
   haze+=.23*(1.-smoothstep(11.7,14.7,uTime));
   c=mix(c,air(dir)*vec3(.924,.88,.953),sat(haze));
   c=mix(air(dir),c,uLight*(1.-uHalo));
   gl_FragColor=vec4(c,1.);
 }`,{side:T.DoubleSide}),scene,1)
}
