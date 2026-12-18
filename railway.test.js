import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from './play.js'
import {makeWorld} from './world.js'
import {stations,stationById as stops,streetLocal,streetPoint,platformPoint,stopAt,lines,trainPose,doorOffsets,trackOffset} from './railNetwork.js'
import {Railway,trainForces,atStop,signalAspect} from './railway.js'
import {platformSide} from './transport.js'
const world=makeWorld()
const {abs,hypot,PI,atan2}=Math

function walker(){
  const g=new Game(world,1,.38),p=g.p,t=g.transport
  const move=(keys,done,limit=55,dt=1/30)=>{
    g.keys.clear()
    for(const key of keys)g.keys.add(key)
    for(let i=0;i<Math.ceil(limit/dt);i++){
      if(done(t.railState))return
      const {x,y,z}=p,aboard=!!t.railState?.train,lift=t.railState?.lift
      const view=g.firstPerson
      g.step(dt)
      assert.equal(p.mode,'foot')
      assert.equal(g.firstPerson,view)
      assert.ok(hypot(x-p.x,z-p.z)<=dt*(aboard?52*t.rate:6.27)+.015,'continuous foot position')
      if(!aboard&&!lift&&!t.railState?.lift)assert.ok(abs(y-p.y)<.184,'continuous floor')
    }
    const state=t.railState
    assert.fail([keys, t.current.id, state?.stage, state?.u, state?.v, state?.train?.number].join(' '))
  }
  return {g,p,t,move}
}

test('Every metro street entrance uses normal movement, camera, jump, lobby and return to street',()=>{
  const {g,p,t,move}=walker()
  for(const [i,s] of stations.entries()){
    const point=streetPoint(s,0,5.25)
    g.reset(point)
    g.firstPerson=i%2===0
    assert.ok(!world.blocked(p.x,p.z,.31),s.name)
    move(['KeyW'],r=>r?.stage==='platform'&&r.clearLift&&hypot(r.u,r.v)>2.39)
    const r=t.railState
    assert.equal(r.station,s)
    assert.equal(p.y,r.stop.y+1.12)
    assert.equal(g.camYaw,point.yaw)
    assert.equal(g.candidate(),null)
    assert.equal(g.life.action(),undefined)
    g.keys.clear()
    g.keys.add('Space');g.step(1/30)
    assert.ok(g.jump>0)
    move([],()=>!g.jump)
    move(['KeyS'],r=>!r&&streetLocal(s,p.x,p.z).v>3.2)
    assert.equal(p.metro,false)
    assert.equal(g.camYaw,point.yaw)
  }
})

test('Walk from Corso to Airport Express, into a real door, travel, leave and walk to the forecourt',()=>{
  const {g,p,t,move}=walker()
  g.reset(streetPoint(stops.corso,0,5.25))
  g.firstPerson=true
  t.setDestination(stops.PLU)
  move(['KeyW'],r=>r?.stage==='platform')
  const r=t.railState
  assert.equal(r.line.id,'A')
  assert.equal(r.dir,-1)
  assert.ok(t.enclosed)
  assert.equal(g.sim.visible({x:p.x,z:p.z},p),false)
  const walkTo=(u,v)=>{
    const q=platformPoint(r.stop,u,v)
    g.camYaw=atan2(q.x-p.x,q.z-p.z)
    move(['KeyW'],()=>hypot(q.x-p.x,q.z-p.z)<.26)
  }
  walkTo(0,-4.5)
  g.camYaw=r.stop.yaw-PI/2
  move(['KeyN'],()=>t.openTrain())
  assert.equal(t.clear(...Object.values(platformPoint(r.stop,-4.21,-2))),false)
  move(['KeyW'],r=>r.train&&abs(r.u)<.24)
  const train=r.train
  assert.ok(train.doors>.75)
  assert.equal(t.current,stops.corso)
  move(['KeyN'],r=>r.assist==='exit')
  assert.equal(atStop(train),stops.PLU)
  move([],r=>r.stage==='platform'&&!r.assist)
  assert.equal(t.current,stops.PLU)
  assert.ok(!t.enclosed)
  assert.equal(t.goal,null)
  walkTo(0,0)
  move([],r=>r.stage==='hall')
  g.camYaw=r.station.yaw
  move(['KeyW'],r=>!r&&streetLocal(stops.PLU,p.x,p.z).v>3.1)
  assert.equal(g.firstPerson,true)
})

test('Interchange levels meet the same lift, with no change of player position when selecting a line',()=>{
  const {g,p,t,move}=walker()
  g.reset(streetPoint(stops.corso,0,4.5))
  move(['KeyW'],r=>r?.stage==='platform'&&r.clearLift&&hypot(r.u,r.v)>2.37,25,1/60)
  const at=t.railState,where=[p.x,p.y,p.z,g.camYaw],previous=at.line
  t.key('Tab')
  assert.deepEqual([p.x,p.y,p.z,g.camYaw],where)
  assert.equal(at.line,previous)
  const next=at.selection
  assert.ok(next&&next!==previous)
  move(['KeyS'],r=>!!r.lift)
  move([],r=>!r.lift)
  assert.equal(at.line,next)
  assert.equal(p.y,stopAt(next,at.station).y+1.12)
  g.reset(world.spawn)
  assert.equal(t.railState,null)
  assert.ok(!p.metro)
})

test('Timetable is connected across the island, and the live forecast agrees with actual departures',()=>{
  const rail=new Railway()
  for(const s of stations)for(const to of stations){
    if(s===to)continue
    const plan=rail.plan(s,to,8)
    assert.equal(plan.legs[0].from,s)
    assert.equal(plan.legs.at(-1).exit,to)
    assert.ok(plan.seconds>8&&plan.seconds<1200)
    for(const leg of plan.legs)assert.ok(leg.arrival>leg.depart)
  }
  const forecast=rail.departures(stops.corso)
  for(const trip of forecast){
    assert.ok(trip.depart<95)
    assert.equal(trip.train.line,trip.line)
  }
  const pending=new Set(forecast)
  for(let i=0;i<2100&&pending.size;i++){
    rail.step(.05)
    for(const q of pending)if(q.train.dwell>0&&q.train.dwell<=.1&&atStop(q.train)===stops.corso&&q.dir===q.train.dir){
      assert.ok(abs(rail.time-q.depart)<.23)
      pending.delete(q)
    }
  }
  assert.equal(pending.size,0)
})

test('Dry and wet running, safe separation, stops at both termini, platform gap, adhesion and working block signals',()=>{
  const r=new Railway(),calls=new Set(),colors=new Set()
  let peak=0,brake=0
  for(let i=0;i<8050;i++){
    r.step(.1,i<2100?0:1)
    for(const line of lines){
      const fleet=r.byLine.get(line)
      if(i%23===0)for(const stop of line.stops)colors.add(signalAspect(r,line,stop.s,1))
      for(const t of fleet){
        peak=Math.max(t.speed,peak);brake=Math.min(brake,t.accel)
        assert.ok(Number.isFinite(t.s)&&t.speed>=0&&t.speed<line.maxSpeed+1)
        if(i%12===0)for(const b of fleet)if(b!==t&&b.dir===t.dir)assert.ok(abs(t.s-b.s)>50)
        if(t.doors<=.78)continue
        const station=atStop(t),stop=stopAt(line,station)
        assert.equal(t.speed,0)
        assert.ok((t.entrySpeed||0)<.07)
        const key=line.id+station.id
        if(calls.has(key))continue
        calls.add(key)
        for(const v of doorOffsets){
          const q=platformPoint(stop,platformSide(t)*trackOffset,v),car=trainPose(t,v*t.dir)
          assert.ok(hypot(q.x-car.x,q.z-car.z)<.005,key)
          assert.ok(abs(car.y-stop.y)<.001,key+' level boarding')
        }
      }
    }
  }
  assert.equal(calls.size,lines.reduce((n,l)=>n+l.stops.length,0))
  assert.deepEqual(colors,new Set(['red','green','amber']))
  assert.ok(peak>39&&brake<-.7&&brake>=-1.341)
  const test={speed:19,load:47}
  const dry=trainForces(test,3,0,0)
  assert.ok(dry>trainForces(test,3,0,1))
  assert.ok(test.slip>0)
})
