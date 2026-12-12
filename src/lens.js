import * as T from 'three'
import {params} from './world.js'
import {shot,smooth,shutter} from './shot.js'
const vert=`
 varying vec2 vUv;
 void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const post=`
 varying vec2 vUv;
 uniform vec2 size,star;
 uniform vec4 eyes;
 uniform sampler2D frame,bloom,depth,uNoise,motion;
 uniform mat4 reproject;
 uniform float uTime,uLight,uSun,uFog,uHalo,uNight,run,pan,closeUp,leap,activity,starOn,tilt,noseY;
 float sat(float x){return clamp(x,0.,1.);}
 float rnd(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
 float noise(vec2 p){return texture2D(uNoise,(p+.5)/512.).r;}
 float fbm(vec2 p){
   mat2 m=mat2(1.52,1.59,-1.59,1.52);
   return noise(p)*.49+noise(m*p)*.29+noise(m*m*p)*.14+noise(m*m*m*p)*.08;
 }
 vec3 ring(float r){
    vec3 z=(r-vec3(.336,.344,.352))*87.;
    return exp(-z*z);
 }
 void main(){
   float ar=size.x/size.y;
   vec2 ratio=vec2(ar,1.);
   vec2 p=(vUv-.5)*ratio;
   float radius=length(p);
   vec2 uv=vUv;
   vec2 sun=(vUv-star)*ratio;
   float r=length(sun);
   float seed=texture2D(uNoise,(gl_FragCoord.xy+floor(uTime*47.))/512.).x;
   float depthValue=texture2D(depth,uv).r;
   float z=.079/(1.000022-depthValue);
   vec4 old=reproject*vec4(uv*2.-1.,depthValue*2.-1.,1.);
   vec2 cameraMotion=uv-(.5+.5*old.xy/max(.001,old.w));
   vec3 offsetData=texture2D(motion,uv).rgb;
   float moving=offsetData.b;
   vec2 animalMotion=(offsetData.rg/max(.001,moving)-.5)*.25;
   vec2 smear=mix(cameraMotion,animalMotion*.86,smoothstep(.1,.74,moving));
   smear*=1.-.976*smoothstep(2.73,2.94,uTime)*(1.-smoothstep(4.83,5.02,uTime));
   smear*=min(1.,.116/max(.001,length(smear)));
   float bokeh=closeUp*smoothstep(2.45,6.6,z)*.0061+closeUp*.00104;
   vec3 col=texture2D(frame,uv).rgb;
   float total=1.;
   // Gather a shutter interval centered on this frame. Depth discontinuities
   // must not drag the foreground across a distant mountain or face.
   for(int i=0;i<12;i++){
     float f=(float(i)+seed)/12.-.5;
     vec2 offset=smear*f+vec2(sin(51.*f),cos(51.*f))*bokeh;
     float depth2=texture2D(depth,uv+offset).r;
     float w=(1.-1.9*f*f)*(1.-.92*smoothstep(.004,.025,depthValue-depth2));
     col+=texture2D(frame,uv+offset).rgb*w;
     total+=w;
   }
   col/=total;
   vec3 blur=texture2D(bloom,uv).rgb;
   col+=blur*.114;
   if(closeUp>.001){
      vec2 a=(uv-eyes.xy)*ratio;
      vec2 b=(uv-eyes.zw)*ratio;
      float width=.64+.36*smoothstep(3.31,4.52,uTime);
      float glow=exp(-length(a)*27./width)+.81*exp(-length(b)*34./width);
      float flare=exp(-abs(a.y)*319.-abs(a.x)*6.)+.83*exp(-abs(b.y)*316.-abs(b.x)*7.);
      col+=vec3(.156,.018,.004)*(flare*.58+glow*1.11)*closeUp*smoothstep(3.15,3.7,uTime);
   }
   // Screen-space crepuscular scattering through gaps in boughs and silhouettes.
   float rays=0.;
   if(starOn>.002){
     for(int i=0;i<22;i++){
       float f=(float(i)+seed)/22.;
       vec3 s=texture2D(bloom,mix(uv,star,f*.978)).rgb;
       rays+=max(0.,s.r*.8+s.g*.47-.123);
     }
   }
   float occlusion=smoothstep(.138,.56,texture2D(bloom,clamp(star,.002,.998)).r);
   float dawn=smoothstep(5.38,6.91,uTime)*(1.-smoothstep(8.29,9.83,uTime));
   float starLight=starOn*(.085+.915*occlusion);
   float beam=0.;
   if(dawn>.001){
     for(int i=0;i<28;i++){
       float f=(float(i)+seed)/28.;
       vec3 c=texture2D(frame,mix(vUv,star,f*.95)).rgb;
       beam+=smoothstep(.395,.817,c.r);
     }
     col+=dawn*vec3(1.,.643,.276)*exp(-r*4.8)*(.169+.02*beam);
   }
   float a=atan(sun.y,sun.x);
   vec3 tint=mix(vec3(.68,.82,1.),vec3(1.,.695,.398),uLight);
   col+=rays*.0087*tint*starOn*exp(-r*2.3);
   float spokes=pow(abs(cos(a*6.+.62)),56.)*.14+pow(abs(sin(a*10.)),104.)*.11;
   float sunGlow=.173*exp(-r*6.7)+.36*exp(-r*21.)+spokes*exp(-r*6.);
   float shaft=pow(abs(cos(4.*a+.21)),12.)+.41*pow(abs(cos(7.*a-.31)),22.);
   col+=vec3(.994,.522,.144)*(.15+.85*occlusion)*dawn*exp(-r*3.8)*(.31+.28*shaft);
   col+=tint*starLight*sunGlow;
   col+=vec3(.16,.175,.19)*uHalo*exp(-r*r*11.);
   col+=vec3(.048,.031,.022)*uSun*exp(-r*r*6.);


   vec2 flare=(star-.5)*ratio;
   float disc=length(p+flare*.66);
   col+=vec3(.112,.067,.041)*starLight*(1.-smoothstep(.036,.069,disc));
   col+=vec3(.033,.042,.058)*starLight*(1.-smoothstep(.107,.119,length(p+flare*.99)));
   if(uHalo>0.){
     float k=exp(-abs(r-.345)*65.);
     vec3 arc=ring(r);
     float dogs=exp(-abs(sun.y)*90.)*exp(-abs(abs(sun.x)-.346)*19.);
     col+=uHalo*(arc*vec3(.193,.149,.123)+.13*k+vec3(.27,.198,.13)*dogs);
     col+=uHalo*(vec3(.145,.167,.16)*exp(-abs(length(sun-vec2(0.,.65))-.299)*106.)*exp(-abs(sun.x)*12.));
     col-=uHalo*.07*exp(-abs(r-.319)*42.);
   }
   if(uFog>0.){
      float wind=fbm(p*3.+vec2(uTime*1.16,uTime*-.5));
      vec3 cloud=mix(vec3(.339,.368,.472),vec3(.671,.653,.646),sat(.35+p.y*.78+wind*.27));
      cloud+=.155*(wind-.5)+.1*exp(-r*6.)*tint;
      col=mix(col,cloud,uFog);
   }
   vec3 excess=max(col-.68,0.);
   col=min(col,vec3(.68))+.32*(1.-exp(-excess/.325));
   col+=vec3(.31,.36,.39)*max(starLight,uHalo)*(1.-smoothstep(.009,.018,r));
   // The out-of-focus bridge of the muzzle lives in camera space.
   vec2 nose=p-vec2(.008*sin(uTime*5.6)+.012*sin(uTime*12.2)*run,-.556+noseY);
   float hair=fbm(vec2(nose.x*737.,nose.y*82.));
   float bridge=abs(nose.x)*(.89+1.35*nose.y)+.038*(.5-hair);
   float fluff=(1.-smoothstep(.082,.167,bridge))*(1.-smoothstep(.013,.092,nose.y+.028*bridge));
   float tip=1.-smoothstep(.052,.128,length(vec2(nose.x,(max(.041,nose.y)-.041)*1.76)));
   vec3 snout=mix(vec3(.047,.078,.153),vec3(.754,.792,.863),uHalo);
   snout=mix(snout,vec3(.205,.234,.346),uLight*(1.-uHalo));
   snout=mix(snout,vec3(.932,.736,.498),uSun);
   snout+=.077*(hair-.5)+.081*smoothstep(-.024,.082,nose.y)*uLight;
   float turn=(1.-smoothstep(.32,.98,abs(tilt)))*(1.-smoothstep(50.67,51.27,uTime)+smoothstep(51.89,52.51,uTime));
   col=mix(col,snout,fluff*.91*turn);
   col=mix(col,mix(vec3(.042,.062,.134),snout,max(uSun,uHalo)),tip*turn*.747);
   col*=1.-smoothstep(.27,1.25,radius)*(.106+.21*uNight);
   // Preserve saturated shadows while limiting veiling glare in daylight.
   vec3 dusk=col*vec3(.933,.969,1.023);
   dusk*=1.-(1.-smoothstep(.019,.272,col.g))*.162*(1.-closeUp)*uNight;
   vec3 graded=col+(col-.47)*.058;
   float gray=dot(graded,vec3(.2126,.7152,.0722));
   graded=mix(vec3(gray),graded,1.024);
   graded*=1.-uSun*vec3(.063,.083,.066);
   graded+=vec3(.08,.035,.028)*uSun*(1.-smoothstep(.225,.6,gray));
   graded-=vec3(.018,.012,.004)*uSun*(1.-smoothstep(.51,.82,gray));
   graded=mix(graded,col,step(.001,starOn)*(1.-smoothstep(.018,.083,r)));
   col=mix(dusk,graded,uLight*(1.-uFog));
   col=mix(col,col*vec3(.994,.962,.96),closeUp);
   col*=1.-dawn*vec3(.059,.163,.214)*(1.-exp(-r*4.3));
   col+=dawn*vec3(.075,.031,.001)*smoothstep(.16,.74,col.g);
   col*=1.-vec3(.019,.049,.079)*uHalo;
   col+=.016*(seed-.5);
   gl_FragColor=vec4(col,1.);
 }`
export function lens(renderer){
 const cam=new T.OrthographicCamera(-1,1,1,-1,0,1),plane=new T.PlaneGeometry(2,2)
 const target=new T.WebGLRenderTarget(1,1,{count:2,samples:innerWidth>750?4:0})
 const earlier=new T.PerspectiveCamera()
 const inverseVP=new T.Matrix4()
 target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
 const glow=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
 const horizontal=glow.clone()
 const u={...params,motion:{value:target.textures[1]},reproject:{value:new T.Matrix4()},size:{value:new T.Vector2()},star:{value:new T.Vector2()},eyes:{value:new T.Vector4()},frame:{value:target.texture},depth:{value:target.depthTexture},bloom:{value:glow.texture}}
 for(const f of ['run','pan','closeUp','leap','activity','starOn','tilt','noseY'])u[f]={value:0}
 function pass(shader,uniforms){
    const quad=new T.Mesh(plane,new T.ShaderMaterial({vertexShader:vert,fragmentShader:shader,uniforms,depthTest:false,depthWrite:false}))
    quad.frustumCulled=false
    return quad
 }
 const composite=pass(post,u)
 const blur=`
 varying vec2 vUv;
 uniform sampler2D img;
 uniform vec2 delta;
 uniform float first;
 void main(){
   vec3 col=vec3(0.);
   for(int i=-5;i<=5;i++){
     float k=float(i);
     vec3 c=texture2D(img,vUv+delta*k).rgb;
     if(first>.5)c=max(vec3(0.),c-.58)*1.83;
     col+=c*exp(-.11*k*k);
   }
   gl_FragColor=vec4(col*.188,1.);
 }`
 const h=pass(blur,{img:{value:target.texture},delta:{value:new T.Vector2()},first:{value:1}})
 const v=pass(blur,{img:{value:horizontal.texture},delta:{value:new T.Vector2()},first:{value:0}})
 return {
   resize(w,hgt){
    target.setSize(w,hgt);glow.setSize(Math.ceil(w/4),Math.ceil(hgt/4));horizontal.setSize(glow.width,glow.height)
    u.size.value.set(w,hgt)
    h.material.uniforms.delta.value.set(1.18/glow.width,0);v.material.uniforms.delta.value.set(0,1.18/glow.height)
   },
   draw(scene,camera,a){
    // Derive a shutter from timeline time, independent of the frame rate
    // and deterministic during a seek or offline render.
    const interval=shutter(a)
    const previous=(a.t-interval+57)%57
    earlier.aspect=camera.aspect
    shot(previous,earlier)
    if(Math.abs(a.t-43.6)<.04)earlier.copy(camera)
    params.uPast.value.multiplyMatrices(earlier.projectionMatrix,earlier.matrixWorldInverse)
    params.uTravel.value=interval*a.speed
    inverseVP.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
    u.reproject.value.multiplyMatrices(params.uPast.value,inverseVP)
    if(a.look){
      const l=a.look.left.project(camera),r=a.look.right.project(camera)
      u.eyes.value.set(.5+.5*l.x,.5+.5*l.y,.5+.5*r.x,.5+.5*r.y)
    }else u.eyes.value.set(-3,-3,-3,-3)
    u.star.value.set(.5+.5*a.uv.x,.5+.5*a.uv.y)
    u.run.value=a.run
    u.pan.value=a.turn
    u.tilt.value=a.pan
    u.closeUp.value=a.close
    const o=u.star.value
    const range=1-smooth(.44,.69,Math.max(Math.abs(o.x-.5),Math.abs(o.y-.5)))
    u.starOn.value=range*(1-a.night)*(1-a.storm)*(.76+.24*a.sun)
    u.noseY.value=.018+.024*Math.sin(a.pulse-1.76)*a.run+.011*Math.sin(a.t*2.7)+.018*a.leap+.048*a.halo
    renderer.setRenderTarget(target);renderer.render(scene,camera)
    renderer.setRenderTarget(horizontal);renderer.render(h,cam)
    renderer.setRenderTarget(glow);renderer.render(v,cam)
    renderer.setRenderTarget(null);renderer.render(composite,cam)
   }
 }
}
