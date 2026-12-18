import {airportAt,runwayAt} from './airfields.js'
// A 19-seat commuter turboprop. Metres, seconds, radians, kilograms, newtons.
// CG is the model origin. +Z is the nose, +X the port wing. Positive pitch
// raises the nose, positive bank lowers the port wing, yaw increases to port.
const {sin,cos,tan,abs,max,min,sqrt,atan2,hypot,PI,exp}=Math
const clamp=(x,a,b)=>max(a,min(b,x))
const follow=(a,b,d)=>a+clamp(b-a,-d,d)
export const angleError=(goal,now)=>atan2(sin(goal-now),cos(goal-now))
export const degrees=180/PI
export const airframe={empty:4340,fuel:592,span:19.4,area:38.5,efficiency:.805,wheelbase:5.75,gear:1.93,
  power:1460000,static:24300,gravity:9.80665}
const {area,span,efficiency,wheelbase,gear,power,gravity}=airframe
const induced=area/(PI*efficiency*span*span)
export const headingText=yaw=>String((roundBearing(yaw)||360)).padStart(3,'0')
const roundBearing=yaw=>(Math.round(180-yaw*degrees)%360+360)%360
export function makePlane(home,gate,registration,service=false){
  const g=home.gates[gate-1],p=home.world(g.u,g.v,gear)
  return {kind:'plane',registration,service,home,gate,...p,yaw:home.yaw+PI/2,pitch:0,bank:0,
    vx:0,vy:0,vz:0,pitchRate:0,yawRate:0,rollRate:0,ias:0,speed:0,rotation:0,gear:1,gearDown:true,
    engine:0,throttle:0,brake:1,door:1,flaps:0,flapStep:0,passengers:service?16:1,ground:true,agl:0,
    phase:'stand',active:false,auto:false,failed:'',landing:null,windX:0,windZ:0,rpm:0,travel:0,
    elevator:0,aileron:0,rudder:0,spoiler:0,steering:0,stall:false,shock:.03,time:0,legs:0}
}
export const massOf=p=>airframe.empty+airframe.fuel+p.passengers*87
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
  const lift=q*area*aero.cl,drag=q*area*aero.cd,cyForce=-q*area*.75*sin(beta)
  // Rotate wind axes to body axes. Lift is perpendicular to oncoming air.
  const tangential=lift*sin(alpha)-drag*cos(alpha)
  const vertical=lift*cos(alpha)+drag*sin(alpha)
  const thrust=p.engine*min(airframe.static,power*.84/max(1,axial))*(rho/1.225)**.78
  const inPlane=vertical*cb-cyForce*sb,cross=vertical*sb+cyForce*cb
  const horizontal=(tangential+thrust)*cp-inPlane*sp
  const mass=massOf(p)
  return {ax:(sy*horizontal+cy*cross)/mass,az:(cy*horizontal-sy*cross)/mass,
    ay:((tangential+thrust)*sp+inPlane*cp)/mass-gravity,
    lift,drag,thrust,alpha,beta,rho,axial,q,stalled:aero.stalled,v}
}
export const runwayForward=(p,a,dir)=>p.vx*dir*a.c+p.vz*dir*a.s
export function fly(p,controls,h,world,wetness=0){
  const {pitch,bank,rudder,brake,throttle}=controls
  p.time+=h
  const strip=airportAt(p.x,p.z)
  const local=strip?.local(p.x,p.z)
  const pavement=strip&&abs(local.u)<strip.length*.5+8&&(
    abs(local.v)<strip.width/2+2||
    abs(local.v-strip.taxi)<13||
    (abs(abs(local.u)-strip.length/2+85)<16&&local.v>0&&local.v<strip.taxi)||
    (abs(local.u-strip.hall.u)<strip.half+90&&local.v>strip.taxi&&local.v<strip.hall.v))
  const mass=massOf(p)
  const wind=windAt(p.x,p.y,p.z,p.time,wetness)
  p.windX=wind.x;p.windZ=wind.z
  p.gear=follow(p.gear,p.gearDown?1:0,h/3.4)
  p.flaps=follow(p.flaps,p.flapStep*.5,h/4.2)
  p.throttle=clamp(throttle,p.ground?-.28:0,1)
  p.brake=clamp(brake,0,1)
  p.engine+=(p.throttle-p.engine)*(1-exp(-h*(p.throttle>p.engine?1.18:1.88)))
  p.rpm=clamp(.21+sqrt(abs(p.engine))*.79,0,1)
  p.rotation=(p.rotation+p.rpm*h*102)% (PI*2)
  p.spoiler=follow(p.spoiler,p.ground&&brake>.25&&p.speed>20?1:0,h*2.4)
  const f=forces(p,wind)
  p.alpha=f.alpha;p.beta=f.beta;p.lift=f.lift;p.drag=f.drag;p.thrust=f.thrust
  p.ias=f.v*sqrt(f.rho/1.225)
  p.stall=!p.ground&&(f.stalled||p.ias<30)
  const authority=clamp(f.q/920,.04,1)
  p.elevator=follow(p.elevator,pitch,h*2.8)
  p.aileron=follow(p.aileron,bank,h*3)
  p.rudder=follow(p.rudder,rudder,h*3)
  const cmdRoll=p.ground?-p.bank*7:p.aileron*.89*authority-p.bank*.34
  const rotate=p.ground?clamp((p.ias-25)/14,0,1):1
  const cmdPitch=p.elevator*.39*authority*rotate-(p.ground?p.pitch*(1-rotate)*6.8:0)
    -(p.stall?.29:0)-max(0,p.alpha-.21)*.72
  p.rollRate+=(cmdRoll-p.rollRate)*(1-exp(-h*4.55))
  p.pitchRate+=(cmdPitch-p.pitchRate)*(1-exp(-h*5.6))
  p.pitch=clamp(p.pitch+p.pitchRate*h,p.ground?0:-1.16,p.ground?.192:.84)
  p.bank=clamp(p.bank+p.rollRate*h,-1.21,1.21)
  const sy=sin(p.yaw),cy=cos(p.yaw),forward=p.vx*sy+p.vz*cy
  p.steering=follow(p.steering,clamp(bank+rudder,-1,1)*.68/(1+.0019*forward*forward),h*1.85)
  const traction=(pavement?.75:.46)*(1-.39*wetness)
  const axle=clamp(forward*tan(p.steering)/wheelbase,-.57,.57)
  const turn=clamp(axle,-traction*gravity/max(abs(forward),1),traction*gravity/max(abs(forward),1))
  const coordinated=gravity*tan(p.bank)/max(26,f.v)
  const cmdYaw=p.ground?turn:coordinated+(.78*f.beta+p.rudder*.19)*authority
  p.yawRate+=(cmdYaw-p.yawRate)*(1-exp(-h*(p.ground?7.9:3.65)))
  p.yaw=angleError(p.yaw+p.yawRate*h,0)
  p.vx+=h*f.ax;p.vy+=h*f.ay;p.vz+=h*f.az
  if(p.ground){
    const s=sin(p.yaw),c=cos(p.yaw)
    const lateral=p.vx*c-p.vz*s,longitudinal=p.vx*s+p.vz*c
    const weight=max(0,-f.ay),adhesion=weight*traction
    const side=clamp(-lateral*19,-adhesion,adhesion)
    const avail=sqrt(max(0,adhesion**2-side**2))
    const rolling=(pavement?.018:.084)*weight
    const braking=min(abs(longitudinal)/h,rolling+avail*p.brake*.88)*Math.sign(longitudinal)
    p.vx+=h*(side*c-braking*s);p.vz+=h*(-side*s-braking*c)
  }
  const dist=hypot(p.vx,p.vz)*h
  p.speed=hypot(p.vx,p.vz);p.travel+=dist
  p.x+=h*p.vx;p.z+=h*p.vz;p.y+=h*p.vy
  // Nose-up rotation pivots about the main wheels. The contact constraint is
  // unilateral. Evaluate sink rate before damping and compressing the strut.
  const surface=max(0,world.height(p.x,p.z)),clearance=gear*.62+gear*.38*p.gear+.83*max(0,sin(p.pitch))
  p.agl=p.y-surface-clearance
  if(p.agl<=.005&&p.vy<=.15){
    if(!p.ground){
      const rate=-p.vy
      p.landing={sink:rate,at:runwayAt(p.x,p.z)?.id,speed:p.speed,bank:p.bank,x:p.x,z:p.z}
      if(p.gear<.95)p.failed='Landing gear was up'
      else if(rate>5.4||abs(p.bank)>.215)p.failed='Hard landing'
      p.shock=min(.24,.041*max(0,rate))
    }
    p.ground=true
    p.vy=max(0,p.vy)
    p.y=surface+clearance
    p.agl=0
    if(world.shore(p.x,p.z)<=0)p.failed='Ditched at sea'
    if(!pavement&&p.speed>35)p.failed='Runway excursion'
  }else if(p.agl>.005||p.vy>.15)p.ground=false
  p.shock+=(p.ground?.029-p.shock:-p.shock)*(1-exp(-h*5))
  if(p.y>1820)p.vy=min(p.vy,-.08)
  if(p.x< -5900||p.x>9200||p.z< -8300||p.z>5100)p.failed='Outside the flight area'
}
