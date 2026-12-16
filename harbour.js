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
  const grade=t<=0||t>=1?0:(end.x-b.x)*6*t*(1-t)*Math.sign(z-b.z)/length
  const yaw=atan(grade)
  return {x:b.x+(end.x-b.x)*smooth(t),z,yaw,s:sin(yaw),c:cos(yaw)}
}
export const onBridge=(p,r=0)=>abs(p.x-b.x)<b.gate+r&&abs(p.z-b.z)<12.7+r
export function needsLift(ship){
  const d=(b.z-ship.z)*ship.dir
  return ship.airDraft+.87>b.crown-1.56&&d<approachDistance&&d> -ship.depth*.5-21
}

export class Harbour{
  constructor(){
    this.ferry={...ferryPose(terminals[0].z),name:'Alder Ferry',ferry:true,depth:56,width:15.42,
      airDraft:20.8,speed:0,dir:-1,wait:9,landing:terminals[0],heave:0,trips:0}
    this.bridge={phase:'road',gates:0,lift:0,elapsed:0,cycles:0}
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
    const h=this.bridge,f=this.ferry
    h.elapsed+=dt
    switch(h.phase){
      case 'road':
        if(!f.landing&&needsLift(f))this.set('warning')
        break
      case 'warning':
        // Occupancy interlock. Check both footways, both directions, parked
        // cars and pursuit units. A passenger or boat below is not on the road.
        if(h.elapsed<3.2||!p.deck&&p.mode!=='boat'&&onBridge(p,p.mode==='car'?2.89:.59))break
        if(sim.cars.some(c=>!c.taken&&onBridge(c,2.87))||sim.people.some(a=>onBridge(a,.59)))break
        this.set('securing')
        break
      case 'securing':
        h.gates=smooth(h.elapsed/2.32)
        if(h.gates===1)this.set('raising')
        break
      case 'raising':
        h.lift=smooth(h.elapsed/7.4)
        if(h.lift===1)this.set('open')
        break
      case 'open':
        if(!needsLift(f))this.set('lowering')
        break
      case 'lowering':
        h.lift=1-smooth(h.elapsed/7.6)
        if(h.lift===0)this.set('release')
        break
      case 'release':
        h.gates=1-smooth((h.elapsed-.63)/2.32)
        if(h.gates===0){h.cycles++;this.set('road')}
        break
    }
  }
  step(sim,p,dt){
    const f=this.ferry
    f.heave=.058*sin(sim.time*1.59)+.023*sin(sim.time*.892)
    this.controls(sim,p,dt)
    const local=p.deck===f?localPoint(f,p):null,yaw=f.yaw
    if(f.landing){
      f.wait=max(0,f.wait-dt)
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
    f.obstructed=p.mode==='boat'&&nearHull({...f,...pose},p.x,p.z,3.17)
    if(f.obstructed){f.speed=0;return}
    Object.assign(f,pose)
    if(stop<.003)f.speed=0
    if(abs(f.z-end.z)<.003){
      Object.assign(f,ferryPose(end.z))
      f.speed=0;f.landing=end;f.wait=14;f.dir=-f.dir;f.trips++
    }
    if(local){
      const pos=worldPoint(f,local.u,local.v)
      p.x=pos.x;p.z=pos.z;p.yaw+=f.yaw-yaw
    }
  }
  info(p){
    const {bridge:h,ferry:f}=this
    if(f.obstructed&&p.mode==='boat')return 'Ferry waiting  ·  Move clear of the channel'
    if(p.deck===f&&f.landing)return f.landing.name+'  ·  Departing in '+Math.ceil(f.wait)+' s'
    if(h.phase==='warning'&&!p.deck&&p.mode!=='boat'&&onBridge(p,2.89))
      return 'Bridge lift requested  ·  Clear the span to let the ferry pass'
    if(this.closed&&(p.deck===f||hypot(p.x-b.x,p.z-b.z)<148))
      return 'Lion Bridge  ·  '+({warning:'Clearing traffic',securing:'Gates closing',raising:'Lifting',
        open:'Ferry crossing',lowering:'Lowering',release:'Gates opening'})[h.phase]
    if(p.deck===f)return 'Alder Ferry   →   '+terminals[f.dir<0?1:0].name
    return ''
  }
}
