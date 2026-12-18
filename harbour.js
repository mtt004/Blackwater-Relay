import {displacement} from './ocean.js'
import {rescueCutter,rescueStep,patrolSamples} from './rescue.js'
import {cargoFleet,stepCargo,intersects,helmStep,crewPilot} from './shipping.js'
import {bridges} from './east.js'
import {terminals,localPoint,worldPoint,nearHull} from './marine.js'

const {abs,atan,sin,cos,sqrt,min,max,hypot}=Math
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
export const liftSite=bridges.find(b=>b.lift)
export const liftAngle=1.278 // 73.2 degrees
const b=liftSite
const ferrySpeed=7.35
export const approachDistance=144
export function ferryPose(z){
  // Follow the centre of the fairway through the towers, easing out
  // towards the two west bank landings. Double-ended hull, no turnabout.
  const end=terminals[z>b.z?0:1],length=abs(end.z-b.z)-19
  const t=(abs(z-b.z)-19)/length
  const lane=b.x-10.64
  const grade=t<=0||t>=1?0:(end.x-lane)*6*t*(1-t)*Math.sign(z-b.z)/length
  const yaw=atan(grade)
  return {x:lane+(end.x-lane)*smooth(t),z,yaw,s:sin(yaw),c:cos(yaw)}
}
export const onBridge=(p,r=0)=>abs(p.x-b.x)<b.gate+r&&abs(p.z-b.z)<12.7+r
export function needsLift(ship){
  if(ship.docked||ship.landing||ship.airDraft+.87<=b.crown-1.56)return false
  if(abs(ship.x-b.x)>134||abs(ship.z-b.z)>approachDistance+ship.depth*.5)return false
  if(ship.manual||ship.pilot){
    const extent=(abs(ship.c)*ship.depth+abs(ship.s)*ship.width)*.5
    const gap=abs(b.z-ship.z)-extent
    if(gap<17.7&&abs(ship.x-b.x)<52)return true
    const dir=abs(ship.speed)>.3?Math.sign(ship.speed):ship.order||0
    const dz=(b.z-ship.z)*dir
    if(dz*ship.c<=0||abs(ship.c)<.39||gap>min(143,55+abs(ship.speed)*13))return false
    return abs(ship.x-b.x+ship.s*(b.z-ship.z)/ship.c)<45
  }
  if(!ship.ferry&&!ship.cutter)return false
  const d=(b.z-ship.z)*ship.dir
  return d<approachDistance&&d> -ship.depth*.5-21
}

export class Harbour{
  constructor(world){
    this.ferry={...ferryPose(terminals[0].z),name:'Alder Ferry',ferry:true,depth:56,width:15.42,
      airDraft:20.8,ramp:1,speed:0,dir:-1,wait:9,landing:terminals[0],heave:0,trips:0}
    this.cutter=rescueCutter()
    this.ships=cargoFleet(world)
    this.vessels=[this.ferry,this.cutter,...this.ships]
    this.departures=0;this.nextCall=63
    this.bridge={phase:'road',gates:0,lift:0,elapsed:0,cycles:0}
  }
  get dockedCount(){
    let n=0
    for(const q of this.ships)if(q.docked)n++
    return n
  }
  get closed(){return this.bridge.phase!=='road'}
  blocked(x,z,r=.31){
    return (this.bridge.gates>0||this.bridge.phase==='securing')&&abs(x-b.x)<b.gate+r+.15&&abs(z-b.z)<12.53
  }
  carStop(c){
    if(!this.closed||!c.lane?.road.bridge?.lift||c.joining)return Infinity
    const d=(b.x-c.x)*Math.sign(sin(c.yaw))
    // Traffic already committed to the crossing is allowed to clear it.
    if(d<b.gate+2.87&&this.bridge.phase==='warning')return Infinity
    return d<0?Infinity:d-b.gate-4.44
  }
  set(phase){
    this.bridge.phase=phase
    this.bridge.elapsed=0
  }
  controls(sim,p,dt){
    const h=this.bridge
    this.request=this.vessels.find(needsLift)
    h.elapsed+=dt
    switch(h.phase){
      case 'road':
        if(this.request)this.set('warning')
        break
      case 'warning':
        if(!this.request){this.set('road');break}
        // Occupancy interlock. Check both footways, both directions, parked
        // cars and pursuit units. A passenger or boat below is not on the road.
        if(h.elapsed<3.2||!p.deck&&p.mode!=='boat'&&!p.swim&&onBridge(p,p.mode==='car'?2.89:.59))break
        if(sim.cars.some(c=>!c.taken&&onBridge(c,2.87))||sim.people.some(a=>onBridge(a,.59)))break
        this.set('securing')
        break
      case 'securing':
        if(!this.request){this.set('release');h.elapsed=.63+(1-h.elapsed/2.32)*2.32;break}
        h.gates=smooth(h.elapsed/2.32)
        if(h.gates===1)this.set('raising')
        break
      case 'raising':
        if(!this.request){h.elapsed=(1-h.elapsed/7.4)*7.6;h.phase='lowering';break}
        h.lift=smooth(h.elapsed/7.4)
        if(h.lift===1)this.set('open')
        break
      case 'open':
        if(!this.request)this.set('lowering')
        break
      case 'lowering':
        if(this.request){
          h.phase='raising'
          h.elapsed=max(0,(1-h.elapsed/7.6)*7.4)
          break
        }
        h.lift=1-smooth(h.elapsed/7.6)
        if(h.lift===0)this.set('release')
        break
      case 'release':
        h.gates=1-smooth((h.elapsed-.63)/2.32)
        if(h.gates===0){h.cycles++;this.set('road')}
        break
    }
  }
  returnToCrew(world,q){
    return crewPilot(world,this,q,patrolSamples)
  }
  step(sim,p,dt){
    const q=p.deck,local=q?localPoint(q,p):null,yaw=q?.yaw
    for(const a of this.vessels)if(a.manual&&!a.helm&&!a.pilot&&a.retry>0){
      a.retry-=dt
      if(a.retry<=0)this.returnToCrew(sim.world,a)
    }
    this.controls(sim,p,dt)
    stepCargo(this,sim.world,p,sim.time,dt)
    this.sail(sim,p,dt)
    rescueStep(this,sim.world,p,this.cutter,sim.time,dt)
    for(const a of this.vessels){
      // Only visible ships and vessels under the player's control require
      // every wave sample. Offshore schedules still run independently.
      if(a!==q&&!a.manual&&abs(a.x-p.x)+abs(a.z-p.z)>(sim.economy?417:977))continue
      displacement(a,sim.time,dt,sim.wetness||0,sim.water)
    }
    if(q){
      const point=worldPoint(q,local.u,local.v)
      p.x=point.x;p.z=point.z
      p.yaw+=Math.atan2(sin(q.yaw-yaw),cos(q.yaw-yaw))
    }
  }
  sail(sim,p,dt){
    const f=this.ferry
    if(f.manual){helmStep(sim.world,this,f,dt);return}
    if(f.landing){
      f.wait=max(0,f.wait-dt)
      f.ramp=smooth(min(14-f.wait,f.wait)/1.41)
      if(f.wait>0)return
      f.landing=null
    }
    const end=terminals[f.dir<0?1:0]
    const d=(b.z-f.z)*f.dir,remaining=abs(f.z-end.z)
    const stop=needsLift(f)&&d>0&&this.bridge.phase!=='open'?min(remaining,d-53):remaining
    const limit=min(ferrySpeed,sqrt(1.85*max(0,stop)))
    f.speed+=max(-1.27*dt,min(.87*dt,limit-f.speed))
    const dist=min(max(0,stop),f.speed*dt*f.c)
    const pose=ferryPose(f.z+dist*f.dir)
    // Give the small craft a chance to back out. Never drive through the player.
    f.obstructed=(p.mode==='boat'||p.swim)&&nearHull({...f,...pose},p.x,p.z,3.17)
    if(f.obstructed||this.vessels.some(a=>a!==f&&intersects({...pose,width:f.width,depth:f.depth},a,1.94))){f.speed=0;return}
    Object.assign(f,pose)
    if(stop<.003)f.speed=0
    if(abs(f.z-end.z)<.003){
      Object.assign(f,ferryPose(end.z))
      f.speed=0;f.landing=end;f.wait=14;f.dir=-f.dir;f.trips++
    }
  }
  info(p){
    const {bridge:h,ferry:f,cutter:c}=this
    if(c.obstructed&&p.mode==='boat')return 'Rescue cutter waiting  ·  Move clear of the channel'
    if(c===p.deck&&!c.helm){
      if(c.docked)return c.name+'   ·   Departing in '+Math.ceil(c.wait)+' s'
      if(c.mast<.88)return 'Exchange Bridge  ·  Radar mast lowered'
    }
    if(f.obstructed&&p.mode==='boat')return 'Ferry waiting  ·  Move clear of the channel'
    if(p.deck===f&&f.landing)return f.landing.name+'  ·  Departing in '+Math.ceil(f.wait)+' s'
    if(h.phase==='warning'&&!p.deck&&p.mode!=='boat'&&onBridge(p,2.89))
      return 'Bridge lift requested  ·  Clear the span for river traffic'
    if(this.closed&&(p.deck===f||p.deck===c||hypot(p.x-b.x,p.z-b.z)<148))
      return 'Lion Bridge  ·  '+({warning:'Clearing traffic',securing:'Gates closing',raising:'Lifting',
        open:(this.request?.name||'River traffic')+' crossing',lowering:'Lowering',release:'Gates opening'})[h.phase]
    if(p.deck===f)return 'Alder Ferry   →   '+terminals[f.dir<0?1:0].name
    return ''
  }
}
