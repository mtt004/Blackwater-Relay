import * as T from 'three'
import {black,navy,TAU,sides} from './actorModel.js'
import {tractor} from './actorTractor.js'
import {car} from './actorVehicles.js'
import {boat,animateBoat} from './actorBoat.js'
import {person,grip} from './actorPeople.js'

const complexions = [0x9e5838,0xbd8058,0xe6aa82,0x6e3d2c,0xd89970,0xf1c4a4]
const shirts = [0x267568,0xc36547,0xf4e5cf,0x384968,0xbfa25d,0xbdd5ce,0x87334a,0x30313c,0x7698b8,0xe2b1a2,0x427b91]
const hairColors = [0x30251f,0x653f2b,0x211e20,0xad8357,0x625751,0x452b20,0x242021]

function driver(m,x,y,z,officer,seed) {
  // Traffic drivers share geometry with their car. Only the player needs
  // the articulated character and a live steering grip inside the cabin.
  m.joint('driver',x,y,z)
  const skin=complexions[seed%complexions.length]
  const shirt=officer?navy:shirts[seed%shirts.length]
  const hair=officer?navy:hairColors[seed%hairColors.length]
  m.oval(shirt,[[y-.554,.18,.12,z,x],[y-.236,.213,.136,z,x],[y-.14,.207,.121,z,x],[y-.103,.09,.082,z,x]],9)
  m.oval(skin,[[y-.157,.061,.064,z,x],[y-.078,.069,.085,z+.028,x],[y-.036,.086,.108,z+.012,x],
    [y+.051,.093,.114,z,x],[y+.11,.071,.092,z,x]],9)
  m.oval(hair,[[y+.041,.096,.124,z,x],[y+.114,.094,.106,z,x],[y+.146,.063,.073,z,x]],9)
  if(officer)m.oval(navy,[[y+.048,.087,.076,z+.1,x],[y+.058,.093,.082,z+.1,x]],9)
  for (const s of sides) {
    const elbow=[x+s*.233,y-.356,z+.132]
    m.bar(shirt,[x+s*.158,y-.181,z],elbow,.071)
    m.bar(skin,elbow,[x+s*.151,y-.206,z+.425],.047)
    m.bar(black,[x+s*.014,y+.017,z+.118],[x+s*.059,y+.017,z+.099],.014)
  }
}

const columnAxis=new T.Vector3(0,-.046,.146).normalize()
function steering(group,time,steer,occupied){
  const r=group.rig,driving=occupied==='player',angle=-.78*steer
  r.driver.scale.setScalar(occupied&&!driving?1:.0001)
  r.steering.quaternion.setFromAxisAngle(columnAxis,angle)
  if(!driving){
    if(group.pilot)group.pilot.visible=false
    return
  }
  const hub=r.steering.rest
  if(!group.pilot){
    const pilot=group.pilot=person('player',0,false)
    pilot.position.set(hub.x,hub.y-(hub.y<.9?1.447:1.41),hub.z-.541)
    for(const s of sides){
      pilot.rig['thigh'+s].rotation.x=-1.781
      pilot.rig['shin'+s].rotation.x=.491
      pilot.rig['foot'+s].rotation.x=.99
    }
    group.add(pilot)
  }
  const pilot=group.pilot
  pilot.visible=true
  pilot.rig.torso.rotation.set(.078+.008*sin(time*2.44),.048*steer,-.052*steer)
  pilot.rig.head.rotation.set(-.054,.28*steer+.061*sin(time*.89),.021*steer)
  for(const s of sides)grip(pilot,s,angle,hub,columnAxis,.153)
}

function build(kind,seed,far) {
  seed = Math.abs(Math.trunc(seed)) || 0
  const vehicle = kind==='car' || kind==='police'
  const group=vehicle?car(kind==='police',seed,far,driver):
    kind==='boat'?boat(seed,far):kind==='tractor'?tractor(seed,far):
    person(kind,seed,far)
  group.name=kind
  if (!far) {
    group.phase = kind==='ped'?seed*2.393%TAU:0
    group.gait = group.bank = 0
    group.idleOffset = seed%127
    animateActor(group,0,0,0,0,false,false,kind!=='boat')
  }
  return group
}

export function createActor(kind,seed=0) { return build(kind,seed,false) }
export function createDistantActor(kind,seed=0) { return build(kind,seed,true) }

export function animateActor(group,dt,time,speed,steer=0,siren=false,braking=false,occupied=true,jump=0,state={}) {
  const r = group.rig
  if (!r) return
  if (r.motor) return animateBoat(group,time,speed,steer,occupied)
  if (r.driver) {
    steering(group,time,steer,occupied)
    group.phase = (group.phase + dt*speed/r.front1.rest.y)%TAU
    if(r.brakeTop)r.brakeTop.scale.setScalar(braking?1:.0001)
    if(r.beacon){
      r.beacon.scale.setScalar(occupied&&sin(time*10)>0?1:.0001)
      group.rearPhase=((group.rearPhase||0)+dt*speed/r.rear1.rest.y)%TAU
    }
    const wheelAngle = occupied==='player' ? (r.beacon?.765:.59)*steer/(1+Math.abs(speed)*.046) : .47*steer
    for (const s of sides) {
      const wheel=occupied==='player'&&state.wheels?.[s>0?0:1]
      const rear=occupied==='player'&&state.wheels?.[s>0?2:3]
      r['front'+s].rotation.set(wheel?wheel.rotation:group.phase,wheel?wheel.angle:wheelAngle,0,'YXZ')
      r['caliper'+s].rotation.y=wheel?wheel.angle:wheelAngle
      r['rear'+s].rotation.x = rear?rear.rotation:group.rearPhase??group.phase
      r['brake'+s].scale.setScalar(braking?1:.0001)
      const light = r['light'+s]
      if (light) light.scale.setScalar(siren && Math.sign(Math.sin(19*time))===s ? 1 : .0001)
    }
    return
  }
  movePerson(group,dt,time,speed,jump,state)
}

// Solve the knee and ankle from each shoe's rolling contact point. The
// planted phase travels backwards at the character's true forward speed.
const {sin,cos,atan2,acos,min,max,abs,PI}=Math
const {smoothstep,clamp,lerp}=T.MathUtils
const upper=Math.hypot(.393,.019),lower=Math.hypot(.396,.019)
const atRest=atan2(.019,.393),kneeRest=atRest+atan2(.019,.396)
function legPose(r,s,cycle,run,stride,gait,lift,air,standing,hip){
  const plant=.526-.267*run
  const arc=stride*plant
  const heel=-.237+.153*run,tip=.378+.33*run
  let pitch,z,rise=0
  if(cycle<plant){
    const u=cycle/plant
    pitch=heel*(1-smoothstep(u,0,.36))+tip*smoothstep(u,.58,1)
    z=arc*(.5-u)+.103*sin(pitch)+(pitch<0?-.081:.181)*(1-cos(pitch))
  }else{
    const u=(cycle-plant)/(1-plant)
    pitch=lerp(tip,heel,smoothstep(u,.17,.9))+.49*run*sin(Math.PI*u)
    z=lerp(-arc/2+.103*sin(tip)+.181*(1-cos(tip)),arc/2+.103*sin(heel)-.081*(1-cos(heel)),smoothstep(u,0,1))
    z-=(.05+.188*run)*sin(TAU*u)
    rise=(.047+.225*run)*sin(Math.PI*u)*(1+.49*run*cos(Math.PI*u))
  }
  const y=rise+.103*cos(pitch)+max(-.081*sin(pitch),.181*sin(pitch))+.003
  const vertical=.895+lift-lerp(.106,y,gait)
  const lateral=(s*.039-hip)*standing
  const roll=atan2(lateral,vertical),drop=Math.hypot(vertical,lateral)
  z=z*gait+s*.051*standing
  const knee=acos(clamp((drop*drop+z*z-upper*upper-lower*lower)/(2*upper*lower),-.999,1))
  const angle=atan2(z,drop)+atan2(lower*sin(knee),upper+lower*cos(knee))
  const thigh=atRest-angle,shin=knee-kneeRest
  r['thigh'+s].rotation.set(lerp(thigh,-.644-s*.442,air),0,roll,'ZXY')
  r['shin'+s].rotation.x=lerp(shin,1.16-s*.371,air)
  // Counter-rotate the ankle so the weight shift does not roll the shoe.
  r['foot'+s].rotation.set(lerp(pitch*gait-thigh-shin,-.29,air),s*.119*standing,-roll,'XZY')
}

export function advanceStride(group,dt,speed,height){
  const v=abs(speed),run=smoothstep(v,1.95,4.8)
  group.gait+=(min(1,v/1.17)-group.gait)*(1-Math.exp(-17*dt))
  const stride=1.424+1.51*run
  group.phase=(group.phase+dt*v*TAU/(stride*height))%TAU
  return run
}
const hanging=new T.Vector3(0,-1,0),swimArm=new T.Vector3()
function movePerson(group,dt,time,speed,jump,state){
  const r=group.rig,run=advanceStride(group,dt,speed,group.scale.y),stride=1.424+1.51*run
  const phase=group.phase,swing=cos(phase+.42*run),shift=sin(phase+.32*run)
  const air=smoothstep(jump,0,.67),gait=group.gait*(1-.89*air)
  const t=time+group.idleOffset,breathing=sin(t*2.76)
  const standing=(1-gait)*(1-air),hip=.024*sin(.66*t)+.009*cos(t*.31)
  const lift=lerp(-.048-.029*cos(2*phase),-.046-.056*cos(2*phase-1.58),run)*gait
    -standing*(.009-.0014*breathing)
  const shock=clamp(state.hit||0,0,1),alarm=clamp(state.panic||0,0,1)
  const yaw=state.yaw||0,delta=yaw-(group.lastYaw??yaw)
  group.lastYaw=yaw
  group.bank+=(clamp(atan2(sin(delta),cos(delta))/max(dt,.001),-1,1)-group.bank)*(1-Math.exp(-9*dt))
  r.base.position.set(.019*shift*gait+hip*standing,lift-shock*.29,0)
  r.base.rotation.x=-shock*1.15
  r.torso.rotation.set((.058+run*.132)*gait-.009*breathing+.17*air+alarm*.085,
    (.132+.037*run)*swing*gait+(.051+.035*sin(t*.84))*standing,
    -.041*shift*gait-.084*group.bank+hip*standing*.89)
  r.head.rotation.set(-.122*run*gait+.01*breathing+shock*.34,
    .23*sin(t*.81)*(1-gait)-.089*swing*gait+alarm*.82*sin(t*3.1)+group.bank*.23,group.bank*.04)
  for(const s of sides){
    legPose(r,s,(phase/TAU+(s>0?0:.5))%1,run,stride,gait,lift,air,standing,hip)
    const stroke=s*swing*gait
    r['arm'+s].rotation.set(.103+(.389+run*.227)*stroke+.365*run*gait+
      standing*(s*.062+.024*sin(t*1.67+s)),s*(.042*gait-.075*standing),
      s*(.052+.07*run+.012*breathing+.71*air+.34*alarm+shock)-hip*standing*.64)
    r['elbow'+s].rotation.set(-.255-.15*gait-.815*run*gait+.127*stroke-.511*air-
      standing*(.054+.035*sin(t*.96+s)),s*(-.17-.094*run)*standing,-s*(.062+.05*standing))
  }
  if(state.swim){
    // Alternate the recovery and catch over a rolling torso. Treading uses
    // both arms to scull near the surface and a slow bending kick.
    const a=state.swim,phase=a.stroke,kick=sin(phase*2)
    const k=clamp(speed*.784+(a.submerged?.45:0),0,1)
    const pitch=a.pitch
    r.base.position.set(0,1.57*(1-cos(pitch)),-1.57*sin(pitch))
    r.base.rotation.x=pitch
    r.torso.rotation.set(.038,.216*k*sin(phase),.053*sin(phase))
    r.head.rotation.set(-clamp(pitch*.88,0,a.submerged?.33:.91),.24*sin(phase),0)
    for(const s of sides){
      const cycle=phase+(s<0?PI:0)
      const pull=cos(cycle),sweep=sin(cycle)
      // Interpolate limb directions, not Euler phases. The pose stays
      // continuous through a whole revolution even at half speed.
      const glide=clamp(a.depth*.91+.24,0,1)
      const wide=.24+.65*max(0,-sweep)
      swimArm.set(s*lerp(.86+.21*pull,wide,k),
        lerp(-.42-.26*pull,lerp(pull,.38+.62*pull,glide),k),
        lerp(.27+.63*sweep,lerp(sweep,.42*max(.06,sweep),glide),k)).normalize()
      r['arm'+s].quaternion.setFromUnitVectors(hanging,swimArm)
      r['elbow'+s].rotation.set(-.66+.46*pull,.14*s,-.21*s)
      r['thigh'+s].rotation.set(-.26*(1-k)+s*kick*.276,s*.11,s*.104)
      r['shin'+s].rotation.x=.31+.21*sin(2*phase+.62)*s+.29*(1-k)
      r['foot'+s].rotation.set(1.09+.16*kick*s,s*.082,0)
    }
  }
  if(state.sit>0){
    const w=state.sit,lean=sin(w*PI),seat=group.seatHeight??.488
    const center=seat/group.scale.y+.108
    const bend=acos(clamp((center-.502)/.393,-.28,.32))
    r.base.position.y=lerp(r.base.position.y,center-.895,w)
    r.torso.rotation.x+=lean*.48+.066*w
    r.head.rotation.y+=w*.33*sin(t*.55)
    for(const s of sides){
      const blend=(key,x,y,z)=>{
        const rot=r[key+s].rotation
        rot.set(lerp(rot.x,x,w),lerp(rot.y,y,w),lerp(rot.z,z,w),rot.order)
      }
      blend('thigh',-bend+.044,s*.126,0)
      blend('shin',bend-.103,0,0)
      blend('foot',.059,.031*s,0)
      blend('arm',-.21-.23*lean,-.065*s,.053*s)
      blend('elbow',-.99,-.08*s,-.36*s)
    }
  }
}
