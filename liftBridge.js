import * as T from 'three'
import {Masonry} from './districtMesh.js'
import {bridgeY,bridges,quayDeck} from './east.js'
import {gateOffset,banks,railSections,armHinge,walkArm,roadArm} from './structures.js'
import {bridgeFloor,buildRail,quayFencing} from './bridges.js'
import {liftSite as b,liftAngle} from './harbour.js'
import {reflectable} from './reflection.js'

const {PI,abs,cos,sin,hypot}=Math
const green=0x214b4e,brass=0xc99e59,trim=0xe7dfc9,red=0xce2d24,black=0x162831,patina=0x537473
const sides=[-1,1],white=0xfff7e4

// Structural steel under the wearing surface. These members, the road,
// kerbs and railings share one mechanical pivot on each bank.
function leafFrame(m,k){
  const u=b.hinge*k,Y=x=>bridgeY(b,b.x+x)
  bridgeFloor(m,b,0,Math.min(0,u),Math.max(0,u),9,true)
  for(const z of [-11.73,-7.05,0,7.05,11.73]){
    for(let i=0;i<8;i++){
      const x=i*u/8,X=(i+1)*u/8
      const base=i=>1.85+.92*(i/8)**1.5
      const a=[x,Y(x)-base(i),z],c=[X,Y(X)-base(i+1),z]
      m.beam(a,c,.219,green,-2)
      m.beam([X,Y(X)-1.47,z],c,.145,patina,-2)
      m.beam(a,[X,Y(X)-1.53,z],.121,patina,-2)
      if(z===0)m.beam([x,Y(x)-1.68,-12],[x,Y(x)-1.68,12],.213,green,-2)
      if(abs(z)>11){
        m.beam([x,Y(x)-base(i),z+.071],[X,Y(X)-base(i+1),z+.071],.096,brass,-2)
        m.beam([X,Y(X)-1.585,z],[x,Y(x)-1.568,z],.055,trim,-4)
      }
    }
  }
  for(const side of sides){
    m.beam([u,Y(u)-.41,side*11.75],[u,Y(u)-.41,side*12.43],.82,green,-2,16)
    m.beam([u,Y(u)-.41,side*12.43],[u,Y(u)-.41,side*12.52],.57,brass,-2,16,true)
    for(let j=0;j<8;j++){
      const v=j*PI/4
      m.box(u+.422*cos(v),Y(u)-.46+.422*sin(v),12.54*side,.097,.097,.082,green,-2)
    }
  }
  m.box(k*.077,Y(0)-1.69,0,.154,1.69,24.22,green,-2,true)
  m.box(k*.096,Y(0)+.012,0,.192,.038,14.2,black,-2)
  m.box(k*.245,Y(0)+.032,0,.046,.02,14.2,brass,-2)
}

function gateArm(m,length){
  m.box(0,-.106,length/2,.115,.212,length,trim,-2,true)
  for(let t=.17;t<length-.25;t+=.857)m.box(0,-.111,t+.163,.121,.222,.339,red,-2,true)
  m.box(0,-.184,.344,.205,.373,.94,green,-2,true)
  for(const x of sides)m.beam([x*.078,0,0],[x*.167,0,0],.113,brass,-2,9)
}

function gateLamps(m,x,y,z,k,s,lenses){
  m.box(x,y,z,.526,1.57,.58,green,-2)
  m.box(x,y+.06,z,.622,.271,.65,black,-2)
  m.box(x,y+1.51,z,.579,.07,.606,brass,-2)
  m.box(x-k*.448,y,z,.155,3.317,.153,black,-2)
  const z2=z-.539*s
  m.box(x-k*.47,y+2.52,z2,.21,1.361,1.51,white)
  m.box(x-k*.47,y+2.583,z2,.248,1.227,1.382,black)
  m.box(x-k*.47,y+3.973,z2,.149,.435,2.44,green,-2)
  m.wall(x-k*.387,z2+1.19*k,x-k*.387,z2-1.19*k,y+3.981,.42,white,71)
  for(let i=0;i<3;i++){
    const Y=y+(i===2?2.907:3.489),Z=z2+(i===2?0:i===0?-.345:.345)
    const point=u=>[x+k*(u-.47),Y,Z]
    m.beam(point(.128),point(.255),.254,0x314049,-2,10)
    m.beam(point(.253),point(.269),.21,i===2?0x674c26:0x512421,-6,11,true)
    m.box(x-k*.117,Y+.228,Z,.419,.053,.518,black,-2,true)
    lenses[i].beam(point(.271),point(.309),.21,i===2?0xffad0b:0xfa1704,-8,11,true)
  }
}

export function liftingBridge(scene,streets,material){
  const root=new T.Group()
  scene.add(root)
  const rails=[]
  const leaves=[],arms=[],lamps=[],water=[]
  const mesh=(parent,m,shadow=false)=>{
    const object=new T.Mesh(m.finish(),material)
    reflectable(object)
    object.castShadow=shadow
    object.receiveShadow=true
    parent.add(object)
    return object
  }
  const pivot=(x,y,z)=>{
    const group=new T.Group()
    group.position.set(x,y,z)
    root.add(group)
    return group
  }
  function railBatch(bridge,leaf,parent){
    const m=new Masonry().local(bridge.quay?{}:{x:bridge.x,z:bridge.z}),runs=[]
    for(const section of bridge.panels??railSections)if(bridge===section.b&&(bridge.quay||section.leaf===leaf)){
      const start=m.position.length/3
      if(bridge.quay)quayFencing(m,section)
      else buildRail(m,section)
      runs.push({section,start,end:m.position.length/3,last:0})
    }
    const object=mesh(parent,m,true),pos=object.geometry.attributes.position
    if(leaf)object.position.copy(parent.position).negate()
    rails.push({bridge,object,pos,runs})
  }
  for(const q of bridges)railBatch(q,0,root)
  const builtBanks=new Set()
  const frame=new Masonry(),lenses=Array.from({length:3},()=>new Masonry())
  const signals=[new Masonry(),new Masonry()]
  for(const k of sides){
    const x=b.x+k*b.hinge,y=bridgeY(b,x)
    const group=pivot(x,y,b.z)
    group.name='Lion Bridge · '+(k<0?'west':'east')+' bascule'
    const m=new Masonry()
    m.local({x:b.x,z:b.z})
    leafFrame(m,k)
    mesh(group,m,true)
    for(const part of streets.leaf(b,k))group.add(part)
    for(const part of group.children)part.position.set(-x,-y,-b.z)
    railBatch(b,k,group)
    leaves.push({group,k})
    const gateX=b.x+k*b.gate,gateY=bridgeY(b,gateX)
    for(const s of sides){
      const z=b.z+s*gateOffset
      gateLamps(frame,gateX,gateY,z,k,s,lenses)
      for(const foot of [false,true]){
        const dir=foot?s:-s
        const arm=pivot(gateX+(foot?.146:-.146),gateY+armHinge,z)
        const armModel=new Masonry()
        gateArm(armModel,foot?walkArm:roadArm)
        const boom=mesh(arm,armModel,true)
        if(dir<0)boom.rotation.y=PI
        arms.push({arm,dir})
      }
      // Fairway signal faces up- and down-river, independently of the road lights.
      frame.box(x+k*1.44,6.144,b.z+s*12.111,.832,2.382,.292,black)
      const pole=x+k*1.44,out=b.z+s*12.111
      frame.beam([pole,4.091,out],[pole,6.294,out],.096,green,-2,8)
      frame.beam([pole,4.166,out],[pole+k*2.72,y-1.14,b.z+s*11.51],.157,green,-2)
      frame.beam([pole,5.62,out],[pole+k*1.33,y-1.34,b.z+s*10.76],.091,patina,-2)
      frame.box(pole,4.091,out,.277,.425,.288,brass,-2)
      for(const i of [0,1]){
        const pt=d=>[x+k*1.44,7.85-i*.957,b.z+s*d]
        signals[i].beam(pt(12.241),pt(12.33),.291,i?0x2cfa92:0xff3120,-8,10,true)
      }
    }
  }
  mesh(root,frame,true)
  for(const m of lenses)lamps.push(mesh(root,m))
  for(const m of signals)water.push(mesh(root,m))
  let last=-1,lastGate=-1
  return (focus,q,time,state)=>{
    const d=hypot(focus.x-b.x,focus.z-b.z)
    root.visible=d<Math.max(1380,q.range*4)
    if(!root.visible)return
    const close=d<q.range+169
    for(const q0 of banks)if(!builtBanks.has(q0)&&hypot(focus.x-q0.x,focus.z-q0.z)<q.range+310){
      railBatch(q0,0,root);builtBanks.add(q0)
    }
    for(const a of rails){
      const {bridge,object,pos,runs}=a
      object.visible=hypot(focus.x-bridge.x,focus.z-bridge.z)<q.range+bridge.deck+175
      if(!object.visible||(!state.broken.size&&!a.original))continue
      for(const run of runs){
        const {id,side}=run.section,t=state.broken.get(id)||0
        if(t===run.last)continue
        run.last=t
        const base=a.original??=pos.array.slice()
        const angle=(1-(1-t)**3)*2.99
        for(let i=run.start;i<run.end;i++){
          const x=base[i*3],z=base[i*3+2]
          const y=bridge.quay?(quayDeck(x,z,0)??0):bridgeY(bridge,x)+.064,v=base[i*3+1]-y
          if(bridge.quay)pos.setX(i,x+run.section.nx*sin(angle)*v)
          pos.setY(i,y+cos(angle)*v)
          pos.setZ(i,z+(run.section.nz??side)*sin(angle)*v)
        }
        pos.needsUpdate=true
      }
    }
    if(state.lift!==last){
      for(const {group,k} of leaves)group.rotation.z=-k*state.lift*liftAngle
      last=state.lift
    }
    if(lastGate!==state.gates){
      for(const {arm,dir} of arms)arm.rotation.x=-dir*(1-state.gates)*PI*.484
      lastGate=state.gates
    }
    for(const {arm} of arms)arm.visible=close
    const start=state.phase==='warning'&&state.elapsed<2.2
    for(let i=0;i<3;i++)lamps[i].visible=close&&state.phase!=='road'&&(i===2?start:!start&&Math.floor(time*3.19)%2===i)
    water[0].visible=close&&state.phase!=='open'
    water[1].visible=close&&state.phase==='open'
  }
}
