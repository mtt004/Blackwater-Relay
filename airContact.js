import {Vector3} from 'three'
import {isGear,isProp,damage} from './airStructure.js'
import {floorY,floorNormal,materialAt,obstacle,extent,nearbySolids} from './airEnvironment.js'
import {runwayAt} from './airfields.js'
import {profile} from './vehicleSpecs.js'
import {hydrostatics} from './ocean.js'
import {velocity,recordHit} from './impacts.js'
const {abs,max,min,sqrt,sin,cos,hypot,sign}=Math
const clamp=(v,l,h)=>max(l,min(h,v))
const vec=()=>new Vector3()
const n=vec(),center=vec(),pt=vec(),v=vec(),along=vec(),side=vec(),other=vec(),tangent=vec()
const worldUp=new Vector3(0,1,0)
const wheelIds=['gear-1','gear1','noseGear']

function noteLanding(p,e,point,normal,sink,sideSpeed,material){
  if(p.ground||p.firstTouch||p.landing&&(p.time-p.landing.time<3.5||p.failed))return
  p.firstTouch=true
  const at=runwayAt(point.x,point.z)?.id
  p.landing={at,time:p.time,surface:material.name,speed:p.speed,ias:p.ias,sink:max(0,sink),
    bank:p.bank,pitch:p.pitch,slope:Math.acos(min(1,normal.y)),cross:sideSpeed,
    gear:p.gear,first:e.id,x:point.x,z:point.z,failed:''}
  p.impact=max(p.impact||0,clamp((sink-1.05)/10,0,.74))
}
// Each wheel has a unilateral spring and a damper. The implicit denominator
// includes the angular compliance of its lever arm. No load, no tyre grip.
function strut(p,e,dt,w,state,rain){
  const b=e.body,nose=e.id==='noseGear'
  const cell=e.cells[0],radius=cell.b
  b.world(cell.x,cell.y-.094+(1-p.gear)*1.12,cell.z,center)
  const y=p.flat??floorY(w,center.x,center.z,center.y,state)
  const raw=y+radius-center.y
  e.load=e.slip=0
  if(raw<-.017||p.gear<.92){e.stroke=0;return}
  if(p.flat!==undefined)n.copy(worldUp)
  else floorNormal(w,center.x,center.z,center.y,state,n)
  const surface=materialAt(w,center.x,center.z,rain)
  const compression=raw*n.y+radius*(1-n.y)-surface.sink
  if(compression<=0){e.stroke=0;return}
  pt.copy(center).addScaledVector(n,-radius+min(.35,compression))
  b.velocity(pt,v)
  const steer=nose?p.steering:0
  along.set(sin(steer),0,cos(steer)).applyQuaternion(b.q)
  along.addScaledVector(n,-along.dot(n)).normalize()
  side.crossVectors(n,along)
  const fwd=along.dot(v),skid=side.dot(v),sink=-n.dot(v)
  noteLanding(p,e,pt,n,sink,skid,surface)
  const inv=b.inverseMass(pt,n)
  const stroke=nose?.252:.35
  const hard=max(0,compression-stroke)
  const k=(nose?81600:251000)*(1+.65*compression)
  const damper=(nose?8960:23100)*(sink>=0?1:1.27)
  const load=max(0,(k*compression+damper*sink+hard*1530000)/
    (1+inv*(damper*dt+k*dt*dt)))
  e.load=load;e.stroke=min(stroke,compression)
  e.rotation=(e.rotation+fwd*dt/radius)%(2*Math.PI)
  if(load<1)return
  p.gearContacts++
  p.contactLoad+=load
  const landing=!e.on
  e.on=true
  // A crabbed touchdown and a nosewheel-first touchdown load different
  // attachments. Rolling speed on a smooth surface alone is harmless.
  const lateral=max(0,abs(skid)-4)
  const compressionEnergy=landing?.5*(max(0,sink*sink-7.3)+lateral*lateral*.29)/inv:0
  const crush=hard*max(0,load-95000)*dt*11
  const sideLoad=max(0,abs(skid)-8)*load*.11*dt
  const work=(compressionEnergy+crush+sideLoad)*surface.wear
  const normalImpulse=min(load*dt,sqrt(2*e.energy/inv))
  b.impulse(pt,n,normalImpulse)
  const grip=surface.grip*normalImpulse/(1+rain*.00023*fwd*fwd)
  const slip=-b.velocity(pt,v).dot(side)
  const cornering=grip*Math.tanh(slip*(nose?14:17)/max(2.8,abs(fwd)))
  const lateralJ=sign(slip)*min(abs(slip)/b.inverseMass(pt,side),abs(cornering))
  b.impulse(pt,side,lateralJ)
  e.slip=abs(slip)
  const limit=sqrt(max(0,grip*grip-lateralJ*lateralJ))
  const resistance=normalImpulse*surface.rolling+(nose?0:limit*p.brake*.966)
  const speed=b.velocity(pt,v).dot(along)
  b.impulse(pt,along,-sign(speed)*min(abs(speed)/b.inverseMass(pt,along),resistance))
  if(work>0)damage(p,e,work)
}
function obstacleState(object,point,direction){
  other.set(0,0,0)
  if(!object)return 0
  if(object.frame){
    const b=object.frame
    b.velocity(point,other)
    return b.inverseMass(point,direction)
  }
  const ship=!!object.depth
  const m=ship?hydrostatics(object).mass:profile(object).mass
  const rx=point.x-object.x,rz=point.z-object.z
  const polar=ship?object.radius2||(object.depth**2+object.width**2)/12:
    (profile(object).length**2+profile(object).width**2)/3
  const a=ship?{speed:object.speed,slip:object.sideSpeed,spin:object.rate,yaw:object.yaw}:object
  const u=a.impact||velocity(a),arm=rz*direction.x-rx*direction.z
  other.set(u.vx+(u.spin||0)*rz,0,u.vz-(u.spin||0)*rx)
  return (1-direction.y**2+arm*arm/polar)/m
}
function transfer(traffic,o,point,direction,j){
  if(!o)return
  if(o.frame){
    o.frame.impulse(point,direction,-j)
    if(o.phase==='stand'&&abs(j)>1){o.phase='manual';o.active=true;o.door=0}
    return
  }
  if(o.depth){
    traffic?.harbour.contacts.push(o,point,-direction.x*j,-direction.z*j)
    return
  }
  const spec=profile(o),d=j/spec.mass
  const u=o.impact??={...velocity(o),t:0}
  u.vx-=direction.x*d;u.vz-=direction.z*d
  u.spin-=3*d*((point.z-o.z)*direction.x-(point.x-o.x)*direction.z)/(spec.length**2+spec.width**2)
  recordHit(o,d)
}
function hit(p,e,point,n,penetration,h,object,traffic,surface,target){
  const b=e.body
  const ext=obstacleState(object,point,n)
  b.velocity(point,v).sub(other)
  const sink=-v.dot(n)
  const speed=tangent.copy(v).addScaledVector(n,sink).length()
  if(b===p.frame&&n.y>.51){
    p.belly=true
    if(!p.ground&&!p.firstTouch)noteLanding(p,e,point,n,sink,speed,surface)
  }
  const bias=min(2.7,.21*max(0,penetration-.002)/h)
  if(sink+bias<=0)return
  const inv=b.inverseMass(point,n)+ext
  const energy=.5*max(0,sink)**2/inv
  const transferLimit=e.id==='hull'||e.separated?Infinity:sqrt(2*e.energy/inv)
  const j=min(transferLimit,(sink+max(bias,sink>1.4?sink*.103:0))/inv)
  b.impulse(point,n,j)
  transfer(traffic,object,point,n,j)
  let friction=0
  if(speed>.001){
    tangent.multiplyScalar(1/speed)
    const ext2=obstacleState(object,point,tangent)
    const sliding=b.velocity(point,v).sub(other).dot(tangent)
    friction=min(j*(surface?.grip??.55)*.77,max(0,sliding)/(b.inverseMass(point,tangent)+ext2))
    b.impulse(point,tangent,-friction)
    transfer(traffic,object,point,tangent,-friction)
  }
  const strike=isProp(e.id)&&b===p.frame&&p.rpm>.25?e.energy*p.rpm*4.7:0
  const work=max(0,energy-740)+strike+friction*max(0,speed-1.8)*.73
  if(work>1){
    if(work>max(1600,e.crush?.work||0)&&!isGear(e.id)&&!isProp(e.id)){
      const inv=b.q.clone().invert()
      const size=e.id==='hull'?1.9:e.id==='nose'?1.17:.78
      e.crush={point:point.clone().sub(b.origin).applyQuaternion(inv),normal:n.clone().applyQuaternion(inv),
        work,depth:min(.43,sqrt(work/e.energy)*.4)*size,range:size}
    }
    damage(p,e,work)
    if(target&&target.body===object.frame)damage(object,target,work)
  }
  if(energy>3800&&b===p.frame){
    // A load at the outer end of a lever also bends its root joint.
    const parent=p.parts[e.parent]
    if(parent&&parent.body===b)damage(p,parent,work*.132)
  }
  if(b===p.frame&&work>48){
    p.strike??={point:vec(),normal:vec()}
    p.strike.point.copy(point);p.strike.normal.copy(n);p.strike.age=0
    p.strike.energy=work
  }
  return work
}
function inspectCell(p,e,c,b,h,w,rain,state,boxes,traffic){
  b.world(c.x,c.y,c.z,center)
  const x=center.x,z=center.z,cy=center.y,r=max(c.a,c.b,c.c)
  if(cy<b.terrain+4+r||b!==p.frame){
    const floor=floorY(w,x,z,cy,state)
    if(cy<=floor+r+.018){
      floorNormal(w,x,z,cy,state,n)
      const d=extent(c,n,b.q)
      const depth=d-(cy-floor)*n.y
      if(depth>0){
        pt.copy(center).addScaledVector(n,-d)
        b.contact=true
        hit(p,e,pt,n,depth,h,null,traffic,materialAt(w,x,z,rain))
      }
    }
  }
  for(const o of boxes){
    if(e.body!==b)break
    const depth=obstacle(center,r,o,n)
    if(!depth)continue
    const d=extent(c,n,b.q)
    if(depth<r-d)continue
    pt.copy(center).addScaledVector(n,-d)
    b.contact=true
    hit(p,e,pt,n,depth-r+d,h,o.object,traffic,{name:'structure',grip:.52},o.target)
  }
}
// Sweeping by bounded travel, rather than testing just the end of a frame,
// also resolves narrow props on a high-speed runway departure.
export function contactStep(p,h,w,rain,traffic,boxes){
  const b=p.frame,state=traffic?.harbour?.bridge
  p.firstTouch=false;p.gearContacts=0;p.contactLoad=0;p.belly=false
  const terrain=b.terrain=p.flat??floorY(w,p.x,p.z,p.y,state)
  const near=p.y-terrain<11||p.y<12
  for(const id of wheelIds){
    const e=p.parts[id]
    if(e.body!==b)continue
    if(!near){e.load=0;e.on=false;e.stroke=0;continue}
    strut(p,e,h,w,state,rain)
    if(!e.load)e.on=false
  }
  for(const body of p.pieces){
    if(body.rest)continue
    body.contact=false
    if(body===b&&!near&&!boxes.length)continue
    if(body!==b)body.terrain=floorY(w,body.pos.x,body.pos.z,body.pos.y,state)
    const supports=body===b&&p.gear>.92
    const upright=supports&&abs(p.pitch)<.083&&abs(p.bank)<.055&&p.y-terrain>1.65&&
      p.gearContacts>=2&&!boxes.length&&p.y>1.5
    if(upright&&p.flat)continue
    for(const e of body.parts){
      if(isGear(e.id)&&body===b&&p.gear<.87)continue
      if(isGear(e.id)&&supports&&abs(p.bank)<1.25&&abs(p.pitch)<1.05){
        // The spring contact owns the wheel/ground collision. The wheel
        // still strikes vertical objects, even before the fuselage.
        if(!boxes.length)continue
        const c=e.cells[0]
        body.world(c.x,c.y,c.z,center)
        for(const o of boxes){
          const depth=obstacle(center,c.b,o,n)
          if(depth>.001){pt.copy(center).addScaledVector(n,-c.b);hit(p,e,pt,n,depth,h,o.object,traffic,{name:'structure',grip:.47},o.target)}
        }
        continue
      }
      for(const c of e.cells){
        if(e.body!==body)break
        inspectCell(p,e,c,body,h,w,rain,state,boxes,traffic)
      }
    }
  }
  p.ground=p.gearContacts>0||p.belly
  if(p.landing&&p.failed)p.landing.failed=p.failed
}
export function collisionCandidates(p,w,traffic,planes){
  const boxes=nearbySolids(w,p,traffic)
  if(planes)for(const a of planes){
    if(a===p||abs(a.x-p.x)>21||abs(a.z-p.z)>21||abs(a.y-p.y)>9)continue
    if(!a.frame)continue
    for(const e of a.frame.parts){
      const pos=a.frame.world(e.center.x,e.center.y,e.center.z,vec())
      boxes.push({x:pos.x,y:pos.y,z:pos.z,c:cos(a.yaw),s:sin(a.yaw),hw:e.size[0]/2,
        hh:e.size[1]/2,hd:e.size[2]/2,object:a,target:e})
    }
  }
  return boxes
}
