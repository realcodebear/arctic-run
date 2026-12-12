import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

const el=id=>document.getElementById(id)
const stage=el('stage')
const scene=new T.Scene()
const renderer=new T.WebGLRenderer({canvas:stage.querySelector('canvas'),antialias:true,alpha:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.15
const camera=new T.PerspectiveCamera(31,1,.02,100)
const controls=new OrbitControls(camera,renderer.domElement)
controls.enableDamping=true
controls.minDistance=.22
controls.maxDistance=11
controls.maxPolarAngle=Math.PI*.995
controls.zoomToCursor=true
controls.target.set(0,.47,-.06)
function frame(side=false){
 const distance=Math.max(2.66,4.8/camera.aspect)
 const dir=side?new T.Vector3(-1,.011,0):new T.Vector3(-.88,.185,.44)
 camera.position.copy(controls.target.set(0,.46,-.055)).addScaledVector(dir.normalize(),distance)
 controls.update()
}
function resize(){
 const w=stage.clientWidth,h=stage.clientHeight
 renderer.setSize(w,h,false)
 camera.aspect=w/h
 camera.updateProjectionMatrix()
}
new ResizeObserver(resize).observe(stage)
resize()
frame()
el('home').onclick=()=>frame()
el('side').onclick=()=>frame(true)
const generator=new T.PMREMGenerator(renderer)
const studio=new RoomEnvironment()
scene.environment=generator.fromScene(studio,.03).texture
scene.environmentIntensity=.48
studio.dispose()
generator.dispose()
const key=new T.DirectionalLight(0xfff4df,2.52)
key.position.set(-3.5,5,3)
key.castShadow=true
key.shadow.mapSize.set(2048,2048)
Object.assign(key.shadow.camera,{left:-1.8,right:1.8,bottom:-1.8,top:1.8,near:.1,far:15})
key.shadow.normalBias=.008
const rim=new T.DirectionalLight(0xc1ddff,2.87)
rim.position.set(3,3,-3)
scene.add(key,rim)
const ground=new T.Mesh(new T.PlaneGeometry(17,17),new T.ShadowMaterial({opacity:.38}))
ground.rotation.x=-Math.PI/2
ground.position.y=-.008
ground.receiveShadow=true
scene.add(ground)
const grid=new T.GridHelper(12,48,0x647382,0x647382)
grid.material.transparent=true
grid.material.opacity=.135
grid.position.y=-.012
scene.add(grid)
async function start(){
 const model=await new GLTFLoader().loadAsync(new URL('../models/wolf.glb',import.meta.url).href)
 model.scene.traverse(o=>{if(o.isMesh)o.castShadow=true})
 scene.add(model.scene)
 const mixer=new T.AnimationMixer(model.scene)
 const clips=model.animations
 const picker=el('clip'),scrub=el('scrub')
 for(const clip of clips)picker.add(new Option(clip.name,clip.name))
 picker.add(new Option('Rest pose','bind'))
 picker.value='Run'
 let action,playing=true
 function playback(value){
   playing=value
   el('play').textContent=value?'Pause':'Play'
 }
 function choose(){
   mixer.stopAllAction()
   const clip=clips.find(c=>c.name===picker.value)
   action=clip?mixer.clipAction(clip).reset().play():null
   for(const e of [scrub,el('speed'),el('play')])e.disabled=!action
   scrub.max=clip?.duration||1
   playback(!!action)
   mixer.update(0)
 }
 choose()
 picker.onchange=choose
 el('play').onclick=()=>playback(!playing)
 scrub.oninput=()=>{playback(false);action.time=Math.min(+scrub.value,+scrub.max-.00001);mixer.update(0)}
 document.addEventListener('keydown',e=>{
   if(!action||e.target.matches('select,input'))return
   if(e.code==='Space'){e.preventDefault();playback(!playing)}
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault()
      playback(false)
      const d=+scrub.max
      action.time=(action.time+(e.key==='ArrowLeft'?-1:1)/60+d)%d
      mixer.update(0)
   }
 })
 el('meta').textContent='Original rig · '+clips.length+' animations'
 el('hint').textContent='Drag to orbit   ·   Scroll to zoom   ·   Right-drag to pan'
 let prev=performance.now()
 renderer.setAnimationLoop(now=>{
   if(playing)mixer.update(Math.min(.08,(now-prev)/1000)*+el('speed').value)
   prev=now
   controls.update()
   scrub.value=action?.time||0
   el('time').textContent=action?action.time.toFixed(2)+' / '+Number(scrub.max).toFixed(2)+' s':'Rest pose'
   renderer.render(scene,camera)
 })
}
start().catch(error=>{console.error(error);el('hint').textContent='Could not load wolf.glb'})
