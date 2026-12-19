import test from 'node:test'
import assert from 'node:assert/strict'
import {makeWorld} from './world.js'
import {Game} from './play.js'
import {berths,riverX,halfChannel} from './east.js'
import {terminals,station} from './marine.js'
import {gateContact,pierPost,spanHeight,railing} from './structures.js'
import {recoverCar} from './impacts.js'
import {streetClear} from './gravity.js'

const w=makeWorld(),g=new Game(w,1,.4)
const dt=1/60
function leaveEdge(x,z,yaw,car,jump=false){
  const point={x,z,yaw}
  g.reset(point)
  const p=g.p,state=g.sim.harbour.bridge
  state.lift=0;state.gates=0;state.broken.clear()
  if(car)g.enter({...point,kind:'car',seed:2,speed:14,parked:true,owned:true})
  if(jump)g.keys.add('Space')
  let previous=null,start=null
  for(let i=0;i<195;i++){
    if(car)g.drive(dt,1,0)
    else g.walk(dt,1,0)
    const a=p.vehicle||p
    if(car)Object.assign(a,{x:p.x,z:p.z,yaw:p.yaw,speed:p.speed})
    p.y=g.ground(p)+g.jump
    if(a.air){
      if(!start)start={x:p.x,z:p.z}
      if(previous!=null)assert.ok(Math.abs(previous-a.air.vy-9.81*dt)<.001)
      if(car&&previous!=null)assert.ok(p.dynamics.wheels.every(q=>q.load<.0001))
      previous=a.air.vy
    }
    const water=p.swim||p.vehicle?.hydro
    if(water?.entrySpeed>0){
      assert.ok(start&&water.entrySpeed>3.6)
      const travelled=Math.hypot(p.x-start.x,p.z-start.z)
      assert.ok(travelled>(car?2:.66),'horizontal momentum at '+x+','+z)
      if(car){
        const speed=p.speed
        for(let j=0;j<16;j++){g.drive(dt,0,0);Object.assign(a,{x:p.x,z:p.z,yaw:p.yaw,speed:p.speed})}
        assert.ok(speed>4&&p.speed<speed)
      }
      return
    }
  }
  assert.fail('No fall into water at '+JSON.stringify({x,z,yaw,car,jump,y:p.y,endX:p.x,endZ:p.z}))
}
test('Both bridge sides stop walking, admit a vault and deform on vehicle impact',()=>{
  for(const b of w.bridges)for(const side of [-1,1]){
    const x=b.x+4.7,z=b.z+11.68*side,yaw=side<0?Math.PI:0,state=g.sim.harbour.bridge
    g.reset({x,z,yaw});state.broken.clear()
    assert.equal(streetClear(g,x,z+.25*side),false)
    leaveEdge(x,z,yaw,false,true)
    assert.equal(state.broken.size,0)
    leaveEdge(x,b.z+side*5,yaw,true)
    assert.ok(state.broken.size>0)
    assert.ok(!railing(x,b.z+side*12.13,.2,state))
    state.broken.clear()
  }
})
test('Each pier has an open end, spaces between piles and a usable side edge',()=>{
  for(const d of w.docks){
    assert.equal(pierPost(w,d.x+2.94,d.z+9.5,.23,0,true),true)
    assert.equal(pierPost(w,d.x+2.94,d.z+12.5,.23,0,true),false)
    for(const car of [false,true]){
      leaveEdge(d.x,d.z+24,0,car)
      leaveEdge(d.x,d.z+12.5,-Math.PI/2,car)
    }
  }
})
test('Naval and ferry landings, harbour basins and both river banks have vertical edges',()=>{
  for(const car of [false,true]){
    for(const a of [station,...terminals])leaveEdge(a.edge+(a===station?5:-5),a.z+2,0,car)
    for(const b of berths)leaveEdge(b.x,b.head-2,0,car)
    for(const s of [-1,1]){
      const z=-367,x=riverX(z)+halfChannel(z)*s
      leaveEdge(x+(car?4:.8)*s,z,-s*Math.PI/2,car,!car)
    }
  }
})
test('Bascule rotation and gate height change only their physical footprints',()=>{
  const b=w.bridges[1],x=b.x+b.gate
  assert.equal(spanHeight(b,b.x,{lift:1}),undefined)
  assert.ok(spanHeight(b,b.x+b.hinge-3,{lift:1})>16)
  assert.equal(gateContact({gates:1},x,b.z,.4),true)
  assert.equal(gateContact({gates:.4},x,b.z,.4),false)
  assert.equal(gateContact({gates:1},b.x+15,b.z,.4),false)
  assert.equal(gateContact({gates:1},x,b.z,.4,0),false)
})
test('An unoccupied vehicle knocked over the lip keeps falling, then floats',()=>{
  const {x,z}=w.docks[1]
  const c={x,z:z+26,yaw:0,speed:11,parked:true,kind:'car',seed:3,impact:{vx:0,vz:11,spin:0,t:0}}
  for(let i=0;i<125&&!c.hydro;i++)recoverCar(g.sim,c,dt)
  assert.ok(g.sim.adrift.has(c)&&c.hydro.entrySpeed>4&&c.speed>5)
})
