import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,dist} from './play.js'
import {makeWorld} from './world.js'

const world=makeWorld()
const advance=(g,t)=>{for(let i=0;i<t*60;i++)g.step(1/60)}
test('Every junction is reachable and road surfaces stay above water',()=>{
  const seen=new Set([0])
  for(const node of seen)for(const r of world.roads){
    if(r.a===node)seen.add(r.b)
    if(r.b===node)seen.add(r.a)
  }
  assert.equal(seen.size,world.nodes.length)
  for(const r of world.roads)for(const p of r.points){
    if(r.bridge){
      assert.ok(world.height(p.x,p.z)>7)
      assert.ok(world.drivable(p.x,p.z,r.width/2))
    }else assert.ok(world.shore(p.x,p.z)>r.width/2)
    assert.equal(world.solid(p.x,p.z,r.width/2),false)
  }
})
test('Walk, run, jump and land',()=>{
  const g=new Game(world)
  g.keys.add('KeyW')
  advance(g,1)
  assert.ok(dist(g.p,world.spawn)>2)
  g.keys.add('ShiftLeft');g.keys.add('Space')
  advance(g,.3)
  assert.ok(g.jump>.5 && g.p.speed>5)
  advance(g,.7)
  assert.equal(g.jump,0)
  assert.equal(world.blocked(g.p.x,g.p.z,.3),false)
})
test('Starter ownership, throttle, speed guard on exits, braking, leaving and re-entering',()=>{
  const g=new Game(world)
  const c=g.candidate()
  assert.ok(c.parked && c.owned)
  assert.equal(c,g.sim.starter)
  g.use()
  assert.equal(g.sim.stars,0)
  g.keys.add('KeyW')
  advance(g,1.5)
  assert.ok(g.p.speed>6 && dist(c,world.spawn)>5)
  g.use();assert.equal(g.p.mode,'car')
  g.keys.clear();g.keys.add('Space');advance(g,1.8)
  assert.ok(Math.abs(g.p.speed)<.1)
  g.use()
  assert.ok(c.parked&&!c.occupied)
  assert.equal(g.p.mode,'foot')
  const stars=g.sim.stars
  g.use()
  assert.equal(g.p.vehicle,c)
  assert.equal(g.sim.stars,stars)
})
test('Occupied civilian car transfers control and its driver flees',()=>{
  const g=new Game(world)
  const car=g.sim.cars.find(c=>c.kind==='car'&&c.occupied)
  car.speed=0
  Object.assign(g.p,{x:car.x+.7,z:car.z})
  g.use()
  assert.equal(g.p.vehicle,car)
  assert.equal(g.sim.stars,2)
  assert.equal(g.sim.reason,'Vehicle theft')
  assert.ok(g.sim.people.at(-1).panic>0)
})
test('All piers support boarding, disembarking, sailing and steering',()=>{
  for(const [i,d] of world.docks.entries()){
    const g=new Game(world)
    g.reset({x:d.x+2,z:d.z+19,yaw:0})
    g.use()
    assert.equal(g.p.vehicle,g.boats[i])
    g.use()
    assert.equal(g.p.mode,'foot')
    assert.ok(world.pier(g.p.x,g.p.z))
    g.use()
    g.keys.add('KeyW');advance(g,3)
    assert.ok(g.p.speed>8&&g.p.z>d.z+34)
    g.keys.add('KeyD');advance(g,1)
    assert.ok(g.p.yaw<-.15)
    assert.ok(world.shore(g.p.x,g.p.z)<0)
  }
})
test('Severe head-on building collisions stop the car and register an offence',()=>{
  const g=new Game(world),b=world.lots.find(b=>b.style==='shop')
  g.use()
  g.sim.resetPolice()
  Object.assign(g.p,{x:b.x+b.s*(b.depth/2+3),z:b.z+b.c*(b.depth/2+3),yaw:b.yaw+Math.PI,speed:16})
  advance(g,.2)
  assert.equal(g.sim.reason,'Collision')
  assert.equal(g.sim.stars,2)
  assert.ok(g.p.hit>0)
  assert.ok(Math.abs(g.p.speed)<3)
  assert.ok(!world.solid(g.p.x,g.p.z,1))
})

test('Running a red light earns a warning unless a nearby patrol sees it',()=>{
  const g=new Game(world)
  g.use()
  const road=world.roads.find(r=>r.a===11&&r.b===12)
  const at=road.points.at(-1)
  // Set up 70 cm before this approach's line on the uphill side of the zebra.
  const approach=road.crossings[1]+2.06+.7
  const x=at.x-Math.sin(at.yaw)*approach-Math.cos(at.yaw)*2
  const z=at.z-Math.cos(at.yaw)*approach+Math.sin(at.yaw)*2
  const patrol=g.sim.cars.find(c=>c.kind==='police')
  Object.assign(patrol,{x:x-12*Math.sin(at.yaw),z:z-12*Math.cos(at.yaw),yaw:at.yaw})
  for(const witnessed of [false,true])for(const green of [false,true]){
    g.sim.cars=witnessed?[patrol]:[]
    g.sim.resetPolice()
    while(g.sim.green(road.b,at.yaw)!==green)g.sim.time++
    Object.assign(g.p,{x,z,yaw:at.yaw,speed:6})
    for(let i=0;i<4;i++)g.drive(1/60,0,0)
    assert.equal(g.sim.stars,0)
    for(let i=0;i<11;i++)g.drive(1/60,0,0)
    assert.equal(g.sim.reason,green||!witnessed?'':'Red light')
    assert.equal(g.sim.stars,!green&&witnessed?1:0)
    if(!green&&!witnessed)assert.match(g.sim.warning,/Red light/)
  }
})

test('Uphill acceleration, wet braking, loose ground and steering reflect available grip',()=>{
  const g=new Game(world)
  g.use()
  const base={...g.p,x:0,z:0,yaw:0,speed:15}
  const road={limit:60,width:8,length:100,points:[{yaw:0}]}
  // Keep the same vehicle, tyre inputs and initial state on controlled surfaces.
  function run({slope=0,wet=0,offroad=false,throttle=1,right=0,speed=15,seconds=1}={}){
    g.world={nearest:()=>({road,point:{yaw:0,d:20,x:0,z:0},dist:offroad?6:1}),
      height:(x,z)=>slope*z,solid:()=>false,shore:()=>100}
    g.wetness=wet
    Object.assign(g.p,base,{speed})
    for(let i=0;i<60*seconds;i++)g.drive(1/60,throttle,right)
    return {...g.p}
  }
  const dry=run(), braking=run({throttle:-1}), turn=run({right:1})
  assert.ok(run({slope:.15}).speed<dry.speed-1)
  assert.ok(run({slope:-.15}).speed>dry.speed+1)
  assert.ok(run({wet:1,throttle:-1}).z>braking.z+.5)
  assert.ok(turn.yaw<-.3 && turn.lean!==0)
  assert.ok(run({wet:1,right:1}).yaw>turn.yaw)
  assert.ok(run({offroad:true,right:1}).yaw>turn.yaw)
  for(const speed of [5,-5]){
    const coast=run({speed,throttle:0,right:1,seconds:8})
    assert.ok(Math.hypot(coast.speed,coast.slip,coast.spin)<.05,'unpowered turn must coast to a stop')
  }
})
