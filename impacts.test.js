import {test} from 'node:test'
import assert from 'node:assert/strict'
import {moveHull,profile,recoverCar,recoverPerson,resolveContacts,velocity} from './impacts.js'

const flat={solid:()=>false,shore:()=>100,blocked:()=>false}
const driver=(speed=22)=>({x:0,z:0,mode:'car',vehicle:{seed:1},yaw:0,speed})
function scene(cars=[],people=[]){
  return {world:flat,cars,people,time:0,charges:[],offence(reason,level){this.charges.push({reason,level})}}
}
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,actual+' vs '+expected)

test('Compact transfers momentum to a parked SUV with an inelastic rebound',()=>{
  const p=driver(),c={kind:'car',seed:2,x:0,z:4.19,yaw:0,speed:0,parked:true}
  const s=scene([c]), m=profile(p.vehicle).mass,M=profile(c).mass
  const momentum=m*p.speed+M*c.speed
  resolveContacts(s,p)
  assert.ok(p.speed>4 && p.speed<c.speed && c.speed<14)
  close(m*p.speed+M*c.speed,momentum)
  close(p.spin,0)
  close(c.impact.spin,0)
  assert.deepEqual(s.charges,[{reason:'Collision',level:2}])
  const z=c.z
  for(let i=0;i<180;i++)recoverCar(s,c,1/60)
  assert.ok(c.z>z+4)
  assert.equal(c.impact,null)
  assert.equal(c.speed,0)
})

test('Off-centre glancing blows preserve both momentum components, generate yaw and dissipate energy',()=>{
  const p=driver(), c={kind:'car',seed:2,x:1.4,z:4.19,yaw:0,speed:2}
  const s=scene([c]), a=profile(p.vehicle),b=profile(c)
  const energy=(v,h)=>h.mass*(v.vx**2+v.vz**2+v.spin**2*(h.length**2+.975**2)/3)/2
  const before=energy(velocity(p),a)+energy(velocity(c),b)
  const total=a.mass*p.speed+b.mass*c.speed
  resolveContacts(s,p)
  const u=velocity(p),v=c.impact
  close(a.mass*u.vx+b.mass*v.vx,0)
  close(a.mass*u.vz+b.mass*v.vz,total)
  assert.ok(energy(u,a)+energy(v,b)<before)
  assert.ok(u.vx<0 && v.vx>0 && Math.abs(u.spin)>.3 && Math.abs(v.spin)>.1)
})

test('A fast shallow scrape slides along the wall without penetrating or cancelling forward motion',()=>{
  const w={...flat,solid:(x,z,r)=>x+r>=5}
  const p={x:3.86,z:0,yaw:0}, v={vx:2,vz:19,spin:0}
  const closing=moveHull(w,p,v,.25)
  assert.ok(closing>1 && closing<3)
  assert.ok(v.vz>17 && p.z>4 && p.x<5-.975)
  assert.ok(Math.abs(v.vx)<1)
})

test('One pedestrian deflects clear of the car and cannot drain its momentum every frame',()=>{
  const p=driver(30),a={kind:'ped',x:0,z:2.4,speed:0,yaw:0}
  const s=scene([],[a])
  for(let i=0;i<60;i++){
    s.time+=1/60
    p.z+=p.speed/60
    recoverPerson(s,a,1/60)
    resolveContacts(s,p)
    if(i===0){
      close(30*profile(p.vehicle).mass,p.speed*profile(p.vehicle).mass+a.impact.vz*78)
      assert.ok(a.hit>0 && a.panic>0)
    }
  }
  assert.ok(p.speed>27 && p.speed<30)
  assert.ok(a.z>3 && a.z<p.z-5 && Math.abs(a.x)>1.25)
  assert.deepEqual(s.charges,[{reason:'Pedestrian collision',level:3}])
})
