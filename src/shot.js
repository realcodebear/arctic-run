import * as T from 'three'

export const {sin,cos,abs,min,max,exp,pow,sqrt,PI} = Math
export const mix=(a,b,t)=>a+(b-a)*t
export const sat=x=>max(0,min(1,x))
export function smooth(a,b,x){let q=sat((x-a)/(b-a));return q*q*(3-2*q)}
export function rng(s){return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296}}
// Cubic Hermite keys. A third column sets the derivative in world units/sec.
export function curve(t,keys){
  if(t<=keys[0][0])return keys[0][1]
  for(let i=1;i<keys.length;i++){
    const [end,b,v=0]=keys[i]
    if(t>end)continue
    const [start,a,u=0]=keys[i-1],dt=end-start,f=(t-start)/dt
    return mix(a,b,f*f*(3-2*f))+dt*f*(1-f)*(u*(1-f)-v*f)
  }
  return keys.at(-1)[1]
}
const travel=[[0,0,10.5],[2.45,25.72,10.5],[2.94,28.5,1.05],[4.61,30.2,1.05],[5.13,33.3,10.5],
 [14.35,130,10.5],[15.12,134.56,1.4],[17.8,138.2,1.4],[19.32,141.1,3],[20.63,151.88,12.4],
 [42.8,426.8,12.4],[43.65,434,7],[46.1,443],[51.25,443],[52.9,454,10.5],[57,497.05,10.5]]
export const distance=t=>curve(t,travel)
// Expand the run-up and chase while preserving the ridge, the look back and
// the howl on the soundtrack. A ramp integrates a smooth change of speed.
function ramp(d,a,b){
  if(d<=a)return 0
  if(d>=b)return d-(a+b)/2
  const k=(d-a)/(b-a)
  return (b-a)*k*k*k*(1-.5*k)
}
export const course=m=>m+.337*(m-ramp(m,19,27)+ramp(m,32,42)-ramp(m,117,130))+.385*ramp(m,152,161)
export const route=t=>distance(t)-(t>=43.6?497.05:0)
const hillStart=course(77),lip=course(130),ridge=course(116)
export const lane=s=>.85*sin(s*.083)+.46*sin(s*.176)
// Share the valley floor with the distant firs so the trees meet the snow.
export const banks=(x,s)=>smooth(90,470,abs(x))*(11+10*sin(.023*x+.037*s)+6*cos(s*.052+x*.054))+smooth(669,915,s)*30
export const snow=(x,s)=>{
 const hill=14+4.42*smooth(hillStart,lip+2,s)+2.58*smooth(lip-10,lip+3.4,s)
 const rough=.046*sin(.83*x+.67*s)+.035*sin(1.5*x-.2*s)+.028*sin(.34*x+.68*s)+.09*sin(s*.17+x*.13)
 const drifts=smooth(3,34,abs(x))*(.48*sin(.19*x+.16*s)+.63*sin(.092*x+.07*s)+.58*cos(.056*x-.034*s))
 return hill*(1-smooth(lip+3.47,lip+15.97,s))+rough+drifts
}
const gaze=[[0,.025],[1.65,-.036],[2.3,.01],[2.65,-.51,-3.2],[2.97,-1.066,-.04],[3.7,-1.098],[4.61,-1.112],[4.77,-1.012,2.6],[5.14,.04],[6.1,-.08],[7.65,.32],[8.9,.19],[9.95,.015],[11.6,-.34],[12.84,-.28],[14.35,.018],[16,.025],[18.93,.022],[20.64,.03],[21.9,.135],[22.96,.38],[24.8,-.28],[25.9,-.05],[27.24,.02],[28,.108],[30.8,-.125],[31.42,-.59,-2.7],[32.24,-1.42],[32.96,-1.39],[33.65,-.32,2.35],[34.22,.038],[35.42,.009],[36.28,.6,2.65],[36.91,1.39],[38.02,1.29],[39.06,-.04],[40.18,.033],[42.35,.13],[43.9,0],[46,.02],[46.53,.12],[47.21,-.382],[47.92,-.263],[49.13,-.27],[50.96,-.25],[51.6,-.087,.42],[51.93,.223,.77],[52.19,.342],[52.68,.059,-.338],[53.1,.007],[54,.04],[55.3,-.04],[57,.025]]
const pitch=[[0,-.038],[1.5,-.029],[2.41,-.067],[3,-.085],[3.93,.046],[4.25,-.011],[4.56,-.065],[5,-.086],[6.5,-.021],[9.98,.023],[12.4,.076],[14.1,.062],[14.47,-.051],[15,-.022],[16.8,-.066],[19.93,-.113],[20.34,-.084],[20.54,-.331],[20.68,-.194],[20.87,-.191],[21.18,-.117],[22.32,-.084],[24.1,-.012],[26.6,-.047],[28,-.027],[31.2,-.018],[32.7,.014],[34.06,-.064],[36.05,-.008],[37.65,.034],[39.1,-.039],[41.89,-.048],[43.05,-.167],[44.64,-.104],[46,-.063],[46.7,-.113],[47.14,.075],[47.99,.163],[49.33,.361],[49.95,.374],[50.57,.281],[51.1,.036],[51.64,-.063],[51.91,-.116],[52.29,-.069],[52.57,-.08],[54.88,-.023],[57,-.038]]
export const shutter=v=>.01035*(1-.79*v.leap)*(1-.99*v.storm)
export function shot(t,cam){
 const d=distance(t),mark=route(t),s=course(mark)
 const t1=min(t+.005,57),t0=max(0,t-.005)
 const speed=t>43.59&&t<43.61?0:(course(route(t1))-course(route(t0)))/(t1-t0)
 const pan=curve(t,gaze),turn=(curve(t+.01,gaze)-curve(t-.01,gaze))*50
 const light=smooth(5.1,9.4,t)*(1-smooth(48,50.6,t))
 const sun=smooth(12.84,14.55,t)*(1-smooth(42.1,43.4,t))
 const storm=smooth(42.15,43.06,t)*(1-smooth(44.6,47.38,t))
 const leap=smooth(128.9,132,mark)*(1-smooth(149.8,153.5,mark))
 const up=sat((mark-130)/23.3)
 const close=smooth(2.46,3.03,t)*(1-smooth(4.61,5.1,t))
 const run=(1-close)*(1-leap)*sat(speed/8)
 const pulse=s*1.36+.23*sin(.29*s)
 const strike=exp(-9*(1-cos(pulse-.23)))
 const lunge=smooth(20.47,21.32,t)*(1-smooth(42.58,43.18,t))
 const sideRun=.54+.46*cos(pan)
 const shake=run*(1-.5*close)*sideRun
 const bob=shake*(.081*sin(pulse-.9)-.031*strike+.017*sin(2*pulse+.04)+.018*cos(s*.57))+.012*sin(2.8*t)
 const eyeLevel=.94-.107*run+.046*sun+.975*smooth(20.33,20.66,t)*(1-smooth(21.37,24.25,t))+.21*smooth(44.5,48,t)*(1-smooth(51,51.8,t))
 const x=lane(s)+.056*shake*sin(pulse*.5)+.27*sin(.17*s)*sun+.086*lunge*sin(.51*s)
 const floor=snow(x,s)
 const lift=21*(1-up**2.42)+3.2*up*(1-up)
 const fall=leap*(1-smooth(20.25,20.58,t))
 const y=mix(floor,lift,fall)+eyeLevel+bob-.176*exp(-pow((t-20.605)/.068,2))
 const direction=pan+shake*(.014*sin(.57*s)+.008*sin(.85*s)+.005*sin(pulse+.42))+.011*sin(t*2.4)*(1-close)
 const tilt=curve(t,pitch)+shake*(.019*sin(pulse-.42)+.012*sin(.84*s)+.006*sin(pulse*2.41)+.006*strike)+.005*sin(3*t)
 const roll=-turn*.021+(.019*sin(.37*s)+.009*cos(.73*s)+.005*sin(pulse+.54))*shake+.003*cos(t*4)
 const fov=curve(t,[[0,51],[2.45,51],[2.97,45,-14],[3.38,37,-19],[3.71,28.1,-30],[4.13,17.22,-13],[4.52,14.48],[4.71,17,55],[4.94,40,84],[5.13,51],[8,50],[10.7,48],[13,46],[15.02,47],[19.29,47],[20.53,59],[20.79,52],[21.8,51],[26.63,49],[29,50],[32.1,48],[34.23,51],[37.6,48],[39.85,51],[43.05,54],[46.3,49],[49.9,48],[51.4,49],[52.54,54],[54,51]])
 cam.position.set(x,y,-s)
 cam.rotation.set(tilt,-direction,roll,'YXZ')
 cam.fov=Math.atan(Math.tan((fov+run*(3.65+.48*sin(pulse)+.78*lunge))*PI/360)*max(1,mix(1.54,1.13,close)/cam.aspect))*360/PI
 cam.updateProjectionMatrix()
 cam.updateMatrixWorld()
 const dusk=smooth(43,45,t)
 const az=mix(.419,-.26,dusk),alt=mix(.088,.312,dusk)+.018*smooth(11.91,13.,t)*(1.-smooth(13.5,14.88,t))+.074*smooth(5.6,7.1,t)*(1-smooth(8.72,10.4,t))+.04*smooth(0,5,5-t)
 const star=new T.Vector3(sin(az)*cos(alt),sin(alt),-cos(az)*cos(alt))
 const uv=star.clone().multiplyScalar(300).add(cam.position).project(cam)
 return {t,s,mark,d,speed,pulse,strike,lunge,run,x,y,floor,tilt,pan:direction,turn,roll,light,sun,storm,leap,close,star,uv,
 halo:smooth(46.3,47.34,t)*(1-smooth(51.07,51.95,t)),night:1-smooth(5,7,t)+smooth(52.2,54,t)}
}
