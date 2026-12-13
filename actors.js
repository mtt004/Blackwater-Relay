import * as T from 'three'
import {black,navy,TAU,sides} from './actorModel.js'
import {car} from './actorVehicles.js'
import {boat,animateBoat} from './actorBoat.js'
import {person} from './actorPeople.js'

const complexions = [0x9e5838,0xbd8058,0xe6aa82,0x6e3d2c,0xd89970,0xf1c4a4]
const shirts = [0x267568,0xc36547,0xf4e5cf,0x384968,0xbfa25d,0xbdd5ce,0x87334a,0x30313c,0x7698b8,0xe2b1a2,0x427b91]
const hairColors = [0x30251f,0x653f2b,0x211e20,0xad8357,0x625751,0x452b20,0x242021]

function driver(m,x,y,z,officer,seed) {
  // Keep the replacement driver's pose and colours in the same draw.
  // Swapping occupants only changes joint transforms.
  for (const player of [false,true]) {
    m.joint(player?'playerDriver':'driver',x,y,z)
    const skin = player ? 0xbf805c : complexions[seed%complexions.length]
    const shirt = player ? 0xd65b2c : officer ? navy : shirts[seed%shirts.length]
    const hair = player ? 0x251d1b : officer ? navy : hairColors[seed%hairColors.length]
    m.oval(shirt,[[y-.554,.18,.12,z,x],[y-.11,.21,.131,z,x],[y-.065,.095,.083,z,x]],8)
    m.oval(skin,[[y-.092,.078,.096,z+.043,x],[y+.106,.102,.132,z+.006,x]],8)
    m.oval(hair,[[y+.045,.11,.129,z,x],[y+.153,.096,.12,z,x]],8)
    for (const s of sides) {
      const elbow=[x+s*.216,y-.292,z+.131]
      m.bar(shirt,[x+s*.16,y-.166,z],elbow,.077)
      m.bar(player?shirt:skin,elbow,[x+s*.129,y-.215,z+.38],.054)
    }
    if (player) m.box(black,x,y+.031,z+.127,.164,.039,.021)
  }
}

function build(kind,seed,far) {
  seed = Math.abs(Math.trunc(seed)) || 0
  const vehicle = kind==='car' || kind==='police'
  const group=vehicle?car(kind==='police',seed,far,driver):
    kind==='boat'?boat(seed,far):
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
    r.driver.scale.setScalar(occupied && occupied!=='player'?1:.0001)
    r.playerDriver.scale.setScalar(occupied==='player'?1:.0001)
    group.phase = (group.phase + dt*speed/r.front1.rest.y)%TAU
    if(r.brakeTop)r.brakeTop.scale.setScalar(braking?1:.0001)
    const wheelAngle = occupied==='player' ? .59*steer/(1+Math.abs(speed)*.046) : .47*steer
    for (const s of sides) {
      r['front'+s].rotation.set(group.phase,wheelAngle,0,'YXZ')
      r['caliper'+s].rotation.y=wheelAngle
      r['rear'+s].rotation.x = group.phase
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
const {sin,cos,atan2,acos,min,max,abs}=Math
const {smoothstep,clamp,lerp}=T.MathUtils
const upper=Math.hypot(.393,.019),lower=Math.hypot(.396,.019)
const atRest=atan2(.019,.393),kneeRest=atRest+atan2(.019,.396)
function legPose(r,s,cycle,run,stride,gait,lift,air){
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
  const drop=.895+lift-lerp(.106,y,gait)
  z*=gait
  const knee=acos(clamp((drop*drop+z*z-upper*upper-lower*lower)/(2*upper*lower),-.999,1))
  const angle=atan2(z,drop)+atan2(lower*sin(knee),upper+lower*cos(knee))
  const thigh=atRest-angle,shin=knee-kneeRest
  r['thigh'+s].rotation.x=lerp(thigh,-.644-s*.442,air)
  r['shin'+s].rotation.x=lerp(shin,1.16-s*.371,air)
  r['foot'+s].rotation.x=lerp(pitch*gait-thigh-shin,-.29,air)
}

function movePerson(group,dt,time,speed,jump,state){
  const r=group.rig,v=abs(speed),run=smoothstep(v,1.95,4.8)
  group.gait+=(min(1,v/1.17)-group.gait)*(1-Math.exp(-17*dt))
  const stride=1.424+1.51*run
  group.phase=(group.phase+dt*v*TAU/(stride*group.scale.y))%TAU
  const phase=group.phase,swing=cos(phase+.42*run),shift=sin(phase+.32*run)
  const air=smoothstep(jump,0,.67),gait=group.gait*(1-.89*air)
  const t=time+group.idleOffset,breathing=sin(t*2.76)
  const lift=lerp(-.048-.029*cos(2*phase),-.046-.056*cos(2*phase-1.58),run)*gait
  const shock=clamp(state.hit||0,0,1),alarm=clamp(state.panic||0,0,1)
  const yaw=state.yaw||0,delta=yaw-(group.lastYaw??yaw)
  group.lastYaw=yaw
  group.bank+=(clamp(atan2(sin(delta),cos(delta))/max(dt,.001),-1,1)-group.bank)*(1-Math.exp(-9*dt))
  r.base.position.set(.019*shift*gait,lift-shock*.29,0)
  r.base.rotation.x=-shock*1.15
  r.torso.rotation.set((.058+run*.132)*gait-.009*breathing+.17*air+alarm*.085,
    (.132+.037*run)*swing*gait,-.041*shift*gait-.084*group.bank)
  r.head.rotation.set(-.122*run*gait+.01*breathing+shock*.34,
    .23*sin(t*.81)*(1-gait)-.089*swing*gait+alarm*.82*sin(t*3.1)+group.bank*.23,group.bank*.04)
  for(const s of sides){
    legPose(r,s,(phase/TAU+(s>0?0:.5))%1,run,stride,gait,lift,air)
    const stroke=s*swing*gait
    r['arm'+s].rotation.set(.106+(.389+run*.227)*stroke+.365*run*gait,.041*s*gait,
      s*(.062+.056*run+.017*breathing+.71*air+.34*alarm+shock))
    r['elbow'+s].rotation.x=-.231-.179*gait-.815*run*gait+.127*stroke-.511*air
  }
}
