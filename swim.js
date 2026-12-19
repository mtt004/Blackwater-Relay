import {pierPost} from './structures.js'
import {swimFloor} from './diveSites.js'
import {waveHeight,current,seabed,dryDeck,floodContact,waterDrag} from './ocean.js'
import {nearHull,dockAt,localPoint,worldPoint} from './marine.js'
import {moveHull,velocity,localize} from './impacts.js'
import {crossing} from './east.js'
const {min,max,hypot,sin,cos,atan2,abs,exp,PI}=Math
const clamp=(n,l=0,h=1)=>min(h,max(l,n))
const tau=2*PI
export function waterOpen(g,x,z,boat,moving=false){
  const w=g.world,h=g.sim.harbour
  if(pierPost(w,x,z,.28,g.p?.swim?.head??0,true))return false
  if(w.marineObstacle?.(x,z,.35,false)&&!dockAt(x,z,.35))return false
  if(w.shore(x,z)>.46)return false
  if(moving&&h.contacts)return true
  for(const q of h.vessels)if(nearHull(q,x,z,.62))return false
  for(const q of g.boats)if(q!==boat&&hypot(x-q.x,z-q.z)<1.84)return false
  for(const q of w.moorings||[]){
    const dx=x-q.x,dz=z-q.z
    if(abs(dx*cos(q.yaw)-dz*sin(q.yaw))<2.3&&abs(dx*sin(q.yaw)+dz*cos(q.yaw))<5.4)return false
  }
  return true
}
export function waterEntry(g,x,z,splash=false,entry){
  const p=g.p
  if(p.vehicle)g.release()
  g.jump=g.vy=0
  const surface=waveHeight(x,z,g.sim.time,g.wetness,g.sim.water)
  const dive={breath:1,effort:1,head:surface+(splash?.28:.125),surface,
    vertical:entry?entry.vy*.51:splash?-2.24:0,
    entrySpeed:entry?-entry.vy:0,pushX:entry?g.vx*.81:0,pushZ:entry?g.vz*.81:0,stroke:0,depth:0,submerged:false,flow:{},pitch:0}
  Object.assign(p,{x,z,air:null,vehicle:null,deck:null,cabin:false,upper:false,mode:'swim',speed:0,
    slip:0,spin:0,impact:null,swim:dive,y:dive.head-1.537})
  g.toast('Swim   ·   Shift sprint   ·   X dive   ·   Space surface   ·   E board',4.3)
}
export function goOverboard(g){
  const {p}=g
  if(p.deck){
    const q=p.deck
    if(p.upper||p.cabin||p.mode==='ship'||abs(q.speed)>3)return false
    const {u,v}=localPoint(q,p)
    if(abs(u)<q.width*.5-2.64)return false
    const {x,z}=worldPoint(q,Math.sign(u)*(q.width*.5+2.21),v)
    if(waterOpen(g,x,z)&&g.world.shore(x,z)<-3.8){waterEntry(g,x,z,true);return true}
    return false
  }
  const boat=p.mode==='boat'
  for(const r of [2.34,3.18,4.16,5.12])for(const k of [1,-1]){
    const x=p.x+k*r*cos(p.yaw),z=p.z-k*r*sin(p.yaw)
    if(!waterOpen(g,x,z,boat?p.vehicle:null)||g.world.shore(x,z)>-.78)continue
    waterEntry(g,x,z,true)
    return true
  }
  return false
}
function climb(g,x,z){
  const p=g.p
  Object.assign(p,{x,z,swim:null,speed:0,mode:'foot',yaw:g.camYaw})
  g.jump=g.vy=0
  g.vx=g.vz=0
  p.y=g.ground(p)
  g.message=''
}
export function swimmingAction(g){
  const {p,world:w}=g
  if(!p.swim||p.swim.depth>.74)return
  for(const a of g.boats)if(!a.occupied&&hypot(p.x-a.x,p.z-a.z)<4.93){
    return {title:'Board motorboat',run:()=>{p.swim=null;g.enter(a)}}
  }
  for(const a of w.docks)if(abs(p.x-a.x)<5.66&&p.z<a.z+29.5&&p.z>a.z-3){
    return {title:'Climb onto pier',run:()=>climb(g,a.x+clamp(p.x-a.x,-2.1,2.1),min(p.z,a.z+26))}
  }
  const gangway=dockAt(p.x,p.z,2.3)
  if(gangway)return {title:'Climb onto landing',run:()=>climb(g,gangway.edge+(gangway.edge<gangway.shore?1:-1),gangway.z)}
  // Swim up to a low bank or quay. Look for a clear standing position above it.
  if(w.shore(p.x,p.z)>-3.36){
    for(let i=0;i<16;i++){
      const x=p.x+sin(i*tau/16)*4.1,z=p.z+cos(i*tau/16)*4.1
      if(w.shore(x,z)<.72||w.height(x,z)>3.6||w.blocked(x,z,.4)||w.obstacle?.(x,z,.41))continue
      return {title:'Climb ashore',run:()=>climb(g,x,z)}
    }
  }
}
export function walkWater(g){
  const {p,world:w}=g
  if(p.deck||p.inside||dryDeck(w,p.x,p.z)||dockAt(p.x,p.z)){p.wading=0;return}
  const d=w.shore(p.x,p.z)
  if(d>2||d>=0&&w.height(p.x,p.z)>.43){p.wading=0;return}
  const depth=waveHeight(p.x,p.z,g.sim.time,g.wetness,g.sim.water)-seabed(p.x,p.z,d)
  if(depth>.88&&g.jump<.12){
    waterEntry(g,p.x,p.z,p.speed>3.4)
  }else p.wading=clamp(depth)
}

export function swimStep(g,dt,forward,right){
  const {p,world:w,keys:k}=g,a=p.swim,t=g.sim.time
  if(k.has('ArrowLeft')||k.has('ArrowRight'))g.camYaw+=(k.has('ArrowLeft')?1:-1)*dt*2.15
  const yaw=g.camYaw-atan2(right,forward)
  const active=!!(forward||right)
  const sprint=active&&(k.has('ShiftLeft')||k.has('ShiftRight'))&&a.effort>.02
  const fins=g.life?.record.gear?.includes('fins')
  a.effort=clamp(a.effort+dt*(sprint?-.051:.075))
  const goal=active?(sprint?2.42:1.345)*(fins?1.32:1):0
  const speed=p.speed+=(goal-p.speed)*(1-exp(-dt*2.93))
  if(active)p.yaw+=clamp(atan2(sin(yaw-p.yaw),cos(yaw-p.yaw)),-dt*5.65,dt*5.65)
  a.stroke=(a.stroke+dt*(1.75+speed*1.864))%tau
  a.fins=!!fins
  a.scuba=g.life?.record.gear?.includes('air')
  const drift=current(p.x,p.z,t,g.wetness,a.flow,g.sim.water,a.depth)
  const reach=speed*(1+.125*sin(2*a.stroke))
  const bob=exp(-a.depth)*(.113+.146*g.wetness)
  g.vx=reach*sin(p.yaw)+drift.x+cos(p.x*.19+t*1.8)*bob
  g.vz=reach*cos(p.yaw)+drift.z-sin(p.z*.15+t*1.36)*bob
  const resistance=exp(-dt*(2.7+.38*hypot(a.pushX||0,a.pushZ||0)))
  a.pushX=(a.pushX||0)*resistance
  a.pushZ=(a.pushZ||0)*resistance
  a.vx=g.vx+=a.pushX
  a.vz=g.vz+=a.pushZ
  const open=(x,z)=>{
    if(w.shore(x,z)>-2.5&&!crossing(x,z)&&!w.pier?.(x,z)&&!w.blocked(x,z,.32)&&!w.obstacle?.(x,z,.34)){
      if(w.height(x,z)>.27)return false
    }
    if(!waterOpen(g,x,z,null,true))return false
    if(a.submerged&&swimFloor(x,z)>a.head-.247)return false
    return hypot(x-w.seaCenter.x,z-w.seaCenter.z)<w.seaLimit+42
  }
  const x=p.x+g.vx*dt,z=p.z+g.vz*dt
  if(open(x,p.z))p.x=x
  if(open(p.x,z))p.z=z
  const surface=a.surface=waveHeight(p.x,p.z,t,g.wetness,g.sim.water)
  const ground=swimFloor(p.x,p.z)
  if(ground>-.507&&!crossing(p.x,p.z)&&!w.pier(p.x,p.z)&&!dockAt(p.x,p.z)){
    climb(g,p.x,p.z)
    p.wading=.52
    return
  }
  const diving=k.has('KeyX')&&!a.recover
  const rise=k.has('Space')||a.recover
  if(diving&&surface-ground<1.36)g.toast('Swim into deeper water to dive',.8)
  const limit=a.scuba?78:38
  a.breath=clamp(a.breath+dt*(a.submerged?-(sprint?1.45:1)/limit:.138))
  if(a.breath<.12){a.recover=true;g.toast('Returning to the surface for air',1.2)}
  if(a.breath>.59)a.recover=false
  const buoyancy=surface+.105+.032*sin(2*a.stroke)-a.head
  if(diving||rise||buoyancy>.61){
    const target=rise?3.23:diving?-2.17:.52
    a.vertical+=(target-a.vertical)*(1-exp(-4.8*dt))
  }else a.vertical+=dt*(buoyancy*32-a.vertical*7.24)
  const floor=min(surface+.03,max(-19,ground+.682))
  a.head=clamp(a.head+a.vertical*dt,floor,surface+.236)
  if(a.head<=floor||a.head>=surface+.23)a.vertical=0
  a.depth=max(0,surface-a.head)
  a.submerged=a.depth>(a.submerged?.205:.385)
  const pitch=a.submerged?PI*.5-atan2(a.vertical,max(1.51,speed)):.23+.974*clamp(speed*.72)
  a.pitch+=(pitch-a.pitch)*(1-exp(-dt*6.7))
  p.y=a.head-1.57
}

export function waterRecovery(g,dt){
  const {p,sim}=g
  if(p.mode==='car'&&p.vehicle.hydro){
    const h=p.vehicle.hydro
    if(h.stalled&&(h.flood>.41||h.y< -1.24))goOverboard(g)
  }
  for(const a of g.adrift){
    if(a.taken){g.adrift.delete(a);continue}
    const h=floodContact(g.world,a,dt,sim.time,g.wetness,sim.water)
    if(!h){a.speed=a.spin=a.slip=0;g.adrift.delete(a);continue}
    waterDrag(a,h,dt)
    if(h.support>.05){
      const damp=exp(-dt*4*h.support)
      a.speed*=damp;a.slip*=damp
    }
    if(abs(a.speed)+abs(a.slip)>.025){
      const v=velocity(a)
      moveHull(g.world,a,v,dt,null,sim.harbour)
      localize(a,v)
    }
    if(h.support>.22&&abs(a.speed)+abs(a.slip)<.025&&h.flood>.95){
      a.speed=a.spin=a.slip=0
      g.adrift.delete(a)
    }
  }
}
