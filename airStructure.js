// Six-degree-of-freedom assemblies. Units are m, s, kg, N and J.
// All component stations are in the same datum as planeModel.js. A fracture
// changes the centre of mass but does not move a single mesh vertex.
import {Vector3,Quaternion,Euler,Matrix3,Matrix4} from 'three'
const {sin,cos,PI,max,min,abs}=Math
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const cell=(x,y,z,a,b,c)=>({x,y,z,a,b,c,volume:4*PI*a*b*c/3})
const parts=[]
// A joint carries normal work up to its crush energy. Strengths are tuning
// values for the fictional airframe, not data from a certified aircraft.
function part(id,name,parent,kg,center,size,energy,cells,seal=1){
  parts.push({id,name,parent,kg,center:V(...center),size,energy,cells,seal})
}
part('hull','Pressure cabin',null,0,[0,0,0],[2.31,2.43,13.75],246000,[
  cell(0,.68,-7.54,.374,.44,.943),cell(0,.31,-6.15,.773,.834,.975),
  cell(0,.07,-4.59,1.027,1.133,1.137),
  ...[-2.88,-1.22,.44,2.1,3.76].map(z=>cell(0,0,z,1.138,1.207,1.152)),
  cell(0,-.095,5.147,1,1.047,.91)])
part('nose','Nose fairing','hull',84,[0,-.205,6.707],[1.6,1.46,1.936],21600,[
  cell(0,-.217,6.18,.817,.792,.819),cell(0,-.24,7.187,.557,.558,.619)])
part('fin','Vertical stabiliser','hull',102,[0,2.23,-7.377],[.22,3.56,2.72],29500,[
  cell(0,1.61,-6.847,.158,.806,1.4),cell(0,2.87,-7.647,.134,.823,.994),
  cell(0,3.892,-7.9,.105,.37,.791)])
part('noseGear','Nose gear','hull',62,[0,-1.409,4.931],[.56,1.18,.563],16800,[
  cell(0,-1.667,4.931,.242,.263,.263)],.45)
for(const s of [-1,1]){
  const l=s===1?'Port':'Starboard',x=3.427*s
  part('wing'+s,l+' wing','hull',354,[4.716*s,1.162,.425],[8.94,.43,2.295],117000,
    Array.from({length:9},(_,i)=>{
      const t=i/8
      return cell((1.145+i*1.008)*s,1.054+t*.36,.546-.105*t,.77,.182-t*.082,1.295-.633*t)
    }))
  part('engine'+s,l+' engine','wing'+s,309,[x,.61,.95],[1.15,1.35,4.44],54300,[
    cell(x,.715,-.794,.456,.479,1.199),cell(x,.597,.964,.585,.664,1.213),
    cell(x,.579,2.219,.537,.59,.72)],.19)
  part('prop'+s,l+' propeller','engine'+s,47,[x,.583,3.052],[2.55,2.55,.19],6900,[
    cell(x,.583,3.083,.243,.241,.316),
    ...Array.from({length:10},(_,i)=>cell(x+1.18*sin(i*PI/5),.583+1.18*cos(i*PI/5),3.046,.114,.114,.052))],.18)
  part('gear'+s,l+' main gear','engine'+s,98,[x,-1.269,-.82],[.55,2.04,.746],40700,[
    cell(x,-1.563,-.82,.275,.367,.367),cell(x,-.776,-.82,.138,.703,.133)],.49)
  part('tail'+s,l+' tailplane','hull',66,[1.749*s,1.135,-7.229],[3.488,.221,1.474],22600,[
    cell(.96*s,1.092,-7.062,1.072,.12,.9),cell(2.493*s,1.201,-7.434,.94,.098,.596),
    cell(3.335*s,1.27,-7.578,.31,.079,.417)])
}
export const structuralParts=parts
const temp=V(),arm=V(),cross=V(),axis=V(),ang=V(),offset=V()
const turn=new Quaternion(),rotation=new Matrix4(),R=new Matrix3(),RT=new Matrix3()
const euler=new Euler(0,0,0,'YXZ')
const byId=new Map(parts.map(p=>[p.id,p]))
export const isGear=id=>id==='noseGear'||id.startsWith('gear')
export const isProp=id=>id.startsWith('prop')
function elements(mass){
  const list=parts.map(spec=>({...spec,center:spec.center.clone(),damage:0,flood:0,water:0,
    strain:0,stroke:0,load:0,slip:0,rotation:0}))
  const hull=list[0]
  hull.kg=mass
  hull.center.set(0,0,0)
  for(const e of list)if(e!==hull){
    hull.kg-=e.kg
    hull.center.addScaledVector(e.center,-e.kg)
  }
  hull.center.divideScalar(hull.kg)
  return list
}
export class Assembly{
  constructor(elements,origin,orientation,velocity,angular){
    this.parts=elements
    this.pos=V();this.origin=origin.clone();this.q=orientation.clone()
    this.v=velocity.clone();this.omega=angular.clone()
    this.com=V();this.inertia=new Matrix3();this.inverse=new Matrix3()
    this.invWorld=new Matrix3();this.tensor=new Matrix3()
    this.age=0;this.quiet=0;this.rest=false;this.wet=0
    this.rebuild()
  }
  rebuild(){
    const c=this.com.set(0,0,0)
    let m=0
    for(const e of this.parts){m+=e.kg;c.addScaledVector(e.center,e.kg);e.body=this}
    c.divideScalar(m)
    this.mass=m;this.im=1/m
    let xx=0,xy=0,xz=0,yy=0,yz=0,zz=0
    for(const e of this.parts){
      const {x,y,z}=offset.subVectors(e.center,c),[w,h,d]=e.size,k=e.kg
      xx+=k*((h*h+d*d)/12+y*y+z*z)
      yy+=k*((w*w+d*d)/12+x*x+z*z)
      zz+=k*((w*w+h*h)/12+x*x+y*y)
      xy-=k*x*y;xz-=k*x*z;yz-=k*y*z
    }
    this.inertia.set(xx,xy,xz,xy,yy,yz,xz,yz,zz)
    this.inverse.copy(this.inertia).invert()
    this.axes()
    this.pos.copy(c).applyQuaternion(this.q).add(this.origin)
  }
  axes(){
    R.setFromMatrix4(rotation.makeRotationFromQuaternion(this.q));RT.copy(R).transpose()
    this.invWorld.multiplyMatrices(R,this.inverse).multiply(RT)
    this.tensor.multiplyMatrices(R,this.inertia).multiply(RT)
  }
  world(x,y,z,out){return out.set(x,y,z).applyQuaternion(this.q).add(this.origin)}
  velocity(point,out){
    return out.crossVectors(this.omega,arm.subVectors(point,this.pos)).add(this.v)
  }
  inverseMass(point,n){
    cross.crossVectors(arm.subVectors(point,this.pos),n)
    return this.im+temp.copy(cross).applyMatrix3(this.invWorld).dot(cross)
  }
  impulse(point,direction,j){
    this.v.addScaledVector(direction,this.im*j)
    cross.crossVectors(arm.subVectors(point,this.pos),direction).applyMatrix3(this.invWorld)
    this.omega.addScaledVector(cross,j)
  }
  integrate(dt){
    this.pos.addScaledVector(this.v,dt)
    const speed=this.omega.length()
    if(speed>1e-10){
      // Carry angular momentum in world space. Rotating an asymmetric
      // assembly changes its inertia about the instantaneous spin axis.
      ang.copy(this.omega).applyMatrix3(this.tensor)
      turn.setFromAxisAngle(axis.copy(this.omega).divideScalar(speed),speed*dt)
      this.q.premultiply(turn).normalize()
      this.axes()
      this.omega.copy(ang).applyMatrix3(this.invWorld)
    }
    this.origin.copy(this.pos).sub(offset.copy(this.com).applyQuaternion(this.q))
    this.age+=dt
  }
}
export function mount(p,mass){
  const list=elements(mass)
  const q=new Quaternion().setFromEuler(euler.set(-p.pitch,p.yaw,-p.bank,'YXZ'))
  const spin=V(-p.pitchRate,0,0).applyAxisAngle(axis.set(0,1,0),p.yaw)
  spin.y+=p.yawRate
  spin.addScaledVector(axis.set(0,0,1).applyQuaternion(q),-p.rollRate)
  const b=new Assembly(list,V(p.x,p.y,p.z),q,V(p.vx,p.vy,p.vz),spin)
  p.parts=Object.fromEntries(list.map(e=>[e.id,e]))
  p.frame=b;p.pieces=[b];p.lost=0;p.damage=0
  return b
}
export function writePose(p){
  const b=p.frame
  euler.setFromQuaternion(b.q,'YXZ')
  p.pitch=-euler.x;p.yaw=euler.y;p.bank=-euler.z
  p.x=b.origin.x;p.y=b.origin.y;p.z=b.origin.z
  p.vx=b.v.x;p.vy=b.v.y;p.vz=b.v.z
  const c=cos(p.yaw),s=sin(p.yaw)
  p.pitchRate=-c*b.omega.x+s*b.omega.z
  p.rollRate=-(s*b.omega.x+c*b.omega.z)/max(.12,cos(p.pitch))
  p.yawRate=b.omega.y+sin(p.pitch)*p.rollRate
}
function linked(part,id){
  let e=part
  while(e&&e.id!==id)e=byId.get(e.parent)
  return !!e
}
export function detach(p,e){
  const old=e.body
  if(e.id==='hull'||e.separated||!old.parts.some(a=>a.id===e.parent))return false
  const out=old.parts.filter(a=>linked(a,e.id))
  const before=old.pos.clone(),v0=old.v.clone()
  const piece=new Assembly(out,old.origin,old.q,old.v,old.omega)
  old.parts=old.parts.filter(a=>a.body===old)
  old.rebuild()
  // Both new centres move at v + omega cross r at the instant of failure.
  // No extra separation kick. The contact impulse supplies that motion.
  for(const b of [piece,old]){
    b.v.copy(v0).add(temp.crossVectors(b.omega,arm.subVectors(b.pos,before)))
    b.rest=false;b.quiet=0
  }
  e.separated=true;e.damage=1
  p.pieces.push(piece)
  if(old===p.frame)p.lost+=out.length
  p.damage=max(p.damage,.47)
  if(!p.failed)p.failed=e.name+' failure'
  p.auto=false;p.phase='failed'
  return true
}
export function attached(p,id){
  const e=p.parts?.[id]
  return !e||e.body===p.frame
}
export function damage(p,e,work){
  if(!(work>0))return
  const delta=work/e.energy
  e.damage=min(1,e.damage+delta)
  if(e.body===p.frame){
    p.damage=max(p.damage,e.damage*.88)
    p.impact=max(p.impact||0,min(1,Math.sqrt(work/103000)))
  }
  if(e.damage<1)return
  if(e.id==='hull'){
    p.failed='Fuselage damage';p.phase='failed';p.auto=false
  }else detach(p,e)
}
