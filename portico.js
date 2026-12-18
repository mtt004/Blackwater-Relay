import * as T from 'three'
import {Masonry} from './districtMesh.js'
import {interiorMaterial,sign,pot,sides,colors} from './interiorKit.js'

const {PI,min,max}=Math
const {plaster,stone,slate,navy,teal,oak,walnut,brass,iron,red,white,warm}=colors
const trims=[teal,navy,walnut,slate,red,walnut,0x0c513b,teal,0x55382b,navy,0x4d2030,walnut,red,navy]

function stairs(m,q){
  const {outer,front,steps,tread,half,floor,baseY}=q
  const rise=(floor-baseY)/steps
  for(let i=0;i<steps;i++){
    const z=front+(i+.5)*tread,h=-i*rise
    m.box(0,baseY-floor-.41,z,2*half+.55,h+floor-baseY+.4,tread+.002,stone,2)
    m.box(0,h-.046,z,2*half+.61,.047,tread+.044,plaster,4)
    for(const k of [-1,1])m.box(0,h+.001,z+tread*.26+k*.036,2*half+.36,.004,.022,slate,3)
  }
  if(steps>=3)for(const k of sides){
    const x=k*(half+.108),end=outer-.098
    for(const v of [front+.16,end]){
      m.drum(x,baseY-floor,v,.051,.954+(v===end?rise:floor-baseY),.051,iron,10,1,3)
      m.drum(x,v===end?rise+baseY-floor:0,v,.103,.111,.103,brass,10,1,3)
    }
    for(const h of [.44,.981]){
      const bottom=h+baseY-floor+rise
      m.beam([x,h,front+.14],[x,bottom,end],h>.7?.059:.03,h>.7?brass:iron,3,10,true)
    }
  }
}

function waitingArea(m,root,q,trim,start,h){
  const {front,half,lobbyWidth:w,lift}=q
  const span=front-start,d=(front+start)*.5
  // A central runner, side seating, brass frames and a pair of stone planters
  // leave a wide, direct sightline to the through lift or the customs floor.
  for(const k of sides){
    for(const z of [front-.076,start+.072]){
      const len=w-half
      m.box(k*(w+half)*.5,0,z,len,h,.188,plaster,2)
      m.box(k*(w+half)*.5,0,z,len,.838,.248,trim,1)
      m.box(k*(w+half)*.5,.809,z,len,.061,.282,brass,3)
      for(let i=1;i<=4;i++)m.box(k*(half+i*len/5),.854,z,.056,h-.924,.212,trim,3)
    }
    for(let i=0;i<=3;i++)m.box(k*(w-.027),0,start+.17+(span-.34)*i/3,.223,h,.18,trim,2)
    m.box(k*(w-.096),.781,d,.143,.091,span,brass,3)
    m.box(k*(w-.074),0,d,.128,.79,span,trim,1)
    for(const t of [.23,.5,.77]){
      const z=start+t*span
      m.box(k*(w-.14),1.47,z,.137,.78,.345,brass,3)
      m.box(k*(w-.213),1.55,z,.107,.63,.243,warm,6)
    }
    m.box(k*1.213,.017,d,.035,.007,span-.041,brass,3)
  }
  for(const f of q.lobbyFixtures){
    const k=Math.sign(f.u)
    if(!f.bench){pot(m,f.u,0,f.v,.79);continue}
    m.box(f.u,0,f.v,.85,.32,f.d-.142,walnut,1)
    m.box(f.u+k*.38,.18,f.v,.146,.752,f.d,trim,5)
    for(let i=0;i<3;i++)m.box(f.u,.322,f.v+(i-1)*f.d/3,.89,.17,f.d/3-.038,trim,5)
    for(const s of sides)m.box(f.u,0,f.v+s*f.d*.49,.98,.58,.093,brass,3)
  }
  m.box(0,.001,d,2.61,.013,span-.016,trim,5)
  if(lift){
    m.box(0,3.082,start,2*half,h-3.082,.25,trim,3)
    sign(root,q.name,0,3.638,start+.134,3.42,.772,0,trim,'Express lift   •   '+q.lift+' m')
    sign(root,'Street',0,3.39,front-.217,2.7,.496,PI,trim)
  }
}

function passage(m,root,q,trim){
  const {half,front,lift,lobbyWidth:w,edge}=q
  const start=lift?q.cabEnd:edge,span=front-start,d=(front+start)/2
  const h=lift?4.24:q.lintel
  // The floor slabs join at the same level. Upper galleries have their own
  // slab at the inner opening. The vertical cabin is independent of both.
  m.box(0,-.256,d,2*w+.392,.254,span+.019,stone,4)
  m.box(0,h,d,2*w+.39,.275,span+.021,plaster,2,true)
  for(const k of sides){
    m.box(k*(w+.057),-.03,d,.185,h+.114,span+.02,plaster,2)
    m.box(k*(w-.013),.011,d,.14,.174,span,trim,1)
    m.box(k*(half-.28),.002,d,.031,.007,span,brass,3)
  }
  for(let i=0,n=Math.ceil(span/2.24);i<n;i++){
    const v=start+(i+.5)*span/n
    m.box(0,h-.105,v,2*w,.105,.227,trim,1,true)
    m.box(0,h-.132,v,1.172,.041,.127,warm,6,true)
    if(n>1)m.box(0,.002,v,2*w,.005,.028,slate,4)
  }
  if(q.lobbyFixtures.length)waitingArea(m,root,q,trim,start,h)
}

export function portico(q){
  const m=new Masonry(),root=new T.Group()
  const {half,front,floor,lift}=q,trim=trims[q.id]
  root.name='Walk-in entrance · '+q.place.name
  root.position.set(q.x,floor,q.z)
  root.rotation.y=q.yaw
  stairs(m,q)
  passage(m,root,q,trim)
  const traditional=[1,2,3,5,8,11,12].includes(q.id)
  for(const k of sides){
    const x=(half+.182)*k
    m.box(x,-.45,front,.391,3.787,.469,traditional?stone:trim,traditional?2:3)
    m.box(x,-.42,front,.502,.926,.561,slate,2)
    m.box(x,2.826,front,.446,.107,.548,brass,3)
    m.box(x,2.939,front,.505,.179,.567,plaster,2)
    m.box(k*(half+.01),.064,front+.188,.072,2.872,.114,brass,3)
    m.box(x,1.471,front+.254,.24,.847,.22,iron,3)
    m.box(x,1.572,front+.37,.145,.644,.134,warm,6)
    if(!traditional)m.beam([x,3.882,front+.15],[x,3.232,front+1.07],.034,brass,3)
  }
  const awning=2*half+1.13
  m.box(0,3.08,front,awning-.31,lift?1.212:.796,.422,trim,1,true)
  m.box(0,3.782,front+.31,awning,.129,1.52,traditional?plaster:trim,traditional?2:3,true)
  m.box(0,3.774,front+1.087,awning,.108,.064,brass,3)
  m.box(0,3.079,front+.21,2*half+.514,.06,.184,warm,6,true)
  sign(root,q.place.name,0,3.438,front+.226,2*half+.414,.639,0,trim)
  const start=q.lift?q.cabEnd:q.edge,mid=(front+start)*.5
  const material=interiorMaterial({...q,y:floor,x:q.x+q.s*mid,z:q.z+q.c*mid,width:2*q.lobbyWidth,
    depth:front-start,head:lift?4.24:q.lintel,furniture:q.lobbyFixtures.map(f=>({...f,v:f.v-mid}))})
  const mesh=new T.Mesh(m.finish(),material)
  mesh.castShadow=true
  root.add(mesh)
  return {root,material}
}

export function expressLift(q){
  const m=new Masonry(),root=new T.Group(),half=q.half,trim=trims[q.id]
  const mid=(q.edge+q.cabEnd)/2,d=mid-q.edge
  root.name=q.name+' · through lift'
  root.position.set(q.x+q.s*mid,q.floor,q.z+q.c*mid)
  root.rotation.y=q.yaw
  const material=interiorMaterial({...q,y:q.floor,x:root.position.x,z:root.position.z,width:2*half,depth:2*d,head:3.02,furniture:[]})
  m.box(0,-.15,0,2*half+.03,.147,2*d,slate,4)
  m.box(0,3.011,0,2*half+.08,.19,2*d,plaster,1,true)
  for(const k of sides){
    m.box(k*(half+.047),-.036,0,.141,3.121,2*d,trim,1)
    for(let j=-2;j<=2;j++){
      m.box(k*(half-.036),.162,j*.703,.06,2.665,.661,walnut,1)
      m.box(k*(half-.078),2.829,j*.703,.064,.094,.68,warm,6)
    }
    m.box(k*(half-.097),.908,0,.108,.078,2*d,brass,3)
    m.box(k*(half-.051),0,0,.123,.131,2*d,brass,3)
    m.box(0,.001,k*(d-.091),2*half,.005,.17,brass,3)
    m.box(0,2.881,k*(d-.083),2*half,.223,.172,trim,3)
    m.box(0,2.977,k*.964,2.33,.05,.216,warm,6,true)
    m.box(k*(half-.263),0,0,.052,.009,2*d-.456,brass,3)
    m.box(0,0,k*(d-.269),2*half-.515,.009,.045,brass,3)
  }
  root.add(new T.Mesh(m.finish(),material))
  const panels=[]
  for(const end of sides)for(const dir of sides){
    m.box(0,.008,0,half+.001,2.918,.094,trim,3)
    m.box(0,.254,0,half-.14,2.402,.109,walnut,1)
    for(const k of sides)m.box(k*(half*.5-.118),.286,0,.04,2.338,.123,brass,3)
    m.box(0,.929,0,half,.063,.132,brass,3)
    const panel=new T.Mesh(m.finish(),material)
    root.add(panel);panels.push({panel,dir,end})
    panel.position.z=end*(d-.063)
  }
  // A single pair of doors opens at each stop. The other end stays shut
  // until the lift has finished moving. No buttons or artificial room jumps.
  function update(p,day){
    const current=p.inside===q,ride=current&&p.elevator,upper=current&&!p.lobby
    const f=ride?ride.fraction:upper?1:0
    root.position.y=material.uniforms.origin.value.y=q.floor+f*q.lift
    material.uniforms.day.value=day
    for(const {panel,dir,end} of panels){
      const open=end===1?f===0:f===1
      const amount=open?1-(ride?ride.closed:0):0
      panel.visible=amount<1
      panel.position.x=dir*half*(.5+amount)
    }
  }
  return {root,material,update}
}
