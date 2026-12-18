import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeWorld,shore,bareHeight,height,bounds} from './world.js'
import {bridges,berths,riverX} from './east.js'
import {Game,dist} from './play.js'
import {moveHull} from './impacts.js'
import {Roam} from './roam.js'
import {fields} from './landuse.js'
import {coastline} from './water.js'
import {roadGrid} from './pavement.js'
import {GeometryStream,pack,unpack} from './geometryStream.js'
import {assembleBlock} from './blockGeometry.js'

const w=makeWorld()
const {sin,cos,hypot,abs}=Math
function sweep(x,z,dx,dz,boat=false){
  const a={x,z,yaw:Math.atan2(dx,dz)}
  const t=hypot(dx,dz)/17
  const hit=moveHull(w,a,{vx:dx/t,vz:dz/t,spin:0},t,boat?[]:null)
  return {hit,x:a.x,z:a.z}
}

test('Both river crossings carry two-way traffic and simultaneously admit boats below',()=>{
  for(const b of bridges){
    for(const t of [-1,1]){
      const x=b.x-t*(b.span-3),z=b.z+t*2
      const car=sweep(x,z,t*2*(b.span-3),0)
      assert.equal(car.hit,0,b.name)
      assert.ok(abs(car.x-(b.x+t*(b.span-3)))<1e-5)
      const boat=sweep(b.x,b.z-t*41,0,t*82,true)
      assert.equal(boat.hit,0)
      assert.ok(abs(boat.z-b.z-t*41)<1e-5)
      assert.ok(sweep(b.x+t*b.pylon,b.z+39,0,-36,true).hit>3,'pier under '+b.name)
      assert.ok(sweep(b.x,b.z,0,t*22).hit>3,'rail on '+b.name)
      assert.ok(shore(b.x+t*b.deck,b.z)>10,'anchored end')
    }
    assert.ok(bareHeight(b.x,b.z)<-3&&height(b.x,b.z)>9)
    for(let u=-b.span;u<=b.span;u+=1.6)for(const t of [-1,1]){
      assert.ok(!w.blocked(b.x+u,b.z+9.23*t,.29),'walkway on '+b.name)
    }
  }
  for(let z=-767;z<281;z+=1.1){
    assert.ok(shore(riverX(z),z)<-10)
    assert.ok(!w.marineObstacle(riverX(z),z,4))
  }
})

test('Cargo basins have open fairways, solid freighters, quay walls and land-side crane feet',()=>{
  for(const b of berths){
    const start=b.base+49
    const boat=sweep(b.x,start,0,b.head+15-start,true)
    assert.equal(boat.hit,0)
    assert.ok(abs(boat.z-b.head-15)<1e-5)
    assert.ok(sweep(b.x,b.head+29,0,-42,true).hit>5)
    for(const s of [-1,1]){
      const x=b.x+s*(b.w-19),z=(b.base+b.head)*.5
      assert.ok(w.marineObstacle(x,z))
      assert.ok(sweep(b.x,z,x-b.x,0,true).hit>4)
      assert.ok(!w.drivable(x,z,1))
      assert.ok(w.drivable(b.x+s*(b.w+11),z,1))
    }
  }
  assert.equal(new Set(w.ships.map(a=>a.name)).size,4)
  assert.equal(w.gantries.length,8)
  for(const q of w.gantries){
    for(const u of [4.1,18.3])for(const s of [-1,1])
      assert.ok(w.solid(q.x-u*q.c,q.z+7.51*s,.3))
    assert.ok(!w.solid(q.x-10*q.c,q.z,1.2))
  }
})

test('A continuous street network reaches a distinct east skyline, farms and container terminal',()=>{
  assert.ok(w.roads.reduce((n,r)=>n+r.length,0)>70000)
  assert.ok(w.city.length>=450&&w.city.filter(b=>b.height>80).length>=85)
  assert.ok(new Set(w.city.map(q=>q.form)).size>=15)
  assert.ok(w.farms.length>=12&&new Set(w.farms.map(q=>q.form)).size>=4)
  assert.ok(fields().length>=90&&new Set(fields().map(q=>q.type)).size===7)
  for(const a of fields())for(const [x,z] of a.points)assert.ok(shore(x,z)>20,'inland field '+a.id)
  assert.ok(w.depots.length>=38&&w.yards.length>=45)
  const heights=w.farms.map(q=>q.base)
  assert.ok(Math.max(...heights)-Math.min(...heights)>12)
  for(const r of w.roads.filter(s=>s.zone)){
    let prev
    for(const a of r.points){
      if(prev)assert.ok(abs(height(a.x,a.z)-height(prev.x,prev.z))<.215*(a.d-prev.d),'grade '+r.id)
      for(const t of [-1,-.5,.5,1]){
        const x=a.x+cos(a.yaw)*t*r.width/2,z=a.z-sin(a.yaw)*t*r.width/2
        assert.ok(!w.blocked(x,z,.1),'road '+r.id+' at '+a.d)
      }
      prev=a
    }
  }
})

test('Free travel keeps the owned car clear of crossings, holds on slopes and releases with throttle',()=>{
  const g=new Game(w),tour=new Roam(g)
  for(const i of [5,6,7,8,6,5]){
    const route=tour.routes[i]
    assert.ok(tour.start(route,true),route.name)
    assert.equal(g.p.vehicle,g.sim.starter)
    assert.equal(tour.run,null)
    assert.equal(g.sim.stars,0)
    assert.ok(!g.sim.cars.some(c=>c!==g.p.vehicle&&dist(c,g.p)<5))
    assert.ok(g.sim.cars.some(c=>c.kind==='police'&&dist(c,g.p)<370))
    const start={...g.p}
    const {road,point}=w.nearest(start.x,start.z)
    if(!road.rural){
      assert.ok(point.d>road.crossings[0]+4.5,route.name)
      assert.ok(point.d<road.length-road.crossings[1]-4.5,route.name)
    }
    for(let t=0;t<15;t++)g.step(1/60)
    assert.ok(dist(start,g.p)<.01)
    assert.equal(g.p.speed,0)
    g.keys.add('KeyW')
    for(let t=0;t<60;t++)g.step(1/60)
    assert.ok(g.p.speed>1)
  }
})

test('Only fixed piers occlude the compact coast field when ships leave',()=>{
  const texture=coastline(w).map
  const {data,width}=texture.image
  const second=coastline(w,data).map
  assert.equal(second.image.data,data)
  const shadow=(x,z)=>data[(Math.round((z-bounds.top)/4)*width+Math.round((x-bounds.left)/4))*4+1]
  for(const s of w.ships)assert.equal(shadow(s.x,s.z),0)
  for(const b of bridges){
    assert.ok(shadow(b.x+b.pylon,b.z)>160)
    assert.equal(shadow(b.x,b.z),0)
  }
})

test('Transferred tile geometry and every district level preserve indices, vertices and bounding spheres',()=>{
  const grid=roadGrid(w)
  const parts=[]
  for(const [x,z] of [[2238,-527],[1887,-1416],[3440,-177]]){
    const cell=[...grid.tiles.values()].sort((a,b)=>dist(a,{x,z})-dist(b,{x,z}))[0]
    const job=grid.build(cell)
    let a
    do{a=job.next()}while(!a.done)
    parts.push(...a.value)
  }
  const blocks=[['tower',w.city.find(b=>b.form==='spire')],['bridge',bridges[1]],
    ['gantry',w.gantries[1]],['farmstead',w.farms[0]],['hull',w.ships[0]]].map(([name,q])=>({name,q}))
  for(let lod=0;lod<4;lod++)parts.push([lod,assembleBlock(blocks,lod)])
  const {items,transfers}=pack(parts)
  const copy=unpack(structuredClone(items))
  assert.ok(transfers.length>50)
  for(const [j,[id,geo]] of parts.entries()){
    assert.equal(copy[j][0],id)
    const other=copy[j][1]
    assert.ok(geo.boundingSphere.equals(other.boundingSphere))
    assert.deepEqual(geo.index.array,other.index.array)
    for(const k in geo.attributes){
      assert.deepEqual(geo.attributes[k].array,other.attributes[k].array)
      assert.ok(geo.attributes[k].array.every(Number.isFinite))
    }
    assert.ok(geo.index.array.every(k=>k<geo.attributes.position.count))
  }
  const cache=new GeometryStream(8*1024*1024)
  cache.cache('test',[copy[0]])
  assert.ok(cache.bytes>0)
  assert.deepEqual(cache.take('test'),[copy[0]])
  assert.equal(cache.bytes,0)
  for(let i=0;i<170;i++)cache.cache(i,[copy[0]])
  assert.ok(cache.bytes<=cache.limit)
  assert.ok(cache.evicted>0)
})
