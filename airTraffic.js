import {mount} from './airStructure.js'
import {airports,runwayAt,airportAt} from './airfields.js'
import {airframe,makePlane,massOf,angleError,fly,coefficients,degrees} from './aerodynamics.js'
const {abs,atan,atan2,hypot,min,max,cos,sin,PI,sqrt,tan,sign}=Math
const clip=(x,a,b)=>max(a,min(b,x))
const tau=PI*2
const other=a=>a===airports[0]?airports[1]:airports[0]
export const flightNumber=a=>a===airports[0]?'AL 208':'AL 209'
export const destinationField=other
export const departureRunway=a=>a?.runway?.[0]??null
export const approachDir=a=>a===airports[0]?-1:1
const space=(a,b)=>hypot(a.x-b.x,a.z-b.z)
export const arrivalRunway=a=>a?.runway?.[approachDir(a)>0?0:1]??null
export const phaseNames={stand:'Boarding',taxi:'Taxi out',holding:'Hold short',takeoff:'Take-off',climb:'Climb',
  cruise:'Cruise',approach:'Approach',final:'Final',land:'Rollout',parking:'Taxi in',manual:'Manual',failed:'Damaged'}
function path(nodes,radius){
  // Tangent straight sections joined by circular fillets. No angular jumps at
  // taxiway intersections. The aircraft only follows these by steering.
  const points=[]
  const put=(x,z,k=0)=>{
    const prev=points.at(-1),p={x,z,k}
    const d=prev?space(prev,p):0
    if(prev&&d<.001)return
    p.s=prev?prev.s+d:0
    points.push(p)
  }
  put(nodes[0].x,nodes[0].z)
  for(let i=1;i<nodes.length-1;i++){
    const a=nodes[i-1],b=nodes[i],c=nodes[i+1]
    const h=atan2(b.x-a.x,b.z-a.z),angle=angleError(atan2(c.x-b.x,c.z-b.z),h)
    if(abs(angle)<.001)continue
    const d=min(radius*tan(abs(angle*.5)),space(a,b)*.48,space(b,c)*.48)
    const r=d/tan(angle*.5),x=b.x-d*sin(h),z=b.z-d*cos(h)
    const count=Math.ceil(abs(angle)*28)
    for(let j=0;j<=count;j++){
      const t=h+angle*j/count
      put(x+r*(cos(h)-cos(t)),z+r*(sin(t)-sin(h)),1/r)
    }
  }
  const last=nodes.at(-1)
  put(last.x,last.z)
  return {points,length:points.at(-1).s,index:0,s:0,k:0}
}
const mapped=(a,ns,r)=>path(ns.map(([u,v])=>a.world(u,v)),r)
export function outRoute(a,gate){
  const g=a.gates[gate-1],entry=-a.length*.5+85
  return mapped(a,[[g.u,g.v],[g.u,a.taxi],[entry,a.taxi],[entry,0],[entry+73,0]],19)
}
export function inRoute(a,gate){
  const g=a.gates[gate-1],dir=approachDir(a),exit=(a.length*.5-85)*dir
  const t=g.u+dir*28
  return mapped(a,[[-dir*(a.length*.5-180),0],[exit,0],[exit,a.taxi],[t,a.taxi],
    [t,g.v+16],[g.u,g.v+16],[g.u,g.v]],18)
}
export function flightRoute(a){
  const [w,e]=airports
  if(a===w)return path([w.world(-810,0),{x:1750,z:w.z},{x:3150,z:-4610},
    {x:e.x,z:-4610},e.world(-e.length*.5+178,0)],930)
  return path([e.world(-560,0),{x:e.x,z:850},{x:6900,z:850},{x:6900,z:w.z},
    w.world(w.length*.5-219,0)],1100)
}
function track(r,p,look){
  const a=r.points
  let i=r.index,t=0
  for(;;){
    const u=a[i],v=a[i+1]
    t=((p.x-u.x)*(v.x-u.x)+(p.z-u.z)*(v.z-u.z))/(v.s-u.s)**2
    if(t<1||i>=a.length-2)break
    i++
  }
  r.s=max(r.s,a[i].s+clip(t,0,1)*(a[i+1].s-a[i].s))
  r.index=i
  const ahead=min(r.length,r.s+look)
  while(i<a.length-2&&a[i+1].s<ahead)i++
  const u=a[i],v=a[i+1],q=(ahead-u.s)/(v.s-u.s)
  const dx=u.x+(v.x-u.x)*q-p.x,dz=u.z+(v.z-u.z)*q-p.z
  r.k=v.k
  return {bearing:atan2(dx,dz),d:hypot(dx,dz),left:r.length-r.s}
}
export function startFlight(p){
  p.to=other(p.home);p.groundPath=outRoute(p.home,p.gate)
  p.flightPath=flightRoute(p.home)
  p.active=p.auto=true;p.door=0;p.phase='taxi'
  p.flapStep=1;p.gearDown=true;p.legTime=0;p.landing=null
  p.call=flightNumber(p.home)
}
function taxi(p,parking,conflict){
  const r=p.groundPath,look=clip(p.speed*1.55+3.2,5,23)
  const goal=track(r,p,look)
  const local=p.home.local(p.x,p.z)
  const halt=!parking&&local.v<52&&local.v>29&&conflict
  p.phase=parking?'parking':halt?'holding':'taxi'
  const k=2*sin(angleError(goal.bearing,p.yaw))/max(2,goal.d)
  // Lead the turn, then damp the measured yaw rate. A heavy aircraft
  // takes a finite time to pivot about the mains once the nose tyres bite.
  const steer=clip((atan(airframe.wheelbase*k)+.92*(k*p.speed-p.yawRate))*(1+.0019*p.speed**2)/.68,-1,1)
  let v=12
  for(let j=r.index;j<r.points.length&&r.points[j].s<r.s+86;j++){
    const pt=r.points[j]
    if(!pt.k||pt.s<r.s-1)continue
    const turn=min(11,sqrt(1.18/abs(pt.k)))
    v=min(v,sqrt(turn*turn+3.1*max(0,pt.s-r.s-9)))
  }
  if(parking)v=min(v,sqrt(max(0,2.45*(goal.left-.12))),max(.32,goal.left*.64))
  if(halt)v=0
  if(!parking&&goal.left<=1.8){p.phase='takeoff';p.clear=true}
  if(parking&&goal.left<.45&&p.speed<.55)park(p)
  return {pitch:0,bank:steer,rudder:0,throttle:clip(.048+.19*(v-p.speed),0,.61),
    brake:clip((p.speed-v)*.28+(halt?.65:0),0,1)}
}
function park(p){
  const a=p.to
  p.gate=p.arrivalGate;p.home=a;p.to=undefined;p.legs++
  const g=a.gates[p.gate-1]
  Object.assign(p,a.world(g.u,g.v,airframe.gear),{phase:'stand',active:false,auto:false,
    speed:0,ias:0,vx:0,vz:0,vy:0,yaw:a.yaw+PI/2,bank:0,pitch:0,pitchRate:0,yawRate:0,rollRate:0,
    frame:null,parts:null,pieces:null,engine:0,rpm:0,throttle:0,brake:1,flapStep:0,flaps:0,ground:true,door:0,clear:false,agl:0})
}
function takeOff(p){
  const a=p.home,err=a.local(p.x,p.z).v
  const steer=clip(2.26*angleError(a.yaw+atan(err/(p.speed*2.6+12)),p.yaw)-p.yawRate*2.85,-.56,.56)
  const pitch=p.ias>43?clip((.178-p.pitch)*5.65-p.pitchRate*.79,-.65,.84):0
  if(!p.ground&&p.agl>1.1)p.phase='climb'
  return {pitch,bank:steer,rudder:0,throttle:1,brake:0}
}
function guide(p){
  const a=p.to,route=p.flightPath,dir=approachDir(a)
  const v=max(p.speed,34),look=v*3.85
  const goal=track(route,p,look)
  const d=goal.left,dest=a.y+airframe.gear
  const initial=p.phase==='climb'&&p.y<149&&d>3400
  const final=d<2040
  const desired=initial?62:d>2950?71:d>1650?51+20*(d-1650)/1300:43.4+7.6*min(1,max(0,(d-400)/1250))
  const descent=d<3500
  p.phase=initial?'climb':final?'final':descent?'approach':'cruise'
  if(p.agl>21||descent)p.gearDown=descent
  p.flapStep=d<1700?2:d<2870||initial&&p.ias<53?1:0
  let bearing=goal.bearing
  if(final){
    const {v:cross}=a.local(p.x,p.z)
    const axis=a.yaw+(dir<0?PI:0)
    bearing=axis+atan(cross*dir/115)
  }
  const error=angleError(bearing,atan2(p.vx,p.vz))
  const bankGoal=clip(atan(2*v*v*sin(error)/(airframe.gravity*(final?135:look))),-.59,.59)
  const bank=clip((bankGoal-p.bank)*2.63-p.rollRate*.58+p.bank*.38,-1,1)
  const pathHeight=min(177,dest+d*.052)
  const descentRate=pathHeight<176.99?-.052*v:0
  let climb=clip(descentRate+(pathHeight-p.y)*.25,-6.6,initial?8.2:6.2)
  if(p.ias<44&&!final)climb=min(climb,2.2)
  if(final&&p.y<dest+10)climb=-.72-.145*max(0,p.y-dest)
  const ref=coefficients(0,p.flaps,p.gear,p.agl+airframe.gear)
  const q=.5*1.225*max(36,p.ias)**2
  const need=massOf(p)*airframe.gravity/(q*airframe.area*max(.65,cos(p.bank)))
  const trim=clip((need-ref.cl)/5.02,-.085,.154)
  const pitchGoal=clip(trim+atan(climb/v)+.011*(climb-p.vy),-.159,.219)
  const pitch=clip((pitchGoal-p.pitch)*5.26-p.pitchRate*.85,-1,1)
  const thrust=max(0,p.drag+massOf(p)*airframe.gravity*climb/v)
  const power=min(airframe.static,airframe.power*.84/max(1,p.ias))
  const throttle=clip(thrust/power+(desired-p.ias)*.082,0,1)
  if(final&&p.ground){
    p.phase='land'
    p.arrivalGate=p.service?2:p.base===a?1:3
    p.groundPath=inRoute(a,p.arrivalGate)
  }
  return {pitch,bank,rudder:0,throttle,brake:0}
}
function rollOut(p){
  const a=p.to,dir=approachDir(a)
  const axis=a.yaw+(dir<0?PI:0)
  const cross=a.local(p.x,p.z).v
  if(p.speed<=14.7){p.phase='parking';p.flapStep=0}
  return {pitch:-.39,bank:clip(2.26*angleError(axis+atan(dir*cross/(p.speed*2.6+12)),p.yaw)-p.yawRate*2.85,-.45,.45),rudder:0,throttle:p.speed>24?-.23:0,brake:.61}
}
export function autopilot(p,conflict=false){
  switch(p.phase){
    case 'taxi':case 'holding':return taxi(p,false,conflict)
    case 'takeoff':return takeOff(p)
    case 'climb':case 'cruise':case 'approach':case 'final':return guide(p)
    case 'land':return rollOut(p)
    case 'parking':return taxi(p,true,false)
  }
  return {pitch:0,bank:0,rudder:0,throttle:0,brake:1}
}
export function manualInputs(p,keys,h){
  const down=code=>Number(keys.has(code))
  const pitch=down('ArrowDown')-down('ArrowUp')
  const bank=clip(down('KeyA')-down('KeyD')+down('ArrowLeft')-down('ArrowRight'),-1,1)
  const rudder=down('KeyQ')-down('KeyR')
  const brake=down('Space')
  const throttle=brake?0:keys.has('KeyX')&&p.ground?-.22:
    clip(max(0,p.throttle)+(down('KeyW')-down('KeyS'))*h*.58,0,1)
  return {pitch,bank,rudder,brake,throttle}
}
export function planePoint(p,u,v,h=0){
  return {x:p.x+u*cos(p.yaw)+v*sin(p.yaw),z:p.z-u*sin(p.yaw)+v*cos(p.yaw),y:p.y+h}
}
export const stairFoot=p=>planePoint(p,3.46,-3.42,-airframe.gear)
export function closestPlane(planes,x,z,r){
  let best=null
  for(const p of planes){
    if(!p.ground||p.failed||p.ditch||p.speed>1.1)continue
    const d=hypot(stairFoot(p).x-x,stairFoot(p).z-z)
    if(d<r){best=p;r=d}
  }
  return best
}
export class Aviation{
  constructor(){
    this.planes=airports.flatMap((a,i)=>[makePlane(a,1,'I-LUC'+(i?'E':'A')),makePlane(a,2,'I-PLS'+(i?'B':'A'),true)])
    for(const p of this.planes){p.base=p.home;p.wait=p.service?105:0}
    this.time=this.debt=0
    this.scheduled=this.planes.filter(p=>p.service)
  }
  conflict(p,a){
    return this.planes.some(q=>q!==p&&((q.ground&&runwayAt(q.x,q.z,6)===a)||
      (q.to===a&&(q.phase==='final'||q.phase==='land'))))
  }
  departure(a){
    if(!airports.includes(a))return null
    const p=this.scheduled.find(p=>p.home===a&&p.phase==='stand')
    return {plane:p,number:flightNumber(a),to:other(a),gate:2,runway:departureRunway(a),wait:p?.wait??null,
      inbound:this.scheduled.find(q=>q.to===a)}
  }
  pilot(p){
    if(p.service)return
    if(!p.auto&&p.phase==='stand')startFlight(p)
    else{p.auto=false;p.phase='manual';p.active=true;p.door=0}
  }
  step(seconds,world,wetness,manual,keys=new Set(),traffic){
    this.debt+=seconds
    const h=1/60
    while(this.debt>=h-1e-9){
      this.debt-=h;this.time+=h
      for(const p of this.planes){
        if(p.phase==='stand'){
          p.door=clip(p.door+h*.57,0,1)
          if(p.service){
            p.wait-=h;p.door=min(p.door,clip((p.wait-1)*.52,0,1))
            if(p.wait<=0)startFlight(p)
          }else if(p===manual&&(keys.has('KeyW')||keys.has('KeyX'))){
            p.phase='manual';p.active=true;p.door=0
          }
          continue
        }
        p.legTime=(p.legTime||0)+h
        const controls=p.auto?autopilot(p,(p.phase==='taxi'||p.phase==='holding')&&this.conflict(p,p.home)):
          p===manual?manualInputs(p,keys,h):{pitch:0,bank:0,rudder:0,throttle:0,brake:1}
        if(p.phase==='stand'){p.wait=105;continue}
        for(const other of this.planes){
          if(p===other||other.frame||abs(other.y-p.y)>10||space(other,p)>23)continue
          mount(other,massOf(other))
        }
        fly(p,controls,h,world,wetness,traffic,this.planes)
        if(p.failed)p.phase='failed'
      }
    }
  }
}
