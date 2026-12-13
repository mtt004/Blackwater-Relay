import assert from 'node:assert/strict'
import test from 'node:test'
import { makeWorld } from './world.js'
import { Simulation } from './simulation.js'

const world = makeWorld()
const player = () => ({...world.spawn, mode:'foot', speed:0, limit:30})
function advance(sim, p, seconds, density) {
  for (let i = 0; i < 60 * seconds; i++) sim.step(1 / 60, p, density)
}

test('spawn offers a parked car and a mix of moving actors; density preserves patrols', () => {
  const s = new Simulation(world), p = player()
  const first = s.cars[0]
  assert.equal(first,s.starter)
  assert.ok(first.owned)
  assert.ok(first.parked && Math.hypot(first.x - p.x, first.z - p.z) < 4)
  const count = s.people.length
  advance(s, p, 2, 0.25)
  assert.ok(s.people.length < count)
  assert.equal(s.cars.filter(c => c.kind === 'police').length, 5)
  assert.ok(s.people.some(c => c.speed > 0))
  assert.ok(s.cars.some(c => c.kind === 'car' && c.speed > 3))
})

test('theft triggers a pursuit, dismount and arrest, followed by reset', () => {
  const s = new Simulation(world), p = player()
  const car = s.cars.find(c => c.parked && !c.owned && Math.hypot(c.x-p.x,c.z-p.z)<20)
  s.take(car)
  assert.equal(s.reason, 'Vehicle theft')
  assert.equal(s.stars, 2)
  Object.assign(p, {x:car.x, z:car.z, yaw:car.yaw, mode:'car', vehicle:car})
  advance(s, p, 1)
  assert.equal(s.cars.filter(c => c.siren).length, 2)
  s.leave(car)
  assert.ok(!car.taken && !car.occupied)
  Object.assign(p, player(), {x:car.x+Math.cos(car.yaw)*1.65,z:car.z-Math.sin(car.yaw)*1.65,vehicle:null})
  advance(s, p, 14)
  assert.ok(s.people.some(a => a.kind === 'officer'))
  assert.equal(s.arrested, true)
  s.resetPolice()
  assert.equal(s.stars, 0)
  assert.equal(s.arrestProgress, 0)
  assert.ok(!s.arrested && !s.cars.some(c => c.siren))
})

test('warn first, then escalate witnessed speeding and search the last sighting until escape', () => {
  const s = new Simulation(world), c=s.starter
  s.take(c)
  const p = {...player(), x:c.x, z:c.z, yaw:c.yaw, mode:'car', vehicle:c, speed:12}
  advance(s, p, 1.5)
  assert.match(s.warning,/Speeding/)
  assert.equal(s.stars,0)
  advance(s,p,1.5)
  assert.equal(s.reason, 'Speeding')
  assert.equal(s.stars,1)
  p.offroad = true
  advance(s, p, 0.8)
  assert.equal(s.stars,1)
  advance(s,p,1.2)
  assert.equal(s.reason, 'Dangerous driving')
  assert.equal(s.stars,2)
  const center = {...s.searchCenter}, radius=s.searchRadius
  s.leave(c)
  Object.assign(p, {x:0, z:800, mode:'boat', vehicle:null, speed:5})
  advance(s, p, 6)
  assert.ok(s.searching)
  assert.deepEqual(s.searchCenter,center)
  assert.ok(s.searchRadius>radius)
  const progress=s.escapeProgress
  assert.ok(progress>0 && progress<1)
  advance(s,p,3)
  assert.ok(s.escapeProgress>progress)
  advance(s, p, 30)
  assert.equal(s.stars, 0)
  assert.equal(s.searchCenter,null)
  assert.equal(s.escapeProgress,0)
})

test('impact displaces and slows the player, charging a collision once', () => {
  const s = new Simulation(world), c = s.cars[0]
  const p = {...player(), mode:'car', speed:9, yaw:c.yaw,
    x:c.x - Math.sin(c.yaw) * 4, z:c.z - Math.cos(c.yaw) * 4}
  s.collide(p)
  assert.equal(s.reason, 'Collision')
  assert.ok(p.speed>3 && p.speed<6)
  assert.ok(c.impact && c.speed>p.speed)
  assert.ok(Math.hypot(p.x - c.x, p.z - c.z) > 4.24)
  const speed=p.speed
  s.collide(p)
  assert.equal(p.speed,speed)
  assert.equal(s.stars, 1)
})

test('red signal holds cars at a stop line, then releases the queue', () => {
  const s = new Simulation(world), p = player()
  const car = s.cars.find(c => c.occupied && c.kind === 'car' && s.outgoing[c.lane.to].length > 2)
  s.cars = [car]
  s.people = []
  car.pos = car.track.length - car.lane.stop
  car.speed = 0
  let i = 0
  while (s.green(car.lane.to, car.track.end.yaw) && i++ < 24) s.time++
  s.plan(car, p)
  assert.equal(car.target, 0)
  while (!s.green(car.lane.to, car.track.end.yaw) && i++ < 48) s.time++
  s.plan(car, p)
  assert.ok(car.target > 0)
})

test('An ongoing driving offence does not mask a later serious crash or add stars indefinitely',()=>{
  const s=new Simulation(world), p=player()
  s.offence('Vehicle theft',2,p)
  s.time+=5
  s.offence('Dangerous driving',2,p)
  assert.equal(s.stars,2)
  s.offence('Collision',1,p)
  s.offence('Collision',2,p)
  assert.equal(s.stars,4)
  assert.equal(s.reason,'Collision')
  s.time+=4
  s.offence('Pedestrian collision',3,p)
  assert.equal(s.stars,5)
  s.dispatch(p)
  assert.equal(s.cars.filter(c=>c.siren).length,5)
})

test('A concealed or rearward driver gets a caution. Reacquisition resets the escape timer',()=>{
  const s=new Simulation(world)
  const c=s.cars.find(c=>c.kind==='police'), p={...player(),mode:'car'}
  s.cars=[c]
  Object.assign(c,{x:p.x+28,z:p.z,yaw:Math.PI/2})
  assert.equal(s.witness(p),false)
  s.offence('Speeding',1,p)
  assert.equal(s.stars,0)
  assert.match(s.warning,/Caution/)
  c.yaw=-Math.PI/2
  assert.ok(s.witness(p))
  s.time+=1
  s.offence('Speeding',1,p)
  s.time+=6
  s.dispatch({...p,x:p.x+500})
  assert.ok(s.searching && s.escapeProgress>0)
  s.dispatch(p)
  assert.ok(s.inSight && !s.searching)
  assert.equal(s.escapeProgress,0)
  const b=world.lots[0], d=b.depth/2+3
  assert.equal(s.visible({x:b.x+b.s*d,z:b.z+b.c*d},{x:b.x-b.s*d,z:b.z-b.c*d}),false)
})

test('Traffic anticipates a crossing walker, yields to sirens and aborts a stale pass',()=>{
  const s=new Simulation(world), p={...player(),mode:'boat'}
  const c=s.cars.find(c=>c.occupied && c.kind==='car' && c.track.length-c.pos>90)
  Object.assign(c,{x:0,z:0,yaw:0,speed:8})
  s.cars=[c]
  s.people=[{kind:'ped',x:3,z:7.5,yaw:-Math.PI/2,speed:3}]
  s.plan(c,p)
  assert.equal(c.target,0)
  s.people=[]
  s.plan(c,p)
  assert.equal(c.target,c.pace)
  s.cars.push({kind:'police',x:0,z:-7,yaw:0,speed:10,siren:true})
  s.plan(c,p)
  assert.ok(c.target<=4.5 && c.pull>0)
  const stopped={kind:'car',x:0,z:9,yaw:0,speed:0,parked:true}
  s.cars=[c,stopped]
  c.stalled=2
  s.plan(c,p)
  assert.ok(c.passing===stopped && c.pull<0)
  stopped.taken=true
  s.plan(c,p)
  assert.ok(!c.passing && !c.pull)
})

test('Pedestrians react to an imminent collision, while ordinary parallel traffic passes calmly',()=>{
  const s=new Simulation(world), a=s.people[0], p={...player(),x:0,z:0,speed:15,yaw:0,mode:'car'}
  Object.assign(a,{x:4,z:10,yaw:0,speed:1,panic:0})
  s.people=[a]
  s.lookAhead(a,p)
  assert.equal(a.panic,0)
  a.x=.5
  s.lookAhead(a,p)
  assert.ok(a.panic>0 && a.threat.x<a.x)
})
