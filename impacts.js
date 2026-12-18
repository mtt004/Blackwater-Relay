import {crossing} from './east.js'
import {nearHull} from './marine.js'
// Metres, kilograms and seconds. Local +Z is forward and +X is left.
// Lengths follow the four body shapes in actors.js.
const {abs,sin,cos,min,max,hypot,exp}=Math
const clamp=(v,lo,hi)=>min(hi,max(lo,v))
const shapes=[
  {mass:1480,length:2.23,base:2.84,power:6.5,grip:9.85,roll:.011,steer:.59},
  {mass:1150,length:2.01,base:2.56,power:5.55,grip:9.4,roll:.014,steer:.625},
  {mass:1920,length:2.24,base:2.85,power:5.2,grip:8.9,roll:.019,steer:.55},
  {mass:1360,length:2.25,base:2.86,power:8.15,grip:10.8,roll:.008,steer:.56}
]
const tractor={mass:5230,length:2.55,width:1.395,base:2.66,power:3.84,grip:7.42,roll:.019,steer:.765,field:true}
export const profile=c=>c?.kind==='tractor'?tractor:shapes[c?.kind==='police'?0:(c?.seed||0)%4]
const halfWidth=c=>c?.kind==='tractor'?tractor.width:.975

export function velocity(a,yaw=a.yaw) {
  const s=sin(yaw), c=cos(yaw), v=a.speed||0, u=a.slip||0
  return {vx:s*v+c*u,vz:c*v-s*u,spin:a.spin||0}
}
export function localize(a,v) {
  const s=sin(a.yaw), c=cos(a.yaw)
  a.speed=v.vx*s+v.vz*c
  a.slip=v.vx*c-v.vz*s
  a.spin=v.spin
}

function solid(w,x,z,boats,vehicle,harbour) {
  if(!boats){
    const width=halfWidth(vehicle)
    // A physical beach is driveable. Retain the abutments and the vertical
    // quay walls as hard surfaces, including the raised road over a channel.
    const coast=w.shore(x,z)<1&&!w.drivable?.(x,z,.04)
    // The vertical rails guard the bridge deck. Underneath, the fairway
    // remains open to motorboats and swimmers.
    if(crossing(x,z,width)&&!crossing(x,z,-width-.29)&&w.shore(x,z)<1)return true
    if(coast){
      if(w.pier?.(x,z,width)||w.marineObstacle?.(x,z,width,false))return true
      if(!harbour?.contacts)for(const q of harbour?.vessels||[])if(nearHull(q,x,z,width))return true
      if(!harbour?.contacts)for(const a of harbour?.boats||[])if(hypot(x-a.x,z-a.z)<width+1.3)return true
      return false
    }
    return harbour?.blocked(x,z,width)||w.solid(x,z,width) ||w.obstacle?.(x,z,width-.045)
  }
  if(harbour&&!harbour.contacts)for(const vessel of harbour.vessels)if(nearHull(vessel,x,z,1.3))return true
  if(w.shore(x,z)>(harbour?-.31:-1.1)||w.pier(x,z,1.26)||w.marineObstacle?.(x,z,1.26,!harbour))return true
  if(harbour?.contacts)return false
  for(const o of boats)if(o!==vehicle&&(o.x-x)**2+(o.z-z)**2<2.8**2)return true
  for(const ship of w.moorings){
    const dx=x-ship.x,dz=z-ship.z
    if(abs(dx*cos(ship.yaw)-dz*sin(ship.yaw))<2.55&&abs(dx*sin(ship.yaw)+dz*cos(ship.yaw))<5.6)return true
  }
  return false
}

function wall(w,x,z,yaw,length,boats,vehicle,harbour) {
  const s=sin(yaw)*length,c=cos(yaw)*length
  if(solid(w,x+s,z+c,boats,vehicle,harbour))return 1
  if(solid(w,x-s,z-c,boats,vehicle,harbour))return -1
  if(solid(w,x,z,boats,vehicle,harbour))return 0
  return null
}

// Sweep the hull in short increments. Find the first blocked position, then
// sample that boundary's outward normal. This covers rotated buildings, piers,
// shorelines and round street props through the same world queries.
export function moveHull(w,a,v,dt,boats=null,harbour=null){
  const vehicle=a.vehicle||a,width=halfWidth(vehicle), length=boats?1.65:profile(vehicle).length-width
  const inertia=boats?3.65:(width**2+(length+width)**2)/3
  const steps=max(1,Math.ceil((hypot(v.vx,v.vz)+abs(v.spin)*length)*dt/.55))
  let severity=0
  for(let i=0;i<steps;i++){
    let left=dt/steps
    for(let pass=0;pass<3&&left>1e-6;pass++){
      const dx=v.vx*left,dz=v.vz*left,da=v.spin*left
      const blocked=t=>wall(w,a.x+dx*t,a.z+dz*t,a.yaw+da*t,length,boats,vehicle,harbour)
      let end=blocked(1)
      if(end===null){
        a.x+=dx;a.z+=dz;a.yaw+=da
        break
      }
      let lo=0,hi=1
      for(let j=0;j<9;j++){
        const t=(lo+hi)*.5,side=blocked(t)
        if(side===null)lo=t
        else {hi=t;end=side}
      }
      a.x+=dx*lo;a.z+=dz*lo;a.yaw+=da*lo
      left*=1-lo
      const rx=sin(a.yaw)*end*length,rz=cos(a.yaw)*end*length
      let nx=0,nz=0
      for(let j=0;j<24;j++){
        const x=cos(j*Math.PI/12),z=sin(j*Math.PI/12)
        if(!solid(w,a.x+rx+x*.068,a.z+rz+z*.068,boats,vehicle,harbour)){nx+=x;nz+=z}
      }
      if(hypot(nx,nz)<.01){nx=-dx;nz=-dz}
      const d=hypot(nx,nz)||1
      nx/=d;nz/=d
      const lever=rz*nx-rx*nz
      const closing=-(v.vx*nx+v.vz*nz+v.spin*lever)
      if(closing<=0)break
      severity=max(severity,closing)
      const impulse=closing*(closing>2?1.15:1.01)/(1+lever*lever/inertia)
      v.vx+=nx*impulse;v.vz+=nz*impulse
      v.spin+=lever*impulse/inertia
      const scrape=clamp(v.vx*nz-v.vz*nx,-.22*impulse,.22*impulse)
      v.vx-=scrape*nz;v.vz+=scrape*nx
    }
  }
  return severity
}

export function recordHit(a,strength) {
  const car=a.vehicle||a
  a.hit=car.hit=max(car.hit||0,min(1,strength/12))
  car.damage=min(1,(car.damage||0)+max(0,strength-3.5)*.018)
}

export function recoverCar(sim,c,dt){
  c.hit=max(0,(c.hit||0)-dt*2.6)
  const v=c.impact
  if(!v)return false
  const impact=moveHull(sim.world,c,v,dt,null,sim.harbour)
  if(impact>2)recordHit(c,impact)
  const speed=hypot(v.vx,v.vz)
  const drag=max(0,1-(c.parked?6.9:5.3)*dt/max(speed,.001))*exp(-dt*.42)
  v.vx*=drag;v.vz*=drag;v.spin*=exp(-3.1*dt)
  v.t+=dt
  c.speed=v.vx*sin(c.yaw)+v.vz*cos(c.yaw)
  if(hypot(v.vx,v.vz)<.15&&abs(v.spin)<.09){
    c.speed=0;c.impact=null;c.braking=false
    if(!c.parked&&!c.officer)sim.remapCar(c)
  }
  return true
}

const walkable=(w,x,z)=>!w.blocked(x,z,.32)&&!w.obstacle?.(x,z,.3)
export function recoverPerson(sim,a,dt){
  a.hit=max(0,(a.hit||0)-dt*1.65)
  const v=a.impact
  if(!v)return false
  if(a.bench){
    a.x=a.bench.approach.x;a.z=a.bench.approach.z
    a.sit=0;a.bench=null;a.seatCooldown=sim.time+23
  }
  const x=a.x+dt*v.vx,z=a.z+dt*v.vz
  if(!sim.harbour?.blocked(x,a.z)&&walkable(sim.world,x,a.z))a.x=x
  else v.vx=0
  if(!sim.harbour?.blocked(a.x,z)&&walkable(sim.world,a.x,z))a.z=z
  else v.vz=0
  v.vx*=exp(-dt*5);v.vz*=exp(-dt*5)
  v.t+=dt
  a.speed=0
  if(v.t>.53||hypot(v.vx,v.vz)<.18)a.impact=null
  return true
}

// Project the two oriented rectangles on each edge normal. Use the centre of
// the overlapping contact patch on the tangent, avoiding artificial torque
// from a single corner point in a straight rear-end collision.
function rectangles(a,b,la,lb,wa,wb){
  const dx=b.x-a.x,dz=b.z-a.z
  const ax=sin(a.yaw),az=cos(a.yaw),bx=sin(b.yaw),bz=cos(b.yaw)
  const along=abs(ax*bx+az*bz),cross=abs(az*bx-ax*bz)
  let depth=Infinity,nx,nz,extent,ta,tb
  function test(x,z,ea,eb,wa,wb){
    const d=dx*x+dz*z,gap=ea+eb-abs(d)
    if(gap<depth){
      depth=gap;nx=d<0?-x:x;nz=d<0?-z:z
      extent=ea-gap*.5;ta=wa;tb=wb
    }
  }
  const u=lb*along+wb*cross,v=lb*cross+wb*along
  const f=la*along+wa*cross,g=la*cross+wa*along
  test(ax,az,la,u,wa,v)
  test(az,-ax,wa,v,la,u)
  test(bx,bz,f,lb,g,wb)
  test(bz,-bx,g,wb,f,lb)
  if(depth<=0)return
  const t=dx*nz-dz*nx,mid=(max(-ta,t-tb)+min(ta,t+tb))*.5
  return {depth,nx,nz,rx:nx*extent+nz*mid,rz:nz*extent-nx*mid}
}

function personContact(a,b,length,width){
  const s=sin(a.yaw),c=cos(a.yaw),x=b.x-a.x,z=b.z-a.z
  const u=x*c-z*s,v=x*s+z*c
  const du=u-clamp(u,-width,width),dv=v-clamp(v,-length,length)
  const d=hypot(du,dv)
  if(d>=.34)return
  let nu,nv,depth
  if(d>.0001){nu=du/d;nv=dv/d;depth=.34-d}
  else if(width-abs(u)<length-abs(v)){nu=u>=0?1:-1;nv=0;depth=width+.34-abs(u)}
  else {nu=0;nv=v>=0?1:-1;depth=length+.34-abs(v)}
  const nx=nu*c+nv*s,nz=nv*c-nu*s
  return {depth,nx,nz,rx:x-.34*nx,rz:z-.34*nz}
}

function displace(w,a,length,x,z){
  const vehicle=a.vehicle||a
  const free=length?wall(w,a.x+x,a.z+z,a.yaw,length-halfWidth(vehicle),null,vehicle)===null:walkable(w,a.x+x,a.z+z)
  if(free){a.x+=x;a.z+=z}
  return free
}

function setMotion(p,a,v,person,strength,source){
  if(person){
    a.impact={vx:v.vx,vz:v.vz,t:0,source:source.vehicle||source}
    a.hit=max(a.hit||0,min(1,strength/7))
    if(a.kind==='ped'){
      a.panic=3;a.displaced=true
      a.threat=source===p?null:{x:source.x,z:source.z}
    }
  }else{
    if(strength>1)recordHit(a,strength)
    if(a===p)localize(p,v)
    else{
      a.impact={...v,t:0}
      a.braking=true
      a.speed=v.vx*sin(a.yaw)+v.vz*cos(a.yaw)
    }
  }
}

function resolvePair(sim,p,a,b,person){
  const A=profile(a.vehicle||a), B=person?null:profile(b)
  const wa=halfWidth(a.vehicle||a),wb=halfWidth(b)
  const hit=person?personContact(a,b,A.length,wa):rectangles(a,b,A.length,B.length,wa,wb)
  if(!hit)return false
  const {nx,nz,rx,rz,depth}=hit
  // A walker still deflecting off this vehicle slides towards the nearer
  // edge of the bonnet. Do not charge the same impact each physics step.
  if(person&&b.impact?.source===(a.vehicle||a)&&b.impact.t>0){
    const c=cos(a.yaw),s=sin(a.yaw)
    const shift=((b.x-a.x)*c-(b.z-a.z)*s>=0?1:-1)*min(.16,depth+.055)
    displace(sim.world,b,0,c*shift,-s*shift)
    displace(sim.world,b,0,nx*(depth+.006),nz*(depth+.006))
    return false
  }
  const bx=rx+a.x-b.x,bz=rz+a.z-b.z
  const ia=1/A.mass,ib=person?1/78:1/B.mass
  const ja=3*ia/(A.length**2+wa**2),jb=person?0:3*ib/(B.length**2+wb**2)
  const gap=depth+.006,fraction=person?0:ia/(ia+ib)
  const moveA=d=>displace(sim.world,a,A.length,-d*nx,-d*nz)
  const moveB=d=>displace(sim.world,b,B?.length,d*nx,d*nz)
  if(fraction&&!moveA(gap*fraction))moveB(gap)
  else if(!moveB(gap*(1-fraction)))moveA(gap*(1-fraction))

  const u=a.impact||velocity(a),v=b.impact||velocity(b)
  const ax=u.vx+u.spin*rz,az=u.vz-u.spin*rx
  const dx=ax-v.vx-(v.spin||0)*bz,dz=az-v.vz+(v.spin||0)*bx
  const closing=dx*nx+dz*nz
  if(closing<.16)return true
  const ra=rz*nx-rx*nz,rb=bz*nx-bx*nz
  const normal=closing*(person?1.035:1.19)/(ia+ib+ra*ra*ja+rb*rb*jb)
  const ta=rz*nz+rx*nx,tb=bz*nz+bx*nx
  // The normal impulse changes contact-point velocity on oblique hits.
  const sliding=dx*nz-dz*nx-normal*(ra*ta*ja+rb*tb*jb)
  const friction=clamp(sliding/(ia+ib+ta*ta*ja+tb*tb*jb),-.32*normal,.32*normal)
  const ix=normal*nx+friction*nz,iz=normal*nz-friction*nx
  u.vx-=ix*ia;u.vz-=iz*ia;u.spin-=(ra*normal+ta*friction)*ja
  v.vx+=ix*ib;v.vz+=iz*ib
  if(!person)v.spin+=(rb*normal+tb*friction)*jb
  if(a===p&&ax*nx+az*nz>1.5&&closing>(person?2.2:1.7)&&sim.time>=(b.nextCharge||0)){
    sim.offence(person?'Pedestrian collision':'Collision',person?3:b.kind==='police'||closing>13?2:1,p)
    b.nextCharge=sim.time+1.4
  }
  setMotion(p,a,u,false,closing*(person?.25:1),b)
  setMotion(p,b,v,person,closing,a)
  return true
}

export function resolveContacts(sim,p){
  const foot=p.mode==='foot'&&!p.deck&&!p.inside&&!p.metro,driving=p.mode==='car'&&!p.vehicle?.hydro?.stalled
  // Sweep along X first to avoid SAT work on unrelated cars.
  const cars=sim.cars.filter(c=>!c.taken&&!c.hydro?.stalled&&c!==p.vehicle&&
    (c.impact||abs(c.x-p.x)<105&&abs(c.z-p.z)<105))
  cars.sort((a,b)=>a.x-b.x)
  const pairs=[]
  for(let i=0;i<cars.length;i++){
    const a=cars[i]
    if((driving||foot)&&abs(p.x-a.x)<5.9&&abs(p.z-a.z)<5.9)
      pairs.push(foot?[a,p,true]:[p,a,false])
    for(let j=i+1;j<cars.length&&cars[j].x-a.x<5.9;j++){
      const b=cars[j]
      if(abs(a.z-b.z)<5.9&&(!a.parked||!b.parked||a.impact||b.impact))pairs.push([a,b,false])
    }
  }
  for(const b of sim.people){
    if(b.stair)continue
    if(driving&&abs(p.x-b.x)<3.3&&abs(p.z-b.z)<3.3)pairs.push([p,b,true])
    if(foot&&abs(p.x-b.x)<.68&&abs(p.z-b.z)<.68){
      const dx=b.x-p.x,dz=b.z-p.z,d=hypot(dx,dz)
      if(d<.68){
        const gap=.681-d,nx=d?dx/d:1,nz=d?dz/d:0
        if(displace(sim.world,b,0,nx*gap,nz*gap))b.displaced=true
        else displace(sim.world,p,0,-nx*gap,-nz*gap)
      }
    }
    for(const a of cars)if(abs(a.x-b.x)<3.3&&abs(a.z-b.z)<3.3)pairs.push([a,b,true])
  }
  for(let pass=0;pass<3;pass++){
    let contact=false
    for(const [a,b,person] of pairs)if(resolvePair(sim,p,a,b,person))contact=true
    if(!contact)break
  }
}
