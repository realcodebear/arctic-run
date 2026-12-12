// One-time conversion of the local rigs into animation textures. The baked files
// are included, so running the scene does not require the two source projects.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptSimplifier as simplify} from 'three/addons/libs/meshopt_simplifier.module.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {rack} from './rack.mjs'
await simplify.ready
globalThis.ProgressEvent = class {}
const assets = {
  wolf:'../animal-generator/world/assets/wolf.glb',
  deer:'../wild-valley-godot/assets/models/landten/reindeer.glb'
}
for (const [name,filename] of Object.entries(assets)) {
  const file = readFileSync(filename)
  const end = 20 + file.readUInt32LE(12)
  const src = JSON.parse(file.subarray(20,end))
  const bytes = file.subarray(end+8)
  const img=src.bufferViews[src.images[0].bufferView]
  const jpeg=bytes.subarray(img.byteOffset,img.byteOffset+img.byteLength)
  writeFileSync('public/'+name+'.jpg',jpeg)
  src.buffers[0].uri='data:application/octet-stream;base64,'+bytes.toString('base64')
  delete src.textures
  delete src.images
  src.materials=[{},{}]
  const {scene, animations}=await new GLTFLoader().parseAsync(JSON.stringify(src),'')
  const m=scene.getObjectByName(name==='wolf'?'Wolf':'Reindeer')
  const mixer=new T.AnimationMixer(scene)
  const run=animations.find(a=>a.name==='Run')
  const action=mixer.clipAction(run).play()
  if(name==='deer')rack(m,scene.getObjectByName('head'))
  const g=m.geometry, n=g.attributes.position.count
  const {position,normal,uv,skinIndex,skinWeight}=g.attributes

  const isWolf=name==='wolf'
  const tailBones=m.skeleton.bones.map(b=>/^tail[0-9]+$/.test(b.name))
  const tailWeight=new Uint8Array(n)
  const tailBase=[]
  if(isWolf)for(let i=0;i<n;i++){
    let sum=0
    for(let j=0;j<4;j++)if(tailBones[skinIndex.getComponent(i,j)])sum+=skinWeight.getComponent(i,j)
    tailWeight[i]=Math.min(255,Math.round(sum*255))
  }
  const frames = name==='wolf'?24:18
  const stride=Math.ceil(n/2048)*2048
  const stream=new Int16Array(stride*4*frames)

  const p=new T.Vector3(),v=new T.Vector3(),mat=new T.Matrix4(),tmp=new T.Matrix4()
  const attrs=new Float32Array(n*5)
  const parts=[attrs,stream,g.index.array.slice()].map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength))
  const counts=[g.index.count]
  for(const target of [3000,580,136]){
    const [index]=simplify.simplify(Uint32Array.from(g.index.array),position.array,3,3*target,1,['Permissive','Prune'])
    counts.push(index.length)
    parts.push(Buffer.from(Uint16Array.from(index).buffer))
  }
  for(let frame=-1;frame<frames;frame++){
    action.weight=frame<0?0:1
    action.time=Math.max(0,frame)*run.duration/frames
    mixer.update(0)
    scene.updateMatrixWorld(true)
    m.skeleton.update()

    if(isWolf&&frame>=0){
      const v=scene.getObjectByName('tail1').getWorldPosition(new T.Vector3())
      tailBase.push(v.z,v.y)
    }
    const soles=[9,9,9,9]
    const leg=i=>(attrs[i*5]>0?2:0)+(attrs[i*5+2]>0?0:1)
    for(let i=0;i<n;i++){
      mat.elements.fill(0)
      for(let j=0;j<4;j++){
        const w=skinWeight.getComponent(i,j)
        if(w===0)continue
        tmp.fromArray(m.skeleton.boneMatrices,skinIndex.getComponent(i,j)*16)
        for(let q=0;q<16;q++)mat.elements[q]+=tmp.elements[q]*w
      }
      mat.multiply(m.bindMatrix).premultiply(m.bindMatrixInverse).premultiply(m.matrixWorld)
      p.fromBufferAttribute(position,i).applyMatrix4(mat)
      v.fromBufferAttribute(normal,i).transformDirection(mat)
      if(frame<0){
        attrs.set([...p.toArray(),uv.getX(i),uv.getY(i)],i*5)
      }else{
        if(attrs[5*i+1]<.056)soles[leg(i)]=Math.min(soles[leg(i)],p.y)
        const o=4*(stride*frame+i)
        stream[o]=Math.round(p.x*13000)
        stream[o+1]=Math.round(p.y*13000)
        stream[o+2]=Math.round(p.z*13000)
        const l=1/(Math.abs(v.x)+Math.abs(v.y)+Math.abs(v.z))
        let x=v.x*l,y=v.y*l
        if(v.z<0)[x,y]=[(1-Math.abs(y))*(x<0?-1:1),(1-Math.abs(x))*(y<0?-1:1)]
        stream[o+3]=Math.round(x*127+127)+256*Math.round(y*127+127)
      }
    }
    // Match each paw to its own stance interval. The correction fades out
    // toward the elbow so that the original skeleton still drives the body.
    if(frame>=0)for(let i=0;i<n;i++){
      const offset=4*(stride*frame+i)
      const limb=leg(i),front=limb%2===0,wolf=name==='wolf'
      const phase=frame/frames
      const stance=(wolf?(front?.676:.035):(front?.655:.274))+(limb>1?1:-1)*(wolf?.044:-.056)
      const distance=phase-stance-Math.round(phase-stance)
      const contact=wolf?.091:.11
      const lift=Math.max(0,(Math.abs(distance)-contact)/(.5-contact))
      const height=(wolf?.238:.168)*Math.sin(Math.PI*lift*.72)**1.32
      const weight=(1-T.MathUtils.smoothstep(attrs[i*5+1],.043,wolf?.49:.59))*(1-tailWeight[i]/255)
      const rise=wolf?.093+.064*Math.cos(Math.PI*2*(phase-.385)):.043+.035*Math.sin(phase*4*Math.PI)
      const dy=rise+weight*(height-soles[limb]-rise-.015)
      stream[offset+1]+=Math.round(dy*13000)
      const reach=-Math.sin(2*Math.PI*distance)*(wolf?.24:.129)
      stream[offset+2]+=Math.round(weight*reach*13000)
    }
  }
  const info={n,counts,frames,stride}
  if(isWolf){
    info.tailBase=tailBase
    parts.push(Buffer.from(tailWeight))
  }
  const json=Buffer.from(JSON.stringify(info))
  const pad=Buffer.alloc(4+Math.ceil(json.length/4)*4,32)
  pad.writeUInt32LE(pad.length)
  json.copy(pad,4)
  writeFileSync('public/'+name+'.bin',Buffer.concat([pad,...parts]))
  console.log(name,n,counts)
}
