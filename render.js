import {profile} from './vehicleSpecs.js'
import {airportView} from './airportView.js'
import {railwayView} from './railView.js'
import {floatingPose} from './waterBodies.js'
import {swimFloor} from './diveSites.js'
import {interiors} from './interiors.js'
import {passage,floorHeight} from './venues.js'
import {marineLife} from './reef.js'
import {swimGear} from './reef.js'
import {fittings,localPoint,inCabin,cabinPlan} from './marine.js'
import {FrameBudget,scaledPreset} from './frameBudget.js'
import {stream} from './geometryStream.js'
import {reflectable} from './reflection.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {building} from './architecture.js'
import {createActor,createDistantActor,animateActor} from './actors.js'
import {streets,canvasMap} from './streets.js'
import {streetLife} from './props.js'
import {lighting} from './light.js'
import {waveHeight} from './water.js'
import {fitCar,floorAt} from './contact.js'
import {vehicleLight} from './vehicleLight.js'
import {optics} from './optics.js'
import {roadLight} from './roadLight.js'
import {drivingEffects} from './drivingEffects.js'
import {sandTracks} from './sandTracks.js'
import {distantCrowd} from './crowd.js'
import {shopMirror} from './shopMirror.js'
import {landmarks} from './landmarks.js'
import {districts} from './districts.js'
import {dist} from './play.js'
import {clamp,height} from './world.js'
const {sin,cos,abs,PI,max,min}=Math

export const presets=[
  // Pixel budget, view range, detailed building / character distances, sun shadow settings.
  ['Potato',.34,152,29,15,512,25,12,false,.35],
  ['Low',.93,278,59,33,1024,37,4,false,.86],
  ['Medium',1.48,342,76,45,1536,47,2,false,1],
  ['High',2.12,428,100,62,2048,63,1,true,1.12],
  ['Ultra',4.1,560,142,85,3072,79,1,true,1.36]
].map(([name,pixels,range,detail,actors,shadow,span,interval,mirror,density])=>
  ({name,pixels,range,detail,actors,shadow,span,interval,mirror,density,economy:name==='Potato'}))

function architecture(scene,world){
  const blocks=new Map()
  for(const b of world.lots){
    const x=(Math.floor(b.x/66)+.5)*66,z=(Math.floor(b.z/66)+.5)*66,key=x*1000+z
    if(!blocks.has(key))blocks.set(key,{x,z,lots:[],lod:3,layers:[]})
    blocks.get(key).lots.push(b)
  }
  function create(chunk,lod){
    const meshes=chunk.lots.map(b=>{
      const mesh=building(b,lod).children[0]
      mesh.geometry.rotateY(b.yaw).translate(b.x,b.base,b.z)
      return mesh
    })
    const batch=new T.Mesh(mergeGeometries(meshes.map(m=>m.geometry)),meshes[0].material)
    batch.receiveShadow=batch.castShadow=lod!==2
    reflectable(batch,lod<2)
    batch.matrixAutoUpdate=false
    chunk.layers[lod]=batch
    for(const mesh of meshes)mesh.geometry.dispose()
    return batch
  }
  let lastX=Infinity,lastZ=Infinity,settings,unfinished=false
  return (p,q,initial)=>{
    if(!initial&&!unfinished&&settings===q&&(lastX-p.x)**2+(lastZ-p.z)**2<(q.economy?3.3:1.46)**2)return
    lastX=p.x;lastZ=p.z;settings=q;unfinished=false
    const pending=[]
    for(const b of blocks.values()){
      const dx=b.x-p.x,dz=b.z-p.z
      if(b.lod===3&&dx*dx+dz*dz>(q.range+56)**2)continue
      const d=Math.sqrt(dx*dx+dz*dz)
      const threshold=(v,l)=>v+(b.lod===l?9:0)
      const target=d<threshold(q.detail+(q.economy?21:32),0)?0:d<threshold(q.detail*1.6+(q.economy?42:61),1)?1:d<q.range+54?2:3
      if(b.lod===target)continue
      if(target===3){
        scene.remove(b.layers[b.lod])
        b.lod=3
        for(const batch of b.layers)batch?.geometry.dispose()
        b.layers=[]
      }else pending.push({b,d,target})
    }
    const start=performance.now()
    for(const {b,d,target} of pending.sort((a,b)=>a.d-b.d)){
      if(!initial&&!b.layers[target]&&d>(q.economy?57:70)&&performance.now()-start>(q.economy?1.35:2.5)){unfinished=true;break}
      if(b.lod!==3)scene.remove(b.layers[b.lod])
      scene.add(b.layers[target]||create(b,target))
      b.lod=target
    }
  }
}
function guidance(scene,game){
  const gate=new T.Group(),paint=new T.MeshBasicMaterial({color:0x44ffde,transparent:true,opacity:.83})
  for(const side of [-1,1]){
    const post=new T.Mesh(new T.CylinderGeometry(.055,.115,4.5,6),paint)
    post.position.set(side*5.3,1.48,0)
    const chevron=new T.Mesh(new T.BoxGeometry(1.38,.25,.2),paint)
    chevron.position.set(side*.55,4.3,0);chevron.rotation.z=side*.59
    gate.add(post,chevron)
  }
  const ghost=createDistantActor('car',game.sim.starter.seed)
  const glass=new T.MeshBasicMaterial({color:0x6fffde,transparent:true,opacity:.28,depthWrite:false})
  ghost.traverse(o=>{if(o.isMesh){o.material=glass;o.castShadow=false}})
  scene.add(ghost,gate)
  return p=>{
    const {target,ghost:g,run}=game.tour
    gate.visible=!!run
    if(run){
      gate.position.set(target.x,height(target.x,target.z),target.z)
      gate.rotation.y=target.yaw
      paint.color.set(run.index===run.route.gates.length-1?0xffc86b:0x44ffde)
    }
    ghost.visible=!!g&&dist(g,p)>2.8&&dist(g,p)<165
    if(ghost.visible){
      ghost.position.set(g.x,height(g.x,g.z)+.06,g.z)
      const s=sin(g.yaw),c=cos(g.yaw)
      ghost.rotation.set(-Math.atan((height(g.x+s,g.z+c)-height(g.x-s,g.z-c))/2),g.yaw,0,'YXZ')
    }
  }
}
function actors(scene,game){
  const effects=drivingEffects(scene)
  const prints=sandTracks(scene)
  const crowd=distantCrowd(scene)
  const pool=new Map(),dummy=new T.Object3D(),foot=new T.Vector3()
  const map=canvasMap(64,64,ctx=>{
    const g=ctx.createRadialGradient(32,32,5,32,32,32)
    g.addColorStop(0,'#140e139b');g.addColorStop(.65,'#170e1746');g.addColorStop(1,'#0d101800')
    ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
  })
  const shadows=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),600)
  shadows.frustumCulled=false;scene.add(shadows)
  const halo=canvasMap(64,64,ctx=>{
    const g=ctx.createRadialGradient(32,32,0,32,32,32)
    g.addColorStop(0,'white');g.addColorStop(.075,'#ffffffa4')
    g.addColorStop(.18,'#ffffff52');g.addColorStop(.34,'#ffffff20')
    g.addColorStop(.65,'#ffffff07');g.addColorStop(1,'#ffffff00')
    ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
  })
  const lights=new T.InstancedMesh(new T.PlaneGeometry(1,1),
    new T.MeshBasicMaterial({map:halo,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),640)
  const beam=new T.SpotLight(0xfff0d9,0,41,.49,.85,1.79)
  const tracks=new T.InstancedMesh(new T.PlaneGeometry(.21,1).rotateX(-PI/2),
    new T.MeshBasicMaterial({color:0x161823,transparent:true,opacity:.48,depthWrite:false}),256)
  let last,slot=0,session
  tracks.count=0
  lights.frustumCulled=tracks.frustumCulled=false
  reflectable(lights)
  reflectable(beam)
  scene.add(lights,beam,beam.target,tracks)
  const tint=new T.Color()
  const frustum=new T.Frustum(),view=new T.Matrix4(),sphere=new T.Sphere()
  return (camera,q,dt)=>{
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const {sim,p}=game,t=sim.time
    game.pilotModel=null
    effects.begin(game)
    prints.begin(game)
    crowd.begin()
    if(session!==sim.starter){
      last=null;tracks.count=slot=0;session=sim.starter
    }
    const dusk=1-T.MathUtils.smoothstep(game.daylight,.14,.57)
    lights.count=0
    beam.intensity=p.mode==='car'?188*dusk:0
    if(beam.intensity){
      const x=sin(p.yaw),z=cos(p.yaw)
      beam.position.set(p.x+2.22*x,p.y+(p.vehicle.kind==='tractor'?1.89:.93),p.z+2.22*z)
      beam.target.position.set(p.x+14*x,height(p.x+14*x,p.z+14*z),p.z+14*z)
    }
    if(p.mode==='car'&&p.skid>.42&&!p.offroad){
      const d=last?dist(last,p):Infinity
      if(d>.36){
        if(d<3){
          for(const s of [-1,1]){
            const x=(p.x+last.x)*.5+cos(p.yaw)*s*.84-sin(p.yaw)*1.32
            const z=(p.z+last.z)*.5-sin(p.yaw)*s*.84-cos(p.yaw)*1.32
            dummy.position.set(x,height(x,z)+.055,z)
            dummy.rotation.set(-Math.atan((p.y-last.y)/d),Math.atan2(p.x-last.x,p.z-last.z),0,'YXZ')
            dummy.scale.set(1,1,d+.08);dummy.updateMatrix()
            tracks.setMatrixAt(slot,dummy.matrix);slot=(slot+1)%256
            tracks.count=min(tracks.count+1,256)
          }
          tracks.instanceMatrix.needsUpdate=true
        }
        last={x:p.x,y:p.y,z:p.z}
      }
    }else last=null
    let count=0
    function contact(x,y,z,width,length){
      if(count>=shadows.instanceMatrix.count)return
      dummy.position.set(x,y,z)
      dummy.scale.set(width,1,length)
      dummy.updateMatrix()
      shadows.setMatrixAt(count++,dummy.matrix)
    }
    const live=new Set([p,...sim.people,...sim.cars,...game.boats])
    for(let [a,entry] of pool){
      if(!live.has(a)){
        for(const model of entry){
          if(model){
            scene.remove(model)
            model.traverse(o=>{o.geometry?.dispose();o.skeleton?.dispose()})
          }
        }
        pool.delete(a)
      }else for(const model of entry)if(model)model.visible=false
    }
    for(let a of live){
      if(a===p?(p.vehicle||game.hideAvatar):game.transport.enclosed)continue
      const d=Math.hypot(a.x-camera.position.x,a.z-camera.position.z)
      const boat=a.kind==='boat',tractor=a.kind==='tractor',car=tractor||a.kind==='car'||a.kind==='police'
      if(d>(boat?q.range:car?min(q.range,224):min(q.range*.7,149)))continue
      const jump=a===p?game.jump:0
      let y=boat?0:a.stair?a.stairY:a===p&&(p.deck||p.swim||p.inside||p.metro||p.air)?p.y:floorAt(game.world,a.x,a.z).y+jump
      sphere.center.set(a.x,y+1,a.z);sphere.radius=boat?4:car?3.65:1.55
      if(d>(q.economy?9:19)&&a!==p&&a!==p.vehicle&&!frustum.intersectsSphere(sphere))continue
      const entry=pool.get(a)||[]
      if(!pool.has(a))pool.set(a,entry)
      const lod=d<q.actors*(car||boat?1.45:1)+(entry.near?6:0)||a===p.vehicle||a===p||a.siren&&(!q.economy||d<48)||a.bench&&(!q.economy||d<35)?0:1
      if(lod&&!car&&!boat&&crowd.add(a,entry,y,dt)){
        if(d<86){
          dummy.rotation.set(0,a.yaw,0)
          contact(a.x,y+.03,a.z,1.03,.87)
        }
        entry.near=false
        continue
      }
      let model=entry[lod]
      if(!model){
        model=entry[lod]=(lod?createDistantActor:createActor)(a.kind,a.seed)
        if(!lod&&(car||boat||a===p))for(const child of model.children)reflectable(child,!boat,boat)
        model.userData.waterSolid=false
        scene.add(model)
      }
      if(!lod&&!entry.near&&entry.palette){
        model.phase=entry.phase
        model.gait=entry.gait
      }
      entry.near=lod===0
      model.visible=true
      let pitch=0,roll=0
      const s=sin(a.yaw),c=cos(a.yaw)
      if(a.air&&car){y=a.air.y;pitch=a.air.pitch;roll=a.air.roll}
      else if(a.hydro){y=a.hydro.y;pitch=a.hydro.pitch;roll=a.hydro.roll}
      else if(car&&!lod){
        const alignment=fitCar(model,a,game.world)
        pitch=alignment.pitch;roll=alignment.roll;y=alignment.y
      }else if(car){
        pitch=-Math.atan((height(a.x+s*1.35,a.z+c*1.35)-height(a.x-s*1.35,a.z-c*1.35))/2.7)
        roll=Math.atan((height(a.x+c,a.z-s)-height(a.x-c,a.z+s))/2)
      }
      if(boat&&(!a.hydro||!a.occupied)){
        const pose=floatingPose(a,t,game.wetness,sim.water)
        y=pose.y;pitch=pose.pitch;roll=pose.roll
      }
      model.position.set(a.x,y,a.z)
      if(a.bench)model.seatHeight=a.bench.y-y
      if((car||boat)&&!a.air)effects.trace(game,a,y,d,q)
      model.rotation.set(pitch+(a.dive||0),a.yaw,roll+(a.lean||0),'YXZ')
      if(car&&(a.occupied||a.siren)&&(dusk||a.braking||a.siren||tractor)&&lights.count<634){
        const spec=profile(a),length=spec.length,belt=spec.shape?.belt||1
        const facing=((camera.position.x-a.x)*s+(camera.position.z-a.z)*c)/max(d,.01)
        const head=dusk*T.MathUtils.smoothstep(facing,.11,.98)
        const tail=T.MathUtils.smoothstep(-facing,-.06,.79)
        const flare=(x,y,z,size,color,strength)=>{
          dummy.position.set(x,y,z).applyQuaternion(model.quaternion).add(model.position)
          dummy.quaternion.copy(camera.quaternion);dummy.scale.setScalar(size);dummy.updateMatrix()
          lights.setMatrixAt(lights.count,dummy.matrix)
          lights.setColorAt(lights.count++,tint.set(color).multiplyScalar(strength))
        }
        if(tractor&&sin(t*10)>0)flare(.694,3.554,-1.45,1.96,0xff9708,1.82)
        for(const side of [-1,1]){
          if(tractor){
            if(head)flare(side*.324,1.895,2.23,1.76,0xfff4dc,head*1.8)
            if(tail&&(dusk||a.braking))flare(side*1.203,1.91,-2.239,1.03,0xff2312,tail*(a.braking?.94:dusk*.52))
            continue
          }
          if(head&&a.occupied)flare(side*.59*spec.bodyWidth,belt-.265,length+.074,1.69,0xfff5e2,head*1.44)
          if(tail&&a.occupied&&(dusk||a.braking))flare(side*.59*spec.bodyWidth,belt-.184,-length-.06,a.braking?1.05:.73,
            0xff2111,tail*(a.braking?.93:dusk*.47))
          if(a.siren&&sin(t*19)*side>0)flare(side*.36,1.67,-.18,2.45,side>0?0x126cff:0xff271d,1.45)
        }
      }
      if(!lod)animateActor(model,dt,t,a.speed,a.steer,a.siren,a.braking,a===p.vehicle?'player':a.occupied,a===p?game.jump:0,a)
      if(a===p&&!lod)swimGear(model,p.swim)
      if((a===p||boat||a.hydro)&&!model.submersible){
        model.traverse(o=>{o.layers.enable(6);o.layers.enable(7)})
        model.submersible=true
      }
      if(a===p.vehicle){
        game.pilotModel=model
        if(model.pilot)model.pilot.rig.head.scale.setScalar(game.firstPerson?.001:1)
      }
      if(!boat&&!a.air&&d<86&&!(a===p&&p.swim)){
        dummy.rotation.set(pitch,a.yaw,roll,'YXZ')
        if(car){
          contact(a.x,y+.043,a.z,profile(a).width*3.31,profile(a).length*2.72)
          if(!lod&&d<27&&!a.hydro)for(const tire of model.contact)if(!tire.free){
            contact(tire.x,tire.y+.044,tire.z,tractor?1.36:.64,tractor?1.56:.98)
          }
        }else{
          contact(a.x,y+.03-jump,a.z,1.03,.87)
          if(!lod&&d<17&&jump<.12)for(const side of [-1,1]){
            model.rig['foot'+side].getWorldPosition(foot)
            prints.touch(game,a,model,foot,side)
            if(foot.y-y<.24)contact(foot.x+.055*s,y+.018-jump,foot.z+.055*c,.28,.49)
          }
        }
      }
    }
    shadows.count=count;shadows.instanceMatrix.needsUpdate=true
    effects.draw(game.daylight)
    prints.draw(game)
    crowd.finish()
    lights.visible=lights.count>0
    if(lights.visible)lights.instanceMatrix.needsUpdate=lights.instanceColor.needsUpdate=true
  }
}
export class View{
  constructor(game,canvas,context){
    const scene=this.scene=new T.Scene()
    this.game=game
    game.world.waterScene=scene
    game.world.cityScene=true
    this.camera=new T.PerspectiveCamera(61,1,.075,2100)
    this.camera.layers.enable(1)
    this.camera.layers.enable(2)
    this.camera.layers.enable(3)
    this.renderer=new T.WebGLRenderer({canvas,context,powerPreference:'high-performance',antialias:true})
    this.renderer.info.autoReset=false
    this.light=lighting(scene,this.renderer,game.world)
    this.coating=vehicleLight()
    this.glazing=shopMirror(game.world)
    this.roadLight=roadLight()
    this.output=optics(this.renderer)
    // Spatial occlusion only. The city, portals, actors and trains share a
    // scene, the player camera, the same lights and the same output pass.
    const exterior=this.exterior=new T.Group()
    exterior.name='City surface'
    scene.add(exterior)
    this.updateProps=streetLife(exterior,game.world,game.sim)
    this.updateStreets=streets(exterior,game.world)
    this.buildings=architecture(exterior,game.world)
    this.actors=actors(scene,game)
    this.railView=railwayView(scene,game)
    this.airports=airportView(exterior,game)
    this.interiors=interiors(exterior,game)
    this.landmarks=landmarks(exterior,game.world)
    this.districts=districts(exterior,game.world,this.updateStreets)
    this.guidance=guidance(exterior,game)
    this.marineLife=marineLife(scene,game)
    this.frame=0
    this.zoom=1
    this.scale=1
    this.budget=new FrameBudget()
    this.setQuality(game.preset??0)
    this.prime({x:25,z:344},0)
  }
  prime(target,priority=1000){
    if(!stream.worker)return
    this.updateStreets.prime(target,this.q.range,priority)
    this.districts.prime(target,this.q,priority)
  }
  setQuality(i){
    this.q=presets[i]
    this.resetScale()
  }
  resetScale(){
    this.budget.reset()
    this.renderQ=this.q
    this.scale=1
    this.resize()
  }
  adapt(dt){
    const change=this.budget.observe(dt,this.q.economy)
    if(!change)return
    if((this.renderQ.tier||0)!==change.tier)this.renderQ=scaledPreset(this.q,change.tier)
    if(change.scale!==this.scale){
      this.scale=change.scale
      this.resize()
    }
  }
  // Compile the city surface with the actual lights and fog while the map
  // is open. Reuse a crane mesh so vertex and shadow definitions match.
  prepareMap(){
    if(this.prepared)return
    const proxy=this.scene.getObjectByName('Crane cab')
    if(!proxy)return
    this.prepared=true
    this.renderer.compileAsync(proxy,this.camera,this.scene).catch(e=>{
      this.prepared=false
      console.warn('City material will compile at first sight',e)
    })
  }
  resize(){
    const {camera,renderer}=this
    camera.aspect=innerWidth/innerHeight
    const ratio=min(devicePixelRatio,Math.sqrt(this.q.pixels*1e6/(innerWidth*innerHeight)))*this.scale
    renderer.setSize(Math.round(innerWidth*ratio),Math.round(innerHeight*ratio),false)
    camera.updateProjectionMatrix()
  }
  draw(dt,intro=false){
    const {camera,scene,renderer,renderQ:q,game}=this,{p,world:w}=game
    const t=game.sim.time
    game.hideAvatar=!!game.transport.plane
    const enclosed=!intro&&game.transport.enclosed
    this.exterior.visible=!enclosed
    this.railView(p,dt,q)
    if(!enclosed)this.airports.update(p,q,dt)
    if(intro){
      camera.position.set(25+sin(t*.04)*4,7.8+cos(t*.06)*.9,344)
      camera.lookAt(22,4,225)
    }else if(game.transport.plane){
      this.airports.camera(camera)
    }else if(p.mode==='ship'){
      const ship=p.deck,yaw=game.camYaw+(game.keys.has('KeyC')?PI:0)
      const x=sin(yaw),z=cos(yaw)
      game.hideAvatar=true
      if(game.shipView){
        camera.position.set(p.x,p.y+1.624,p.z)
        const heel=(ship.pitch||0)*cos(yaw-ship.yaw)-(ship.roll||0)*sin(yaw-ship.yaw)
        camera.lookAt(p.x+x,p.y+1.624-Math.tan(clamp(game.pitch+heel,-.91,.82)),p.z+z)
        camera.rotateZ(-.84*((ship.roll||0)*cos(yaw-ship.yaw)+(ship.pitch||0)*sin(yaw-ship.yaw)))
      }else{
        const angle=clamp(game.pitch,.206,1.24)
        const arm=(ship.depth*.825+33)*this.zoom
        const target=ship.cutter?3.7:13.3
        const d=arm*cos(angle)
        camera.position.set(ship.x-x*d,target+arm*sin(angle),ship.z-z*d)
        camera.lookAt(ship.x,target,ship.z)
      }
    }else if(p.ride||p.scope){
      game.hideAvatar=true
      const yaw=game.camYaw+(game.keys.has('KeyC')?PI:0)
      if(p.ride)camera.position.set(p.x,p.y+1.186,p.z)
      else{
        const a=p.inside
        camera.position.set(a.x+(a.front+1.37)*a.s,a.y+(a.id===1?8.94:2.3),a.z+(a.front+1.37)*a.c)
      }
      camera.lookAt(camera.position.x+sin(yaw),camera.position.y-Math.tan(game.pitch),camera.position.z+cos(yaw))
    }else if(p.swim){
      const a=p.swim,first=game.firstPerson
      const yaw=game.camYaw+(game.keys.has('KeyC')?PI:0),x=sin(yaw),z=cos(yaw)
      const pitch=clamp(game.pitch,-1.08,.92)
      const distance=first?0:(a.submerged?3.28:4.15)*this.zoom
      game.hideAvatar=first
      let cx=p.x-x*distance*cos(pitch),cz=p.z-z*distance*cos(pitch)
      let y=a.head+.36+distance*sin(pitch)
      if(a.submerged){
        const diving=clamp(-a.vertical/2.17,0,1)
        const offset=first?0:.472
        cx+=z*offset;cz-=x*offset
        y+=first?-.266:.554*diving
        const dx=cx-p.x,dz=cz-p.z
        if(!first)for(let j=1;j<=10;j++){
          const f=.1*j,h=swimFloor(p.x+dx*f,p.z+dz*f,true)+.31
          const required=a.head+(h-a.head)/f
          if(required<Math.min(a.head+3.06,a.surface-.26))y=Math.max(y,required)
          else if(h>Math.min(a.head+(y-a.head)*f+.26,a.surface-.26)){
            cx=p.x+(j-1)*.1*dx;cz=p.z+(j-1)*.1*dz
            game.hideAvatar=Math.hypot(cx-p.x,cz-p.z)<2.29
            if(game.hideAvatar){cx=p.x;cz=p.z;y=a.head+.061}
            break
          }
        }
        y=clamp(y,swimFloor(cx,cz)+.32,a.surface-.209)
      }else y=max(y,a.surface+(first?.35:1.18)+(first?0:.54*this.zoom))
      camera.position.set(cx,y,cz)
      const vertical=first?y-Math.tan(pitch)*1.6:a.head-.234-1.89*Math.tan(pitch)+(a.submerged?Math.min(.1,a.vertical*.38):0)
      camera.lookAt(p.x+x*1.6,vertical,p.z+z*1.6)
    }else if(game.firstPerson){
      const yaw=game.camYaw+(game.keys.has('KeyC')?PI:0)
      game.hideAvatar=true
      const pace=abs(p.speed)
      if(!p.vehicle)this.stride=((this.stride||0)+dt*pace*(pace<3?4.3:2.61))%(2*PI)
      const bob=p.vehicle?0:.026*sin((this.stride||0)*2)*min(1,pace*.5)
      const y=p.y+(p.vehicle?.kind==='tractor'?2.7:p.mode==='car'?1.245:1.625)+bob
      camera.position.set(p.x,y,p.z)
      camera.lookAt(p.x+sin(yaw),y-Math.tan(game.pitch),p.z+cos(yaw))
    }else{
      const car=p.mode==='car',boat=p.mode==='boat',tractor=p.vehicle?.kind==='tractor'
      const yaw=game.camYaw+(game.keys.has('KeyC')?PI:0)
      const sx=sin(yaw),cz=cos(yaw)
      const grade=car&&!p.vehicle.air&&p.y>1.9?(height(p.x+sx*5,p.z+cz*5)-height(p.x-sx*5,p.z-cz*5))/10:0
      this.slope=T.MathUtils.damp(this.slope||0,grade,7,dt)
      const pitch=game.pitch-this.slope*.85
      let range=(boat?10.8:tractor?9.84:car?7.45:p.cabin?2.72:4.13)*this.zoom+abs(p.speed)*.044
      const side=p.vehicle||p.deck?0:.43
      const x=p.x-cz*side,z=p.z+sx*side,y=p.y+(tractor?2.45:p.vehicle?1.33:1.42)-game.jump*.56
      const entry=p.mode==='foot'&&!p.metro&&!p.deck&&(p.inside||game.life.nearestDoor(p))
      let doorway=false
      for(let r=.26;r<=range;r+=.22){
        const a=x-sx*r*cos(pitch),b=z-cz*r*cos(pitch)
        if(p.metro){
          if(!game.transport.clear(a,b,true)){range=max(.18,r-.247);break}
        }else if(entry){
          const clear=passage(entry,a,b,p,.196)
          if(clear===false||clear===undefined&&w.solid(a,b,.25)){range=max(.22,r-.26);break}
          if(clear&&localPoint(entry,{x:a,z:b}).v>entry.edge-.41)doorway=true
        }else if(p.deck){
          const {u,v}=localPoint(p.deck,{x:a,z:b})
          if(p.cabin?!inCabin(p.deck,u,v,.2):fittings(p.deck,u,v,p.upper,.173)){range=max(.48,r-.23);break}
        }else if((!boat||w.shore(a,b)>0)&&w.solid(a,b,.3)){range=r-.23;break}
      }
      camera.position.set(x-sx*range*cos(pitch),y+sin(pitch)*range+game.shake*sin(124*t),z-cz*range*cos(pitch))
      if(p.cabin)camera.position.y=min(camera.position.y,p.y-game.jump+cabinPlan(p.deck).head-.683)
      if(p.inside||doorway){
        const h=p.inside?floorHeight(p):entry.floor
        camera.position.y=min(camera.position.y,h+(doorway||p.elevator||p.lobby?2.78:entry.head-.51))
      }
      if((p.deck||entry||p.metro)&&range<(p.metro?.84:1.34)){
        game.hideAvatar=true
        camera.position.set(p.x,p.y+1.589,p.z)
      }
      const ground=p.deck||p.inside?p.y-game.jump:(boat||p.air||p.vehicle?.air||p.vehicle?.hydro)&&w.shore(camera.position.x,camera.position.z)<0?0:w.height(camera.position.x,camera.position.z)
      if(p.metro){
        const r=game.transport.railState
        const y=game.transport.floor(camera.position.x,camera.position.z)
        const headroom=r.train?1.836:r.lift?2.19:r.stage==='hall'?2.143:4.674
        camera.position.y=clamp(camera.position.y,y+.32,y+headroom)
      }else camera.position.y=max(camera.position.y,ground+.55,.7)
      if(!p.vehicle&&!p.deck&&!p.inside&&!p.metro)for(const vehicle of game.sim.cars){
        const dx=x-vehicle.x,dz=z-vehicle.z
        const back=dx*sx+dz*cz
        if(back<=0||back>range+2)continue
        const cross=abs(dx*cz-dz*sx)
        if(cross<1.9)camera.position.y=max(camera.position.y,y+clamp((1.9-cross)*1.2,0,1.65))
      }
      const up=max(0,-pitch-.122)
      if((entry&&range<1.34)||(p.metro&&range<.84))camera.lookAt(p.x+sx,camera.position.y-Math.tan(pitch),p.z+cz)
      else camera.lookAt(x+sx*1.7,y-.13+(range*cos(pitch)+1.7)*Math.tan(up),z+cz*1.7)
    }
    const fov=T.MathUtils.damp(camera.fov,p.scope?clamp(37*this.zoom,14,68):(game.firstPerson&&!intro&&p.mode!=='ship'?71:61)+(intro?0:min(10,abs(p.speed)*.29)),4,dt)
    if(abs(camera.fov-fov)>.001){camera.fov=fov;camera.updateProjectionMatrix()}
    camera.updateMatrixWorld()
    const focus=intro?camera.position:p
    if(enclosed){
      this.actors(camera,q,dt)
      renderer.info.reset()
      this.light(focus,q,t,this.frame,game,camera)
      this.output(scene,camera,q,game.daylight)
      this.frame++
      return
    }
    this.interiors(focus,t,game)
    if(p.swim?.submerged&&!intro){
      this.actors(camera,q,dt)
      renderer.info.reset()
      this.light(focus,q,t,this.frame,game,camera)
      this.marineLife(focus,t,renderer,camera,q)
      this.frame++
      return
    }
    this.marineLife(focus,t,renderer,camera,q)
    this.buildings(focus,q,this.frame<2||intro!==this.intro)
    this.intro=intro
    this.updateStreets(focus,q.range,game.wetness,game.daylight)
    this.updateProps(focus,camera,q.range,game.daylight,q.economy,this.frame)
    this.actors(camera,q,dt)
    if(game.firstPerson&&p.vehicle&&game.pilotModel&&!intro){
      const model=game.pilotModel
      const hub=(model.rig.steering||model.rig.helm).rest
      const tractor=p.vehicle.kind==='tractor',boat=p.mode==='boat'
      const rise=tractor?.346:boat?.381:hub.y<.9?.215:.267
      camera.position.set(hub.x,hub.y+rise,hub.z-(boat?.442:.476))
      camera.position.applyQuaternion(model.quaternion).add(model.position)
      const yaw=game.camYaw+(game.keys.has('KeyC')?PI:0)
      const angle=yaw-p.yaw
      const vertical=game.pitch+model.rotation.x*cos(angle)-model.rotation.z*sin(angle)
      camera.lookAt(camera.position.x+sin(yaw),camera.position.y-Math.tan(vertical),camera.position.z+cos(yaw))
      camera.rotateZ(-.59*model.rotation.z*cos(angle))
      camera.updateMatrixWorld()
    }
    this.landmarks(focus,q,t,game)
    this.districts(focus,q,t,game)
    this.guidance(focus)
    renderer.info.reset()
    this.roadLight(renderer,game,focus,q)
    this.light(focus,q,t,this.frame,game,camera)
    this.updateStreets.reflect(renderer,camera,scene,focus,q,this.frame,game)
    this.coating(renderer,scene,game,focus,q,this.frame,intro)
    this.glazing(renderer,camera,scene,q,this.frame,intro)
    this.output(scene,camera,q,game.daylight)
    this.frame++
  }
}
