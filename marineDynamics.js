// All water traffic shares the same contact step, regardless of who is
// steering. The component velocities are stored in world axes during impact.
import {motorStations,cargoHull,cutterHull,ferryHull} from './marine.js'
import {footprint,rigidBody,solveContacts} from './rigidContact.js'
import {hydrostatics} from './ocean.js'
import {profile,velocity,localize,moveHull,recordHit} from './impacts.js'
import {marineBlock} from './shipping.js'

const {sin,cos,atan2,abs,hypot,exp,max,min,PI}=Math
const wrapped=a=>atan2(sin(a),cos(a))
const ellipse=(w,l,n)=>footprint(Array.from({length:n},(_,i)=>[w*sin(2*PI*i/n),l*cos(2*PI*i/n)]))
const dinghy=footprint(motorStations.flatMap(([u,v])=>[[u,v],[-u,v]]))
const sloop=ellipse(1.57,4.62,14),person=ellipse(.315,.54,10)
const shapes=new WeakMap()
export function hullShape(q){
  if(shapes.has(q))return shapes.get(q)
  if(q.kind==='boat')return dinghy
  if(q.tether)return sloop
  const plan=q.outline||(q.cutter?cutterHull:q.ferry?ferryHull:q.cargo?cargoHull:null)
  let shape
  if(plan)shape=footprint(plan.flatMap(([v,u])=>[
    [u*q.width*.5,v*q.depth*.5],[-u*q.width*.5,v*q.depth*.5]]))
  else{
    const spec=profile(q),w=q.width*.5||spec.width||.975,h=q.depth*.5||spec.length
    shape=footprint([-1,1].flatMap(i=>[-1,1].flatMap(j=>[[w*i,h*.78*j],[w*.8*i,h*j]])))
  }
  shapes.set(q,shape)
  return shape
}
function pose(out,q){
  out.x=q.x;out.z=q.z;out.yaw=q.yaw;out.c=q.c;out.s=q.s
  out.speed=q.speed;out.sideSpeed=q.sideSpeed;out.rate=q.rate
  return out
}
function shipSpeed(q,b){
  q.c=cos(q.yaw);q.s=sin(q.yaw)
  q.speed=b.vx*q.s+b.vz*q.c
  q.sideSpeed=b.vx*q.c-b.vz*q.s
  q.rate=b.spin
}
function storeVelocity(p,b){
  localize(p,b)
  if(p.vehicle)Object.assign(p.vehicle,{x:p.x,z:p.z,yaw:p.yaw,speed:p.speed,slip:p.slip,spin:p.spin})
  if(b.change>1.25)recordHit(p,b.change)
}
function moving(p,a,top,bottom){
  const v=velocity(p)
  const b=rigidBody(p,hullShape(a),a.mass||profile(a).mass,v.vx,v.vz,v.spin)
  b.top=top;b.bottom=bottom
  return b
}
// Unpowered craft retain momentum. Integrate drag in the local frame and
// rotate afterwards, preserving the world momentum as a boat yaws.
function drift(sim,h,a,dt){
  a.hit=max(0,(a.hit||0)-2.6*dt)
  const anchor=a.tether
  const x=anchor?a.x-anchor.x:0,z=anchor?a.z-anchor.z:0,angle=anchor?wrapped(a.yaw-anchor.yaw):0
  if(abs(a.speed||0)+abs(a.spin||0)+abs(a.slip||0)+abs(x)+abs(z)+abs(angle)<.001){
    a.speed=a.spin=a.slip=0
    return
  }
  a.speed*=exp(-dt*((anchor?.57:.126)+.048*abs(a.speed)))
  a.slip=(a.slip||0)*exp(-dt*(1.42+.47*abs(a.slip||0)))
  a.spin=(a.spin||0)*exp(-dt*(anchor?1.13:1.67))
  const v=velocity(a)
  if(anchor){
    const distance=hypot(x,z)
    const pull=min(4.6,(.42+max(0,distance-1.3)*1.6)*distance)/max(.001,distance)
    v.vx-=dt*x*pull;v.vz-=dt*z*pull
    v.spin-=dt*angle*.53
  }
  const impact=moveHull(sim.world,a,v,dt,h.boats||[],h)
  localize(a,v)
  if(impact>1.25)recordHit(a,impact)
}
// A route supplies a reference pose, never a constraint on the actual ship.
// In the moving frame integrate the free surge, sway and yaw left by the
// last impulse. Water damps relative motion. Pilot and mooring forces are
// bounded, so even two vessels under timetable control can be displaced.
function follow(q,state,dt,w,h){
  const ref=state.ref
  state.vx=(q.x-ref.x)/dt;state.vz=(q.z-ref.z)/dt
  state.omega=wrapped(q.yaw-ref.yaw)/dt
  pose(ref,q)
  if(!state.active)return
  const k=q.docked||q.landing?1.32:2.75/Math.sqrt(q.depth)
  const limit=q.docked||q.landing?2.1:q.cutter?1.52:.68
  const ax=-k*k*state.dx-1.86*k*state.du
  const az=-k*k*state.dz-1.86*k*state.dv
  const dtForce=dt*min(1,limit/max(.00001,hypot(ax,az)))
  state.du+=ax*dtForce;state.dv+=az*dtForce
  state.dr+=dt*max(-limit/q.depth,min(limit/q.depth,-k*k*state.da-1.86*k*state.dr))
  state.dx+=dt*state.du;state.dz+=dt*state.dv;state.da+=dt*state.dr
  q.x+=state.dx;q.z+=state.dz;q.yaw+=state.da
  q.c=cos(q.yaw);q.s=sin(q.yaw)
  if(marineBlock(w,h,q,q)&&!marineBlock(w,h,q,{...q,...ref})){
    // Keep the reference under the keel when there is no room for the
    // excursion. The static quay absorbs the normal component.
    q.x=state.x;q.z=state.z;q.yaw=state.yaw;q.c=cos(q.yaw);q.s=sin(q.yaw)
    state.du=-state.vx;state.dv=-state.vz;state.dr=-state.omega
  }
}

export class MarineDynamics {
  constructor(world){
    this.states=new WeakMap()
    this.external=new WeakMap()
    this.moorings=world.moorings||[]
    for(const a of this.moorings){
      a.tether??={x:a.x,z:a.z,yaw:a.yaw}
      a.mass??=3580
      Object.assign(a,a.tether,{speed:0,spin:0,slip:0})
    }
    this.bodies=[]
    this.last=[]
  }
  // External impulses (for instance a wing striking a deck) share the
  // same inertia as ship-to-ship contacts, including on a scheduled hull.
  push(q,point,ix,iz){
    const j=this.external.get(q)||{x:0,z:0,spin:0}
    j.x+=ix;j.z+=iz;j.spin+=(point.z-q.z)*ix-(point.x-q.x)*iz
    this.external.set(q,j)
  }
  begin(h){
    for(const q of h.vessels){
      if(q.manual&&!q.pilot){this.states.delete(q);continue}
      let state=this.states.get(q)
      if(!state){
        state={ref:{},active:false,du:0,dv:0,dr:0}
        this.states.set(q,state)
      }
      if(state.active){
        state.x=q.x;state.z=q.z;state.yaw=q.yaw
        pose(q,state.ref)
      }else pose(state.ref,q)
    }
  }
  finish(h,sim,p,dt){
    if(!(dt>0))return
    const bodies=this.bodies
    bodies.length=0
    for(const q of h.vessels){
      const state=this.states.get(q)
      const {mass,draft}=hydrostatics(q)
      let vx,vz,spin
      if(state){
        follow(q,state,dt,sim.world,h)
        vx=state.vx+state.du;vz=state.vz+state.dv;spin=state.omega+state.dr
      }else{
        const side=q.sideSpeed||0
        vx=q.speed*q.s+side*q.c;vz=q.speed*q.c-side*q.s;spin=q.rate||0
      }
      const shape=hullShape(q)
      q.radius2=shape.radius2
      const b=rigidBody(q,shape,mass,vx,vz,spin)
      const j=this.external.get(q)
      if(j){
        b.vx+=j.x/mass;b.vz+=j.z/mass;b.spin+=j.spin/(mass*shape.radius2)
        this.external.delete(q);b.contact=true
      }
      b.ship=true;b.state=state;b.bottom=(q.heave||0)-draft;b.top=q.airDraft
      bodies.push(b)
    }
    for(const list of [h.boats||[],this.moorings])for(const a of list){
      const active=p.vehicle===a
      if(!active)drift(sim,h,a,dt)
      bodies.push(moving(active?p:a,a,1.45,a.tether?-1.37:(a.hydro?.y??.3)-.74))
    }
    const flooded=(o,a)=>{
      const car=profile(a),y=a.hydro.y
      bodies.push(moving(o,a,y+(car.field?2.87:1.57),y))
    }
    for(const a of sim.adrift||[])if(a.hydro&&a!==p.vehicle)flooded(a,a)
    if(p.mode==='car'&&p.vehicle?.hydro?.wet)flooded(p,p.vehicle)
    if(p.swim){
      const a=p.swim,b=rigidBody(p,person,78,a.vx||0,a.vz||0)
      b.bottom=a.head-1.1;b.top=a.head+.19;b.bounce=0
      bodies.push(b)
    }
    this.last=solveContacts(bodies,(b,x,z)=>{
      if(b.ship){
        const q=b.p
        return !marineBlock(sim.world,h,q,{...q,x,z})
      }
      const w=sim.world
      return w.shore(x,z)<.35&&!w.pier(x,z,.35)&&!w.marineObstacle?.(x,z,.35,false)
    })
    for(const b of bodies){
      const q=b.p,state=b.state
      if(!b.contact&&!state?.active)continue
      if(b.ship){
        shipSpeed(q,b)
        if(state){
          const ref=state.ref
          state.dx=q.x-ref.x;state.dz=q.z-ref.z;state.da=wrapped(q.yaw-ref.yaw)
          state.du=b.vx-state.vx;state.dv=b.vz-state.vz;state.dr=b.spin-state.omega
          state.active=abs(state.dx)+abs(state.dz)+abs(state.du)+abs(state.dv)+
            q.depth*(abs(state.da)+abs(state.dr))>1e-6
          if(!state.active){pose(q,ref);state.du=state.dv=state.dr=0}
        }
      }else if(q.swim){
        const a=q.swim
        a.pushX=(a.pushX||0)+b.vx-(a.vx||0)
        a.pushZ=(a.pushZ||0)+b.vz-(a.vz||0)
      }else storeVelocity(q,b)
    }
  }
}
