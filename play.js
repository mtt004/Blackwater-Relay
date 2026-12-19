import {streetClear,footGravity,vehicleGravity,roadContact} from './gravity.js'
import {overpass} from './structures.js'
import {Transport} from './transport.js'
import {DisplacedWater} from './displacedWater.js'
import {IslandLife} from './islandLife.js'
import {passage,floorHeight,streetHeight} from './venues.js'
import {discoveryAtSea} from './diveSites.js'
import {goOverboard,swimStep,swimmingAction,waterOpen,waterRecovery,walkWater} from './swim.js'
import {boatStep,waterDrag} from './ocean.js'
import {tires} from './dynamics.js'
import {controls as shipControls,leaveHelm} from './shipping.js'
import {boardingAction} from './boarding.js'
import {onBridge} from './harbour.js'
import {inCabin,cargoAccess,deckFree,deckY,localPoint,dockAt,landingY,rampEnd} from './marine.js'
import {Simulation} from './simulation.js'
import {clamp} from './world.js'
import {stopLine} from './junctions.js'
import {profile,velocity,localize,moveHull,recordHit,recoverPerson} from './impacts.js'
const {abs,sin,cos,atan2,hypot,max,min,PI}=Math
export const turn=(a,b)=>atan2(sin(a-b),cos(a-b))
export const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const towards=(v,target,rate)=>v+clamp(target-v,-rate,rate)
const idle=()=>({air:null,groundRate:0,dynamics:null,autoHold:false,steer:0,slip:0,spin:0,lean:0,dive:0,skid:0,braking:false,
  accelerator:0,brake:0,lock:0,shift:0,impact:null,hit:0})

export class Game{
  constructor(world,preset=1,density=1){
    this.world=world
    this.preset=preset
    this.density=density
    this.sim=new Simulation(world,density,preset===0)
    this.wetness=0
    this.keys=new Set()
    this.p={kind:'player',seed:1}
    this.newSession()
    this.life=new IslandLife(this)
  }
  newSession(){
    if(this.boats){
      this.p.vehicle=this.p.deck=null
      this.p.mode='foot'
      Object.assign(this.sim,new Simulation(this.world,this.density,this.preset===0))
    }
    this.transport=new Transport(this)
    this.sim.rail=this.transport.rail
    this.sim.transport=this.transport
    this.adrift=this.sim.adrift
    this.sim.water=new DisplacedWater(this.world)
    if(this.life)this.sim.starter.tyres=this.life.record.fitted
    this.boats=this.world.docks.map(({x,z},i)=>({
      kind:'boat',afloat:true,mass:936,seed:i+3,x:x+5.6,z:z+20,yaw:0,speed:0,steer:0,occupied:false
    }))
    this.sim.harbour.boats=this.boats
    this.reset(this.world.spawn)
  }
  reset(point){
    this.transport.cancel()
    const p=this.p
    const travel=dist(p,point)>190
    if(p.vehicle)this.release()
    if(p.mode==='ship')leaveHelm(p.deck,this.sim.harbour,this.world)
    this.shipView=0;this.firstPerson=false
    p.inside=p.scope=p.ride=p.elevator=null;p.lobby=false
    Object.assign(p,point,idle(),{wading:0,swim:null,deck:null,upper:false,cabin:false,mode:'foot',vehicle:null,speed:0,limit:30,offroad:false})
    this.approach=null
    this.vx=this.vz=this.lookTimer=this.crash=this.shake=this.jump=this.vy=0
    this.camYaw=p.yaw
    this.pitch=.18
    this.message=''
    this.sim.resetPolice()
    this.keys.clear()
    p.y=this.ground(p)
    if(travel){
      this.sim.water=new DisplacedWater(this.world)
      this.sim.arrive(p,this.density)
    }
  }
  ground(p){
    if(p.metro)return this.transport.floor(p.x,p.z)
    if(p.ride||p.swim||p.mode==='plane')return p.y
    if(p.inside)return floorHeight(p)
    if(p.deck)return deckY(p.deck,p,p.upper)
    if(p.air)return p.air.y-this.jump
    if(p.vehicle?.air)return p.vehicle.air.y
    if(p.vehicle?.hydro)return p.vehicle.hydro.y
    if(p.mode==='boat'||p.kind==='boat')return this.sim.water.balance(p.vehicle||p).y+this.sim.water.height(p.x,p.z)
    const w=this.world
    const dock=dockAt(p.x,p.z)
    if(dock&&p.mode==='foot')return landingY(dock,p.x)
    const top=overpass(w,p.x,p.z,this.sim.harbour.bridge)
    return top??streetHeight(w,p.x,p.z)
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
    if(p.mode!=='foot'||p.deck||p.inside||p.metro)return null
    let closest,range=4.35
    if(p.y<4.5)for(let b of this.boats)if(dist(p,b)<5.6){closest=b;range=dist(p,b)}
    for(let c of this.sim.cars){
      if(c.hydro?.stalled||this.sim.harbour.blocked(c.x,c.z,1.3)||abs(c.speed)>3.25||c.impact||c.kind==='police'||c.taken)continue
      const d=dist(c,p)
      if(d<range&&!this.world.solid((p.x+c.x)/2,(p.z+c.z)/2,.2)){range=d;closest=c}
    }
    return closest
  }
  release(){
    const p=this.p
    if(p.mode==='car'){
      this.sim.leave(p.vehicle)
      if(p.vehicle.hydro){
        Object.assign(p.vehicle,{speed:p.speed,spin:p.spin,slip:p.slip})
        this.adrift.add(p.vehicle)
      }
    }
    else Object.assign(p.vehicle,{occupied:false,steer:0,speed:p.speed,slip:p.slip,spin:p.spin})
    Object.assign(p.vehicle,{dive:0,lean:0,skid:0})
    Object.assign(p,idle(),{mode:'foot',vehicle:null,speed:0})
    this.approach=null
    this.vx=this.vz=0
  }
  enter(v){
    const p=this.p
    p.deck=null;p.upper=false;p.swim=null;p.wading=0
    const boat=v.kind==='boat'
    if(!boat)this.sim.take(v)
    v.occupied=true
    Object.assign(p,idle(),{mode:boat?'boat':'car',vehicle:v,x:v.x,z:v.z,yaw:v.yaw,speed:v.speed,slip:v.slip||0,spin:v.spin||0})
    this.jump=this.vy=this.lookTimer=0
    this.camYaw=p.yaw;this.pitch=this.firstPerson?.104:v.kind==='tractor'?.31:.235
    this.toast(boat?'Slow down near a pier or beach to step ashore':v.kind==='tractor'?'Tractor   ·   W / S   Drive & reverse     ·     Space   Brake     ·     E   Dismount':profile(v).name+'   ·   W / S   Drive & reverse     ·     Space   Handbrake',4)
    p.y=this.ground(p)
  }
  use(){
    if(this.p.air||this.p.vehicle?.air)return
    if(this.transport.use())return
    const p=this.p,w=this.world
    const action=p.swim?discoveryAtSea(this)||swimmingAction(this):this.life.action()||boardingAction(this)
    if(action)return action.run()
    if(p.inside)return this.toast(this.life.hint())
    if(p.swim)return this.toast('Swim alongside a motorboat or pier to climb out')
    if(p.mode==='car'&&p.vehicle.hydro?.depth>.69&&goOverboard(this))return
    if(p.cabin)return this.toast('E at the helm  ·  Move to a side door to leave')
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
      if(!spot&&boat&&goOverboard(this))return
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
    const assist=p.metro?this.transport.assistWalk(forward,right):undefined
    const yaw=assist??(this.camYaw-atan2(right,forward))
    let v=(forward||right||assist!==undefined)?(k.has('ShiftLeft')||k.has('ShiftRight')?6.25:2.55):0
    if(p.wading)v*=1-p.wading*.58
    // At toe-off the planted leg can also give a forward impulse.
    const push=!p.air&&!p.metro&&k.has('Space')&&v>0&&hypot(this.vx,this.vz)>1.6
    const control=p.air?(v?(p.air.vault&&p.air.vy>0?12:1.53):.15):16
    this.vx=towards(this.vx,sin(yaw)*v,dt*control+(push?2.44:0))
    this.vz=towards(this.vz,cos(yaw)*v,dt*control+(push?2.44:0))
    const door=!p.metro&&!p.deck&&(p.inside||this.life.nearestDoor(p))
    const open=(x,z)=>{
      if(p.metro)return this.transport.clear(x,z)
      if(door){
        const clear=passage(door,x,z,p)
        if(clear!==undefined)return clear
      }
      if(p.deck){
        if(p.cabin){
          const {u,v}=localPoint(p.deck,{x,z})
          return inCabin(p.deck,u,v)
        }
        if(p.deck.docked&&p.deck.cargo&&!p.upper&&localPoint(p.deck,{x,z}).u>rampEnd+.11){
          if(w.blocked(x,z,.34)||w.obstacle?.(x,z,.33))return false
          p.deck=null
          return true
        }
        return deckFree(p.deck,{x,z},p.upper)
      }
      const access=cargoAccess(this.sim.harbour.ships,x,z)
      if(access){p.deck=access;return true}
      return streetClear(this,x,z)
    }
    const x=p.x+this.vx*dt,z=p.z+this.vz*dt
    if(open(x,p.z))p.x=x
    else this.vx=0
    if(open(p.x,z))p.z=z
    else this.vz=0
    if(door)this.life.cross(door)
    p.speed=hypot(this.vx,this.vz)
    if(v)p.yaw+=clamp(turn(yaw,p.yaw),-dt*10,dt*10)
    const launch=k.has('Space')&&this.jump===0&&!p.elevator
    if(launch)k.delete('Space')
    if(!p.metro&&!p.deck&&!p.inside&&!p.elevator){
      footGravity(this,dt,launch)
      return
    }
    p.air=null
    if(launch)this.vy=4.05
    this.vy-=11*dt
    this.jump=max(0,this.jump+this.vy*dt)
    if(p.metro){
      // Normal jump, limited by the actual headroom in the carriage/lift.
      const r=this.transport.railState
      const ceiling=r.train?.39:r.lift?.72:.82
      if(this.jump>ceiling){this.jump=ceiling;this.vy=min(0,this.vy)}
      this.transport.onFoot()
    }
    else walkWater(this)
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
      const inbound=alignment>0?road.points[road.points.length-1].yaw:road.points[0].yaw+PI
      p.wrongWay=abs(alignment)>.8&&lateral*alignment<-.9&&distance>12&&road.length-distance>12
      const line=road.crossings?stopLine(road,alignment>0?-1:1):0
      if(this.approach===road&&this.stopDistance>line&&distance<=line&&distance>line-1.3&&
          abs(alignment)>.82&&lateral*alignment>0&&!this.sim.green(node,inbound))
        this.sim.offence('Red light',1,p)
      this.approach=road;this.stopDistance=distance
    }else this.approach=null
    const hand=k.has('Space'),sp=abs(p.speed)
    p.hit=p.vehicle.hit=max(0,p.hit-dt*2.6)
    let slope=0
    if(boat)boatStep(p,this.sim.time,dt,throttle,right,hand,this.wetness,this.sim.water)
    else{
      slope=roadContact(this,dt)
      tires(p,dt,throttle,right,hand,slope,clamp(this.wetness,0,1),w,n)
      waterDrag(p,p.vehicle.hydro,dt)
    }
    const v=velocity(p,p.yaw+p.spin*dt)
    const impact=moveHull(w,p,v,dt,boat?this.boats:null,this.sim.harbour)
    localize(p,v)
    if(!boat)vehicleGravity(this,dt,slope)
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
    if(this.firstPerson)this.camYaw+=p.spin*dt
    if(this.lookTimer<=0)this.camYaw+=turn(p.yaw,this.camYaw)*(1-Math.exp(-dt*(2.15+min(sp,20)*.12)))
  }
  step(dt){
    const p=this.p,k=this.keys
    const previous=p.hit
    const forward=Number(k.has('KeyW')||k.has('ArrowUp'))-Number(k.has('KeyS')||k.has('ArrowDown'))
    const right=Number(k.has('KeyD')||p.mode!=='foot'&&k.has('ArrowRight'))-Number(k.has('KeyA')||p.mode!=='foot'&&k.has('ArrowLeft'))
    if(p.mode!=='plane'&&k.has('KeyQ'))this.look(-dt*1.9,0)
    if(p.mode!=='plane'&&k.has('KeyR'))this.look(dt*1.9,0)
    const travelling=this.transport.step(dt,forward,right)
    if(travelling){this.vx=this.vz=0}
    else if(p.ride||p.scope||p.elevator){p.speed=0;this.vx=this.vz=0}
    else if(p.mode==='foot')this.walk(dt,forward,right)
    else if(p.swim)swimStep(this,dt,forward,right)
    else if(p.mode==='ship')shipControls(this,dt,forward,right)
    else if(dt>1/50){
      // Tyre patches and impacts still resolve at 60 Hz on the light preset.
      for(let i=0;i<2;i++){
        this.drive(dt*.5,forward,right)
        Object.assign(p.vehicle,{x:p.x,z:p.z,yaw:p.yaw,speed:p.speed})
      }
    }else this.drive(dt,forward,right)
    if(p.vehicle)Object.assign(p.vehicle,{x:p.x,z:p.z,yaw:p.yaw,speed:p.speed,steer:p.steer,braking:p.braking,lean:p.lean})
    waterRecovery(this,dt)
    const heading=p.deck?.yaw
    this.sim.wetness=this.wetness
    this.sim.step(dt,p,this.density)
    if(!p.metro&&(!travelling||p.mode==='plane'&&p.y<16))this.sim.water.step(this,dt)
    this.life.step(dt)
    if(p.deck){
      const da=turn(p.deck.yaw,heading),c=cos(da),s=sin(da),x=this.vx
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
