import {waterEntry,waterOpen} from './swim.js'
import {Railway,atStop,nextStop,terminus} from './railway.js'
import {platformLocal,platformPoint,stairPlan,nearStation,streetLocal,streetPoint,doorOffsets,stopAt,departs,trainPose,trackOffset} from './railNetwork.js'
import {Aviation,closestPlane,stairFoot,planePoint,destinationField} from './airTraffic.js'
import {makePlane,angleError} from './aerodynamics.js'
import {airportAt,inTerminal} from './airfields.js'
const {min,max,abs,sin,cos,hypot,PI,atan2}=Math
const clamp=(x,a,b)=>max(a,min(b,x))
const nearestDoor=v=>doorOffsets.reduce((a,b)=>abs(a-v)<abs(b-v)?a:b)
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const approach=(x,t,d)=>x+clamp(t-x,-d,d)
const cabinHeight=1.12
function coachFrame(t,v){
  const offset=v>0?9.4:-9.4
  const q=trainPose(t,offset*t.dir)
  if(t.dir<0){q.yaw-=PI;q.grade*=-1}
  q.offset=offset
  return q
}
const pedestrian=p=>p.mode==='foot'&&!p.metro&&!p.inside&&!p.deck&&!p.swim&&!p.ride&&!p.scope
export function gateAt(p){
  const a=airportAt(p.x,p.z)
  if(!a)return
  const q=a.local(p.x,p.z)
  if(abs(q.v-a.hall.v)>a.hall.half+6)return
  const gate=a.gates.find(g=>g.number!==3&&abs(g.u-q.u)<5.5)
  if(gate&&q.v<a.hall.v+4)return {a,gate}
}
export function accessibleAircraft(air,p,r=3.7){
  return closestPlane(air.planes,p.x,p.z,r)
}
export function platformSide(t){
  const {origin,line,dir}=t
  if(origin===0)return 1
  if(origin===line.stops.length-1)return -1
  return dir
}
export class Transport{
  constructor(game){
    this.g=game
    this.rail=new Railway()
    this.aviation=new Aviation()
    this.railState=this.plane=this.goal=null
    this.boarding=null
    this.cooldown=0
    this.rate=1
    this.speedLatch=false
    this.travelled=0
  }
  cancel(){
    this.g.p.metro=false
    const a=this.plane
    if(a&&!a.service&&!a.auto&&(a.active||a.failed))this.recover(a)
    this.railState=this.plane=this.boarding=this.goal=null
    this.cooldown=.55;this.rate=1
  }
  recover(a){
    const {base,registration,service}=a
    Object.assign(a,makePlane(base,service?2:1,registration,service),{to:null,wait:105})
  }
  // Fraction of direct sky and exterior sound occluded by the same roof or
  // tunnel that encloses the player. This never changes the saved preset.
  get shelter(){
    const r=this.railState
    if(!r)return 0
    if(r.lift)return r.station.id==='PLU'?.63:1
    if(r.train)return r.line.id==='A' ? .24+.76*clamp((r.train.s-440)/86,0,1) : 1
    if(r.stage==='hall')return r.station.id==='PLU'?.29:clamp((1.3-r.v)/10.8,0,1)
    return r.station.id==='PLU'?.21:1
  }
  get enclosed(){
    const r=this.railState
    if(!r)return false
    if(r.train)return r.line.id!=='A'||r.train.s>635
    if(r.lift)return r.station.id!=='PLU'&&r.lift.y<r.stair.bottom-5.5
    return r.stage==='platform'&&r.station.id!=='PLU'
  }
  get current(){
    return this.railState?.station||nearStation(this.g.p.x,this.g.p.z)
  }
  setDestination(station){
    this.goal=station
    const state=this.railState
    if(state?.train){
      const train=state.train,line=state.line,stop=station&&stopAt(line,station)
      const ahead=stop&&(stop.index-train.origin)*train.dir>0
      state.leg=ahead?{line,exit:station}:null
      state.alight=!!station&&!ahead
      return
    }
    if(station&&state){
      const leg=this.rail.plan(state.station,station,.8)?.legs[0]
      if(leg){
        if(state.stage==='hall'||leg.line===state.line)this.selectLine(state.station,leg.line,leg.dir)
        else state.selection=leg.line
      }
    }
  }
  enter(mode){
    const g=this.g
    g.p.mode=mode;g.p.speed=0;g.p.spin=0;g.p.hit=0
    g.vx=g.vz=g.jump=g.vy=g.lookTimer=0;g.firstPerson=false
    g.pitch=.1;g.message='';g.keys.clear()
    this.boarding=null
  }
  leave(point){
    const g=this.g
    this.railState=this.plane=this.boarding=null
    this.enter('foot')
    Object.assign(g.p,point)
    g.camYaw=g.p.yaw
    g.pitch=.17
    g.p.y=g.ground(g.p)
    g.sim.arrive(g.p,g.density)
    this.cooldown=1.2
  }
  selectLine(station,line,dir){
    const r=this.railState
    const trip=this.goal&&station!==this.goal?this.rail.plan(station,this.goal,5)?.legs[0]:null
    line??=trip?.line||station.lines[0]
    dir??=trip?.line===line?trip.dir:departs(line,station,1)?1:-1
    Object.assign(r,{line,dir,stop:stopAt(line,station),leg:trip?.line===line?trip:null})
  }
  // Map travel is the only entry point that places a player directly on a
  // platform. Street visitors keep their foot controller and exact position.
  platform(station,line,dir){
    const g=this.g
    if(g.sim.stars)return g.toast('Lose the patrols before entering the station')
    this.walkIn(station)
    this.selectLine(station,line,dir)
    const r=this.railState
    r.stage='platform';r.u=0;r.v=-4.5;r.clearLift=true
    Object.assign(g.p,platformPoint(r.stop,r.u,r.v))
    g.p.yaw=g.camYaw=r.stop.yaw+r.dir*PI*.5
    g.p.y=this.floor(g.p.x,g.p.z)
  }
  walkIn(station){
    this.g.p.metro=true
    this.g.p.wading=0
    this.railState={station,stair:stairPlan(this.g.world,station),stage:'hall',train:null,
      alight:false,clearLift:true,u:0,v:0,selection:null}
    this.selectLine(station)
  }
  switchLine(){
    const r=this.railState,s=r.station
    if(r.lift)return
    if(s.lines.length===1)return this.g.toast('Single line station')
    const all=r.stage==='hall'?s.lines:[null,...s.lines.filter(l=>l!==r.line)]
    const next=all[(all.indexOf(r.stage==='hall'?r.line:r.selection)+1)%all.length]
    if(r.stage==='hall')this.selectLine(s,next)
    else r.selection=next
    this.g.toast((next?next.name:'Street')+'   ·   Walk into the centre lift')
  }
  openTrain(r=this.railState,side=r.dir){
    return this.rail.byLine.get(r.line).find(t=>atStop(t)===r.station&&platformSide(t)===side&&t.doors>.76)
  }
  board(t,walk=false){
    const r=this.railState,g=this.g
    if(!t||t.doors<.76||t.dwell<1.09||atStop(t)!==r.station)return false
    const side=platformSide(t)
    if(walk)r.u-=side*trackOffset
    else{r.v=nearestDoor(r.v);r.u=0}
    r.train=t;r.dir=t.dir;r.stage='car';r.alight=false;r.assist=null
    r.depart=r.station
    r.leg=this.goal&&this.goal!==r.station?this.rail.plan(r.station,this.goal)?.legs[0]:null
    if(r.leg?.line!==t.line||r.leg?.dir!==t.dir)r.leg=null
    r.trip=t.trips
    const q=coachFrame(t,r.v)
    r.carFrame=q
    if(!walk){
      g.camYaw=g.p.yaw=q.yaw+(t.dir<0?PI:0)
      Object.assign(g.p,platformPoint(q,r.u,r.v-q.offset))
    }
    return true
  }
  alight(walk=false){
    const g=this.g,r=this.railState,t=r.train,station=atStop(t)
    if(!station||t.doors<.76){
      r.alight=!r.alight
      return g.toast(r.alight?'Exit at '+nextStop(t).name:'Stay on board')
    }
    if(!walk){
      r.assist='exit'
      return
    }
    const side=platformSide(t),line=r.line
    r.train=null;r.station=station;r.stage='platform';r.carFrame=null;r.assist='clear'
    r.stair=stairPlan(g.world,station);r.clearLift=true
    this.selectLine(station,line,side)
    r.u=clamp(r.u+side*trackOffset,-4.143,4.143)
    Object.assign(g.p,platformPoint(r.stop,r.u,r.v))
    this.cooldown=.45
    if(station===this.goal){this.goal=null;g.toast('Arrived at '+station.name+'   ·   Walk into the centre lift',5)}
    else if(this.goal){
      const next=this.rail.plan(station,this.goal,7)?.legs[0]
      r.selection=next?.line!==line?next?.line:null
      if(r.selection)g.toast('Change to '+r.selection.name+'   ·   Centre lift',5)
    }
  }
  lift(){
    const g=this.g,r=this.railState
    const from=r.stage==='hall'?null:r.line,to=r.stage==='hall'?r.line:r.selection
    const source=this.floor(g.p.x,g.p.z)
    const target=to?stopAt(to,r.station).y+cabinHeight:r.stair.bottom
    const time=1.72+abs(target-source)/8
    r.lift={from,to,source,target,age:0,time,y:source}
    r.clearLift=false
    g.vx=g.vz=0
  }
  floor(x,z){
    const r=this.railState
    if(r.lift)return r.lift.y
    if(r.train)return r.carFrame.y+cabinHeight+r.carFrame.grade*(r.v-r.carFrame.offset)
    if(r.stage==='hall')return r.stair.level(streetLocal(r.station,x,z).v)
    return r.stop.y+cabinHeight
  }
  clear(x,z,camera=false){
    const r=this.railState
    if(!r)return true
    const {x:X,z:Z}=r.station.hub
    const radius=hypot(x-X,z-Z)
    if(r.lift)return radius<(camera?1.91:1.37)
    if(r.stage==='hall'){
      const {u,v}=streetLocal(r.station,x,z)
      if(v>2.16)return true
      if(v> -7.47)return abs(u)<(camera?1.74:1.462)
      return abs(u)<(camera?3.96:3.67)&&v> -15.18&&
        (abs(v+8.27)>(camera?.53:.718)||abs(abs(u)-1.663)>(camera?.263:.469))
    }
    if(r.train){
      const q=r.carFrame,{u,v}=platformLocal(q,x,z)
      const along=v+q.offset,door=abs(nearestDoor(along)-along)<.741
      if(abs(along)>17.704||abs(v)>(camera?8.37:8.781))return false
      const side=platformSide(r.train)
      const open=atStop(r.train)&&r.train.doors>.76&&u*side<0
      return abs(u)<(camera?1.18:door?open?1.836:1.194:.547)
    }
    const {u,v}=platformLocal(r.stop,x,z)
    if(abs(v)>22.745)return false
    if(abs(u)<1.52&&[12,-11].some(b=>abs(v-b)<1.934))return false
    if(abs(u)<.77&&abs(abs(v)-21)<.861)return false
    if(abs(u)<(camera?3.98:3.76))return true
    return !camera&&abs(u)<4.61&&abs(nearestDoor(v)-v)<.729&&!!this.openTrain(r,Math.sign(u))
  }
  onFoot(){
    const g=this.g,r=this.railState,p=g.p
    if(!r||r.lift)return
    if(r.train){
      const t=r.train,q=platformLocal(r.carFrame,p.x,p.z)
      r.u=q.u;r.v=q.v+r.carFrame.offset
      if(atStop(t)&&t.doors>.76&&r.u*platformSide(t)< -1.534)return this.alight(true)
      return
    }
    const d=distance(p,r.station.hub)
    if(d>2.03)r.clearLift=true
    if(d<1.167&&r.clearLift&&g.jump<.02)return this.lift()
    if(r.stage==='hall'){
      const a=streetLocal(r.station,p.x,p.z)
      r.u=a.u;r.v=a.v
      if(a.v>1.96){
        this.railState=null;p.metro=false;this.cooldown=.25
      }
      return
    }
    const q=platformLocal(r.stop,p.x,p.z)
    r.u=q.u;r.v=q.v
    const side=Math.sign(q.u)
    if(abs(q.u)>1.82&&departs(r.line,r.station,side))r.dir=side
    if(abs(q.u)>=4.133&&abs(nearestDoor(q.v)-q.v)<.729&&this.cooldown<=0){
      const train=this.openTrain(r,side)
      if(train)this.board(train,true)
    }
  }
  // An optional request to leave at a stop uses the normal walking solver.
  // Move down the aisle, turn through an open doorway and clear the edge.
  // Any movement input gives the player control immediately.
  assistWalk(forward,right){
    const r=this.railState
    if(!r?.assist)return
    if(forward||right){r.assist=null;return}
    const t=r.train
    let u,v=r.v
    if(r.assist==='clear'){
      if(abs(r.u)<2.76){r.assist=null;return}
      u=Math.sign(r.u)*2.36
    }else{
      if(t?!(atStop(t)&&t.doors>.76):!this.openTrain(r,r.dir)){r.assist=null;return}
      v=nearestDoor(r.v)
      u=abs(v-r.v)>.24?0:t?-platformSide(t)*2.23:r.dir*4.56
    }
    const q=t?r.carFrame:r.stop
    return q.yaw+atan2(u-r.u,v-r.v)
  }
  railStep(dt){
    const r=this.railState,g=this.g,p=g.p,t=r.train
    if(r.lift){
      const a=r.lift
      a.age+=dt*this.rate
      const k=clamp((a.age-.53)/(a.time-1.06),0,1)
      a.y=a.source+(a.target-a.source)*k*k*(3-2*k)
      if(a.age>=a.time){
        r.stage=a.to?'platform':'hall';r.lift=null;r.selection=null
        if(a.to)this.selectLine(r.station,a.to)
      }
    }else if(t){
      const here=atStop(t)
      if(here&&t.doors>.77&&t.trips!==r.trip){
        if(r.alight||r.leg?.exit===here||here===this.goal)this.alight()
        r.trip=t.trips;r.alight=false
      }
      const q=coachFrame(t,r.v)
      const delta=angleError(q.yaw,r.carFrame.yaw)
      g.camYaw+=delta;p.yaw+=delta
      const vx=g.vx,vz=g.vz
      g.vx=vx*cos(delta)+vz*sin(delta);g.vz=vz*cos(delta)-vx*sin(delta)
      r.carFrame=q
      if(t.doors<.72)r.u=clamp(r.u,-1.12,1.12)
      Object.assign(p,platformPoint(q,r.u,r.v-q.offset))
    }else if(r.stage==='platform'&&abs(r.u)>3.78&&!this.openTrain(r,Math.sign(r.u))){
      r.u=clamp(r.u,-3.77,3.77);Object.assign(p,platformPoint(r.stop,r.u,r.v))
    }
  }
  boardPlane(plane){
    const g=this.g
    if(g.sim.stars)return g.toast('Clear your wanted level before boarding')
    if(plane.service&&plane.door<.72)return g.toast('Boarding closed  ·  Next service on the departure board')
    this.enter('plane')
    this.plane=plane;this.airView=plane.service?2:0
    this.waited=plane.legs;this.airWalk=0;this.chair=-1
    g.camYaw=plane.yaw;g.pitch=.218
    this.airStep(0,0)
  }
  disembark(){
    const p=this.plane,g=this.g
    const floating=p.frame?.wet&&p.y<2.4
    if(p.auto||!floating&&!p.ground||p.speed>(floating?6:1.25)||abs(p.vy)>4)
      return g.toast(floating?'Wait for the aircraft to slow':'Wait until the aircraft comes to rest')
    if(!p.service||p.failed||p.ditch){p.active=false;p.engine=p.throttle=0;p.door=1}
    let point=stairFoot(p)
    if(floating){
      for(const u of [2.2,-2.2,4,-4,6,-6]){
        const q=planePoint(p,u,-3.36)
        if(!waterOpen(g,q.x,q.z))continue
        this.leave({...q,yaw:p.yaw+Math.sign(u)*PI/2})
        g.vx=p.vx;g.vz=p.vz
        waterEntry(g,q.x,q.z,true,p)
        if(p.y< -1.7){
          const swimmer=g.p.swim
          swimmer.head=p.y+.52;swimmer.depth=swimmer.surface-swimmer.head
          swimmer.submerged=true;g.p.y=swimmer.head-1.57
        }
        return
      }
    }
    for(const u of [3.46,-3.46,2.03,-2.03,4.71,-4.71]){
      const q=planePoint(p,u,-3.42)
      if(g.world.solid(q.x,q.z,.31)||g.world.obstacle?.(q.x,q.z,.31))continue
      point=q
      break
    }
    this.leave({...point,yaw:p.yaw+PI/2})
  }
  rescue(){
    const p=this.plane,a=p.base
    this.recover(p)
    this.leave({...a.entry,yaw:PI-a.angle})
    this.g.toast('Returned to '+a.name)
  }
  airStep(dt,forward){
    const g=this.g,p=this.plane
    if(p.legs>this.waited&&p.phase==='stand'&&p.door>.84){
      const name=p.home.name
      this.disembark()
      g.toast('Welcome to '+name,4)
      return
    }
    if(this.airView===3)this.airWalk=clamp(this.airWalk+cos(g.camYaw-p.yaw)*forward*dt*1.75,-3.27,3.32)
    if(this.airView!==0||g.lookTimer<=0){
      const turn=angleError(p.yaw,this.airYaw??p.yaw)
      if(this.airView)g.camYaw+=turn
      else g.camYaw+=angleError(p.yaw,g.camYaw)*(1-Math.exp(-3.6*dt*this.rate))
    }
    this.airYaw=p.yaw;g.lookTimer-=dt
    Object.assign(g.p,{x:p.x,z:p.z,y:p.y,yaw:p.yaw,speed:p.speed})
  }
  nearby(){
    const p=this.g.p
    if(!pedestrian(p))return
    const station=nearStation(p.x,p.z,5.1)
    if(station)return {station,title:station.name+'  ·  Walk into the station'}
    const plane=accessibleAircraft(this.aviation,p)
    if(plane)return {plane,title:plane.service?'Board '+(plane.call||'shuttle')+'  ·  '+destinationField(plane.home).name:'Fly '+plane.registration}
    const gate=gateAt(p)
    if(gate)return {...gate,title:gate.gate.number===2?'Board scheduled flight':'Pilot aircraft'}
  }
  use(){
    const r=this.railState,g=this.g
    if(r){
      if(r.train)this.alight()
      else if(r.stage==='hall'||r.lift)g.toast('Walk into the centre lift')
      else{
        const t=this.openTrain()
        if(t&&(abs(r.v-nearestDoor(r.v))>1.75||r.u*r.dir<1.86))g.toast('Follow the platform markings to the open doors')
        else if(t&&t.dwell>2.47)r.assist='board'
        else g.toast('Wait for '+(r.dir===1?'platform 1':'platform 2')+'   ·   Hold N to advance time')
      }
      return true
    }
    if(this.plane){this.disembark();return true}
    const near=this.nearby()
    if(!near)return false
    if(near.station)g.toast('Walk through the entrance to reach the trains')
    else if(near.plane)this.boardPlane(near.plane)
    else{
      const {a,gate}=near
      const plane=this.aviation.planes.find(q=>q.home===a&&q.gate===gate.number&&q.phase==='stand')
      if(plane&&(!plane.service||plane.wait>3))this.boardPlane(plane)
      else if(gate.number===1&&this.aviation.planes.some(q=>q.base===a&&!q.service&&!q.auto)){
        const local=this.aviation.planes.find(q=>q.base===a&&!q.service&&!q.auto)
        this.recover(local)
        g.toast('Replacement aircraft ready at gate 1')
      }else g.toast('Aircraft away   ·   Check departures or try the other gate')
    }
    return true
  }
  key(code){
    const r=this.railState,a=this.plane,g=this.g
    if(!r&&!a)return false
    if(code==='KeyE'||code==='KeyF'){this.use();return true}
    if(a&&code==='KeyV'){
      this.airView=(this.airView+1)%4
      g.camYaw=a.yaw;g.pitch=this.airView?.024:.214
      return true
    }
    if(r){
      if(code==='Tab'&&!r.train){this.switchLine();return true}
      if(code==='KeyX'&&r.train){this.alight();return true}
      if((code==='Digit1'||code==='Digit2')&&!r.train){
        const side=code==='Digit1'?1:-1
        if(departs(r.line,r.station,side))r.dir=side
        else g.toast('Trains depart from the opposite platform')
        return true
      }
    }
    if(a&&code==='Backspace'&&(!a.service||a.failed||a.ditch)){this.rescue();return true}
    if(a&&!a.service){
      if(code==='KeyB'){
        if(!a.auto&&a.phase!=='stand')g.toast('Automatic service starts at a gate   ·   Backspace to recover')
        else this.aviation.pilot(a)
        return true
      }
      if(code==='KeyU'){if(!a.ground&&!a.auto)a.gearDown=!a.gearDown;return true}
      if(code==='KeyL'){if(!a.auto)a.flapStep=(a.flapStep+1)%3;return true}
    }
    return false
  }
  step(dt,forward,right){
    const g=this.g,k=g.keys,p=g.p,r=this.railState,plane=this.plane
    this.cooldown=max(0,this.cooldown-dt)
    if(!k.has('KeyN'))this.speedLatch=false
    const airborne=plane&&!plane.failed&&!plane.ditch&&(plane.service||plane.auto)
    const wait=!r&&pedestrian(p)&&airportAt(p.x,p.z)
    if(r?.stage==='platform'&&this.openTrain())this.speedLatch=true
    if(r?.train&&atStop(r.train)&&(r.trip!==r.train.trips||r.assist)&&r.train.doors>.72)this.speedLatch=true
    if(wait&&this.aviation.departure(wait).plane)this.speedLatch=true
    this.rate=k.has('KeyN')&&!this.speedLatch&&(r||airborne||wait)?(airborne?16:10):1
    const time=dt*this.rate
    this.rail.step(time,g.wetness)
    this.aviation.step(time,g.world,g.wetness,plane,k,g.sim)
    if(r){this.railStep(dt);return false}
    if(plane){this.airStep(dt,forward);return true}
    if(pedestrian(p)){
      const station=nearStation(p.x,p.z,2.52)
      if(station){
        const q=streetLocal(station,p.x,p.z)
        if(abs(q.u)<1.56&&q.v<1.74&&q.v>-.72){this.walkIn(station);return false}
      }
      if(this.cooldown<=0&&!g.sim.stars){
        const a=accessibleAircraft(this.aviation,p,1.03)
        if(a&&a.door>.82){this.boardPlane(a);return true}
      }
    }
    return false
  }
}
