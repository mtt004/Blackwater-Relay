import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeWorld,beachLine,height,pierApproach,pierDeck} from './world.js'
import {terrainHeight,terrainStep} from './terrain.js'
import {floorAt} from './contact.js'
import {coastline} from './water.js'
import {createActor,animateActor,advanceStride} from './actors.js'
import {distantCrowd,crowdGeometry} from './crowd.js'
import {building} from './architecture.js'
import {signalSite,kerbDrop,stopLine} from './junctions.js'
import {hotelStyle} from './skyline.js'
import {Simulation} from './simulation.js'

const w=makeWorld()
function close(actual,expected,tolerance=.00001){
  assert.ok(Math.abs(actual-expected)<tolerance,actual+' should be within '+tolerance+' of '+expected)
}

test('A parked pedestrian moves onto one reserved bench, plants both shoes and stands up to evade',()=>{
  const bench={x:-11,z:140,yaw:0,y:.488,approach:{x:-11,z:141.055}}
  const sim=new Simulation({...w,benches:[bench]})
  const a={...bench.approach,yaw:2.1,seed:12,pace:1.1,speed:1.1,panic:0,hit:0}
  const second={...a,seed:38}
  sim.cars=[]
  sim.people=[a]
  sim.tryBench(a)
  assert.equal(a.bench,bench)
  let previous=0
  for(let i=0;i<120;i++){
    sim.benchRest(a,1/60)
    assert.ok(a.sit>=previous&&a.sit<=1)
    previous=a.sit
  }
  close(a.sit,1)
  close(a.speed,0)
  close(a.z,bench.z+.087)
  sim.people.push(second)
  sim.tryBench(second)
  assert.ok(!second.bench)
  const model=createActor('ped',a.seed)
  model.seatHeight=bench.y
  animateActor(model,.016,3,a.speed,0,false,false,false,0,a)
  model.updateMatrixWorld(true)
  for(const s of [-1,1]){
    const ankle=model.rig['foot'+s].getWorldPosition(new T.Vector3())
    assert.ok(ankle.y>.065&&ankle.y<.151)
  }
  a.panic=1
  for(let i=0;i<16&&a.bench;i++)sim.benchRest(a,1/60)
  assert.equal(a.bench,null)
  assert.ok(a.seatCooldown>sim.time)
  close(a.sit,0)
  close(a.z,bench.approach.z)
})

test('Both hands stay on the rim at every steering angle in all four chassis and the motorboat',()=>{
  const hand=new T.Vector3(),hub=new T.Vector3()
  for(const kind of ['car','boat'])for(const seed of kind==='car'?[1,2,3,4]:[1]){
    const model=createActor(kind,seed)
    const wheel=model.rig.steering||model.rig.helm
    for(let i=-20;i<=20;i++){
      animateActor(model,.02,4+i/20,8,i/20,0,false,'player')
      model.updateMatrixWorld(true)
      wheel.getWorldPosition(hub)
      for(const s of [-1,1]){
        const grip=model.pilot.rig['elbow'+s].localToWorld(hand.set(-s*.012,-.345,.04))
        close(grip.distanceTo(hub),kind==='car'?.153:.164)
      }
    }
  }
})

test('A walker keeps the same phase when switching from a skeleton to the distant crowd',()=>{
  const geo=crowdGeometry(),{region}=geo.attributes
  const labels=new Set(),roles=new Set()
  for(let i=0;i<region.count;i++){labels.add(region.getX(i));roles.add(region.getY(i))}
  assert.deepEqual([...labels].sort(),[-2,-1,0,1,2].sort())
  assert.deepEqual([...roles].sort(),[0,1,2,3,4])
  const scene=new T.Scene(),crowd=distantCrowd(scene),mesh=scene.children[0]
  const a={x:3,z:1,yaw:.53,kind:'ped',seed:83,speed:1.7}
  const model=createActor('ped',a.seed),entry=[model]
  animateActor(model,.033,1,a.speed)
  entry.near=true
  const reference={phase:model.phase,gait:model.gait}
  for(let i=0;i<60;i++){
    a.speed=i<15?1.27:i<32?4.58:i<48?.02:1.81
    advanceStride(reference,.02,a.speed,model.scale.y)
    crowd.begin()
    assert.ok(crowd.add(a,entry,2,.02))
    crowd.finish()
    entry.near=false
    close(entry.phase,reference.phase)
    close(entry.gait,reference.gait)
    assert.equal(mesh.count,1)
    close(mesh.geometry.attributes.stride.getX(0),Math.cos(reference.phase)*reference.gait)
    close(mesh.geometry.attributes.stride.getY(0),Math.sin(reference.phase)*reference.gait)
  }
  crowd.begin();crowd.finish()
  assert.equal(mesh.visible,false)
})

test('Pier foundations, landing paths, walking surface and visible planks meet on every beach',()=>{
  for(const dock of w.docks){
    for(const x of [dock.x-2.8,dock.x,dock.x+2.8]){
      close(pierApproach(x,dock.z-28,dock),pierDeck(-28))
      close(w.height(x,dock.z-28),pierDeck(-28))
      close(floorAt(w,x,dock.z-28).y,pierDeck(-28))
      for(let t=-27.9;t<=26.9;t+=.25){
        const z=dock.z+t
        close(w.height(x,z),pierDeck(t))
        close(floorAt(w,x,z).y,pierDeck(t))
        assert.ok(terrainHeight(x,z)<pierDeck(t)-.08)
        if(x>=-476&&x<=337&&beachLine(x)-z>27.25&&beachLine(x)-z<33.25)
          assert.ok(height(x,z)+.014<pierDeck(t))
      }
    }
  }
})

test('Surf depth samples match each terrain triangle under breaking waves',()=>{
  const {map,bounds}=coastline(w)
  const {data,width}=map.image
  const bed=(u,v)=>{
    const k=(v*width+u)*4
    return (256*data[k+2]+data[k+3])/6553.5-5
  }
  let samples=0
  for(let x=-1022.2;x<1030;x+=7.37)for(let offset=-4;offset<6;offset+=.43){
    const z=beachLine(x)+offset
    if(Math.abs(w.shore(x,z))>6)continue
    const gx=(x-bounds.x)/terrainStep-.5,gz=(z-bounds.y)/terrainStep-.5
    const i=Math.floor(gx),j=Math.floor(gz),u=gx-i,v=gz-j
    const r=bed(i+1,j),b=bed(i,j+1)
    const depth=u+v<1?bed(i,j)*(1-u-v)+r*u+b*v:bed(i+1,j+1)*(u+v-1)+r*(1-v)+b*(1-u)
    close(depth,terrainHeight(x,z),.00009)
    samples++
  }
  assert.ok(samples>5000)
})

test('Waterfront buildings retain their roofs and one mesh across all three geometry levels',()=>{
  const styles=new Set()
  for(const b of w.lots.filter(a=>a.style==='hotel')){
    styles.add(hotelStyle(b.seed,Math.round((b.height-4)/3.25)).type)
    let peak=0,budget=Infinity
    for(let lod=0;lod<3;lod++){
      const group=building(b,lod)
      assert.equal(group.children.length,1)
      const mesh=group.children[0],g=mesh.geometry
      for(const attribute of Object.values(g.attributes)){
        assert.ok(attribute.array.every(Number.isFinite))
        assert.equal(attribute.count,g.attributes.position.count)
      }
      g.computeBoundingBox()
      if(!lod)peak=g.boundingBox.max.y
      close(g.boundingBox.max.y,peak,.88)
      assert.ok(g.attributes.position.count<budget)
      budget=g.attributes.position.count
      g.dispose()
    }
  }
  assert.ok(styles.size>=6)
})

test('Crossing centres drop both kerbs and leave a protected setback behind the stop bar',()=>{
  const signals=[],degree=new Map()
  for(const r of w.roads)for(const id of [r.a,r.b])degree.set(id,(degree.get(id)||0)+1)
  for(const road of w.roads)for(const dir of [-1,1]){
    const node=dir===1?road.a:road.b
    if(!road.rural){
      const inset=road.crossings[dir===1?0:1]
      close(kerbDrop(road,dir===1?inset:road.length-inset,.14),.119)
      close(stopLine(road,dir)-inset,2.06)
    }
    if(degree.get(node)<3)continue
    const signal=signalSite(w,road,dir,signals)
    assert.ok(signal,'Missing signal at node '+node)
    assert.ok(w.clearOfRoads(signal.x,signal.z,.39))
    assert.equal(w.solid(signal.x,signal.z,.42),false)
    signals.push(signal)
  }
  assert.equal(signals.length,[...degree.values()].filter(n=>n>=3).reduce((a,b)=>a+b,0))
  assert.ok(signals.length>=545)
})
