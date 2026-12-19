import {coping} from './structures.js'
import {dockAt} from './marine.js'
import {crossing,riverX} from './east.js'
import {shore} from './world.js'
import {terrainHeight} from './terrain.js'
import {profile} from './impacts.js'
const {min,max,hypot,sin,cos,abs,atan,sign,exp,sqrt}=Math
export const gravity=9.81,rho=1025
const clamp=(v,l=0,h=1)=>min(h,max(l,v))
const towards=(a,b,n)=>a+clamp(b-a,-n,n)
const smooth=t=>clamp(t)**2*(3-2*clamp(t))

// Gravity waves sampled by the CPU and GLSL from one irregular spectrum.
// Frequencies follow the deep-water relation. A bounded shoaling transform
// near the beach steepens the fronts, then limits crests as breakers run up.
const spectrum=[
  [.199,.15,.116],[-.504,.287,.061],[.482,-.918,.033],[1.31,1.66,.014],
  [-.105,.329,.042],[.174,.726,.023],[-1.43,1.19,.0135],[-2.13,2.73,.0073]
].map(([x,z,a])=>({x,z,a,omega:sqrt(gravity*hypot(x,z))}))
const vec=(i,fn)=>'vec4('+spectrum.slice(i,i+4).map(w=>fn(w).toFixed(8)).join(',')+')'
const band=i=>`
    vec4 p${i}=${vec(i,w=>w.x)}*p.x+${vec(i,w=>w.z)}*p.y+${vec(i,w=>w.omega)}*time;
    vec4 s${i}=sin(p${i}),c${i}=cos(p${i});
    result+=vec4(dot(s${i},${vec(i,w=>w.a)}),dot(c${i},${vec(i,w=>w.a*w.x)}),
      dot(c${i},${vec(i,w=>w.a*w.z)}),dot(c${i},${vec(i,w=>w.a*w.omega)}));`
export const swell=`
  uniform float time,rain;
  vec4 incidentSea(vec2 p){
    vec4 result=vec4(0.);
    ${band(0)}
    ${band(4)}
    return result*(1.+1.25*rain);
  }
  vec3 waves(vec2 p){return incidentSea(p).xyz;}
  vec4 shoaling(vec4 v,float depth){
    float shallow=1.-smoothstep(.1,2.6,depth);
    float a=max(.0,depth)*.43+.11+.06*rain;
    float h=v.x*(1.+.25*shallow);
    float b=max(0.,h-.57*a);
    float front=1.-.43*shallow*b/(.43*a+b);
    return vec4(h*front,v.yzw*(1.+shallow*.25)*front);
  }`
export function incidentHeight(x,z,t,rain=0,water){
  let sum=0
  for(const w of spectrum)sum+=w.a*sin(x*w.x+z*w.z+t*w.omega)
  const level=sum*(1+1.25*rain)
  if(!water?.bed)return level
  const depth=-water.bed(x,z)
  if(depth>=2.6)return level
  const shallow=1-smooth((depth-.1)/2.5)
  const a=max(0,depth)*.43+.11+.06*rain,h=level*(1+.25*shallow)
  const b=max(0,h-.57*a)
  return h*(1-.43*shallow*b/(.43*a+b))
}
export function waveHeight(x,z,t,rain=0,water){
  return incidentHeight(x,z,t,rain,water)+(water?water.height(x,z):0)
}
export function current(x,z,t,rain=0,out={},water,depth=0){
  const river=smooth((z+840)/110)*smooth((180-z)/235)*smooth((135-abs(x-riverX(z)))/64)
  const tide=sin(.016*t+z*.0022)
  const stream=(.51+.18*tide+.27*rain)*river
  const drift=(.19+.14*rain)*(1-river)
  out.x=drift*(.78*cos(z*.014+t*.008)+.66*tide)+stream*(riverX(z+1)-riverX(z-1))*.5
  out.z=drift*(.76*sin(.01*x+.016*t)-.52)+stream
  return water?water.velocity(x,z,out,depth):out
}
// Underwater terrain excludes the pavement on the two elevated crossings.
export const seabed=(x,z,d=shore(x,z))=>d< -16&&!(x>3390&&x<3950&&z> -84&&z<191)?d*.23-.085:terrainHeight(x,z)
export const dryDeck=(w,x,z)=>!!(crossing(x,z)||w.pier?.(x,z)||dockAt(x,z)||coping(x,z))
function fresh(y){
  return {y,vy:0,pitch:0,roll:0,wx:0,wz:0,support:1,depth:0,wet:0,flood:0,stalled:false,flow:{}}
}
function angular(h,pitch,roll,dt,frequency){
  // Semi-implicit damped restoring torques, radians about the hull axes.
  h.wx+=((pitch-h.pitch)*frequency*frequency-h.wx*frequency*1.32)*dt
  h.wz+=((roll-h.roll)*frequency*frequency-h.wz*frequency*1.46)*dt
  h.pitch=clamp(h.pitch+dt*h.wx,-.58,.58)
  h.roll=clamp(h.roll+dt*h.wz,-.46,.46)
}
export function boatStep(p,t,dt,throttle,right,brake,rain,water){
  const a=p.vehicle,mass=a.mass||936
  const rest=water?.balance?.(a)??{y:.301,area:5.73,draft:.304,bow:-.698,beam:0,pitch:8.63,roll:1.29}
  const h=a.hydro??=fresh(rest.y+waveHeight(p.x,p.z,t,rain,water))
  const s=sin(p.yaw),c=cos(p.yaw),v=p.speed
  const flow=current(p.x,p.z,t,rain,h.flow,water)
  const ux=flow.x*s+flow.z*c,uz=flow.x*c-flow.z*s
  const f=v-ux,u=p.slip-uz,sp=abs(f),planing=smooth((sp-3)/10)
  const fluid=water?.reaction?.(a)
  const V0=mass/rho
  // Surface integration returns Archimedean support and the moment arm of
  // the submerged shape. Its pressure forces supply lift and form drag.
  // Use the waterplane tangent until the first boundary solve completes.
  const immersion=fluid?fluid.volumeWet:max(0,V0+(rest.y+waveHeight(p.x,p.z,t,rain,water)-h.y)*rest.area)
  const support=immersion*rho*gravity
  const dynamic=fluid?fluid.force.y-support:0
  const lift=clamp(dynamic,-mass*gravity*.28,mass*gravity*.8)
  const damper=1.18*sqrt(gravity*rest.area/V0)
  h.vy+=clamp((support+lift)/mass-gravity-h.vy*damper,-14.8,18.6)*dt
  h.y+=h.vy*dt
  const bottom=seabed(p.x,p.z)
  const shallow=clamp((bottom-h.y+rest.draft+rest.y+.093)/.33)
  if(h.y<bottom+rest.y+rest.draft){h.y=bottom+rest.y+rest.draft;h.vy=max(0,h.vy)}
  h.depth=max(0,-bottom)
  h.wet=clamp(immersion/V0)

  let pitch=0,roll=0
  if(fluid&&immersion>.002){
    const X=fluid.buoyancyCenter.x-fluid.center.x,Z=fluid.buoyancyCenter.z-fluid.center.z
    pitch=h.pitch-(X*s+Z*c-rest.bow)*immersion/max(rest.pitch,.01)
    roll=h.roll+(X*c-Z*s-rest.beam)*immersion/max(rest.roll,.01)
  }
  const trim=(.012+.03*abs(throttle))*planing*h.wet
  angular(h,clamp(pitch,-.174,.174)-trim,clamp(roll,-.28,.28)+clamp(p.spin*f*.033,-.203,.203),dt,6.4)
  p.braking=brake||v*throttle<-.3
  p.accelerator=towards(p.accelerator,brake?0:throttle,dt*(throttle?2.92:5.28))
  p.steer=towards(p.steer,-right,dt*(right?3.2:5.25))
  // Propulsion depends on how much of the propeller disc is immersed.
  // Planing lift alone says little about propeller ventilation.
  const drive=h.actuator??={area:Math.PI*.171**2}
  drive.x=p.x-2.78*s;drive.z=p.z-2.78*c
  // Use the incoming free surface at the disk. Its own pressure drop is
  // already represented by the actuator impulse in the disturbance field.
  drive.depth=incidentHeight(drive.x,drive.z,t,rain,water)-(h.y-.703*cos(h.pitch)+2.78*sin(h.pitch))
  const q=clamp(drive.depth/.171,-1,1)
  const wet=.5+(Math.asin(q)+q*sqrt(max(0,1-q*q)))/Math.PI
  const reverseLimit=.59*clamp((f+6.4)*.74)
  const force=clamp(p.accelerator,-reverseLimit,1)*min(4980,83700/max(1,sp))*wet
  drive.fx=force*sin(p.yaw-p.steer*.42);drive.fz=force*cos(p.yaw-p.steer*.42)
  drive.speed=sp
  const pressure=fluid?max(0,-sign(f)*(fluid.force.x*s+fluid.force.z*c)):0
  const friction=.5*rho*.0039*rest.area*h.wet*sp*sp
  const drag=pressure+friction+51*sp
  h.relative=f;h.thrust=force;h.drag=sign(f)*drag
  h.displaced=immersion
  // Integrated panel drag already includes the inclined wetted surface.
  // Applying hull trim as a second uphill slope would double count it.
  const retard=drag/mass+(brake?4.94:0)+shallow*(.87+2.1*sp)
  const forward=towards(v+dt*force/mass,ux,retard*dt)
  const rudder=p.steer*clamp((f+.98*p.accelerator)*.184,-1,1)*(.652-.151*planing)
  p.spin+=(rudder-p.spin)*(1-exp(-dt*3.05))
  const lateral=towards(u,0,dt*(1.42*abs(u)+.62*u*u+shallow*2.8))+uz
  const a0=p.spin*dt
  // Propulsion is limited by available power. Do not clamp momentum
  // imparted by a collision to the boat's powered speed in reverse.
  p.speed=forward*cos(a0)+lateral*sin(a0)
  p.slip=lateral*cos(a0)-forward*sin(a0)
  p.lean=0
}

// A car may wade, float while the body traps air, then settle as it floods.
// The floorpan gets no tyre traction when suspended above the bottom.
export function floodContact(w,a,dt,t,rain,water,entry){
  const d=w.shore(a.x,a.z)
  if(!entry&&(d>3||dryDeck(w,a.x,a.z)&&(!a.hydro||a.hydro.y>1))){
    if(a.hydro)a.hydro=null
    return
  }
  const y=seabed(a.x,a.z,d)
  const car=profile(a),h=a.hydro??=fresh(max(y,-.41))
  if(entry){
    h.y=entry.y;h.vy=entry.vy;h.pitch=entry.pitch;h.roll=entry.roll
    h.entrySpeed=-entry.vy
  }
  const field=car.field,high=field?1.37:.749
  const s=sin(a.yaw),c=cos(a.yaw)
  const front=waveHeight(a.x+1.57*s,a.z+1.57*c,t,rain,water)
  const rear=waveHeight(a.x-1.57*s,a.z-1.57*c,t,rain,water)
  const surface=(front+rear)*.5
  const depth=h.depth=max(0,surface-y)
  const immersion=max(0,surface-h.y)
  h.wet=clamp(immersion/(field?1.44:.84))
  const flooded=clamp((immersion-(field?.88:.227))/.36)
  h.flood=clamp(h.flood+dt*(flooded*(field?.22:.126)-(immersion<.16?.38:0)))
  if(immersion>high||h.flood>.08)h.stalled=true
  const area=field?3.46:3.92
  // The wheels and axle displace less water than the enclosed cabin.
  const hull=clamp(immersion-(field?.62:.165),0,field?1.13:.88)
  const fluid=water?.reaction?.(a)
  h.sealed=1-.934*h.flood
  const volume=fluid?fluid.volumeWet:(hull*area*(1-h.flood)+min(immersion,.68)*(field?1.38:.58))
  h.displaced=volume
  const support=volume*rho/car.mass
  // Entry drag rises with the actual wetted footprint and opposes the
  // relative vertical speed. Use an implicit step at high impact speeds.
  h.vy+=gravity*(support-1)*dt
  h.vy/=1+dt*(.6+h.wet*(3.4+.5*rho*area*.79*abs(h.vy)/car.mass))
  h.y+=h.vy*dt
  if(h.y<=y){h.y=y;h.vy=max(0,h.vy)}
  h.support=clamp(1-support)*clamp(1-(h.y-y)*8)
  const groundSlope=(seabed(a.x-1.17*s,a.z-1.17*c)-seabed(a.x+1.17*s,a.z+1.17*c))/2.34
  const pitch=atan(groundSlope)*h.support+((rear-front)/3.14+h.flood*.24)*(1-h.support)
  angular(h,pitch,h.flood*.148,dt,5.22)
  current(a.x,a.z,t,rain,h.flow,water,max(0,-h.y))
  return h
}
export function waterDrag(p,h,dt){
  if(!h)return
  h.fx=h.fz=h.work=0
  if(!h.wet)return
  const v=p.vehicle||p,car=profile(v)
  const old=p.speed,lateral=p.slip||0
  const s=sin(p.yaw),c=cos(p.yaw)
  const resistance=(f,r,area)=>{
    const dv=f-r
    // Implicit quadratic drag is stable for shallow high-speed splashes.
    return r+dv/(1+dt*(.5*rho*area*h.wet*abs(dv)/car.mass+.58*h.wet))
  }
  const free=1-h.support
  p.speed=resistance(p.speed,free*(s*h.flow.x+c*h.flow.z),car.field?1.88:.936)
  p.slip=resistance(p.slip||0,free*(c*h.flow.x-s*h.flow.z),car.field?3.1:2.02)
  p.spin=(p.spin||0)*exp(-dt*h.wet*2.1)
  const drag=(old-p.speed)*car.mass/dt,cross=(lateral-p.slip)*car.mass/dt
  h.fx=drag*s+cross*c;h.fz=drag*c-cross*s
  h.work=max(0,drag*old+cross*lateral-h.fx*h.flow.x-h.fz*h.flow.z)
}

// Integrate pressure over eight strips of waterplane. The still-water
// displacement term cancels gravity, leaving pressure due to the wave,
// trim, heel and heave at each strip. A long keel spans several crests.
export function hydrostatics(q){
  const draft=q.draft??(q.cargo?5.44:q.cutter?1.94:2.13)
  const block=q.block??(q.cargo?.759:q.cutter?.465:.623)
  const mass=q.mass??rho*q.depth*q.width*draft*block
  return {draft,mass}
}
export function displacement(q,t,dt,rain=0,water){
  const {mass,draft}=hydrostatics(q)
  const beam=q.width,length=q.depth
  const area=length*beam*(q.cargo?.91:q.cutter?.714:.804)
  const Ixx=mass*(length*.277)**2,Izz=mass*(beam*.413)**2
  const moored=q.docked||q.landing||q.ramp>.4
  const motion=q.motion??={heave:0,pitch:0,roll:0,v:0,rx:0,rz:0,flow:{},mass,draft}
  current(q.x,q.z,t,rain,motion.flow,water)
  let fy=0,tx=0,tz=0
  for(let j=0;j<8;j++){
    const b=j>>1,u=beam*(j%2?1:-1)*.286,v=length*(b-1.5)*.236
    const level=waveHeight(q.x+q.c*u+q.s*v,q.z-q.s*u+q.c*v,t,rain,water)
    const head=level-motion.heave+motion.pitch*v-motion.roll*u
    const force=clamp(head,-draft,draft)*area*rho*gravity*.125
    fy+=force
    tx-=v*force
    tz+=u*force
  }
  const stiffness=gravity*rho*area/mass,frequency=sqrt(stiffness)
  const rollMoment=(q.rate||0)*q.speed*(q.cutter?.036:.007)
  motion.v+=dt*(fy/mass-1.42*frequency*motion.v)
  motion.rx+=dt*(tx/Ixx-1.21*frequency*motion.rx)
  motion.rz+=dt*(tz/Izz-1.12*frequency*motion.rz+rollMoment)
  motion.heave=clamp(motion.heave+motion.v*dt,-.356,.356)
  motion.pitch=clamp(motion.pitch+motion.rx*dt,-.031,.031)
  motion.roll=clamp(motion.roll+motion.rz*dt,-.092,.092)
  // Ramps rest on a fixed landing. Mooring lines limit travel at the quay.
  const restraint=1-exp(-dt*2.31)
  motion.gain=((motion.gain??0)*(1-restraint)+(moored?.085:1)*restraint)
  q.heave=motion.heave*motion.gain
  q.pitch=motion.pitch*motion.gain
  q.roll=motion.roll*motion.gain
  return motion
}
