import * as T from 'three'

// Replace the paddle-like upper rack with a swept beam, brow tine, and crown.
// Vertices are skinned to the existing head joint before baking the gait.
export function rack(m,head){
 const g=m.geometry, joint=m.skeleton.bones.indexOf(head)
 const attrs=Object.fromEntries(['position','normal','uv','skinIndex','skinWeight'].map(k=>[k,Array.from(g.attributes[k].array)]))
 const idx=[]
 for(let i=0;i<g.index.count;i+=3){
   const tri=Array.from(g.index.array.subarray(i,i+3))
   if(tri.some(n=>attrs.position[n*3+1]>1.254))continue
   idx.push(...tri)
 }
 for(const side of [-1,1]){
   function beam(keys){
     const pts=keys.map(([x,y,z])=>new T.Vector3(x*side,y,z))
     const curve=new T.CatmullRomCurve3(pts)
     const steps=pts.length*3,N=6
     const {normals,binormals}=curve.computeFrenetFrames(steps,false)
     for(let i=0;i<=steps;i++){
       const t=i/steps,center=curve.getPointAt(t)
       const radius=T.MathUtils.lerp(keys[0][3],keys.at(-1)[3],t**1.45)
       for(let j=0;j<N;j++){
         let a=j*2*Math.PI/N
         const dir=normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(binormals[i],Math.sin(a))
         const k=attrs.position.length/3,b=j===N-1?k+1-N:k+1
         attrs.position.push(...center.clone().addScaledVector(dir,radius).toArray())
         attrs.normal.push(...dir.toArray())
         attrs.uv.push(-1,-1)
         attrs.skinIndex.push(joint,0,0,0)
         attrs.skinWeight.push(1,0,0,0)
         if(i>0)idx.push(k-N,k,b,b,b-N,k-N)
       }
     }
   }
   beam([[.063,1.17,.51,.025],[.103,1.291,.42],[.193,1.41,.26],[.275,1.578,.19],[.291,1.724,.21],[.272,1.837,.284,.001]])
   beam([[.12,1.32,.38,.015],[.158,1.356,.48],[.191,1.438,.624,.0006]])
   beam([[.18,1.39,.29,.013],[.216,1.48,.36],[.211,1.549,.452,.001]])
   beam([[.266,1.555,.199,.013],[.304,1.619,.271],[.321,1.727,.365,.0008]])
   beam([[.284,1.69,.20,.011],[.349,1.748,.19],[.372,1.835,.245,.0007]])
   beam([[.29,1.715,.212,.009],[.242,1.79,.164],[.23,1.89,.202,.0007]])
 }
 g.setIndex(idx)
 for(const [k,data] of Object.entries(attrs))g.setAttribute(k,new T.Float32BufferAttribute(data,g.attributes[k].itemSize))
}
