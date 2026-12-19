// Vertical motion is integrated in world metres. A dry bridge and the river
// below it can share an XZ coordinate without sharing a collision surface.
import {crossing} from './east.js'
import {overpass,railing,structureHit} from './structures.js'
import {floodContact,waveHeight,seabed,gravity} from './ocean.js'
import {walkWater,waterEntry} from './swim.js'
import {recordHit,profile} from './impacts.js'
import {streetHeight} from './venues.js'
const {abs,sin,cos,min,max,atan}=Math

function support(g,x,z,feet,walk){
  const w=g.world,h=g.sim.harbour.bridge,deck=overpass(w,x,z,h)
  if(deck!==undefined&&feet>=deck-.47){
    if(walk&&crossing(x,z))return deck+.025
    return deck
  }
  if(crossing(x,z)||deck!==undefined)return seabed(x,z)
  if(w.shore(x,z)<0)return seabed(x,z)
  return walk?streetHeight(w,x,z):w.height(x,z)
}
export function streetClear(g,x,z){
  const {p,world:w}=g,y=p.air?.y??p.y,state=g.sim.harbour.bridge
  if(structureHit(w,state,x,z,.303,y,1.76))return false
  if(w.solid(x,z,.31))return false
  if(w.propTop?y<w.propTop(x,z,.29):w.obstacle?.(x,z,.29))return false
  // Walk off a lip from above, but do not climb the vertical quay face
  // from below or clip into a steeply raised bascule.
  const next=overpass(w,x,z,state)
  if(next!==undefined&&next>y+.48&&next<y+3.25)return false
  if(p.air&&w.shore(x,z)>.02&&next===undefined&&w.height(x,z)>y+.44)return false
  return true
}
export function footGravity(g,dt,jump){
  const {p,world:w,sim}=g
  const y=p.air?.y??p.y
  const bottom=support(g,p.x,p.z,y,true)
  if(!p.air&&(jump||bottom<y-.31)){
    // A vault uses the handrail as a push-off. Ordinary jumps retain the
    // same impulse everywhere. Only a real rail can supply that extra lift.
    const rail=jump&&railing(p.x,p.z,2.93,sim.harbour.bridge,y)
    p.air={y,vy:jump?(rail?5.56:4.24):min(.8,max(-2.4,p.groundRate||0)),start:y,vault:!!rail}
  }
  const a=p.air
  if(!a){
    p.groundRate=min(3,max(-3,(bottom-y)/dt))
    g.jump=g.vy=0
    walkWater(g)
    return
  }
  const speed=a.vy
  a.vy-=gravity*dt
  a.y+=(speed+a.vy)*.5*dt
  g.vy=a.vy
  g.jump=max(.06,min(1.55,a.y-a.start))
  if(w.shore(p.x,p.z)<-.1&&bottom<-.22){
    const water=waveHeight(p.x,p.z,sim.time,g.wetness,sim.water)
    if(a.vy<0&&a.y<water-.38&&water-bottom>.79){
      g.shake=max(g.shake,min(.162,-a.vy*.01))
      waterEntry(g,p.x,p.z,true,a)
      return
    }
  }
  if(a.y>bottom+.001||a.vy>0)return
  if(a.vy< -5.2)g.shake=max(g.shake,min(.276,(-a.vy-5.2)*.03))
  p.air=null;p.groundRate=g.jump=g.vy=0
  walkWater(g)
}
// Estimate the departure slope only from wheels still touching the top.
// The bed below a drop must never be sampled as the other end of an axle.
export function roadContact(g,dt){
  const {p,world:w,sim}=g,a=p.vehicle||p
  if(a.air)return 0
  const s=sin(p.yaw),c=cos(p.yaw)
  const here=a.roadY=support(g,p.x,p.z,a.hydro?.y??p.y??Infinity,false)
  const deck=overpass(w,p.x,p.z,sim.harbour.bridge)
  if((deck===undefined&&here<.5)||a.hydro)floodContact(w,a,dt,sim.time,g.wetness,sim.water)
  const end=profile(a).base*.5
  const front=support(g,p.x+s*end,p.z+c*end,here,false)
  const rear=support(g,p.x-s*end,p.z-c*end,here,false)
  const f=front-here,r=rear-here
  if(abs(f)>.56||abs(r)>.56)return abs(f)<.56?f/end:abs(r)<.56?-r/end:0
  return (f-r)/(2*end)
}
export function vehicleGravity(g,dt,slope){
  const {p,world:w,sim}=g,a=p.vehicle||p
  if(a.hydro)return
  const y=a.air?.y??a.roadY??p.y
  const bottom=support(g,p.x,p.z,y,false)
  if(!a.air){
    // A tyre can follow a moderate grade, not a gap beyond suspension
    // droop. Retain the departure velocity in the tangent plane.
    const lost=y-bottom>.32+max(0,-(a.groundRate||0))*dt
    if(!lost){
      a.groundRate=max(-9,min(9,(bottom-y)/dt));a.roadY=bottom
      return
    }
    const speed=p.speed,roll=p.lean||0
    a.air={y,vy:a.groundRate??speed*slope,pitch:-atan(slope),roll,
      pitchRate:Math.sign(speed)*min(.87,1.87/max(1,abs(speed))+.099),
      rollRate:-Math.sign(p.slip)*min(.51,abs(p.slip)*.044)}
  }
  const air=a.air,vy=air.vy
  air.vy-=gravity*dt
  air.y+=.5*dt*(vy+air.vy)
  air.pitch+=(air.pitchRate||0)*dt
  air.roll+=(air.rollRate||0)*dt
  if(w.shore(p.x,p.z)<0&&bottom<-.04&&air.vy<0){
    const surface=waveHeight(p.x,p.z,sim.time,g.wetness,sim.water)
    if(air.y<=surface+.022){
      Object.assign(a,{x:p.x,z:p.z,yaw:p.yaw})
      a.hydro=null
      floodContact(w,a,0,sim.time,g.wetness,sim.water,air)
      g.shake=max(g.shake,min(.27,-air.vy*.017))
      a.air=null;a.roadY=surface;a.groundRate=0
      return
    }
  }
  if(air.y<=bottom&&air.vy<=0){
    if(air.vy< -3.6)recordHit(p,-air.vy*.81)
    a.groundRate=0;a.roadY=bottom;a.air=null
    p.dive=min(.121,-.011*air.vy)
  }
}
