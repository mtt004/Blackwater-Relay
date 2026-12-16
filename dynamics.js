// Four contact patches. Body +z is forward, +x is to the driver's left.
// Distances in metres, forces in N, torques in Nm, angular speeds in rad/s.
import {profile} from './impacts.js'
const {abs,min,max,cos,sin,tan,atan,atan2,hypot,sqrt,sign,PI,exp,tanh}=Math
const clamp=(x,l=0,r=1)=>min(r,max(l,x))
const approach=(x,y,step)=>x+clamp(y-x,-step,step)
const g=9.81
const transmissions=[
  // static front fraction, CG height, track, tyre radius, front drive share,
  // peak engine torque, peak kW, drag area and final ratio
  [.546,.52,1.59,.337,.37,336,189,.64,3.93],
  [.608,.51,1.56,.316,1,242,126,.662,4.11],
  [.564,.699,1.62,.372,.52,394,177,.913,3.93],
  [.478,.432,1.62,.346,.12,444,278,.606,3.9],
  [.384,1.07,1.938,.785,.36,683,139,4.58,9.62]
].map(([front,cg,track,radius,split,torque,kw,drag,final],i)=>({
  front,cg,track,radius,split,torque,kw,drag,final,
  gears:i===4?[8.91,5.6,3.82,2.65,1.77]:[3.656,2.322,1.651,1.236,.943,.756],
  idle:i===4?760:850,limit:i===4?2450:6650
}))
export const drivetrain=v=>transmissions[v.kind==='tractor'?4:v.kind==='police'?0:(v.seed||0)%4]
const contact=()=>({load:0,force:0,side:0,omega:0,angle:0,slip:0,rotation:0,surface:'asphalt'})
const initialise=()=>({gear:0,shiftTime:0,rpm:850,ax:0,ay:0,wheels:[contact(),contact(),contact(),contact()]})

export function tyreSurface(road,distance,coast,ploughed=false){
  if(road&&distance<=road.width*.5+.39)return road.style==='track'||road.style==='lane'&&road.unsealed?'gravel':'asphalt'
  if(coast<11)return 'sand'
  if(road&&!road.rural&&distance<road.width*.5+4.1)return 'stone'
  return ploughed?'soil':'grass'
}
const surfaces={
  // peak dry grip, wet loss, rolling resistance
  asphalt:[1,.244,.014],stone:[.83,.309,.026],grass:[.574,.345,.078],
  soil:[.523,.4,.089],sand:[.456,.093,.131],gravel:[.717,.197,.047]
}
function engine(state,p,car,trans,dt,sp,braking,throttle){
  const {gears,final,limit,torque,kw,radius,idle}=trans
  const n=sp*final/radius*30/PI
  const reverse=throttle<0||(!throttle&&p.speed<-.05)
  const rpm=n*gears[state.gear]
  if(!reverse&&state.shiftTime===0){
    if(rpm>limit*.906&&state.gear<gears.length-1){state.gear++;state.shiftTime=.196}
    else if(state.gear&&rpm<limit*.356){state.gear--;state.shiftTime=.146}
  }
  if(reverse||sp<1.2)state.gear=0
  state.shiftTime=max(0,state.shiftTime-dt)
  const ratio=reverse?(car.field?3.72:3.51):gears[state.gear]
  const speedRatio=n*ratio/limit
  const revs=max(idle+abs(p.accelerator)*(car.field?525:1440),n*ratio)
  state.rpm=approach(state.rpm,min(revs,limit),dt*limit*2.36)
  if(braking||p.vehicle.hydro?.stalled)return 0
  const curve=1-.86*(clamp(revs/limit)-.537)**2
  const crank=min(torque*curve,kw*1000/(revs*PI/30))
  const governor=clamp((1-speedRatio)*13)*clamp(((reverse?car.field?5.86:12:car.field?11.86:55)-sp)*1.26)
  const cut=1-.79*clamp(state.shiftTime*8)
  return crank*ratio*final*.914/radius*p.accelerator*(reverse?.636:1)*governor*cut
}

// The wheel positions actually carry the body weight. Acceleration unloads
// the front axle and cornering loads the outside tyres. Vertical load is
// conserved even when an inside wheel reaches zero.
export function wheelLoads(state,car,trans,total){
  const {front,cg,track}=trans
  const f=clamp(total*front-car.mass*state.ax*cg/car.base,0,total)
  const transfer=car.mass*state.ay*cg/track
  for(let ax=0;ax<2;ax++){
    const axle=ax?total-f:f
    const left=clamp(.5*axle-transfer*(ax?1-front:front),0,axle)
    state.wheels[ax*2].load=left
    state.wheels[ax*2+1].load=axle-left
  }
}
export function tires(p,dt,throttle,right,hand,slope,wetness,w,nearest){
  const car=profile(p.vehicle),trans=drivetrain(p.vehicle),v=p.speed,sp=abs(v)
  const state=p.dynamics??=initialise()
  const {mass,base}=car,{front,track,split}=trans
  const normal=1/hypot(1,slope)
  const water=p.vehicle.hydro
  const support=water?.support??1
  const total=mass*g*normal*support
  wheelLoads(state,car,trans,total)
  const opposing=throttle*v<-.02
  if(!throttle)p.shift=0
  else if(opposing&&sp>.4)p.shift=.19
  else p.shift=max(0,p.shift-dt)
  p.braking=hand||opposing||p.shift>0
  p.accelerator=approach(p.accelerator,p.braking?0:throttle,dt*(throttle?5:9))
  p.brake=approach(p.brake,p.braking?1:0,dt*9)
  p.lock=approach(p.lock,hand?1:0,dt*(hand?7:4))
  if(throttle||sp>.03)p.autoHold=false
  const response=(car.field?(right?2.32:3.7):right?4.35:6.6)/(1+sp*.036)
  p.steer=approach(p.steer,-right,response*dt)
  const delta=p.steer*car.steer/(1+.051*sp+.00103*sp*sp)
  const tangent=tan(delta)
  const drive=engine(state,p,car,trans,dt,sp,p.braking,throttle)
  let forward=0,side=0,yaw=0,rolling=0,scrub=0
  const s=sin(p.yaw),c=cos(p.yaw)
  const nearEdge=!nearest.road||abs(nearest.dist-nearest.road.width*.5)<3
  const brakeLimit=min(p.brake*mass*11.75,sp*mass/dt)
  const compound=p.vehicle.tyres||'standard'
  for(let i=0;i<4;i++){
    const tyre=state.wheels[i],steers=i<2
    const u=(i%2?-1:1)*track*.5,z=base*(steers?1-front:-front)
    const wx=p.x+u*c+z*s,wz=p.z-u*s+z*c
    const {road,dist}=nearEdge?w.nearest(wx,wz):nearest
    const surface=tyre.surface=tyreSurface(road,dist,p.offroad?w.shore(wx,wz):30,p.field)
    const [peak,loss,resistance]=surfaces[surface]
    const loose=surface!=='asphalt'&&surface!=='stone'
    const tread=loose?(car.field?1.58:compound==='trail'?1.34:compound==='touring'?.91:1):
      compound==='trail'?.92:compound==='touring'?1.068:1
    const film=wetness*clamp(.69+sp*sp/1180,.69,1.57)
    const mu=car.grip/g*min(1.06,peak*tread)*(1-film*loss*(compound==='rain'?.48:1))
    const cap=tyre.load*mu*clamp(1.08-.32*tyre.load/(mass*g),.86,1.08)
    rolling+=tyre.load*resistance*(car.field&&loose?.69:1)
    const angle=tyre.angle=steers?atan(tangent/(1-u*tangent/base)):0
    const sa=sin(angle),ca=cos(angle)
    const along=v-p.spin*u,across=p.slip+p.spin*z
    const vx=along*ca+across*sa,vy=across*ca-along*sa
    const share=steers?split:1-split,bias=steers?.636:.364
    const requested=drive*share*.5-sign(v)*brakeLimit*bias*.5
    const slipAngle=atan2(-vy,max(3.8,abs(vx)))
    // Combined slip ellipse. ABS leaves cornering authority at the front.
    // An applied handbrake locks only the rear wheels.
    const locked=steers?0:p.lock
    const fx=clamp(requested,-cap*(steers&&p.braking?.932:1),cap)
    const fy=cap*tanh((steers?9.6:11.4)*slipAngle)*(1-.82*locked)
    const combined=cap/max(.001,cap,sqrt(fx*fx+fy*fy))
    const longitudinal=fx*combined,lateral=fy*combined
    const f=longitudinal*ca-lateral*sa,l=lateral*ca+longitudinal*sa
    forward+=f;side+=l;yaw+=z*l-u*f
    tyre.force=longitudinal;tyre.side=lateral;tyre.capacity=cap
    tyre.slip=clamp((requested-longitudinal)/max(500,cap)+.068*longitudinal/max(1,cap),-.87,1.3)
    const radius=car.field&&steers?.524:trans.radius
    const omega=(vx+tyre.slip*max(abs(vx),min(4,sp+abs(throttle)*3)))*(1-locked)/radius
    tyre.omega=approach(tyre.omega,omega,dt*(car.field?111:241))
    tyre.rotation=(tyre.rotation+dt*tyre.omega)%(PI*2)
    scrub=max(scrub,clamp((abs(slipAngle)-.087)*3.4),locked*.85,clamp((abs(tyre.slip)-.123)*1.73))
  }
  const grade=g*slope*normal*support
  const engineBrake=!throttle&&!hand?(car.field?.89:.583)*support:0
  const drag=(rolling+.5*1.225*trans.drag*v*v)/mass+engineBrake+(p.autoHold?3*support:0)
  const forwardStep=v+dt*(forward/mass-grade)
  const next=p.braking&&forwardStep*v<=0?0:approach(forwardStep,0,drag*dt)
  const accel=(next-v)/dt
  const lateral=p.slip+dt*side/mass
  const inertia=mass*(car.length**2+(car.width||.975)**2)/3
  p.spin=clamp(p.spin+dt*yaw/inertia,-3.6,3.6)*exp(-dt*support*(.42+.014*sp))
  const da=p.spin*dt
  p.speed=next*cos(da)+lateral*sin(da)
  p.slip=lateral*cos(da)-next*sin(da)
  if(sp<.024&&!throttle&&abs(p.slip)<.02&&abs(p.spin)<.019&&support>.8){
    p.spin=p.slip=0
    if(abs(grade)<drag||p.braking)p.speed=0
  }
  state.ax+=(accel+grade-state.ax)*(1-exp(-dt*10))
  state.ay+=(side/mass-state.ay)*(1-exp(-dt*10))
  p.lean+=(car.roll*state.ay-p.lean)*(1-exp(-dt*7))
  p.dive+=(-clamp(accel,-11,9)*car.roll*.55-p.dive)*(1-exp(-dt*8))
  p.skid=scrub*min(1,sp*.23)
  p.vehicle.wheels=state.wheels
}
