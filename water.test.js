import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {SurfaceGrid} from './surfaceGrid.js'
import {SolidPose,panelsFor} from './wetGeometry.js'
import {beginContacts,couple} from './fluidContact.js'
import {DisplacedWater} from './displacedWater.js'
import {WaterImpacts} from './waterImpacts.js'
import {kernels,angularFrequency,impulseForEnergy,sampleImpulse} from './capillary.js'
import {vesselSkin} from './marine.js'
import {Game} from './play.js'
import {makeWorld} from './world.js'
import {rho,gravity} from './ocean.js'

const {abs,max,min,sqrt,cos,PI}=Math
const quiet={x:0,z:0}
const total=a=>a.reduce((v,x)=>v+x,0)
const peak=a=>a.reduce((v,x)=>max(v,abs(x)),0)
const near=(x,y,tolerance=1e-5)=>assert.ok(abs(x-y)<tolerance,`${x} outside ${y} +/- ${tolerance}`)
function poseAt(mesh,t=0,body=new SolidPose()){
  mesh.updateMatrixWorld(true)
  return body.read(mesh,mesh.matrixWorld,t)
}
function tank(n=48,dx=.25,H=2){
  const g=new SurfaceGrid(n,dx,H,()=>-H,{absorb:false,friction:.15})
  g.center(0,0)
  return g
}
function stepTank(grid,pose,t,dt=1/30){
  grid.begin(0,0)
  beginContacts(grid,{incident:()=>0},t)
  couple(grid,pose,dt,quiet)
  grid.solve(dt)
}
test('cell fluxes conserve volume through sub-cell insert, transport, removal',()=>{
  const g=tank()
  for(let k=0;k<80;k++){
    g.begin(0,0)
    if(k<45)g.put(-1.18+k*.055,.032,.39,.083)
    g.solve(1/30)
    near(total(g.height)*g.area,k<45?.083:0,2e-6)
  }
  assert.ok(peak(g.height)>.001)
})
test('no energy crosses a one-cell dry wall, including wide dispersion stencils',()=>{
  const g=new SurfaceGrid(48,.25,2,(x,z)=>abs(x)<.12?1:-2,{absorb:false})
  for(let tick=0;tick<85;tick++){
    g.begin(0,0)
    g.put(-1,0,.51,.081)
    g.solve(1/30)
  }
  let far=0
  for(let j=1;j<47;j++)for(let i=25;i<47;i++)far=max(far,abs(g.height[i+48*j]),abs(g.qx[i+48*j]),abs(g.qz[i+48*j]))
  near(far,0,1e-10)
  near(total(g.height)*g.area,.081)
})
test('crest periods follow finite-depth dispersion at multiple wavelengths',()=>{
  for(const [depth,mode,dx] of [[1.08,4,.318],[1.08,10,.318],[3.26,6,.603],[3.26,12,.603],[.49,6,.318]]){
    const N=48,n=N+2,dt=1/60,g=new SurfaceGrid(n,dx,depth,()=>-depth,{absorb:false,friction:0})
    const wave=PI*mode/(N*dx),expected=2*PI/sqrt(gravity*wave*Math.tanh(wave*depth))
    g.center(0,0)
    const phi=i=>cos(wave*dx*(i-.5))
    for(let j=1;j<=N;j++)for(let i=1;i<=N;i++)g.height[j*n+i]=.01*phi(i)
    const average=()=>{
      let a=0
      for(let i=1;i<=N;i++)a+=g.height[10*n+i]*phi(i)
      return a
    }
    let old=average(),times=[]
    for(let i=1;i<expected*1.7/dt;i++){
      g.solve(dt)
      const v=average()
      if(old>=0&&v<0)times.push((i-1+old/(old-v))*dt)
      old=v
    }
    near((times[1]-times[0])/expected,1,.065)
  }
})
test('a moving window leaves an undisturbed crest at its world coordinate',()=>{
  const g=tank()
  g.height[24*48+24]=.17
  g.center(.9,.9)
  near(g.sample(0,0),.17)
  g.center(-1,-.8)
  near(g.sample(0,0),.17)
  g.center(150,160)
  assert.equal(peak(g.height),0)
})
test('volume quadrature handles closed meshes, scale, rotation, gaps and open seams',()=>{
  const box=new T.Mesh(new T.BoxGeometry(2,1,1))
  const b=poseAt(box)
  near(b.volume(),1)
  near(b.volume(1),2)
  near(b.volume(-1),0)
  box.rotation.x=2.35;box.scale.set(1.5,.6,2)
  near(poseAt(box).volume(),1.8,.004)
  const sphere=new T.Mesh(new T.SphereGeometry(.85,36,24))
  near(poseAt(sphere).volume(),2*PI*.85**3/3,.035)
  const ring=new T.Mesh(new T.TorusGeometry(1,.3,24,60))
  ring.rotation.x=PI/2
  near(poseAt(ring).volume(2),2*PI*PI*.09,.098)
  const skin=new T.BufferGeometry()
  skin.setAttribute('position',new T.Float32BufferAttribute(vesselSkin({width:15.42,depth:56,ferry:true}),3))
  const hull=poseAt(new T.Mesh(skin))
  assert.ok(hull.volume()>1150&&hull.volume()<2000)
  assert.equal(panelsFor(skin),hull.model)
  const open=new T.BoxGeometry(2,1,1).toNonIndexed()
  // Remove one vertical side without touching the wet bottom.
  open.setAttribute('position',new T.Float32BufferAttribute(open.attributes.position.array.slice(18),3))
  near(poseAt(new T.Mesh(open)).volume(),1)
})
test('buoyancy is proportional to submerged volume and a resting solid is quiet',()=>{
  const g=tank(),box=new T.Mesh(new T.BoxGeometry(1,.8,.75))
  const pose=poseAt(box)
  stepTank(g,pose,0)
  near(pose.force.y,rho*gravity*.3,.01)
  near(peak(g.height),0)
  for(let j=1;j<15;j++){
    poseAt(box,j/30,pose)
    stepTank(g,pose,j/30)
  }
  near(peak(g.height),0,1e-7)
  near(peak(g.foam),0)
  box.position.y=.2
  poseAt(box,.5,pose);stepTank(g,pose,.5)
  near(pose.volumeWet,.15,1e-4)
  assert.ok(total(g.height)<0)
})
function tow(width,length,speed,yaw=0){
  const box=new T.Mesh(new T.BoxGeometry(width,.56,length))
  box.rotation.y=yaw
  const pose=new SolidPose(),g=tank(64,.195,1.75)
  let resistance=0
  for(let j=0;j<=30;j++){
    box.position.z=(j/30-.5)*speed
    poseAt(box,j/30,pose)
    stepTank(g,pose,j/30)
    resistance-=pose.force.z/30
  }
  const energy=g.height.reduce((E,z,k)=>E+g.area*.5*(gravity*z*z+
    (g.qx[k]**2+g.qz[k]**2)/1.75),0)
  return {g,resistance,amplitude:peak(g.height),energy}
}
test('the very same unnamed geometry towed broadside has a stronger wake than end-on',()=>{
  const slim=tow(.39,1.77,2.3)
  const wide=tow(.39,1.77,2.3,PI*.5)
  const slow=tow(.39,1.77,.84,PI*.5)
  assert.ok(wide.resistance>2.4*slim.resistance)
  assert.ok(wide.amplitude>slim.amplitude*1.28)
  // Wave interference can concentrate a crest at a lower speed. Compare
  // total potential and kinetic energy over the tank as well as peak height.
  assert.ok(wide.amplitude>slow.amplitude)
  assert.ok(wide.energy>slow.energy*2)
  near(total(wide.g.height)*wide.g.area,0,.0001)
  assert.ok(peak(wide.g.height)<1.5)
})
test('previously unknown scene geometry disturbs the water without a wake handler',()=>{
  const scene=new T.Scene()
  const world={waterScene:scene,shore:()=>-20}
  const g={p:{x:0,y:3,z:0},sim:{time:0},world,wetness:0}
  const field=g.sim.water=new DisplacedWater(world)
  field.bed=()=>-5
  field.incident=()=>0
  const mesh=new T.Mesh(new T.IcosahedronGeometry(.57,1))
  scene.add(mesh)
  for(let i=0;i<24;i++){
    mesh.position.set(i*.065,.93-i*.057,.07)
    g.sim.time+=1/30
    field.step(g,1/30)
  }
  assert.ok(field.reaction(mesh).volumeWet>.35)
  assert.ok(peak(field.detail.height)>.03)
  assert.ok(field.impacts.waves.length>0)
  scene.remove(mesh)
  g.sim.time+=1/30
  field.step(g,1/30)
  near(total(field.detail.solid),0)
  assert.ok(peak(field.detail.height)>.006)
})
test('gravity–capillary response scales with impact energy and travels away from a drop',()=>{
  const first=kernels[0]
  near(angularFrequency(200),sqrt(9.81*200+.073/1025*200**3))
  near(impulseForEnergy(.04,first.a)/impulseForEnergy(.01,first.a),2)
  function radius(t){
    let strongest=0,x=0
    for(let r=0;r<.43;r+=.001){
      const v=abs(sampleImpulse(0,r,t))
      if(v>strongest){strongest=v;x=r}
    }
    return [x,strongest]
  }
  const [a,h]=radius(.1),[b,k]=radius(.6)
  assert.ok(b>a*3&&h>k)
  near(sampleImpulse(0,.1,first.life),0)
  const impulse=new WaterImpacts()
  impulse.impact(0,0,0,.0025,7.5)
  impulse.time=.1
  const response=abs(impulse.height(a,0))
  assert.ok(response>.0002&&response<.0008)
})
