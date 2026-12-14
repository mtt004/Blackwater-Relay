import * as T from 'three'
import {Part} from './scenicPart.js'
import {harbourMaterial} from './harbourAtlas.js'
import {random,height,beachLine,pierDeck} from './world.js'
import {createActor} from './actors.js'

const {PI,sin,cos}=Math
const sides=[-1,1],white=0xfaf2d9,aqua=0x19747a,navy=0x174054
const vermilion=0xc4482f,dark=0x282e2c,honey=0xba7849

function timber(b,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
  b.box(c,x,y,z,w,h,d,rx,ry,rz,'planks')
}

function pavilion(type,far){
  const b=new Part(),cafe=type==='cafe',width=cafe?7.26:6.18,h=width*.5
  const accent=cafe?vermilion:aqua
  // Deep window reveals, a stone plinth and a projecting service counter.
  b.box(0xc9bbaa,0,-.14,0,width+.28,.68,4.69,0,0,0,'stone')
  timber(b,cafe?0xecc088:white,0,1.48,-.83,width,2.66,2.77)
  timber(b,accent,0,.646,1.34,width,1.01,1.78)
  timber(b,white,0,2.75,1.28,width,.4,1.83)
  for(const s of sides){
    const x=s*(h-.49)
    timber(b,accent,x,1.91,1.38,.95,1.81,1.72)
    b.box(white,x,1.85,2.26,.81,1.58,.07)
    b.panel(cafe?'board':'gear',x,1.865,2.31,.738,1.5)
    b.panel('shutter',s*(h+.025),1.716,-.646,1.86,1.38,s*PI/2,accent)
    for(const v of sides){
      b.box(white,s*h,1.46,v*2.16,.14,2.95,.14)
      b.box(white,s*(h-1),1.95,2.24,.09,1.62,.11)
    }
  }
  b.panel(cafe?'bar':'gear',0,1.857,.556,width-1.77,1.66)
  b.box(0xe9d6b9,0,1.166,2.19,width-1.49,.117,.94,0,0,0,'stone')
  b.box(honey,0,1.093,2.43,width-1.52,.12,.12)
  b.box(white,0,2.932,0,width+.57,.25,4.88)
  b.box(navy,0,2.863,0,width+.67,.1,4.96)
  if(cafe){
    for(const s of sides){
      b.box(white,0,3.557,s*1.18,width+.48,.124,2.72,s*.4,0,0,'tiles')
      b.tri(0xf5dcac,[s*h,3.03,-2.38],[s*h,3.03,2.38],[s*h,4.05,0])
      b.box(white,s*h,3.41,0,.16,.54,1.08)
      b.panel('shutter',s*(h+.093),3.41,0,.91,.439,s*PI/2,vermilion)
    }
    b.tube(honey,0,4.076,0,.131,.131,width+.63,9,0,0,PI/2)
  }else{
    b.box(0xdddbcd,0,3.058,0,width+.28,.156,4.44)
    for(let i=-4;i<=4;i++)b.box(honey,i*.76,3.24,-.33,.089,.18,5.06,.04)
  }
  const count=cafe?16:12,w=(width+.41)/count
  for(let i=0;i<count;i++){
    const x=(i+.5-count/2)*w,c=i%2?white:accent
    b.box(c,x,2.756,2.989,w+.002,.064,1.76,.251,0,0,'cloth')
    b.box(c,x,2.411,3.835,w,.274,.055,0,0,0,'cloth')
    if(!far)b.tube(c,x,2.286,3.836,w*.5,w*.5,.05,10,PI/2)
  }
  b.box(white,0,3.375,2.355,width-.38,1,.15)
  b.panel(cafe?'gelato':'baths',0,3.375,2.44,width-.51,.934)
  b.panel(cafe?'open':'ferry',0,2.14,-2.235,cafe?2.11:4.72,.78,PI)
  b.box(accent,0,1.326,-2.236,1.42,2.104,.124)
  b.panel('shutter',0,1.77,-2.309,1.16,1.13,PI,white)
  if(far)return b.surface()
  for(const s of sides){
    b.bar(dark,[s*h,1.83,2.23],[s*h,2.56,3.82],.062)
    b.bar(dark,[s*h,2.72,2.23],[s*h,2.56,3.82],.062)
    b.box(white,s*h,1.24,-.665,.22,.077,2.17)
    b.box(navy,s*h,2.5,-.665,.199,.107,2.185)
    b.tube(navy,s*1.58,2.371,1.839,.17,.049,.19,9)
    b.box(white,s*1.58,2.265,1.839,.22,.065,.212,0,0,0,'lamp')
    b.bar(dark,[s*1.58,2.404,1.839],[s*1.58,2.85,1.839],.028)
  }
  for(const y of [.317,.419,.551,.834])b.box(white,0,y,2.25,width-.22,.024,.063)
  if(cafe){
    b.box(0xbac5be,-.84,1.354,2.058,2.93,.295,.76)
    for(let i=0;i<8;i++){
      const x=-2.09+i*.357
      b.box(0xe8e5cd,x,1.51,2.071,.344,.043,.641)
      b.box([0xf4e7b2,0xe4a09e,0x946844,0xc4c077][i%4],x,1.566,2.071,.298,.093,.59,.089)
      b.box(0xfcf1c5,x,1.704,2.23,.21,.079,.009,.16)
    }
    b.box(0x91a9a7,-.84,1.537,2.414,2.98,.092,.05)
    b.tube(0xa48b69,1.687,1.43,2.24,.14,.118,.412,13)
    for(let i=0;i<5;i++)b.tube(i%2?vermilion:white,1.17,1.245+i*.053,2.311,.086,.099,.12,9)
  }else{
    // Painted boards stored vertically against the side of the hire hut.
    for(let i=0;i<4;i++){
      const z=-.76+i*.542,c=[0xefc356,vermilion,white,navy][i]
      const yaw=new T.Quaternion().setFromEuler(new T.Euler(i*.119,.19,-.15))
      b.shape(new T.SphereGeometry(1,10,8),c,h+.368,1.4,z,.1,1.52,.306,yaw)
      b.bar(white,[h+.28,.67,z-.065*i],[h+.615,2.23,z+.095*i],.018)
    }
    b.box(honey,0,1.41,2.341,1.71,.352,.124)
    b.panel('ferry',0,1.414,2.409,1.667,.315)
  }
  return b.surface()
}
function changing(far){
  const b=new Part()
  timber(b,0x755239,0,-.07,0,8.9,.545,3.31)
  const colours=[0x357782,0xc55538,0xf0ad47,0x29778b]
  for(let i=0;i<4;i++){
    const c=colours[i],x=(i-1.5)*2.16
    timber(b,white,x,1.456,0,2.137,2.57,2.84)
    timber(b,c,x,1.366,1.459,1.42,2.24,.117)
    b.panel('shutter',x,1.845,1.531,1.21,1.09,0,c)
    b.box(white,x+.55,1.287,1.568,.15,.05,.103)
    for(const s of sides){
      b.box(c,x+s*.555,3.06,0,1.39,.111,3.49,0,0,-s*.52,'planks')
      b.tri(c,[x-1.087,2.72,s*1.42],[x+1.087,2.72,s*1.42],[x,3.348,s*1.42])
      b.box(c,x+s*.995,1.49,1.447,.12,2.47,.117)
      b.box(c,x,2.726,s*1.46,2.199,.15,.14)
      if(!far)b.panel('shutter',x,1.88,-1.431,1.25,.62,PI,c)
    }
    if(!far){
      b.tube(white,x,2.915,1.453,.131,.131,.036,14,PI/2)
      b.tube(navy,x,2.915,1.476,.094,.094,.016,14,PI/2)
      b.box(white,x,.157,1.68,1.721,.191,.47)
    }
  }
  return b.surface()
}

export function fitPier(geometry){
  const {position,normal}=geometry.attributes
  for(let i=0;i<position.count;i++){
    const along=position.getZ(i)-.5
    position.setY(i,position.getY(i)+pierDeck(along)-1.457)
    if(along>-23&&along< -13){
      const x=normal.getX(i),y=normal.getY(i),z=normal.getZ(i)+.034*y
      const length=Math.hypot(x,y,z)||1
      normal.setXYZ(i,x/length,y/length,z/length)
    }
  }
  return geometry
}
// Sturdy chests at the pier head, a boarding ladder, two rescue rings and
// rope fenders. Keep the right-hand landing open for the player's boat.
function pierHead(far){
  const b=new Part()
  for(const s of sides){
    const x=s*2.868
    for(const z of [23.86,26.76,-7.3,-12.6]){
      b.tube(navy,x,1.574,z,.115,.103,.34,9)
      b.box(white,x,1.737,z,.151,.077,.534)
      b.box(dark,x,1.467,z,.37,.047,.51)
    }
    for(const z of [-15.1,25.18]){
      b.tube(white,x,1.201,z,.139,.133,2.86,10)
      b.tube(vermilion,x,2.49,z,.144,.142,.16,10)
      b.ring(vermilion,x,2.177,z+.152,.347,.083,2*PI,20)
      for(let i=0;i<4;i++){
        const a=(i+.5)*PI/2
        b.box(white,x+.345*cos(a),2.177+.345*sin(a),z+.152,.17,.163,.173,0,0,a)
      }
    }
    if(far)continue
    for(let k=0;k<4;k++){
      if((s===1&&k===1)||(s===-1&&k===2))continue
      const z=2.91+6*k+.41*sin(k+3*s)
      const x0=s*(2.33+.14*cos(k*3+s))
      b.shape(new T.TorusGeometry(.207+k*.017,.025,5,19),0x8b6a47,x0,1.49,z,
        1.18,.91,1,new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),PI/2))
      b.bar(0xa7895d,[x0,1.489,z-.19],[x0+s*.328,1.487,z-.38],.046)
      b.shape(new T.TorusGeometry(.168+k*.017,.026,5,19),0xa7895d,x0,1.497,z,
        1.1,1,1,new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),PI/2))
    }
    for(let i=-26;i<28;i+=6){
      b.tube(navy,s*2.94,1.979,i,.181,.14,.063,11)
      b.box(white,s*2.94,1.908,i,.258,.079,.261,0,0,0,'lamp')
    }
  }
  for(const z of [8.1,8.88]){
    b.tube(white,-3.386,.92,z,.037,.037,1.84,8)
    b.tube(white,-2.934,1.66,z,.039,.039,.42,8)
    b.shape(new T.TorusGeometry(.226,.039,6,14,PI),white,-3.16,1.856,z)
  }
  for(let i=0;i<5;i++)b.box(0xa0b4b3,-3.39,.172+i*.283,8.49,.118,.045,.79)
  // The sign is beside the promenade, with a clear route to the boat.
  for(const z of [-20.25,-23.13])b.tube(navy,-2.799,2.326,z,.066,.071,1.96,9)
  b.box(navy,-2.799,3.092,-21.69,.133,.72,3.36)
  for(const s of sides)b.panel('marina',-2.799+s*.078,3.092,-21.69,3.16,.64,s*PI/2)
  return fitPier(b.surface())
}

function location(a,x,z){
  return [a.x+a.c*x+a.s*z,a.z-a.s*x+a.c*z]
}

// Staff stay behind solid counters. Only allocate their articulated models
// in the local district. They turn towards visitors within serving distance.
function counters(scene,w){
  const staff=[]
  function register(site,u,v,y,seed){
    const [x,z]=location(site,u,v)
    staff.push({x,z,y,seed,yaw:site.yaw+(v<0?PI:0),model:null})
  }
  for(const a of w.pavilions)if(a.type!=='baths')
    register(a,a.type==='cafe'?.852:-.63,1.455,a.base+.17,a.seed)
  const a=w.places.find(b=>b.type==='market')
  for(const s of sides)for(let i=0;i<6;i++){
    if(i===(s<0?2:3))continue
    register(a,-9.5+i*3.8+.63*cos(i*5),5.844*s,a.deck+.214,105+i+(s<0?39:0))
  }
  return (p,range,time)=>{
    for(const pos of staff){
      const dx=p.x-pos.x,dz=p.z-pos.z,d2=dx*dx+dz*dz
      const limit=Math.min(81,range*.191)
      if(d2>limit*limit){
        if(pos.model)pos.model.visible=false
        if(pos.model&&d2>164**2){
          scene.remove(pos.model)
          pos.model.traverse(o=>{o.geometry?.dispose();o.skeleton?.dispose()})
          pos.model=null
        }
        continue
      }
      if(!pos.model){
        const m=pos.model=createActor('vendor',pos.seed)
        m.position.set(pos.x,pos.y,pos.z)
        m.rotation.y=pos.yaw
        scene.add(m)
      }
      const model=pos.model,r=model.rig
      model.visible=true
      const t=time*(.83+(pos.seed%11)/22)+pos.seed
      const relative=Math.atan2(dx,dz)-pos.yaw
      const towards=Math.atan2(sin(relative),cos(relative))
      const greeting=(1-T.MathUtils.smoothstep(d2,5,44))*(1-T.MathUtils.smoothstep(Math.abs(towards),.84,1.67))
      const reach=(.5+.5*sin(t*1.91))*Math.max(.24,sin(t*.82))
      const look=T.MathUtils.lerp(.63*sin(t*.68),towards,greeting)
      r.base.position.set(.097*sin(t*.84),-.016,0)
      r.torso.rotation.set(.037+.14*reach,look*.34,.035*cos(t*.93))
      r.head.rotation.set(.16+.19*reach-.21*greeting,look*.68,.049*sin(t))
      for(const s of sides){
        const effort=s===1?reach:.33+.28*sin(t*1.26)
        r['arm'+s].rotation.set(-.24-.74*effort,-.075*s,.1*s)
        r['elbow'+s].rotation.set(-1.19-.21*effort,0,-.19*s)
      }
    }
  }
}

export function seafront(scene,w,place){
  const material=harbourMaterial(),rand=random(7301)
  const work=counters(scene,w)
  const parts=[]
  const dummy=new T.Object3D()
  const locations={}
  for(const site of w.pavilions){
    ;(locations[site.type]??=[]).push(site)
    for(const s of sides){
      const [x,z]=location(site,s*(site.width/2+.97),2.11)
      if(!w.obstacle(x,z,.82))place('pot',x,z,site.yaw,1.15)
    }
    if(site.type==='cafe'){
      for(const side of sides){
        const [x,z]=location(site,side*5.82,4.11)
        if(!w.obstacle(x,z,1.8)&&beachLine(x)-z>35.8)place('shade',x,z,site.yaw+.48)
      }
    }
    // Site planting in loose groups leaves the sea-facing counter clear.
    for(let i=0;i<9;i++){
      const [x,z]=location(site,(rand()-.5)*13,-3.45-rand()*1.86)
      if(!w.solid(x,z,1)&&!w.obstacle(x,z,1.1)&&w.clearOfRoads(x,z,5.6))
        place(i%3?'scrub':'palm',x,z,rand()*6.28,.77+rand()*.42,height(x,z)-.12)
    }
  }
  locations.pier=w.docks.map(d=>({...d,z:d.z-.5,yaw:0,base:0}))
  for(const [type,sites] of Object.entries(locations)){
    function make(far){
      const geo=type==='pier'?pierHead(far):type==='baths'?changing(far):pavilion(type,far)
      const group=new T.InstancedMesh(geo,material,sites.length)
      group.frustumCulled=false
      group.castShadow=!far
      group.receiveShadow=true
      group.name='Waterfront '+type+(far?' distant':'')
      group.count=0
      scene.add(group)
      return group
    }
    const near=make(false),far=make(true)
    for(const a of sites){
      dummy.position.set(a.x,a.base,a.z);dummy.rotation.set(0,a.yaw,0);dummy.updateMatrix()
      parts.push({near,far,a,transform:dummy.matrix.clone()})
    }
  }
  return (p,range,time)=>{
    work(p,range,time)
    for(const {near,far} of parts)near.count=far.count=0
    for(const {near,far,a,transform} of parts){
      const d2=(a.x-p.x)**2+(a.z-p.z)**2
      if(d2>(range+23)**2)continue
      const group=d2<Math.min(156,range*.42)**2?near:far
      group.setMatrixAt(group.count++,transform)
      group.instanceMatrix.needsUpdate=true
    }
    for(const {near,far} of parts){
      near.visible=near.count>0;far.visible=far.count>0
    }
  }
}
