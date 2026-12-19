// Surface identification influences rolling and sliding resistance only.
// The same contact calculation applies on either side of an airport fence.
import {airportAt,airports,runwayAt} from './airfields.js'
import {overpass} from './structures.js'
import {profile} from './vehicleSpecs.js'
import {seabed} from './ocean.js'
import {Vector3} from 'three'
const {max,min,abs,cos,sin,hypot}=Math
const landmarkHeights={mill:19,dome:15,fort:21,abbey:27,wheel:41,grandstand:13,market:10}
const materials={
  // lateral friction, rolling resistance, wet grip loss, soft ground sink
  runway:[.84,.017,.32,0],asphalt:[.78,.02,.34,0],concrete:[.79,.023,.31,0],
  gravel:[.49,.049,.32,.024],grass:[.48,.063,.42,.036],soil:[.375,.101,.49,.059],
  sand:[.39,.146,.36,.095],rock:[.59,.068,.35,.021],water:[.16,.133,.43,.108]
}
export function materialAt(w,x,z,rain=0){
  const a=airportAt(x,z)
  let name=w.surfaceAt?.(x,z)
  if(!name&&a){
    const {u,v}=a.local(x,z)
    if(runwayAt(x,z))name='runway'
    else if(abs(u)<a.length*.5-73&&abs(v-a.taxi)<11||
      abs(abs(u)-a.length*.5+85)<11&&v>=0&&v<a.taxi)name='asphalt'
    else if(abs(u-a.hall.u)<a.half+101&&v>a.taxi&&v<a.hall.v)name='concrete'
  }
  if(!name){
    const shore=w.shore(x,z)
    const n=w.nearest?.(x,z)
    if(n?.road&&n.dist<n.road.width*.5)name=n.road.unsealed?'gravel':'asphalt'
    else if(overpass(w,x,z,w.currentBridge)!==undefined)name='concrete'
    else if(shore<=0)name='water'
    else if(shore<11)name='sand'
    else name=w.soilAt?.(x,z)?'soil':'grass'
  }
  const [grip,rolling,loss,sink]=materials[name]||materials.grass
  return {name,grip:grip*(1-rain*loss),rolling:rolling*(1+.21*rain)+sink*rain,
    sink:sink*(.43+rain),wear:1+sink*(1+2*rain)}
}
const empty=new Set()
function box(x,z,c,s,width,depth,base,h,object){
  return {x,z,c,s,hw:width*.5,hd:depth*.5,y:base+h*.5,hh:h*.5,object}
}
const airportBoxes=[]
for(const a of airports){
  const add=(q,w,d,h,lo=0)=>{
    const p=a.world(q.u,q.v,lo)
    airportBoxes.push(box(p.x,p.z,a.c,-a.s,w,d,p.y,h))
  }
  const h=a.id==='PLU'?41:31
  add(a.tower,9.42,9.42,h)
  add(a.tower,14.25,14.25,9.72,h)
  add(a.tower,1.6,1.6,12,h+9.72)
  add(a.shed,62.2,38.1,13.57)
  add(a.hall,a.half*2,2*a.hall.half,a.id==='PLU'?12.3:9.82)
  add(a.hall,a.half*2+6,a.hall.half*2+8,1.16,a.id==='PLU'?12.12:9.67)
}
export function nearbySolids(w,p,traffic){
  const b=p.frame,x=b.pos.x,z=b.pos.z,out=p.contacts??=[]
  out.length=0
  if(b.pos.y>390)return out
  const r=14
  const local=p.samples??=new Set()
  local.clear()
  w.airSolids?.(x,z,r,local);w.airProps?.(x,z,r,local)
  for(const o of local){
    const base=o.base??w.height(o.x,o.z)
    const h=o.top!=null?o.top-base:o.height??(o===w.campanile?46:landmarkHeights[o.type]||4.37)
    if(base+h<b.pos.y-11||base>b.pos.y+11)continue
    out.push(box(o.x,o.z,o.c??1,o.s??0,o.width??2*o.r,o.depth??2*o.r,base,h))
  }
  for(const o of airportBoxes)if(abs(o.x-x)<o.hw+o.hd+r&&abs(o.z-z)<o.hw+o.hd+r)out.push(o)
  // Keep away from same-level collision checks on a harmless overflight.
  if(!traffic||b.pos.y>165)return out
  for(const c of traffic.cars||empty){
    if(c.taken||abs(x-c.x)>15||abs(z-c.z)>15)continue
    const spec=profile(c)
    out.push(box(c.x,c.z,cos(c.yaw),sin(c.yaw),2*spec.width,2*spec.length,
      c.air?.y??c.hydro?.y??w.height(c.x,c.z),spec.height,c))
  }
  for(const a of traffic.harbour?.vessels||empty){
    if(abs(x-a.x)>r+a.depth*.55||abs(z-a.z)>r+a.depth*.55)continue
    out.push(box(a.x,a.z,a.c,a.s,a.width*.92,a.depth*.95,-2,a.cargo?9.3:a.cutter?5.71:9,a))
    const d=-a.depth*.246
    out.push(box(a.x+d*a.s,a.z+d*a.c,a.c,a.s,a.width*.7,a.depth*.194,0,a.cargo?19.3:11.8,a))
  }
  return out
}
// Signed closest point on an oriented solid. Return the outward normal, so
// clipping a warehouse roof has a different effect to hitting its facade.
export function obstacle(pos,r,o,n){
  const dx=pos.x-o.x,dz=pos.z-o.z,y=pos.y-o.y
  if(abs(y)>o.hh+r)return 0
  const x=dx*o.c-dz*o.s,z=dx*o.s+dz*o.c
  if(abs(x)>o.hw+r||abs(z)>o.hd+r)return 0
  const a=x-max(-o.hw,min(o.hw,x)),b=y-max(-o.hh,min(o.hh,y)),c=z-max(-o.hd,min(o.hd,z))
  const d=hypot(a,b,c)
  if(d>r)return 0
  if(d>.00001)n.set(a*o.c+c*o.s,b,c*o.c-a*o.s).divideScalar(d)
  else{
    const X=o.hw-abs(x),Y=o.hh-abs(y),Z=o.hd-abs(z)
    if(Y<X&&Y<Z)n.set(0,y>0?1:-1,0)
    else if(X<Z)n.set(o.c,0,-o.s).multiplyScalar(x>0?1:-1)
    else n.set(o.s,0,o.c).multiplyScalar(z>0?1:-1)
  }
  return r-d
}
export function floorY(w,x,z,y,state){
  const deck=overpass(w,x,z,state)
  if(deck!==undefined&&deck<y+2)return deck
  if(w.shore(x,z)<0)return w.seabed?.(x,z)??min(-.04,seabed(x,z))
  return w.height(x,z)
}
export function floorNormal(w,x,z,y,state,n){
  const dx=floorY(w,x-.39,z,y,state)-floorY(w,x+.39,z,y,state)
  const dz=floorY(w,x,z-.39,y,state)-floorY(w,x,z+.39,y,state)
  return n.set(dx,.78,dz).normalize()
}
const radial=new Vector3()
// Radius of an ellipsoid along the support normal, in the body's frame.
export function extent(c,n,q){
  radial.copy(n)
  const x=radial.x,y=radial.y,z=radial.z
  const tx=2*(q.z*y-q.y*z),ty=2*(q.x*z-q.z*x),tz=2*(q.y*x-q.x*y)
  return hypot(c.a*(x+q.w*tx+q.z*ty-q.y*tz),
    c.b*(y+q.w*ty+q.x*tz-q.z*tx),c.c*(z+q.w*tz+q.y*tx-q.x*ty))
}
