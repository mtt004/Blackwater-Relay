import {Vector3,Quaternion} from 'three'
import {attached,mount,damage,writePose} from './airStructure.js'
import {collisionCandidates,contactStep} from './airContact.js'
import {enterFluid} from './airWater.js'
import {airportAt} from './airfields.js'
// A 19-seat commuter turboprop. Metres, seconds, radians, kilograms, newtons.
// The intact CG is the model origin. +Z is the nose, +X the port wing. Positive pitch
// raises the nose, positive bank lowers the port wing, yaw increases to port.
const {sin,cos,abs,max,min,sqrt,atan2,hypot,PI,exp}=Math
const clamp=(x,a,b)=>max(a,min(b,x))
const follow=(a,b,d)=>a+clamp(b-a,-d,d)
export const angleError=(goal,now)=>atan2(sin(goal-now),cos(goal-now))
export const degrees=180/PI
export const airframe={empty:4340,fuel:592,span:19.4,area:38.5,efficiency:.805,wheelbase:5.75,gear:1.93,
  power:1460000,static:24300,gravity:9.80665}
const {area,span,efficiency,gear,power,gravity}=airframe
const induced=area/(PI*efficiency*span*span)
export const headingText=yaw=>String((roundBearing(yaw)||360)).padStart(3,'0')
const roundBearing=yaw=>(Math.round(180-yaw*degrees)%360+360)%360
export function makePlane(home,gate,registration,service=false){
  const g=home.gates[gate-1],p=home.world(g.u,g.v,gear)
  return {kind:'plane',registration,service,home,gate,...p,yaw:home.yaw+PI/2,pitch:0,bank:0,
    vx:0,vy:0,vz:0,pitchRate:0,yawRate:0,rollRate:0,ias:0,speed:0,rotation:0,gear:1,gearDown:true,
    engine:0,throttle:0,brake:1,door:1,flaps:0,flapStep:0,passengers:service?16:1,ground:true,agl:0,
    frame:null,pieces:null,parts:null,lost:0,damage:0,flood:0,ditch:null,impact:0,strike:null,
    phase:'stand',active:false,auto:false,failed:'',landing:null,windX:0,windZ:0,rpm:0,travel:0,
    elevator:0,aileron:0,rudder:0,spoiler:0,steering:0,stall:false,shock:.03,time:0,legs:0}
}
export const massOf=p=>p.frame?.mass??(airframe.empty+airframe.fuel+p.passengers*87)
export function windAt(x,y,z,time,wetness){
  const wind=1.9+wetness*2.25,gust=sin(x*.0021+time*.21)+.57*sin(z*.0028-time*.43)
  const boundary=.38+.62*clamp(y/55,0,1)
  return {x:boundary*(wind+.68*gust),z:boundary*(-wind*.45+.52*sin(x*.004-time*.28)),y:boundary*.21*gust}
}
// Finite-wing lift slope, post-stall loss, flap increments and the induced
// component of the drag polar. Ground effect fades with height/span.
export function coefficients(alpha,flaps,wheels,height,slip=0,spoilers=0){
  const a=clamp(alpha,-PI/2,PI/2),limit=.254-.043*flaps
  const separation=clamp((abs(a)-limit)/.225,0,1)
  const attached=.344+5.02*clamp(a,-limit,limit)+.805*flaps
  const cl=(attached*(1-separation)+.82*sin(2*a)*separation)*(1-.54*spoilers)
  const ground=(16*max(.25,height)/span)**2
  const cd=.033+.019*wheels+.067*flaps*flaps+.082*spoilers+induced*cl*cl*ground/(1+ground)
    +separation*1.13*sin(a)**2+.44*sin(slip)**2
  return {cl,cd,stalled:abs(a)>limit,separation}
}
export function forces(p,wind){
  const sy=sin(p.yaw),cy=cos(p.yaw),sp=sin(p.pitch),cp=cos(p.pitch),sb=sin(p.bank),cb=cos(p.bank)
  const dx=p.vx-wind.x,dy=p.vy-wind.y,dz=p.vz-wind.z
  const flat=dx*sy+dz*cy,left=dx*cy-dz*sy,up=dy*cp-flat*sp
  const axial=flat*cp+dy*sp,normal=up*cb+left*sb,side=left*cb-up*sb
  const v=hypot(dx,dy,dz),alpha=atan2(-normal,max(.5,axial)),beta=atan2(side,max(.5,abs(axial)))
  const rho=1.225*exp(-max(0,p.y)/9200),q=.5*rho*v*v
  const aero=coefficients(alpha,p.flaps,p.gear,p.agl+gear,beta,p.spoiler)
  const wing=.5*(Number(attached(p,'wing-1'))+Number(attached(p,'wing1')))
  const lift=q*area*aero.cl*(.114+.886*wing)*clamp(axial/7,0,1)*max(0,cos(beta))
  const drag=q*area*(aero.cd+.031*(p.lost||0)+.067*(p.damage||0))
  const cyForce=-q*area*.75*sin(beta)
  // Rotate wind axes to body axes. Lift is perpendicular to oncoming air.
  const tangential=lift*sin(alpha)-drag*axial/max(.1,v)
  const vertical=lift*cos(alpha)-drag*normal/max(.1,v)
  const single=.5*p.engine*min(airframe.static,power*.84/max(1,axial))*(rho/1.225)**.78
  const leftPower=attached(p,'prop1')?single:0,rightPower=attached(p,'prop-1')?single:0
  const thrust=leftPower+rightPower,splitThrust=leftPower-rightPower
  const inPlane=vertical*cb-cyForce*sb,cross=vertical*sb+cyForce*cb
  const horizontal=(tangential+thrust)*cp-inPlane*sp
  const mass=massOf(p)
  return {ax:(sy*horizontal+cy*cross)/mass,az:(cy*horizontal-sy*cross)/mass,
    ay:((tangential+thrust)*sp+inPlane*cp)/mass-gravity,
    lift,drag,thrust,splitThrust,alpha,beta,rho,axial,q,separation:aero.separation,stalled:aero.stalled,v}
}
export const runwayForward=(p,a,dir)=>p.vx*dir*a.c+p.vz*dir*a.s
// Static stability and control response are aerodynamic moments. A wheel,
// collision or wave can impose its own angular velocity at any time.
function attitude(p,b,f,dt){
  const speed=clamp(f.q/920,0,1)
  const authority=speed*(1-f.separation*.82)*clamp(f.axial/11,0,1)
  const pitchTrim=p.ground?clamp((p.ias-21)/17,0,1):1
  const elevators=Number(attached(p,'tail-1'))+Number(attached(p,'tail1'))
  const intact=1-p.parts.hull.damage*.87
  const tail=elevators*.5*intact
  const fin=Number(attached(p,'fin'))*intact
  const liftPort=Number(attached(p,'wing1')),liftStar=Number(attached(p,'wing-1'))
  const aileron=.5*(liftPort+liftStar)*intact
  const desiredRoll=(p.aileron*.89*authority-(p.ground?0:sin(p.bank)*.34))*aileron
  const desiredPitch=p.elevator*(p.ground?(p.elevator>0?.57:.082):.39)*authority*pitchTrim*tail
    -max(0,p.alpha-.21)*.72-(p.stall?.18:0)-.15*(1-tail)
  const coordinated=f.lift*sin(p.bank)/(b.mass*max(26,f.v))
  const desiredYaw=(p.ground?0:coordinated)+(.78*f.beta+p.rudder*.19)*authority*fin
  const align=speed*(.18+.82*intact)
  const dp=(desiredPitch-p.pitchRate)*(1-exp(-dt*5.6*align*(.21+.79*tail)))
  const dr=(desiredRoll-p.rollRate)*(1-exp(-dt*4.55*align*max(.17,aileron)))
  const dy=(desiredYaw-p.yawRate)*(1-exp(-dt*3.65*align*(.15+.85*fin)*(p.ground?.11:1)))
  const s=sin(p.yaw),c=cos(p.yaw),cp=cos(p.pitch)
  b.omega.x-=c*dp+s*cp*dr
  b.omega.y+=dy-sin(p.pitch)*dr
  b.omega.z+=s*dp-c*cp*dr
  // Loss of one wing or one engine offsets lift / thrust from the new CG.
  if(p.lost){
    torque.set(0,-3.427*f.splitThrust+b.com.x*f.thrust,
      f.lift*((liftPort-liftStar)*4.42-b.com.x))
    torque.applyQuaternion(b.q).applyMatrix3(b.invWorld)
    b.omega.addScaledVector(torque,dt)
  }
}
const torque=new Vector3(),relative=new Vector3(),local=new Vector3(),invQ=new Quaternion()
// Form drag on the projected area of each part, including fragments still
// joined together. Gravity is always active, including after a failure.
function passive(b,wind,dt){
  relative.set(b.v.x-wind.x,b.v.y-wind.y,b.v.z-wind.z)
  const speed=relative.length()
  let projected=0,diameter=0
  if(speed>.001){
    local.copy(relative).divideScalar(speed).applyQuaternion(invQ.copy(b.q).invert())
    for(const e of b.parts){
      const [w,h,d]=e.size
      diameter=max(diameter,w,h,d)
      projected+=abs(local.y)*w*d+abs(local.z)*w*h+abs(local.x)*d*h
    }
    const drag=.5*1.225*.81*projected*speed*dt*b.im
    b.v.addScaledVector(relative,-drag/(1+drag))
  }
  b.v.y-=dt*gravity
  b.omega.multiplyScalar(1/(1+dt*(.08+.037*b.omega.length()*max(1,diameter))))
}
function aeroStep(p,controls,h,wind){
  const b=p.frame,wet=p.parts.hull.water,cut=wet>.045||p.parts.hull.damage>=1
  const {pitch=0,bank=0,rudder=0,brake=0,throttle=0}=controls
  p.gear=follow(p.gear,p.gearDown?1:0,h/3.4)
  p.flaps=follow(p.flaps,p.flapStep*.5,h/4.2)
  p.throttle=cut?0:clamp(throttle,p.ground?-.28:0,1)
  p.brake=clamp(brake,0,1)
  p.engine+=(p.throttle-p.engine)*(1-exp(-h*(cut?6:p.throttle>p.engine?1.18:1.88)))
  p.rpm=clamp((cut?0:.21)+sqrt(abs(p.engine))*.79,0,1)
  p.rotation=(p.rotation+p.rpm*h*102)%(PI*2)
  for(const s of [-1,1]){
    const e=p.parts['prop'+s]
    e.rpm=e.body===b?p.rpm:(e.rpm||0)*exp(-h*(.46+e.water*33+Number(e.body.contact)*14))
    e.bladeAngle=((e.bladeAngle||0)+h*e.rpm*102)%(2*PI)
  }
  p.spoiler=follow(p.spoiler,p.ground&&brake>.25&&p.speed>20?1:0,h*2.4)
  const f=forces(p,wind)
  p.alpha=f.alpha;p.beta=f.beta;p.lift=f.lift;p.drag=f.drag;p.thrust=f.thrust
  p.ias=f.v*sqrt(f.rho/1.225)
  p.stall=!p.ground&&!p.ditch&&(f.stalled||p.ias<30)
  p.elevator=follow(p.elevator,pitch,h*2.8)
  p.aileron=follow(p.aileron,bank,h*3)
  p.rudder=follow(p.rudder,rudder,h*3)
  const fwd=p.vx*sin(p.yaw)+p.vz*cos(p.yaw)
  p.steering=follow(p.steering,clamp(bank+rudder,-1,1)*.68/(1+.0019*fwd*fwd),h*1.85)
  if(p.parts.hull.damage>=1||wet>.28){
    passive(b,wind,h)
    return
  }
  b.v.x+=h*f.ax;b.v.y+=h*f.ay;b.v.z+=h*f.az
  attitude(p,b,f,h)
  // A manoeuvre beyond the joint load limit can overstress the spar even
  // if neither wing is touching anything.
  if(f.q>1450&&abs(f.lift)>b.mass*gravity*4.2){
    for(const s of [-1,1]){
      const e=p.parts['wing'+s]
      const overload=abs(f.lift)*(.5-.08*s*p.aileron)-b.mass*gravity*2.1
      if(e.body===b&&overload>0)damage(p,e,h*overload*3.5)
    }
  }
}
export function fly(p,controls,h,world,wetness=0,traffic,planes){
  if(!(h>0))return
  const b=p.frame||mount(p,massOf(p))
  const wind=windAt(p.x,p.y,p.z,p.time,wetness)
  p.windX=wind.x;p.windZ=wind.z
  p.impact=(p.impact||0)*exp(-h*3.7)
  if(p.strike)p.strike.age+=h
  const strip=airportAt(p.x,p.z)
  const boxes=collisionCandidates(p,world,traffic,planes)
  p.flat=undefined
  if(strip&&abs(p.y-strip.y)<12){
    const {u,v}=strip.local(p.x,p.z)
    // Inside the surveyed level pads all wheels see exactly the same
    // normal. The margin covers the full span, including in a turn.
    if((abs(u)<strip.length*.5+18&&v> -30&&v<strip.taxi+15||
        abs(u-strip.hall.u)<strip.half+103&&v>=strip.taxi&&v<strip.hall.v)&&
        world.height(p.x,p.z)===strip.y&&world.shore(p.x,p.z)>38)p.flat=strip.y
  }
  const near=p.agl<18||p.y<20||boxes.length||p.pieces.length>1
  let travel=b.v.length()+b.omega.length()*9
  for(const q of p.pieces)if(q!==b&&!q.rest)travel=max(travel,q.v.length()+q.omega.length()*3)
  const count=near?max(1,Math.ceil(h*max(120,travel/(boxes.length?.26:.57)))):max(1,Math.ceil(h*60))
  const dt=h/count
  for(let j=0;j<count;j++){
    p.time+=dt
    aeroStep(p,controls,dt,wind)
    for(const q of p.pieces){
      if(q.rest)continue
      if(q!==b)passive(q,wind,dt)
      enterFluid(p,q,dt,world,wetness,traffic)
    }
    contactStep(p,dt,world,wetness,traffic,boxes)
    for(const q of p.pieces){
      if(q.rest)continue
      q.integrate(dt)
      if(q!==b&&q.contact&&!q.wet&&q.v.lengthSq()<.0016&&q.omega.lengthSq()<.0064){
        q.quiet+=dt
        if(q.quiet>1.45){q.rest=true;q.v.setScalar(0);q.omega.setScalar(0)}
      }else q.quiet=0
    }
    writePose(p)
    p.speed=hypot(p.vx,p.vz)
    p.travel+=p.speed*dt
    p.agl=max(0,p.y-max(0,b.terrain)-gear)
    p.shock=0
  }
}
