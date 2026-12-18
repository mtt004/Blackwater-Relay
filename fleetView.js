import * as T from 'three'
import {Masonry} from './districtMesh.js'
import {assembleBlock} from './blockGeometry.js'
import {stream} from './geometryStream.js'
import {reflectable} from './reflection.js'
import {gangway,dockRig} from './freight.js'
import {rampEnd,rampHeight,cabinPlan} from './marine.js'
import {helmWheel} from './wheelhouse.js'

const {hypot,atan,sin,min,max,abs,PI}=Math
function shipPart(q){
  // Worker geometry stays in vessel coordinates. Never clone the pilot,
  // moving passengers or navigation state across the worker boundary.
  const {depth,width,design,gangway,seed,sign}=q
  return [{name:'hull',q:{depth,width,design,gangway,seed,sign}}]
}
const id=(q,lod)=>'vessel/'+q.id+'/'+lod
export function cargoView(scene,mat){
  const entries=new Map()
  const m=new Masonry()
  helmWheel(m)
  const wheel=new T.Mesh(m.finish(),mat)
  wheel.castShadow=true;wheel.receiveShadow=true;wheel.visible=false
  const axis=new T.Vector3(0,-.139,.235).normalize(),steering=new T.Group()
  steering.add(wheel);scene.add(steering)
  const consoleView=instruments(steering)
  const levers=[-1,1].map(k=>{
    m.beam([0,0,0],[0,.317,0],.031,0x889ca6,-2,7)
    m.beam([-.123,.317,0],[.123,.317,0],.065,k<0?0xd53220:0xab8041,-2,11,true)
    const lever=new T.Mesh(m.finish(),mat)
    steering.add(lever)
    return lever
  })
  const mount=(parent,g,shadow=true)=>{
    const obj=new T.Mesh(g,mat)
    obj.castShadow=obj.receiveShadow=shadow
    parent.add(reflectable(obj,false,true))
    return obj
  }
  function swap(entry,q,level){
    const key=id(q,level)
    const parts=stream.take(key)
    if(!parts&&stream.worker&&entry.body&&level!==0){
      stream.request(key,{block:shipPart(q),lod:level},48)
      return
    }
    const geo=parts?parts[0][1]:assembleBlock(shipPart(q),level)
    if(entry.body){
      entry.root.remove(entry.body)
      entry.body.geometry.dispose()
    }
    entry.body=mount(entry.root,geo,level<2)
    entry.body.name=q.name
    entry.level=level
  }
  function rig(entry,q){
    if(!entry.rig){
      dockRig(m,q)
      entry.rig=mount(entry.root,m.finish())
      gangway(m,q,0)
      const y=rampHeight(rampEnd)
      const g=m.finish().translate(-rampEnd,-y,-q.gangway)
      entry.ramp=mount(entry.root,g)
      entry.ramp.position.set(rampEnd,y,q.gangway)
    }
    entry.rig.visible=q.docked
    entry.ramp.visible=q.ramp>0
    entry.ramp.rotation.z=-(1-q.ramp)*1.244
  }
  function drop(q,entry){
    for(const obj of entry.root.children)obj.geometry.dispose()
    scene.remove(entry.root)
    entries.delete(q)
  }
  function update(focus,quality,t,sim){
    const h=sim.harbour
    for(const [q,entry] of entries)if(h.ships[q.id]!==q||
        (q.x-focus.x)**2+(q.z-focus.z)**2>1680**2)drop(q,entry)
    steering.visible=false
    const captain=sim.player?.deck
    if(sim.player?.cabin&&captain){
      const {y,z,length}=cabinPlan(captain)
      steering.position.set(captain.x,(captain.heave||0)+y,captain.z)
      steering.rotation.set(captain.pitch||0,captain.yaw,captain.roll||0,'YXZ')
      steering.visible=wheel.visible=true
      const v=z+length*.5-1.334
      consoleView(captain,sim,t,v)
      for(let j=0;j<2;j++){
        const lever=levers[j]
        lever.position.set(j?1.609:-1.609,1.109,v-.354)
        lever.rotation.x=(j?captain.thrust||0:captain.engine||0)*.558
      }
      wheel.position.set(0,1.163,z+length*.5-2.168)
      wheel.quaternion.setFromAxisAngle(axis,-captain.rudder*2.93)
    }
    for(const q of h.ships){
      const d=hypot(q.x-focus.x,q.z-focus.z)
      let e=entries.get(q)
      if(d>1280){
        if(e)e.root.visible=false
        continue
      }
      if(!e){
        e={root:new T.Group(),level:5}
        e.root.userData.waterSolid=false
        entries.set(q,e);scene.add(e.root)
      }
      const near=q.depth*.5+quality.detail*.79
      const lod=q===captain||d<near+(e.level===0?18:0)?0:
        d<near+153+(e.level===1?18:0)?1:d<quality.range+369?2:3
      if(lod!==e.level)swap(e,q,lod)
      if(lod===1&&d<near+84)stream.request(id(q,0),{block:shipPart(q),lod:0},d)
      if(q.docked||e.rig||q.ramp)rig(e,q)
      e.root.visible=true
      e.root.position.set(q.x,q.heave,q.z)
      e.root.rotation.set(q.pitch||0,q.yaw,q.roll||0,'YXZ')
    }
  }
  return update
}

// A single live texture feeds both bridge monitors and the instrument strip.
// It is uploaded only while the player is in a wheelhouse.
function instruments(parent){
  let display,paint,texture,last=-1,active
  const ink='#071e28',teal='#6bf0c7',cream='#fff5df',gold='#ffca69',dim='#42777b'
  function init(){
    const canvas=document.createElement('canvas')
    canvas.width=768;canvas.height=320
    paint=canvas.getContext('2d',{alpha:false})
    texture=new T.CanvasTexture(canvas)
    texture.colorSpace=T.SRGBColorSpace
    texture.minFilter=T.LinearFilter;texture.generateMipmaps=false
    const vertex=[],uv=[],idx=[]
    const panel=(x,y,z,w,h,x0,y0,x1,y1)=>{
      const n=vertex.length/3
      for(const [i,j] of [[0,0],[1,0],[1,1],[0,1]]){
        vertex.push(x+w*(.5-i),y+h*(.5-j),z)
        uv.push((i?x1:x0)/canvas.width,1-(j?y1:y0)/canvas.height)
      }
      idx.push(n,n+3,n+2,n,n+2,n+1)
    }
    panel(.967,1.382,-.073,.916,.577,1,1,383,239)
    panel(-.967,1.382,-.073,.916,.577,385,1,767,239)
    panel(0,1.165,-.286,.766,.219,1,241,279,319)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertex,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(idx)
    display=new T.Mesh(g,new T.MeshBasicMaterial({map:texture,toneMapped:false,fog:false}))
    display.name='Ship instruments'
    parent.add(display)
  }
  function draw(q,sim,t){
    const ctx=paint
    const text=(str,x,y,size,col=cream,align='left')=>{
      ctx.fillStyle=col;ctx.font='bold '+size+'px Consolas, monospace'
      ctx.textAlign=align;ctx.fillText(str,x,y)
    }
    const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
    const line=(x,y,u,v,color,width=2)=>{
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath()
      ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
    }
    const heading=String(((180-Math.round(q.yaw*180/PI))%360+360)%360).padStart(3,'0')
    const speed=(abs(q.speed)*1.94384).toFixed(1),range=q.cutter?435:840
    rect(0,0,768,320,ink)
    rect(0,0,246,240,'#072421')
    ctx.save();ctx.translate(121,120)
    ctx.beginPath();ctx.arc(0,0,111,0,2*PI);ctx.clip()
    rect(-111,-111,222,222,'#062e27')
    const coast=sim.world.waterChart
    if(coast){
      const {width:w,height:h,data}=coast.map.image,b=coast.bounds
      const m=range/109
      ctx.fillStyle='#488d6c'
      for(let i=-111;i<=111;i+=3)for(let j=-111;j<=111;j+=3){
        const u=Math.floor((q.x-m*(i*q.c+j*q.s)-b.x)*b.z*w)
        const v=Math.floor((q.z+m*(i*q.s-j*q.c)-b.y)*b.w*h)
        if(u>=0&&u<w&&v>=0&&v<h&&data[(v*w+u)*4]<41)ctx.fillRect(i,j,3,3)
      }
    }
    ctx.strokeStyle='#409275'
    for(const r of [27,55,83,110]){
      ctx.beginPath();ctx.arc(0,0,r,0,2*PI);ctx.stroke()
    }
    line(-110,0,110,0,'#367459',1)
    line(0,-112,0,110,'#367459',1)
    for(let a=0;a<36;a++){
      const x=sin(a*PI/18),y=Math.cos(a*PI/18)
      line(x*103,y*103,x*111,y*111,'#8cbba8')
    }
    const contact=(ship,color,w)=>{
      const dx=ship.x-q.x,dz=ship.z-q.z
      const x=(dz*q.s-dx*q.c)*109/range,y=-(dx*q.s+dz*q.c)*109/range
      rect(x-w,y-w,2*w,2*w,color)
    }
    if(!q.cutter||q.mast>.95){
      for(const a of sim.harbour.vessels)if(a!==q)contact(a,gold,3.8)
      for(const a of sim.harbour.boats)contact(a,cream,2.6)
      ctx.save();ctx.rotate(t*1.99)
      for(let i=0;i<12;i++){
        ctx.globalAlpha=(12-i)*.031
        line(0,0,0,-111,teal,4.8)
        ctx.rotate(-.034)
      }
      ctx.restore()
    }
    rect(-2.7,-5,5.4,10,cream)
    ctx.restore()
    text('RADAR',258,38,25,teal)
    text(range+' m',258,66,22)
    text('HDG',258,117,19,teal)
    text(heading+'°',255,154,37)
    text(q.cutter&&q.mast<.95?'STBY':'HEAD UP',258,218,21,gold)
    rect(385,0,383,49,'#104251')
    text(q.name.toUpperCase(),403,34,26)
    text('SPEED   KN',405,84,20,teal)
    text(speed,401,141,54)
    text(q.speed<-.05?'ASTERN':'AHEAD',404,170,21,gold)
    const thrust=Math.round(100*(q.engine||0))
    text('POWER',600,84,20,teal)
    text((thrust>0?'+':'')+thrust+'%',597,129,35)
    rect(600,146,144,14,dim)
    rect(600,146,1.44*abs(thrust),14,thrust<0?gold:teal)
    line(401,185,751,185,dim)
    text('RUDDER',405,222,22,teal)
    rect(513,208,152,6,dim)
    rect(585-72*(q.rudder||0),202,8,19,gold)
    text(Math.round(-35*q.rudder)+'°',747,222,25,cream,'right')
    rect(0,240,280,80,'#142637')
    text(heading+'°',14,298,52,gold)
    text(speed,261,298,46,teal,'right')
    texture.needsUpdate=true
  }
  return (q,sim,t,v)=>{
    if(!display)init()
    display.position.z=v
    if(active!==q||t-last>.1||t<last){draw(q,sim,t);last=t;active=q}
  }
}
