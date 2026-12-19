import {Vector3,Mesh,SphereGeometry,Quaternion,Matrix4} from 'three'
import {waveHeight,current,rho,gravity} from './ocean.js'
import {damage,isGear} from './airStructure.js'
import {extent} from './airEnvironment.js'
const {max,min,abs,sqrt,PI,exp}=Math
const up=new Vector3(0,1,0),center=new Vector3(),point=new Vector3(),v=new Vector3()
const direction=new Vector3(),local=new Vector3(),flow={},inverse=new Quaternion()
const matrix=new Matrix4(),scale=new Vector3()
const clamp=t=>max(0,min(1,t))

// Solve each section at its own position and point velocity. Integrate the
// ellipsoidal cap under the local free surface, not a waterline timer.
export function enterFluid(p,b,dt,w,rain,sim){
  b.wet=0;b.displaced=0
  if(b===p.frame&&p.flat!==undefined||b.pos.y>11||w.shore(b.pos.x,b.pos.z)>15)return
  const water=sim?.water,t=sim?.time??p.time
  const closeToEdge=w.shore(b.pos.x,b.pos.z)>-14
  inverse.copy(b.q).invert()
  for(const e of b.parts){
    if(e.body!==b||isGear(e.id)&&b===p.frame&&p.gear<.88)continue
    let submerged=0,all=0,head=0
    const sealed=e.seal*(1-e.flood)
    for(let j=0;j<e.cells.length;j++){
      const c=e.cells[j]
      all+=c.volume
      b.world(c.x,c.y,c.z,center)
      const {x,y,z}=center
      const old=e.immersion??=new Float32Array(e.cells.length)
      const prior=old[j]
      if(y>3.3||closeToEdge&&w.shore(x,z)>0){old[j]=0;continue}
      const level=w.waterHeight?.(x,z,t)??waveHeight(x,z,t,rain,water)
      const height=extent(c,up,b.q)
      const f=clamp(.5+.5*(level-y)/height)
      const wet=old[j]=f*f*(3-2*f)
      if(wet<=0)continue
      const displaced=c.volume*wet
      submerged+=displaced;head+=displaced*max(0,level-y+height*.57)
      b.wet=max(b.wet,wet);b.displaced+=displaced*sealed
      point.copy(center);point.y-=height*(1-wet)*.63
      b.impulse(point,up,dt*gravity*rho*displaced*sealed)
      current(x,z,t,rain,flow,water,max(0,level-y))
      b.velocity(point,v)
      v.x-=flow.x;v.z-=flow.z
      const speed=v.length()
      if(speed<.002)continue
      direction.copy(v).divideScalar(speed)
      local.copy(direction).applyQuaternion(inverse)
      const {a,b:ry,c:rz}=c
      const area=PI*a*ry*rz*Math.hypot(local.x/a,local.y/ry,local.z/rz)
      // Along a hull, neighbouring sections shield one another. Broadside
      // and vertical impacts see their full projected areas.
      const axial=local.z**2,streamlined=e.id==='hull'||e.id==='nose'
      const cd=streamlined?1.04-.946*axial:.87
      const added=rho*c.volume*max(0,wet-prior)*.53*max(0,-direction.y)
      const drag=.5*rho*area*cd*wet*speed*dt*(.4+.6*sealed)
      const mu=b.inverseMass(point,direction)
      const impulse=speed*(drag+added)/(1+mu*(drag+added))
      b.impulse(point,direction,-impulse)
      const slam=max(0,-v.y-2.26)*added
      const work=slam*max(0,-v.y-1)*.67+max(0,impulse/dt-e.energy*1.1)*speed*dt*.053
      if(work>1)damage(p,e,work)
      if(e.body!==b)break
    }
    e.water=submerged/max(.00001,all)
    if(!submerged)continue
    // Inflow through vents and ruptured seams. Water pressure rises with
    // immersion depth. Flooded cavities no longer displace their air volume.
    const vent=e.id==='hull'?.224+1.41*e.damage+.059*p.lost:.014+.11*e.damage
    const submergedOpening=clamp(e.water*5.2)
    const inflow=.62*vent*submergedOpening*sqrt(2*gravity*max(.02,head/submerged))
    e.flood=min(.998,e.flood+inflow*dt/max(.001,all*e.seal*.73))
    if(e.body===p.frame&&e.id==='hull'){
      if(!p.ditch){
        p.ditch={speed:p.speed,sink:max(0,-p.vy),pitch:p.pitch,time:t}
        p.auto=false
      }
      p.flood=e.flood
    }
  }
  if(b.wet)b.omega.multiplyScalar(exp(-dt*b.wet*.295))
}

// Supply closed, LOD-independent boundary meshes to the global moving-solid
// water solver. The section identity survives fracture, so no second splash
// is invented at the instant a wing comes loose.
let shell
export function displaceAircraft(field,aircraft){
  if(!aircraft)return
  for(const p of aircraft.planes){
    for(const b of p.pieces||[]){
      if(b.pos.y>12||b.pos.y< -14||abs(b.pos.x-field.x)>field.range+15||abs(b.pos.z-field.z)>field.range+15)continue
      for(const e of b.parts){
        if(isGear(e.id)&&b===p.frame&&p.gear<.88)continue
        const keys=e.coupling??=e.cells.map(()=>({}))
        for(let j=0;j<e.cells.length;j++){
          const c=e.cells[j]
          b.world(c.x,c.y,c.z,center)
          if(center.y>2.8||center.y< -3.9||abs(center.x-field.x)>field.range||abs(center.z-field.z)>field.range)continue
          shell??=new Mesh(new SphereGeometry(1,10,7))
          matrix.compose(center,b.q,scale.set(c.a,c.b,c.c))
          field.sample(keys[j],shell,matrix,e.seal*(1-e.flood))
        }
      }
    }
  }
}
