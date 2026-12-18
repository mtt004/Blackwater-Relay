import {cargoHull,cutterHull,ferryHull,localPoint,nearHull,wheelhouseHeight} from './marine.js'
import {bridges} from './east.js'
const {abs,sin,cos,atan2,hypot,max,min,sqrt,PI}=Math
const clamp=(v,lo=0,hi=1)=>max(lo,min(hi,v))
const ease=t=>t*t*(3-2*t)
const turn=(a,b)=>atan2(sin(a-b),cos(a-b))
export const shipNames=['Baltic Sky','Caspian','Oriole','Estuary',
  'Stella Maris','Northern Light','Redwing','Tidal Star',
  'Blue Meridian','Capella','Petrel','South Wind',
  'Sea Mist','Atlantic Rose','Kestrel','Solstice']
export const dispatchInterval=120
const castTime=16,clearTime=68,pivotTime=26,runIn=clearTime+pivotTime
export const voyageTime=12*dispatchInterval+236
const laneZ=421

// Waypoints follow the headlands. Use cubic Hermite arcs with unit tangent
// directions and a distance table, so velocity is independent of point density.
export function fairway(points){
  const path=[]
  const tangent=(a,b)=>{
    const x=b[0]-a[0],z=b[1]-a[1],d=hypot(x,z)||1
    return [x/d,z/d]
  }
  const unit=points.map((p,i)=>tangent(points[i-1]||p,points[i+1]||p))
  let length=0,last
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    const d=hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(d/5)
    for(let j=i===1?0:1;j<=n;j++){
      const t=j/n,w=ease(t),f=d*t*(1-t)
      const at=k=>a[k]+(b[k]-a[k])*w+f*((1-t)*unit[i-1][k]-t*unit[i][k])
      const grad=k=>6*t*(1-t)*(b[k]-a[k])/d+(1-t)*(1-3*t)*unit[i-1][k]+t*(3*t-2)*unit[i][k]
      const x=at(0),z=at(1),yaw=atan2(grad(0),grad(1))
      if(last)length+=hypot(x-last.x,z-last.z)
      path.push(last={x,z,yaw,length})
    }
  }
  const sample=(d,out={})=>{
    let i=0,j=path.length-1
    while(j-i>1){const mid=(i+j)>>1;if(path[mid].length>d)j=mid;else i=mid}
    const a=path[i],b=path[j],t=clamp((d-a.length)/(b.length-a.length))
    out.x=a.x+(b.x-a.x)*t
    out.z=a.z+(b.z-a.z)*t
    out.yaw=a.yaw+turn(b.yaw,a.yaw)*t
    return out
  }
  return {length,sample,path}
}
const tracks=new Map()
export function circuit(home){
  const x=home.x-home.side*23
  if(!tracks.has(x))tracks.set(x,fairway([
    [x,laneZ],[3085,laneZ],[2537,439],[1752,454],[1148,506],[437,551],
    [-226,642],[-868,699],[-1313,505],[-1584,113],[-1712,-431],
    [-1634,-1118],[-1481,-1763],[-1534,-2429],[-1174,-2848],[-297,-3046],
    [551,-3218],[1043,-3164],[1547,-2963],[2028,-2686],[2528,-2514],[3098,-2505],
    [3749,-2272],[4233,-2201],[4717,-2113],[4998,-1509],[5102,-651],[4890,-77],[4432,139],[4111,laneZ],[x,laneZ]
  ]))
  return tracks.get(x)
}
function channel(q,t,out){
  const home=q.home,reverse=t>voyageTime/2
  const d=reverse?voyageTime-t:t
  const shift=clamp(d/castTime),exit=clamp((d-castTime)/(clearTime-castTime))
  const pivot=clamp((d-clearTime)/pivotTime)
  out.x=home.x-home.side*23*ease(shift)
  out.z=home.z+(laneZ-home.z)*ease(exit)
  out.yaw=home.yaw+turn(-PI/2,home.yaw)*ease(pivot)
  out.speed=home.side*(reverse?-1:1)*(laneZ-home.z)*6*exit*(1-exit)/(clearTime-castTime)
}
export function voyage(q,t,out={}){
  if(t<=runIn||t>=voyageTime-runIn)channel(q,t,out)
  else{
    const route=circuit(q.home)
    const x=t-runIn,total=voyageTime-2*runIn,ramp=27
    const speed=route.length/(total-ramp),end=total-x
    const metres=speed*(x<ramp?x*x/(2*ramp):end<ramp?total-ramp-end*end/(2*ramp):x-ramp*.5)
    route.sample(metres,out)
    out.speed=speed*min(1,x/ramp,end/ramp)
  }
  out.s=sin(out.yaw);out.c=cos(out.yaw)
  return out
}

export function intersects(a,b,r=0){
  const dx=b.x-a.x,dz=b.z-a.z
  const gap=(a.depth+b.depth+a.width+b.width)*.5+r
  if(abs(dx)>gap||abs(dz)>gap)return false
  const along=abs(a.s*b.s+a.c*b.c),cross=abs(a.c*b.s-a.s*b.c)
  if(abs(dx*a.c-dz*a.s)>(a.width+b.width*along+b.depth*cross)*.5+r)return false
  if(abs(dx*a.s+dz*a.c)>(a.depth+b.depth*along+b.width*cross)*.5+r)return false
  if(abs(dx*b.c-dz*b.s)>(b.width+a.width*along+a.depth*cross)*.5+r)return false
  return abs(dx*b.s+dz*b.c)<=(b.depth+a.depth*along+a.width*cross)*.5+r
}

export function cargoFleet(w){
  const ships=[]
  for(let j=0;j<4;j++)for(const home of w.ships){
    const id=j*4+home.design,call=63+[0,2,1,3][home.design]*dispatchInterval
    const q={...home,home,id,cargo:true,name:shipNames[id],sign:j?68+id:61+id,seed:home.seed+j*79,
      speed:0,heave:0,ramp:j?0:1,airDraft:wheelhouseHeight(home)+20.34,docked:j===0,
      progress:j?480*j-call:0,call,order:0,rudder:0,rate:0,sideSpeed:0,visits:0}
    if(j)voyage(q,q.progress,q)
    ships.push(q)
  }
  return ships
}

// Reuse the actual waterline outline to test a moving hull, including its
// shoulders. A single centre sample is insufficient for a long bow or stern.
export function keel(q){
  if(q.keel)return q.keel
  const outline=q.cutter?cutterHull:q.ferry?ferryHull:cargoHull,points=[]
  for(let i=1;i<outline.length;i++){
    const [u,r]=outline[i-1],[v,R]=outline[i],n=Math.ceil((v-u)*q.depth/9)
    for(let j=0;j<=n;j++){
      if(i>1&&j===0)continue
      const w=(r+(R-r)*j/n)*q.width*.5,z=(u+(v-u)*j/n)*q.depth*.5
      points.push([w,z],[-w,z],[0,z])
    }
  }
  return q.keel=points
}
function staticContact(w,h,q,x,z){
  if(w.shore(x,z)>-1.61||w.pier(x,z,1.21)||w.marineObstacle(x,z,1.4,false))return 'Shallows or quay ahead'
  for(const bridge of bridges){
    if(abs(z-bridge.z)>14.71||abs(x-bridge.x)>bridge.deck)continue
    if(bridge.lift){
      if(h.bridge.phase!=='open')return 'Hold for Lion Bridge'
      if(abs(x-bridge.x)>21.37)return 'Line up with the centre of the span'
    }else if(q.airDraft>10.16)return 'Insufficient height under Exchange Bridge'
  }
}
export function marineBlock(w,h,q,pose,planning=false,contact=null){
  const dx=pose.x-w.seaCenter.x,dz=pose.z-w.seaCenter.z
  if(hypot(dx,dz)>w.seaLimit+225)return 'Open sea boundary'
  if(planning||!h.contacts)for(const other of h.vessels)if(q!==other&&intersects(pose,other,1.34))return 'Give way to '+other.name
  if(planning||!h.contacts)for(const boat of h.boats||[])if(nearHull(pose,boat.x,boat.z,3.13))return 'Motorboat alongside'
  if(w.shore(pose.x,pose.z)<-q.depth*.68-42)return
  for(const [u,v] of keel(q)){
    const x=pose.x+u*pose.c+v*pose.s,z=pose.z-u*pose.s+v*pose.c
    const obstruction=staticContact(w,h,q,x,z)
    if(obstruction){
      if(contact)Object.assign(contact,{x,z,u,v})
      return obstruction
    }
  }
  if(planning||!h.contacts)for(const other of w.moorings)if(nearHull(pose,other.x,other.z,5.6))return 'Moored craft'
}

export function leaveHelm(q,harbour,world){
  q.helm=false
  q.order=q.wheel=q.thrust=0
  q.brake=true
  if(q.docked||q.landing){
    q.manual=false
    if(q.cutter)q.wait=max(15,q.wait)
    return
  }
  if(q.pilot||!q.manual||!harbour)return
  if(q.cast>0){berthShip(q);return}
  return harbour.returnToCrew(world,q)
}
export function controls(game,dt,forward,right){
  const {p,keys,sim}=game,q=p.deck,h=sim.harbour
  if(q.pilot){
    if(!keys.has('Space'))return
    q.pilot=null;q.manual=true
    game.toast('Manual control')
  }
  q.order=forward
  q.wheel=-right
  q.thrust=Number(keys.has('KeyZ'))-Number(keys.has('KeyX'))
  q.brake=keys.has('Space')
  if(q.docked||q.landing){
    if(!(forward||q.thrust)||q.brake)return
    if(q.cargo&&h.dockedCount<2)return game.toast('Last freighter at the quay  ·  Waiting for a relief ship',1)
    q.docked=false;q.landing=null;q.manual=true
    q.cast=2.25
    q.elapsed=0;q.blocked=''
    q.wait=0
    game.toast('Casting off  ·  '+(q.cargo&&q.home.side<0?'S to reverse out of the basin':'W to make way'),2.8)
  }else q.manual=true
}
const approach=(v,target,step)=>v+clamp(target-v,-step,step)
// Displacement hull dynamics. Telegraph changes wind the engine up gradually.
// Rudder authority grows with flow, reversing astern. A transverse thruster
// works at harbour speeds for lining the ship up against the quay.
export function helmStep(w,h,q,dt){
  if(q.cast>0){
    q.cast=max(0,q.cast-dt)
    q.ramp=ease(clamp(q.cast/2.25))
    return
  }
  const cutter=q.cutter,cruise=cutter?21:q.ferry?10:13.6
  const sp=abs(q.speed),slow=clamp(1-sp/4)
  q.engine=approach(q.engine||0,q.brake?0:q.order,dt*(cutter?1.32:.61))
  q.rudder=approach(q.rudder,q.wheel,dt*(cutter?1.06:.72))
  const power=cutter?2.26:q.ferry?1.35:.96
  const flow=q.motion?.flow
  const along=flow&&!q.brake?flow.x*q.s+flow.z*q.c:0
  const across=flow&&!q.brake?flow.x*q.c-flow.z*q.s:0
  const drag=power*((q.speed-along)/cruise)**2
  const waveForce=-9.81*(q.pitch||0)*.236
  const thrust=q.driveForce=power*q.engine*(q.engine<0?.566*clamp(1+(q.speed/cruise+.49)*5):1)
  q.speed=approach(q.speed+dt*(thrust+waveForce),along,dt*(drag+(q.brake?power*1.53:.042)))
  q.sideSpeed=approach(q.sideSpeed,q.thrust*slow*2.28+across,dt*(q.thrust||q.brake?.98:.22))
  const yawRate=(cutter?.259:q.ferry?.166:.098)*q.rudder*clamp(q.speed/4.4,-1,1)
  const pivot=slow*(cutter?.145:.075)*q.rudder
  q.rate+=((yawRate+pivot)-q.rate)*(1-Math.exp(-dt*(cutter?1.6:.83)))
  q.blocked=''
  if(q.docked||q.landing)return
  const pose=q.trial??={width:q.width,depth:q.depth,cutter:q.cutter,ferry:q.ferry}
  const contact=q.contactPoint??={}
  let vx=q.speed*q.s+q.sideSpeed*q.c,vz=q.speed*q.c-q.sideSpeed*q.s
  for(let pass=0;pass<4;pass++){
    pose.yaw=q.yaw+q.rate*dt;pose.s=sin(pose.yaw);pose.c=cos(pose.yaw)
    pose.x=q.x+vx*dt;pose.z=q.z+vz*dt
    contact.x=NaN
    const warning=marineBlock(w,h,q,pose,false,contact)
    if(!warning){
      q.x=pose.x;q.z=pose.z;q.yaw=pose.yaw;q.s=pose.s;q.c=pose.c
      break
    }
    q.blocked=warning
    // A quay exerts a normal impulse at the part of the keel that hit
    // it. Preserve tangential motion and let a glancing blow swing the bow.
    let nx=0,nz=0,rx=0,rz=0
    if(Number.isFinite(contact.x)){
      rx=q.c*contact.u+q.s*contact.v;rz=q.c*contact.v-q.s*contact.u
      const probe=.078+dt*(hypot(vx,vz)+abs(q.rate)*hypot(rx,rz))
      for(let k=0;k<20;k++){
        const x=cos(k*PI/10),z=sin(k*PI/10)
        if(!staticContact(w,h,q,contact.x+x*probe,contact.z+z*probe)){nx+=x;nz+=z}
      }
    }else{nx=w.seaCenter.x-q.x;nz=w.seaCenter.z-q.z}
    if(hypot(nx,nz)<.001){nx=-vx-rz*q.rate;nz=-vz+rx*q.rate}
    const length=hypot(nx,nz)||1
    nx/=length;nz/=length
    const arm=rz*nx-rx*nz
    const closing=-(nx*vx+nz*vz+q.rate*arm)
    if(closing<=0)break
    const i=q.radius2||(q.width**2+q.depth**2)/12
    const impulse=closing*1.045/(1+arm*arm/i)
    vx+=nx*impulse;vz+=nz*impulse;q.rate+=arm*impulse/i
    const lever=rz*nz+rx*nx
    const friction=clamp((vx*nz-vz*nx+lever*q.rate)/(1+lever**2/i),-impulse*.21,impulse*.21)
    vx-=nz*friction;vz+=nx*friction;q.rate-=lever*friction/i
  }
  q.speed=vx*q.s+vz*q.c
  q.sideSpeed=vx*q.c-vz*q.s
}

// The crew can take over docking when a vessel reaches its home approach.
// Trace the whole manoeuvre before accepting it, then recheck every step.
export function dockPilot(w,h,q){
  if(q.docked||q.landing||!q.home||q.pilot)return
  const berth=q.home
  if(h.vessels.some(a=>a!==q&&a.home===berth&&(a.docked||a.pilot&&!a.pilot.resume)))return 'Berth occupied  ·  Wait outside the breakwater'
  if(hypot(q.x-berth.x,q.z-berth.z)>q.depth+305)return 'Approach your marked berth to dock'
  if(!manoeuvre(w,h,q,berth))return 'Line up with your berth and clear the channel'
  return 'Docking pilot engaged'
}

// The crew can only assume a track that can be reached continuously. Follow
// the same surveyed lane as the rest of the fleet after the joining turn.
function manoeuvre(w,h,q,berth,resume=null){
  const yaw=turn(berth.yaw,q.yaw),length=hypot(berth.x-q.x,berth.z-q.z)
  const duration=resume?max(.1,abs(yaw)*(q.cutter?5:11),length/9.8):max(5,abs(yaw)*16,length/6)
  const start={x:q.x,z:q.z,yaw:q.yaw}
  const pose={width:q.width,depth:q.depth,cutter:q.cutter,ferry:q.ferry}
  const at=t=>{
    const d=resume?t:ease(t)
    pose.x=start.x+(berth.x-start.x)*d
    pose.z=start.z+(berth.z-start.z)*d
    pose.yaw=start.yaw+yaw*d
    pose.s=sin(pose.yaw);pose.c=cos(pose.yaw)
    return pose
  }
  const count=ceilSafe((length+abs(yaw)*q.depth*.5)/1.6)
  for(let i=1;i<=count;i++)if(marineBlock(w,h,q,at(i/count),true))return false
  q.pilot={duration,time:0,at,resume}
  q.manual=false;q.cast=0;q.ramp=0;q.elapsed=0
  q.speed=q.rate=q.sideSpeed=q.rudder=q.order=q.thrust=0
  return true
}

export function crewPilot(w,h,q,sampleCutter){
  const options=[]
  // Aim a few seconds ahead so a handover while underway never pulls the
  // ship back to where the player first took command.
  const d=clamp(q.speed*3.1,-28,50),x=q.x+q.s*d,z=q.z+q.c*d
  const consider=(position,resume)=>{
    const distance=hypot(position.x-x,position.z-z)
    if(distance>650)return
    const heading=abs(turn(position.yaw,q.yaw))
    const score=distance+heading*(q.cutter?19:51)
    options.push({position,resume,score})
  }
  if(q.cutter)sampleCutter(consider)
  else for(let t=1;t<voyageTime;t+=t<112||t>voyageTime-112?1:2.75){
    consider(voyage(q,t),{progress:t})
  }
  options.sort((a,b)=>a.score-b.score)
  for(const {position,resume} of options.slice(0,12)){
    if(manoeuvre(w,h,q,position,resume))return 'Crew at the helm  ·  Returning to the sailing route'
  }
  q.retry=9
  return 'Holding position  ·  Take the helm to reach the marked channel'
}
const ceilSafe=n=>max(1,Math.ceil(n))
export function berthShip(q){
  const b=q.home
  q.x=b.x;q.z=b.z;q.yaw=b.yaw;q.c=cos(q.yaw);q.s=sin(q.yaw)
  q.docked=true;q.manual=false;q.pilot=null;q.visits++
  q.rate=q.rudder=q.speed=q.sideSpeed=q.engine=q.progress=q.cast=0
  q.blocked='';q.ramp=1;q.elapsed=0
  if(q.cutter){q.wait=49;q.dir=1;q.leg=0}
}
export function pilotStep(w,h,q,dt){
  const pilot=q.pilot,t=min(1,(pilot.time+dt)/pilot.duration)
  const pose=pilot.at(t)
  if(marineBlock(w,h,q,pose)){
    q.speed=0
    q.blocked=pilot.resume?'Crew waiting for clear water':'Docking pilot  ·  Waiting for a clear berth'
    return
  }
  q.blocked=''
  q.speed=((pose.x-q.x)*pose.s+(pose.z-q.z)*pose.c)/dt
  q.x=pose.x;q.z=pose.z;q.yaw=pose.yaw;q.c=pose.c;q.s=pose.s
  pilot.time+=dt
  if(t>=1){
    if(pilot.resume){
      Object.assign(q,pilot.resume)
      q.pilot=null;q.manual=false;q.elapsed=0
    }else berthShip(q)
  }
}

export function stepCargo(h,w,p,t,dt){
  for(const q of h.ships){
    if(q.pilot){pilotStep(w,h,q,dt);continue}
    if(q.manual){helmStep(w,h,q,dt);continue}
    if(q.docked)continue
    const next=min(voyageTime,q.progress+dt)
    const pose=voyage(q,next,q.trial??={width:q.width,depth:q.depth})
    q.blocked=''
    Object.assign(q,pose)
    q.progress=next
    if(q.progress===voyageTime)berthShip(q)
  }
  if(t>=h.nextCall){
    const order=[0,2,1,3],slot=order[h.departures%4]
    const q=h.ships.find(a=>a.docked&&a.design===slot)
    if(!q||q.helm){
      // Hold only this berth. Other crews still have their own slots.
      h.departures++;h.nextCall=t+dispatchInterval
    }else if(h.dockedCount>=2&&!(p.deck===q&&localPoint(q,p).u>11.37)){
      q.docked=false;q.progress=0;q.cast=0;q.ramp=0
      h.nextCall=t+dispatchInterval;h.departures++
    }
  }
}
