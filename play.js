import {boardingAction} from './boarding.js'
import {onBridge} from './harbour.js'
import {cargoAccess,deckFree,deckY,localPoint,dockAt,landingY,rampEnd} from './marine.js'
import {Simulation} from './simulation.js'
import {clamp} from './world.js'
import {stopLine} from './junctions.js'
import {profile,velocity,localize,moveHull,recordHit,recoverPerson} from './impacts.js'
const {abs,sin,cos,atan2,hypot,max,min,PI}=Math
export const turn=(a,b)=>atan2(sin(a-b),cos(a-b))
export const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const towards=(v,target,rate)=>v+clamp(target-v,-rate,rate)
const idle=()=>({autoHold:false,steer:0,slip:0,spin:0,lean:0,dive:0,skid:0,braking:false,
  accelerator:0,brake:0,lock:0,shift:0,impact:null,hit:0})

// Two-axle bicycle dynamics. Resolve tyre slip at each contact patch, then
// rotate the velocity back into the body frame after integrating yaw.
function tires(p,dt,throttle,right,hand,slope,wetness){
  const car=profile(p.vehicle),v=p.speed,sp=abs(v)
  const normal=1/hypot(1,slope)
  const grip=car.grip*normal*(p.offroad?(car.field?.91:.58):1)*(1-.21*wetness)
  const opposing=throttle*v<-.02
  if(!throttle)p.shift=0
  else if(opposing&&sp>.4)p.shift=.19
  else p.shift=max(0,p.shift-dt)
  p.braking=hand||opposing||p.shift>0
  p.accelerator=towards(p.accelerator,p.braking?0:throttle,dt*(throttle?5:9))
  p.brake=towards(p.brake,p.braking?1:0,dt*9)
  p.lock=towards(p.lock,hand?1:0,dt*(hand?7:4))
  const drive=car.power*p.accelerator*(p.accelerator<0?.62:1)/(1+.033*sp)
  // Low-range transmission and a gradual governor near rated engine speed.
  const governor=car.field?clamp(((p.accelerator<0?5.8:12)-sp)*.77,0,1):1
  const engine=p.braking?0:clamp(drive*governor,-grip,grip)
  const brake=grip*p.brake*(1-.21*p.lock)
  // Apply a hill hold on arrival until the driver uses either pedal.
  // A collision can still dislodge the car and release the hold.
  if(throttle||sp>.03)p.autoHold=false
  const resistance=(p.autoHold?Math.min(3,grip):car.field?(throttle?(p.offroad?.64:.31):1.28):p.offroad?1.68:throttle?.19:.72)+.00195*sp*sp
  const speed=towards(v+dt*(engine-9.81*slope*normal),0,dt*(brake+resistance))
  const accel=(speed-v)/dt
  const front=clamp(.525-.054*accel/car.base,.33,.72)
  const traction=Math.sqrt(max(.22,1-((abs(engine)+brake)/grip)**2))
  const response=(car.field?(right?2.32:3.7):right?4.35:6.6)/(1+sp*.036)
  p.steer=towards(p.steer,-right,response*dt)
  const delta=p.steer*car.steer/(1+.053*sp+.00092*sp*sp)
  const a=car.base*.475,b=car.base-a
  const denom=max(4,sp)
  // Resolve the front tyre in the steered wheel's frame. Its longitudinal
  // component prevents a car coasting in circles from gaining energy.
  const frontSlip=(speed*sin(delta)-(p.slip+p.spin*a)*cos(delta))/denom
  const rearSlip=(p.spin*b-p.slip)/denom
  const corner=grip*front*traction*Math.tanh(9*frontSlip)
  const f=corner*cos(delta),forward=speed-dt*corner*sin(delta)
  const r=grip*(1-front)*(1-.74*p.lock)*Math.tanh(11*rearSlip)
  const damping=(sp<2?3.5:1.3)+sp*.036
  p.spin+=dt*((f*a-r*b)*3/(car.length**2+(car.width||.975)**2)-p.spin*damping)
  // Preserve lateral momentum from a side impact even at zero forward speed.
  const da=p.spin*dt, lateral=p.slip+dt*(f+r)
  p.speed=clamp(forward*cos(da)+lateral*sin(da),car.field?-6.5:-12,car.field?13:52)
  p.slip=lateral*cos(da)-forward*sin(da)
  p.lean+=(car.roll*(f+r)-p.lean)*(1-Math.exp(-dt*6))
  p.dive+=(-clamp(accel,-11,9)*car.roll*.55-p.dive)*(1-Math.exp(-dt*7))
  p.skid=clamp((abs(rearSlip)-.078)*3+p.lock*.85+max(0,p.brake-.8),0,1)*min(1,sp*.23)
}

function marine(p,dt,throttle,right,hand){
  const v=p.speed,sp=abs(v)
  p.braking=hand||v*throttle<-.3
  const accel=p.braking?4.3:4.6/(1+sp*.017)
  p.speed=clamp(towards(v+dt*(hand?0:throttle*accel),0,dt*(.009*sp*sp+.32+.073*sp+(hand?4.8:0))),-6,24)
  p.steer=towards(p.steer,-right,dt*(right?3.2:5.25))
  const gain=1-Math.exp(-dt*2.8)
  p.spin+=(p.steer*.5*clamp(v*.4,-1,1)-p.spin)*gain
  const lateral=p.spin*v
  p.slip=clamp(p.slip-lateral*dt,-sp*.62,sp*.62)*(1-gain)
  p.lean+=(.039*lateral-p.lean)*(1-Math.exp(-dt*5))
}
export class Game{
  constructor(world){
    this.world=world
    this.sim=new Simulation(world)
    this.density=1
    this.wetness=0
    this.keys=new Set()
    this.p={kind:'player',seed:1}
    this.newSession()
  }
  newSession(){
    if(this.boats)Object.assign(this.sim,new Simulation(this.world))
    this.boats=this.world.docks.map(({x,z},i)=>({
      kind:'boat',seed:i+3,x:x+5.6,z:z+20,yaw:0,speed:0,steer:0,occupied:false
    }))
    this.reset(this.world.spawn)
  }
  reset(point){
    const p=this.p
    const travel=dist(p,point)>190
    if(p.vehicle)this.release()
    Object.assign(p,point,idle(),{deck:null,upper:false,mode:'foot',vehicle:null,speed:0,limit:30,offroad:false})
    this.approach=null
    this.vx=this.vz=this.lookTimer=this.crash=this.shake=this.jump=this.vy=0
    this.camYaw=p.yaw
    this.pitch=.18
    this.message=''
    this.sim.resetPolice()
    this.keys.clear()
    p.y=this.ground(p)
    if(travel)this.sim.arrive(p,this.density)
  }
  ground(p){
    if(p.deck)return deckY(p.deck,p,p.upper)
    if(p.mode==='boat'||p.kind==='boat')return .07+.089*sin(this.sim.time*1.91+p.x*.31+p.z*.18)
    const w=this.world
    const dock=dockAt(p.x,p.z)
    if(dock&&p.mode==='foot')return landingY(dock,p.x)
    const n=w.nearest(p.x,p.z)
    const curb=n.road&&!n.road.rural?clamp((n.dist-n.road.width/2+.02)*8,0,1)*clamp((n.road.width/2+5.5-n.dist)/2,0,1):0
    return w.height(p.x,p.z)+.03+curb*.135
  }
  toast(msg,t=2.8){this.message=msg;this.until=this.sim.time+t}
  tractorYard(){
    // A moved tractor stays where it was left. Prefer machines still in a yard.
    const {sim,world:w}=this
    for(const home of [true,false])for(const [i,c] of sim.tractors.entries()){
      if(c.taken||c.impact||home&&dist(c,w.tractors[i])>6)continue
      for(const angle of [1.11,-1.11,1.79,-1.79,0,PI]){
        const yaw=c.yaw+angle+PI
        const x=c.x-sin(yaw)*3.69,z=c.z-cos(yaw)*3.69
        if(!w.blocked(x,z,.5)&&!w.obstacle?.(x,z,.41)&&!w.solid((x+c.x)/2,(z+c.z)/2,.2)&&
            !sim.cars.some(other=>other!==c&&dist({x,z},other)<3.4))return {x,z,yaw}
      }
    }
  }
  candidate(){
    const p=this.p
    if(p.mode!=='foot'||p.deck)return null
    let closest,range=4.35
    if(p.y<4.5)for(let b of this.boats)if(dist(p,b)<5.6){closest=b;range=dist(p,b)}
    for(let c of this.sim.cars){
      if(this.sim.harbour.blocked(c.x,c.z,1.3)||abs(c.speed)>3.25||c.impact||c.kind==='police'||c.taken)continue
      const d=dist(c,p)
      if(d<range&&!this.world.solid((p.x+c.x)/2,(p.z+c.z)/2,.2)){range=d;closest=c}
    }
    return closest
  }
  release(){
    const p=this.p
    if(p.mode==='car')this.sim.leave(p.vehicle)
    else Object.assign(p.vehicle,{occupied:false,steer:0,speed:0})
    Object.assign(p.vehicle,{dive:0,lean:0,skid:0})
    Object.assign(p,idle(),{mode:'foot',vehicle:null,speed:0})
    this.approach=null
    this.vx=this.vz=0
  }
  enter(v){
    const p=this.p
    p.deck=null;p.upper=false
    const boat=v.kind==='boat'
    if(!boat)this.sim.take(v)
    v.occupied=true
    Object.assign(p,idle(),{mode:boat?'boat':'car',vehicle:v,x:v.x,z:v.z,yaw:v.yaw,speed:v.speed})
    this.jump=this.vy=this.lookTimer=0
    this.camYaw=p.yaw;this.pitch=v.kind==='tractor'?.31:.235
    this.toast(boat?'Slow down near a pier or beach to step ashore':v.kind==='tractor'?'Tractor   ·   W / S   Drive & reverse     ·     Space   Brake     ·     E   Dismount':'W / S   Drive & reverse     ·     Space   Handbrake',4)
    p.y=this.ground(p)
  }
  use(){
    const p=this.p,w=this.world
    const action=boardingAction(this)
    if(action)return action.run()
    if(p.deck)return this.toast(p.upper?'Use the stairs at the green hatch':p.deck.ferry?'Disembark at the yellow gate while docked':'Return to the gangway or your boat')
    if(p.mode==='foot'){
      const v=this.candidate()
      if(!v)return this.toast('Move closer to a stopped car or a moored boat')
      this.enter(v)
    }else{
      if(hypot(p.speed,p.slip)>2.3)return this.toast('Slow down to exit')
      const boat=p.mode==='boat'
      if(!boat&&onBridge(p,3.04))return this.toast('Cross the lifting span before parking')
      let spot=null
      for(let r=1.8;r<=(boat?6:3.4)&&!spot;r+=.38){
        for(const a of [PI/2,-PI/2,1.04,-1.04,2.09,-2.09,0,PI]){
          const x=p.x+sin(p.yaw+a)*r,z=p.z+cos(p.yaw+a)*r
          if(!boat&&(abs(cos(a))*r<profile(p.vehicle).length+.52&&abs(sin(a))*r<(profile(p.vehicle).width||.975)+.56))continue
          if(boat&&!w.pier(x,z,-.45)&&w.shore(x,z)<.75)continue
          if(this.sim.harbour.blocked(x,z,.45)||w.blocked(x,z,.41)||w.obstacle?.(x,z,.4))continue
          if(this.sim.cars.some(c=>!c.taken&&dist(c,{x,z})<1.9))continue
          spot={x,z};break
        }
      }
      if(!spot)return this.toast(boat?'Pull alongside a pier or beach':'Find a clear space to get out')
      this.release()
      Object.assign(p,spot)
      this.message=''
    }
    p.y=this.ground(p)
  }
  look(dx,dy){
    this.camYaw-=dx
    this.pitch=clamp(this.pitch+dy,-1.19,.92)
    this.lookTimer=1.75
  }
  walk(dt,forward,right){
    const p=this.p,w=this.world,k=this.keys
    recoverPerson(this.sim,p,dt)
    if(k.has('ArrowLeft')||k.has('ArrowRight'))this.camYaw+=(k.has('ArrowLeft')?1:-1)*dt*2.15
    const yaw=this.camYaw-atan2(right,forward)
    let v=(forward||right)?(k.has('ShiftLeft')||k.has('ShiftRight')?6.25:2.55):0
    this.vx=towards(this.vx,sin(yaw)*v,dt*16)
    this.vz=towards(this.vz,cos(yaw)*v,dt*16)
    const open=(x,z)=>{
      if(p.deck){
        if(!p.deck.ferry&&!p.upper&&localPoint(p.deck,{x,z}).u>rampEnd+.11){
          if(w.blocked(x,z,.34)||w.obstacle?.(x,z,.33))return false
          p.deck=null
          return true
        }
        return deckFree(p.deck,{x,z},p.upper)
      }
      if(this.sim.harbour.blocked(x,z,.33))return false
      const access=cargoAccess(w.ships,x,z)
      if(access){p.deck=access;return true}
      if(dockAt(x,z,-.37))return true
      return !w.blocked(x,z,.31)&&!w.obstacle?.(x,z,.29)
    }
    const x=p.x+this.vx*dt,z=p.z+this.vz*dt
    if(open(x,p.z))p.x=x
    else this.vx=0
    if(open(p.x,z))p.z=z
    else this.vz=0
    p.speed=hypot(this.vx,this.vz)
    if(v)p.yaw+=clamp(turn(yaw,p.yaw),-dt*10,dt*10)
    if(k.has('Space')&&this.jump===0){this.vy=4.05;k.delete('Space')}
    this.vy-=11*dt
    this.jump=max(0,this.jump+this.vy*dt)
    if(!this.jump)this.vy=0
  }
  drive(dt,throttle,right){
    const p=this.p,w=this.world,boat=p.mode==='boat',k=this.keys
    const n=w.nearest(p.x,p.z)
    p.limit=n.road?.limit||30
    p.offroad=!n.road||n.dist>n.road.width/2+.5
    p.wrongWay=false
    if(!boat&&!p.offroad&&p.speed>2){
      const {road,point}=n
      const alignment=cos(p.yaw-point.yaw)
      const lateral=(p.z-point.z)*sin(point.yaw)-(p.x-point.x)*cos(point.yaw)
      const distance=alignment>0?road.length-point.d:point.d
      const node=alignment>0?road.b:road.a
      const inbound=alignment>0?road.points.at(-1).yaw:road.points[0].yaw+PI
      p.wrongWay=abs(alignment)>.8&&lateral*alignment<-.9&&distance>12&&road.length-distance>12
      const line=road.crossings?stopLine(road,alignment>0?-1:1):0
      if(this.approach===road&&this.stopDistance>line&&distance<=line&&distance>line-1.3&&
          abs(alignment)>.82&&lateral*alignment>0&&!this.sim.green(node,inbound))
        this.sim.offence('Red light',1,p)
      this.approach=road;this.stopDistance=distance
    }else this.approach=null
    const hand=k.has('Space'),sp=abs(p.speed)
    p.hit=p.vehicle.hit=max(0,p.hit-dt*2.6)
    if(boat)marine(p,dt,throttle,right,hand)
    else{
      const s=sin(p.yaw),c=cos(p.yaw)
      const slope=(w.height(p.x+s,p.z+c)-w.height(p.x-s,p.z-c))*.5
      tires(p,dt,throttle,right,hand,slope,clamp(this.wetness,0,1))
    }
    const v=velocity(p,p.yaw+p.spin*dt)
    const impact=moveHull(w,p,v,dt,boat?this.boats:null,this.sim.harbour)
    localize(p,v)
    if(impact>1.25){
      recordHit(p,impact)
      if(!boat&&impact>3.25)this.sim.offence('Collision',impact>14?2:1,p)
    }
    if(boat){
      if(impact&&sp<2)this.toast('E   Step ashore or reverse away',1.4)
      const dx=(w.seaCenter?.x??0)-p.x,dz=(w.seaCenter?.z??0)-p.z
      if(hypot(dx,dz)>(w.seaLimit??1490)&&sin(p.yaw)*dx+cos(p.yaw)*dz<=0){
        p.yaw=atan2(dx,dz);p.speed=3;p.slip=p.spin=0
        this.toast('Returning to coastal waters')
      }
    }
    this.lookTimer-=dt
    if(this.lookTimer<=0)this.camYaw+=turn(p.yaw,this.camYaw)*(1-Math.exp(-dt*(2.15+min(sp,20)*.12)))
  }
  step(dt){
    const p=this.p,k=this.keys
    const previous=p.hit
    const forward=Number(k.has('KeyW')||k.has('ArrowUp'))-Number(k.has('KeyS')||k.has('ArrowDown'))
    const right=Number(k.has('KeyD')||!!p.vehicle&&k.has('ArrowRight'))-Number(k.has('KeyA')||!!p.vehicle&&k.has('ArrowLeft'))
    if(k.has('KeyQ'))this.look(-dt*1.9,0)
    if(k.has('KeyR'))this.look(dt*1.9,0)
    if(p.mode==='foot')this.walk(dt,forward,right)
    else this.drive(dt,forward,right)
    if(p.vehicle)Object.assign(p.vehicle,{x:p.x,z:p.z,yaw:p.yaw,speed:p.speed,steer:p.steer,braking:p.braking,lean:p.lean})
    const heading=p.deck?.yaw
    this.sim.step(dt,p,this.density)
    if(p.deck?.ferry){
      const da=p.deck.yaw-heading,c=cos(da),s=sin(da),x=this.vx
      this.camYaw+=da
      this.vx=x*c+this.vz*s
      this.vz=this.vz*c-x*s
    }
    if(p.vehicle)Object.assign(p.vehicle,{x:p.x,z:p.z,speed:p.speed,dive:p.dive,skid:p.skid})
    if(p.hit>previous){
      this.shake=max(this.shake,p.hit*.27)
      this.crash=max(this.crash,p.hit)
    }
    p.y=this.ground(p)+this.jump
    this.shake*=Math.exp(-7*dt)
    this.crash=max(0,this.crash-4*dt)
    if(this.sim.time>this.until)this.message=''
  }
}
