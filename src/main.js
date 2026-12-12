import * as T from 'three'
import {shot,smooth} from './shot.js'
import {params,terrain,sky,mountains} from './world.js'
import {brush} from './understory.js'
import {forest} from './forest.js'
import {wildlife} from './animals.js'
import {atmosphere} from './air.js'
import {lens} from './lens.js'

const $=s=>document.querySelector(s)
const canvas=$('canvas')
const url=p=>window.embedded?.[p]||'./'+p
const query=new URLSearchParams(location.search)
const manual=query.has('capture')
async function start(){
 const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:manual})
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(50,16/9,.079,3850)
 const light=new T.OrthographicCamera(-42,42,20,-20,.1,246)
 light.layers.set(1)
 const size=innerWidth<800?1024:2048
 const shadow=new T.WebGLRenderTarget(size,size)
 shadow.depthTexture=new T.DepthTexture(size,size,T.UnsignedIntType)
 shadow.depthTexture.compareFunction=T.LessEqualCompare
 shadow.depthTexture.magFilter=shadow.depthTexture.minFilter=T.LinearFilter
 params.uShadowSize.value=size
 const shadowOrigin=new T.Vector3()
 const ready=wildlife(scene,url)
 const film=lens(renderer)
 sky(scene);terrain(scene);mountains(scene)
 const trees=forest(scene),air=atmosphere(scene),stems=brush(scene)
 const animals=await ready
 const music=new Audio(url('pack.m4a'))
 music.loop=true;music.preload='auto'
 let playing=!manual,sound=false,t=Number(query.get('t')||0)%57,prev=performance.now()
 let resolution=1
 function resize(){
  const scale=manual?1:Math.min(devicePixelRatio,Math.sqrt(2048000/(innerWidth*innerHeight)))*resolution
  const w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale)
  renderer.setSize(w,h,false)
  cam.aspect=w/h;film.resize(w,h)
 }
 function draw(time){
   t=((time%57)+57)%57
   const v=shot(t,cam)
   params.uTime.value=t;params.uLight.value=v.light;params.uSun.value=v.sun
   params.uFog.value=v.storm;params.uNight.value=v.night
   params.uHalo.value=v.halo;params.uDir.value.copy(v.star);params.uFlash.value=v.close
   const herd=animals(v)
   if(v.look){
      const {center,x,y,weight}=v.look
      const delta=center.clone().sub(cam.position)
      const f=Math.tan(cam.fov*Math.PI/360)
      const side=(x-.5)*2*f*Math.min(cam.aspect,1.83)
      const aim=Math.atan2(-delta.x,-delta.z)+Math.atan(side)
      cam.rotation.y+=(aim-cam.rotation.y)*weight
      const pitch=Math.atan2(delta.y,Math.hypot(delta.x,delta.z)/Math.hypot(1,side))
      cam.rotation.x+=(pitch+Math.atan((y-.5)*2*Math.tan(cam.fov*Math.PI/360))-cam.rotation.x)*weight
      cam.updateMatrixWorld()
   }
   trees(v);stems(v);air(v,herd)
   const center=new T.Vector3(v.x+9*Math.sin(v.pan),v.floor,-v.s-9*Math.cos(v.pan))
   light.position.copy(center).addScaledVector(v.star,110)
   light.position.y+=5;light.lookAt(center);light.updateMatrixWorld()
   // Keep the shadow texel grid stationary while the POV accelerates.
   shadowOrigin.set(0,0,0).applyMatrix4(light.matrixWorldInverse)
   const sx=(light.right-light.left)/size,sy=(light.top-light.bottom)/size
   light.translateX(shadowOrigin.x-sx*Math.round(shadowOrigin.x/sx))
   light.translateY(shadowOrigin.y-sy*Math.round(shadowOrigin.y/sy))
   light.updateMatrixWorld()
   params.uShadow.value.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse)
   params.uMap.value=null
   renderer.setRenderTarget(shadow)
   renderer.render(scene,light)
   params.uMap.value=shadow.depthTexture
   film.draw(scene,cam,v)
   $('input').value=t
   $('time').textContent='0:'+String(Math.floor(t)).padStart(2,'0')+' / 0:57'
 }
 const hide=()=>document.body.classList.remove('show')
 let timer
 function show(){
   if(manual)return
   document.body.classList.add('show')
   clearTimeout(timer)
   if(playing)timer=setTimeout(hide,2050)
 }
 function sync(){
   $('#play').textContent=playing?'Pause':'Play'
   $('#audio').textContent=sound?'Sound on':'Sound off'
   if(playing&&sound){
    music.currentTime=t;music.play().catch(()=>{sound=false;$('#audio').textContent='Sound off'})
   }else music.pause()
   prev=performance.now()
   show()
 }
 function seek(value){draw(value);music.currentTime=t;prev=performance.now();show()}
 function pause(){playing=!playing;sync()}
 function toggle(){sound=!sound;sync()}
 function full(){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.()}
 $('#play').onclick=pause;$('#audio').onclick=toggle;$('#full').onclick=full
 $('input').oninput=e=>seek(+e.target.value)
 canvas.onclick=toggle
 addEventListener('pointermove',show)
 addEventListener('pointerdown',show)
 $('footer').addEventListener('pointerup',e=>setTimeout(()=>e.target.blur(),80))
 addEventListener('keydown',e=>{
  if(e.code==='Space'){e.preventDefault();pause()}
  if(e.code==='KeyM')toggle()
  if(e.code==='KeyF')full()
  if(e.code==='KeyR'||e.code==='Home')seek(0)
  if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();seek(t+(e.code==='ArrowLeft'?-1:1)*(e.shiftKey?1/60:5))}
 })
 addEventListener('resize',()=>{resize();draw(t)})
 document.addEventListener('visibilitychange',()=>{prev=performance.now()})
 let slow=0,fast=0
 function loop(now){
   const dt=(now-prev)*.001;prev=now
   if(playing){
     draw(sound&&!music.paused?music.currentTime:t+Math.max(0,Math.min(dt,.15)))
     if(!manual&&dt>0&&dt<.2){
       slow=dt>.029?slow+1:Math.max(0,slow-1)
       fast=dt<.019?fast+1:0
       if(slow>25&&resolution>.65){resolution*=.85;resize();slow=0}
       if(fast>180&&resolution<.99){resolution=Math.min(1,resolution/.85);resize();fast=0}
     }
   }
   requestAnimationFrame(loop)
 }
 resize();draw(t)
 $('#load').textContent=''
 window.arctic={draw,seek,get time(){return t},get playing(){return playing},get sound(){return sound},renderer}
 prev=performance.now()
 if(!manual)requestAnimationFrame(loop)
}
start().catch(error=>{console.error(error.stack);$('#load').textContent='Could not load Arctic Run. Please enable WebGL 2 and reload.'})
