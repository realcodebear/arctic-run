import * as T from 'three'
import {material,mesh} from './world.js'
import {cos,sin,PI,course,lane,rng,snow} from './shot.js'

// Stems and twig tips near the trail give a close reference for the velocity.
export function brush(scene){
 const rand=rng(768)
 const points=[],data=[],idx=[]
 function fork(p,d,r,level){
    const q=p.clone().add(d)
    const b=new T.Vector3(0,0,1).cross(d).normalize()
    const c=b.clone().cross(d).normalize()
    const k=points.length/3
    for(let j=0;j<2;j++)for(let i=0;i<4;i++){
      const a=i*Math.PI/2
      const n=b.clone().multiplyScalar(cos(a)).addScaledVector(c,sin(a))
      const at=j?q:p
      const weight=j?(level?.66:.08):1
      const cap=Math.max(n.y,0)*(.56+.44*rand())
      points.push(at.x+r*n.x*weight,at.y+r*(n.y+cap*.8)*weight,at.z+r*n.z*weight)
      data.push(cap,rand(),n.x)
      if(j){
        const l=(i+1)%4
        idx.push(k+i,k+l,k+i+4,k+i+4,k+l,k+l+4)
      }
    }
    if(!level)return
    const length=d.length()
    const angle=rand()*PI*2
    for(let i=0;i<2;i++){
      const turns=i?.21:.66
      const s=i?1:-1
      const v=d.clone().normalize().addScaledVector(new T.Vector3(s*cos(angle),rand()*.3,s*sin(angle)),turns)
      v.normalize().multiplyScalar(length*(.58+rand()*.27))
      fork(q,v,r*(i?.7:.49),level-1)
    }
 }
 function bush(x,s,h,arms){
    const p=new T.Vector3(x,snow(x,s)-.087,-s)
    for(let j=0;j<arms;j++){
      const r=rand()*.71,a=rand()*PI*2
      const d=new T.Vector3(cos(a)*r,.82+rand()*.5,sin(a)*r)
      d.multiplyScalar((.25+.16*rand())*h)
      fork(p,d,.013*h,3)
    }
 }
 for(let i=0;i<239;i++){
   const s=rand()*222-69
   const x=lane(s)+(i%2?1:-1)*(1.78+rand()*6.4)
   if(s>course(19)&&s<course(39))continue
   bush(x,s,.42+rand()*.79,3+Math.floor(rand()*4))
 }
 bush(-4.51,41.19,1.54,8)
 bush(-5.63,43.64,1.67,9)
 bush(-8.85,44.72,2.97,9)
 bush(-5.32,38.45,1.27,4)
 bush(-5.23,40.66,1.56,4)
 // A forked limb with a top edge carrying a thin cap of snow.
 fork(new T.Vector3(-5.24,14.485,-40.31),new T.Vector3(-.064,.385,-.306),.0174,5)
 fork(new T.Vector3(-5.27,14.74,-40.601),new T.Vector3(-.094,.336,-.313),.015,4)
 fork(new T.Vector3(-5.48,15.314,-40.63),new T.Vector3(-.036,.079,-.485),.0136,3)
 for(let i=0;i<50;i++){
   const s=rand()*139-38
   if(s>23&&s<47)continue
   bush(lane(s)+(i%2?1:-1)*(1.77+rand()*3.17),s,.89+rand()*.96,6)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('bark',new T.Float32BufferAttribute(data,3))
 g.setIndex(idx)
 const obj=mesh(g,material(`
   attribute vec3 bark;
   varying vec3 color;
   void main(){
     float coat=bark.x*bark.x;
     vec3 ice=mix(vec3(.335,.45,.636),vec3(.97,.79,.65),uLight);
     vec3 dry=mix(vec3(.027,.058,.119),vec3(.2,.167,.166),uLight);
     color=mist(mix(dry,ice,coat)*(.78+.24*bark.y),position);
     gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
   }
 `,`varying vec3 color;
    void main(){gl_FragColor=vec4(color,1.);}
 `,{side:T.DoubleSide}),scene,3)
 return v=>{obj.visible=v.s<158}
}
