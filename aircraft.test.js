import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {airports,airportAt} from './airfields.js'
import {Transport} from './transport.js'
import {stairFoot,departureRunway,arrivalRunway,Aviation} from './airTraffic.js'
import {travelHUD} from './transitHud.js'
import {makePlane,fly,massOf} from './aerodynamics.js'
import {mount,detach} from './airStructure.js'
import {displaceAircraft} from './airWater.js'

const X=-3432,Z=-3846
const air=(data={})=>Object.assign(makePlane(airports[0],1,"ALPHA"),{x:X,z:Z,y:2.28,ground:false,phase:'manual',pitch:.052,flaps:1,flapStep:2,yaw:0,vy:-1.32,vz:40,speed:40,ias:40},data)
const ground=(surface='grass',slope=0)=>({height:(x,z)=>slope*(z-Z),shore:()=>110,surfaceAt:()=>surface})
const sea={waterHeight:()=>0,shore:()=>-155,height:()=>-40,seabed:()=>-40}
const input=p=>({throttle:0,brake:p.ground?.78:0,pitch:p.ground?-.07:0,rudder:0,bank:0})

function advance(p,w,frames,wetness=0){
  for(let j=0;j<frames;j++)fly(p,input(p),1/60,w,wetness)
}
test('a parked plane has boarding controls beyond the airfield without an airport or a departures board',()=>{
  const elements={},prev=globalThis.document
  globalThis.document={getElementById:id=>elements[id]??={dataset:{},style:{setProperty(){}}}}
  try{
    const g={p:{mode:'foot'},sim:{stars:0},keys:new Set()}
    const t=g.transport=new Transport(g),q=t.aviation.planes[0]
    Object.assign(q,{x:-225,z:-620,phase:'manual',active:false,ground:true,speed:0})
    Object.assign(g.p,stairFoot(q))
    assert.equal(airportAt(g.p.x,g.p.z),null)
    assert.equal(t.nearby().plane,q)
    travelHUD(g)
    assert.ok(elements.serviceName.textContent.includes(q.registration))
    assert.ok(elements.hint.textContent.includes('Fly'))
    assert.equal(t.aviation.departure(null),null)
    assert.equal(arrivalRunway(null),null)
    assert.equal(departureRunway(null),null)
    for(const a of airports){
      Object.assign(g.p,a.world(a.hall.u,a.hall.v))
      travelHUD(g)
      assert.ok(elements.serviceName.textContent.includes(a.id))
      assert.ok(elements.serviceName.textContent.includes('DEPARTURES'))
      assert.equal(t.aviation.departure(a).runway,a.runway[0])
    }
  }finally{
    if(prev===undefined)delete globalThis.document
    else globalThis.document=prev
  }
})
const ditch=(data={})=>air({y:1.86,pitch:.016,vy:-3.1,gear:0,gearDown:false,...data})
test('first contact with water creates moving, persistent solid boundaries',()=>{
  // A local impulse used to shadow the cell index on this path.
  const p=ditch()
  advance(p,sea,32)
  assert.ok(p.ditch)
  assert.ok(p.frame.displaced>2)
  assert.ok(p.speed>15&&p.speed<39)
  const sample=()=>{
    const poses=new Map()
    displaceAircraft({x:p.x,z:p.z,range:24,sample:(id,mesh,matrix,fill)=>{
      assert.ok(!poses.has(id))
      assert.ok(mesh.isMesh&&fill>0&&fill<=1)
      assert.ok(matrix.elements.every(Number.isFinite))
      poses.set(id,matrix.clone())
    }},{planes:[p]})
    return poses
  }
  const before=sample()
  advance(p,sea,1)
  const after=sample()
  assert.ok(before.size>=12)
  const [k]=before.keys()
  assert.ok(after.has(k)&&!after.get(k).equals(before.get(k)))
  const z=p.z
  advance(p,sea,142)
  assert.ok(p.z>z+15)
  assert.ok(p.frame.displaced>0&&p.speed<14)
  assert.ok(p.flood>0&&p.flood<.25)
})
test('nose-down impact floods faster and separated parts keep moving',()=>{
  const slow=ditch(),hard=ditch({pitch:-.30,y:3.74,vy:-19,vz:63,speed:63})
  advance(hard,sea,18)
  assert.ok(hard.failed&&hard.pieces.length>1)
  const nose=hard.parts.nose.body
  assert.notEqual(nose,hard.frame)
  const x=nose.pos.clone()
  advance(hard,sea,162);advance(slow,sea,180)
  assert.ok(nose.pos.distanceTo(x)>.15)
  assert.ok(hard.flood>slow.flood*3)
  assert.ok(hard.flood<.9)
  assert.ok(hard.speed>0)
})
