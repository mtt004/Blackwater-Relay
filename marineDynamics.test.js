import test from 'node:test'
import assert from 'node:assert/strict'
import {footprint,rigidBody,solveContacts} from './rigidContact.js'
import {Game} from './play.js'
import {makeWorld} from './world.js'
import {worldPoint,localPoint} from './marine.js'
import {hydrostatics} from './ocean.js'
import {hullShape} from './marineDynamics.js'
import {Harbour} from './harbour.js'
import {helmStep} from './shipping.js'
const close=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)
const rect=footprint([[-1,-2],[1,-2],[1,2],[-1,2]])
const block=(x,z,m,vz=0,yaw=0)=>rigidBody({x,z,yaw},rect,m,0,vz)
const totals=bodies=>bodies.reduce((s,b)=>{
  s.x+=b.mass*b.vx;s.z+=b.mass*b.vz
  s.yaw+=b.inertia*b.spin+b.mass*(b.p.z*b.vx-b.p.x*b.vz)
  s.energy+=.5*(b.mass*(b.vx**2+b.vz**2)+b.inertia*b.spin**2)
  return s
},{x:0,z:0,yaw:0,energy:0})
test('Impulse transfers momentum at the contact point with a measured moment arm',()=>{
  close(rect.area,8);close(rect.radius2,5/3)
  for(const offset of [0,-1.43,1.43]){
    const a=block(0,0,1280,9),b=block(offset,4,1480)
    const before=totals([a,b])
    assert.equal(solveContacts([a,b]).length,1)
    const after=totals([a,b])
    for(const k of ['x','z','yaw'])close(after[k],before[k])
    assert.ok(after.energy<before.energy)
    assert.ok(a.vz<9&&b.vz>0)
    if(!offset)close(a.spin,0,.002)
    else assert.ok(a.spin*offset>0&&b.spin*offset>0)
  }
})
test('Separating and vertically separated hulls exert no pulling force',()=>{
  const a=block(0,0,2200,-3),b=block(0,3.98,1100,4)
  solveContacts([a,b]);close(a.vz,-3);close(b.vz,4)
  a.bottom=-1;b.top=-1.1
  assert.equal(solveContacts([a,b]).length,0)
})
test('Glancing quay impact retains motion along the wall and turns a displacement hull',()=>{
  const q={x:0,z:0,yaw:0,s:0,c:1,speed:5,sideSpeed:2,depth:36,width:12,
    rate:0,cutter:true,engine:0,rudder:0,order:0,wheel:0,thrust:0,brake:false}
  const w={seaLimit:2000,seaCenter:{x:0,z:0},shore:x=>x-7.63,pier:()=>false,marineObstacle:()=>false}
  helmStep(w,{contacts:{}},q,1/30)
  assert.ok(q.speed>4&&q.sideSpeed<2&&Math.abs(q.rate)>.001)
})
let world
test('A stopped occupied motorboat is carried forward or shed to either side by the bow',()=>{
  world??=makeWorld()
  for(const offset of [0,3,-4]){
    const g=new Game(world,1),h=g.sim.harbour,q=h.ships[8],b=g.boats[0]
    const pt=worldPoint(q,offset,q.depth/2+7,0)
    Object.assign(b,pt,{yaw:q.yaw});g.reset(pt);g.enter(b);g.keys.add('Space')
    let hits=0,peak=0,spin=0
    const initial=q.speed
    for(let j=0;j<125;j++){
      g.step(1/30)
      for(const c of h.contacts.last)if(c.a.p===g.p||c.b.p===g.p)hits++
      peak=Math.max(peak,Math.hypot(g.p.speed,g.p.slip))
      spin=Math.max(spin,Math.abs(g.p.spin))
      assert.ok(q.speed>initial*.997)
      close(g.p.x,b.x);close(g.p.z,b.z)
    }
    const {u,v}=localPoint(q,g.p)
    assert.ok(hits>0&&peak>5)
    if(!offset)assert.ok(v>q.depth/2&&Math.abs(u)<2)
    else assert.ok(spin>.4&&u*offset>offset*offset)
    assert.equal(hydrostatics(q).mass,q.motion.mass)
  }
})
test('Unoccupied vessels retain impulse and drift, even when the camera is on land',()=>{
  world??=makeWorld()
  const h=new Harbour(world),sim={world,time:0,cars:[],people:[]},p={x:0,z:0,mode:'foot'}
  for(const q of [h.ferry,h.cutter,h.ships[8]]){
    const b={kind:'boat',yaw:0,mass:936}
    const A=rigidBody({x:0,z:0,yaw:0},hullShape(q),hydrostatics(q).mass,0,7)
    const B=rigidBody({x:0,z:q.depth/2+2.409,yaw:0},hullShape(b),936)
    solveContacts([A,B])
    assert.ok(A.vz<7&&A.vz>6.94&&B.vz>6)
  }
  const x=world.docks[0].x+42,z=world.docks[0].z+76
  h.boats=[0,5.55].map((d,i)=>({kind:'boat',mass:936,x,z:z+d,yaw:0,speed:i?0:8}))
  for(let i=0;i<30;i++){sim.time+=1/30;h.step(sim,p,1/30)}
  assert.ok(h.boats[1].z>z+8&&h.boats[1].speed>1&&h.boats[0].speed>0)
})
