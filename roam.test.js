import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,dist} from './play.js'
import {makeWorld} from './world.js'
import {Roam,directions,clockTime} from './roam.js'

const w=makeWorld()

test('every junction is accessible and GPS follows connected roads into the new districts',()=>{
  const visited=new Set([0])
  for(const i of visited)for(const r of w.roads){
    if(r.a===i)visited.add(r.b)
    if(r.b===i)visited.add(r.a)
  }
  assert.equal(visited.size,w.nodes.length)
  for(const a of w.places){
    const point=w.nearest(a.x,a.z).point
    assert.ok(point&&dist(point,a)<59,a.name)
    const points=directions(w,w.spawn,point)
    assert.equal(points.at(-1),point)
    for(let i=1;i<points.length;i++)assert.ok(dist(points[i-1],points[i])<12,a.name)
  }
})

test('every drive starts in the owned car, stays on land and requires ordered gates',()=>{
  const g=new Game(w),tour=new Roam(g)
  assert.equal(tour.routes.length,9)
  for(const r of tour.routes){
    assert.ok(tour.start(r),r.name)
    assert.equal(g.p.vehicle,g.sim.starter)
    assert.equal(g.sim.stars,0)
    assert.ok(r.length>1300)
    for(const a of r.path)assert.ok(!w.blocked(a.x,a.z,1.2),r.name)
    Object.assign(g.p,r.gates[3],{speed:10})
    tour.advance(.1)
    assert.equal(tour.run.index,1)
    tour.cancel()
    assert.equal(tour.record.best[r.name],undefined)
  }
  g.sim.offence('Vehicle theft',2,g.p)
  assert.equal(tour.start(tour.routes[0]),false)
  assert.equal(g.sim.stars,2)
})

test('a complete run saves a personal best with a replay and survives a new session',()=>{
  const g=new Game(w)
  const storage={setItem(k,v){this[k]=v},getItem(k){return this[k]}}
  const tour=new Roam(g,storage),r=tour.routes[1]
  assert.ok(tour.start(r))
  for(const a of r.path.slice(9)){
    Object.assign(g.p,{x:a.x,z:a.z,speed:14,yaw:a.yaw})
    g.sim.time+=.2
    tour.advance(.2)
    if(!tour.run)break
  }
  assert.equal(tour.run,null)
  const best=tour.record.best[r.name]
  assert.ok(best.time>60&&best.samples.length>300)
  g.newSession()
  const again=new Roam(g,storage)
  assert.deepEqual(again.record.best[r.name],best)
  assert.ok(again.start(again.routes[1]))
  g.p.speed=10
  again.advance(.1)
  assert.ok(dist(again.ghost,r.path[9])<.01)
  g.p.speed=0
  g.use()
  again.advance(.1)
  assert.equal(again.ghost,null)
  assert.equal(clockTime(59.999),'1:00.00')
})

test('discovery, waypoint arrival, clean passes and slide records work in free roam',()=>{
  const g=new Game(w),tour=new Roam(g),p=g.p
  for(const a of w.places){
    const dest=w.nearest(a.x,a.z).point
    tour.waypoint(dest)
    g.reset(dest)
    g.sim.time++
    tour.advance(.1)
    assert.equal(tour.pin,null)
  }
  assert.equal(tour.record.places.length,w.places.length)
  g.reset(w.spawn)
  g.use()
  Object.assign(p,{speed:16,slip:4,skid:.7})
  const other=g.sim.cars.find(c=>!c.taken&&!c.parked)
  Object.assign(other,{x:p.x+Math.cos(p.yaw)*2.7,z:p.z-Math.sin(p.yaw)*2.7,speed:5,yaw:p.yaw})
  tour.advance(.5)
  assert.equal(tour.combo,1)
  p.skid=0
  g.sim.time+=2
  tour.advance(.1)
  assert.ok(tour.record.drift>8)
  assert.equal(tour.record.close,1)
  p.hit=.7
  tour.advance(.1)
  assert.equal(tour.combo,0)
})
