import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeWorld} from './world.js'
import {Game} from './play.js'
import {localPoint,worldPoint} from './marine.js'
import {floorHeight,passage,roomStation} from './venues.js'
import {carve} from './openings.js'
import {Masonry} from './districtMesh.js'

const w=makeWorld()
const g=new Game(w,1,.35),p=g.p,doors=g.life.doors

function walk(q,keys,done,dt=1/60){
  g.keys.clear()
  for(const k of keys)g.keys.add(k)
  const start=g.sim.time
  while(g.sim.time-start<20){
    const x=p.x,z=p.z,y=p.y,car=p.elevator
    g.step(dt)
    assert.ok(Math.hypot(p.x-x,p.z-z)<=dt*6.26,q.name+' horizontal continuity')
    if(!p.elevator&&!car)assert.ok(Math.abs(p.y-y)<.18,q.name+' walkable risers')
    if(done(localPoint(q,p)))return
  }
  assert.fail(q.name+' not reachable with '+keys+' at '+JSON.stringify(localPoint(q,p)))
}
test('All public entrances are walkable in both directions, including both stops of every through lift',()=>{
  assert.equal(doors.length,14)
  assert.equal(doors.filter(a=>a.lift).length,4)
  for(const dt of [1/60,1/30])for(const q of doors){
    g.reset(q.entry)
    assert.equal(w.blocked(p.x,p.z,.39),false,q.name)
    assert.equal(g.life.action(),undefined)
    const camera=g.camYaw
    let up=false,down=false
    walk(q,['KeyW'],({v})=>{
      if(p.elevator)up=true
      return v<q.edge-.89
    },dt)
    assert.equal(up,!!q.lift,q.name)
    assert.equal(p.inside,q)
    assert.equal(p.lobby,false)
    assert.ok(Math.abs(p.y-q.y)<1e-6)
    assert.ok(g.life.record.visited.includes(q.id))
    assert.equal(g.firstPerson,false)
    assert.equal(g.camYaw,camera)
    walk(q,['KeyS'],({v})=>{
      if(p.elevator)down=true
      return v>q.outer+.64
    },dt)
    assert.equal(down,!!q.lift)
    assert.equal(p.inside,null)
    assert.equal(g.camYaw,camera)
  }
  assert.equal(g.life.record.visited.length,14)
})

test('Both counters in each venue can be approached on foot, independent of the exit or the lift',()=>{
  for(const q of doors){
    g.reset(q.entry)
    const [left,right]=q.nav
    walk(q,['KeyW'],({v})=>v<=left.v+left.d*.5+.97)
    walk(q,['KeyA'],({u})=>u<left.u+.39)
    assert.equal(roomStation(q,p)?.id,'left',q.name)
    assert.equal(typeof g.life.action()?.run,'function')
    walk(q,['KeyD'],({u})=>u>right.u-.39)
    assert.equal(roomStation(q,p)?.id,'right',q.name)
    assert.equal(typeof g.life.action()?.run,'function')
  }
})

test('The lift does not bounce between levels when standing still, and reset cancels it cleanly',()=>{
  const q=doors[9]
  g.reset(q.entry)
  walk(q,['KeyW'],()=>!!p.elevator)
  const x=p.x,z=p.z
  g.keys.clear()
  for(let i=0;i<700;i++)g.step(1/60)
  assert.equal(p.x,x)
  assert.equal(p.z,z)
  assert.equal(p.lobby,false)
  assert.equal(p.elevator,null)
  assert.equal(floorHeight(p),q.y)
  walk(q,['KeyS'],()=>!!p.elevator)
  g.reset(w.spawn)
  assert.equal(p.elevator,null)
  assert.equal(p.lobby,false)
  assert.equal(p.inside,null)
})

test('The opening accepts an off-centre runner, solid walls remain closed and vehicles cannot enter',()=>{
  for(const q of doors){
    const start=worldPoint(q,q.half-.68,q.outer+.42,Math.PI)
    g.reset(start)
    g.firstPerson=true
    walk(q,['KeyW','ShiftLeft'],({v})=>v<q.edge-.54,1/30)
    assert.equal(p.inside,q)
    assert.equal(g.firstPerson,true)
    const side=worldPoint(q,q.width*.5,0)
    assert.equal(passage(q,side.x,side.z,p),false)
    const jamb=worldPoint(q,q.half-.1,q.edge)
    assert.equal(passage(q,jamb.x,jamb.z,p),false)
    const street=worldPoint(q,0,q.edge-.5)
    assert.equal(w.solid(street.x,street.z,.31),true)
  }
})

test('Actual triangle clipping leaves clear sightlines in both local and district geometry, keeping jambs and paint',()=>{
  for(const q of doors){
    for(const local of [true,false]){
      const h=q.front-.27,m=new Masonry()
      if(!local)m.local({...q,base:q.floor})
      m.box(0,.034,h,q.width+6,5,.22,0x996644,2,true)
      const geo=local?m.finish().toNonIndexed():m.finish()
      carve(geo,q,local?q.floor:undefined)
      const n=geo.index.count
      assert.ok(n)
      assert.equal(carve(geo,q,local?q.floor:undefined).index.count,n)
      for(const attribute of Object.values(geo.attributes)){
        assert.equal(attribute.count,geo.attributes.position.count)
        assert.ok(attribute.array.every(Number.isFinite))
      }
      const facade=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}))
      const hits=(u,y)=>{
        const p=local?{x:u,z:h+2}:worldPoint(q,u,h+2)
        const ray=new T.Raycaster(new T.Vector3(p.x,y+(local?0:q.floor),p.z),
          local?new T.Vector3(0,0,-1):new T.Vector3(-q.s,0,-q.c),0,4)
        return ray.intersectObject(facade).length
      }
      for(const u of [0,-1,1])assert.equal(hits(u,1.68),0,q.name)
      assert.ok(hits(q.lobbyWidth+.4,1.69)>0,q.name)
      assert.ok(hits(0,4.69)>0,q.name)
    }
  }
})
