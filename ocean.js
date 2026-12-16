import {crossing,riverX} from './east.js'
import {shore} from './world.js'
import {terrainHeight} from './terrain.js'
import {profile} from './impacts.js'
const {min,max,hypot,sin,cos,abs,atan,sign,exp,sqrt}=Math
export const gravity=9.81,rho=1025
const clamp=(v,l=0,h=1)=>min(h,max(l,v))
const towards=(a,b,n)=>a+clamp(b-a,-n,n)
const smooth=t=>clamp(t)**2*(3-2*clamp(t))

// The CPU and the vertex shader share wave vectors, amplitudes and the
// gravity-wave dispersion relation. Each water contact samples the same sea.
const spectrum=[[.199,.15,.116],[-.504,.287,.061],[.482,-.918,.033],[1.31,1.66,.014]]
  .map(([x,z,a])=>({x,z,a,omega:sqrt(gravity*hypot(x,z))}))
const vec=fn=>'vec4('+spectrum.map(w=>fn(w).toFixed(8)).join(',')+')'
export const swell=`
  uniform float time,rain;
  vec3 waves(vec2 p){
    vec4 phase=${vec(w=>w.x)}*p.x+${vec(w=>w.z)}*p.y+${vec(w=>w.omega)}*time;
    vec4 s=sin(phase),c=cos(phase);
    return vec3(dot(s,${vec(w=>w.a)}),dot(c,${vec(w=>w.a*w.x)}),
      dot(c,${vec(w=>w.a*w.z)}))*(1.+1.25*rain);
  }`
export function waveHeight(x,z,t,rain=0){
  let h=0
  for(const w of spectrum)h+=w.a*sin(x*w.x+z*w.z+t*w.omega)
  return h*(1+1.25*rain)
}
export function current(x,z,t,rain=0,out={}){
  const river=smooth((z+840)/110)*smooth((180-z)/235)*smooth((135-abs(x-riverX(z)))/64)
  const tide=sin(.016*t+z*.0022)
  const stream=(.51+.18*tide+.27*rain)*river
  const drift=(.19+.14*rain)*(1-river)
  out.x=drift*(.78*cos(z*.014+t*.008)+.66*tide)+stream*(riverX(z+1)-riverX(z-1))*.5
  out.z=drift*(.76*sin(.01*x+.016*t)-.52)+stream
  return out
}
// Underwater terrain excludes the pavement on the two elevated crossings.
export const seabed=(x,z,d=shore(x,z))=>d< -16?d*.23-.085:terrainHeight(x,z)
export const dryDeck=(w,x,z)=>!!(crossing(x,z)||w.pier?.(x,z))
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
export function boatStep(p,t,dt,throttle,right,brake,rain){
  const a=p.vehicle,h=a.hydro??=fresh(.039+waveHeight(p.x,p.z,t,rain))
  const mass=936,area=3.38,draft=mass/(rho*area)
  const s=sin(p.yaw),c=cos(p.yaw),v=p.speed
  const flow=current(p.x,p.z,t,rain,h.flow)
  const ux=flow.x*s+flow.z*c,uz=flow.x*c-flow.z*s
  const f=v-ux,u=p.slip-uz,sp=abs(f),planing=smooth((sp-3)/10)
  const radius=1.81,beam=.882
  let up=0,bow=0,port=0
  // Four finite waterplane patches, plus the dynamic lift of a planing hull.
  for(let i=0;i<4;i++){
    const x=i%2?beam:-beam,z=i<2?radius:-radius
    const y=waveHeight(p.x+c*x+s*z,p.z-s*x+c*z,t,rain)
    const submerged=clamp(draft+.039+y-h.y+z*h.pitch-x*h.roll,0,.77)
    const force=rho*gravity*area*.25*submerged
    up+=force
    bow+=z*y;port+=x*y
  }
  const bottom=seabed(p.x,p.z)
  const shallow=clamp((bottom-h.y+draft+.26)/.35)
  const lift=mass*gravity*planing*.281
  h.vy+=clamp((up+lift)/mass-gravity-h.vy*5.28,-17,21)*dt
  h.y+=h.vy*dt
  if(h.y<bottom+draft*.78){h.y=bottom+draft*.78;h.vy=max(0,h.vy)}
  h.depth=max(0,-bottom)
  h.wet=clamp(up/(mass*gravity))
  const wet=clamp((up+lift)/(mass*gravity),.08,1)
  const trim=(.024+.049*abs(throttle))*planing
  angular(h,-bow/(4*radius*radius)-trim,port/(4*beam*beam)+clamp(p.spin*f*.033,-.203,.203),dt,6.9)
  p.braking=brake||v*throttle<-.3
  p.accelerator=towards(p.accelerator,brake?0:throttle,dt*(throttle?2.92:5.28))
  p.steer=towards(p.steer,-right,dt*(right?3.2:5.25))
  const force=clamp(p.accelerator,-.59,1)*min(4980,83700/max(1,sp))*wet
  const drag=.5*rho*(.031-.013*planing)*sp*sp+79*sp
  const waveSlope=bow/(4*radius*radius)
  const retard=drag/mass+(brake?4.94:0)+shallow*(.87+2.1*sp)
  const forward=towards(v+dt*(force/mass-gravity*waveSlope),ux,retard*dt)
  const rudder=p.steer*clamp((f+.98*p.accelerator)*.184,-1,1)*(.652-.151*planing)
  p.spin+=(rudder-p.spin)*(1-exp(-dt*3.05))
  const lateral=towards(u,0,dt*(1.42*abs(u)+.62*u*u+shallow*2.8))+uz
  const a0=p.spin*dt
  p.speed=clamp(forward*cos(a0)+lateral*sin(a0),-6.1,24)
  p.slip=lateral*cos(a0)-forward*sin(a0)
  p.lean=0
}

// A car may wade, float while the body traps air, then settle as it floods.
// The floorpan gets no tyre traction when suspended above the bottom.
export function floodContact(w,a,dt,t,rain){
  const d=w.shore(a.x,a.z)
  if(d>3||dryDeck(w,a.x,a.z)){
    if(a.hydro)a.hydro=null
    return
  }
  const y=seabed(a.x,a.z,d)
  const car=profile(a),h=a.hydro??=fresh(max(y,-.41))
  const field=car.field,high=field?1.37:.749
  const s=sin(a.yaw),c=cos(a.yaw)
  const front=waveHeight(a.x+1.57*s,a.z+1.57*c,t,rain)
  const rear=waveHeight(a.x-1.57*s,a.z-1.57*c,t,rain)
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
  const volume=(hull*area*(1-h.flood)+min(immersion,.68)*(field?1.38:.58))
  const support=volume*rho/car.mass
  h.vy+=(gravity*(support-1)-h.vy*(.6+h.wet*3.4))*dt
  h.y+=h.vy*dt
  if(h.y<=y){h.y=y;h.vy=max(0,h.vy)}
  h.support=clamp(1-support)*clamp(1-(h.y-y)*8)
  const groundSlope=(seabed(a.x-1.17*s,a.z-1.17*c)-seabed(a.x+1.17*s,a.z+1.17*c))/2.34
  const pitch=atan(groundSlope)*h.support+((rear-front)/3.14+h.flood*.24)*(1-h.support)
  angular(h,pitch,h.flood*.148,dt,5.22)
  current(a.x,a.z,t,rain,h.flow)
  return h
}
export function waterDrag(p,h,dt){
  if(!h?.wet)return
  const v=p.vehicle||p,car=profile(v)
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
}

// Integrate pressure over eight strips of waterplane. The still-water
// displacement term cancels gravity, leaving pressure due to the wave,
// trim, heel and heave at each strip. A long keel spans several crests.
export function displacement(q,t,dt,rain=0){
  const draft=q.cargo?5.44:q.cutter?1.94:2.13
  const cb=q.cargo?.759:q.cutter?.465:.623
  const beam=q.width,length=q.depth
  const mass=rho*length*beam*draft*cb
  const area=length*beam*(q.cargo?.91:q.cutter?.714:.804)
  const Ixx=mass*(length*.277)**2,Izz=mass*(beam*.413)**2
  const moored=q.docked||q.landing||q.ramp>.4
  const motion=q.motion??={heave:0,pitch:0,roll:0,v:0,rx:0,rz:0,flow:{},mass}
  current(q.x,q.z,t,rain,motion.flow)
  let fy=0,tx=0,tz=0
  for(let j=0;j<8;j++){
    const b=j>>1,u=beam*(j%2?1:-1)*.286,v=length*(b-1.5)*.236
    const level=waveHeight(q.x+q.c*u+q.s*v,q.z-q.s*u+q.c*v,t,rain)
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
