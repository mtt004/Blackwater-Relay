import * as T from 'three'
import {Model,instantiate,material,paint,glass,chrome,steel,black,rubber,ivory,sides,TAU} from './actorModel.js'
import {person} from './actorPeople.js'

const {sin,cos,abs,sqrt}=Math
const finishes=[0x193356,0x086967,0xb64231,0x2c7194]
const enamel=material(0xf5eee0,.235,.06),vinyl=material(0xece0ce,.56)
const saddle=material(0x9e5330,.61),teak=material(0xbe7545,.28)
const graphite=material(0x222e3b,.18,.52),port=material(0xe41e10,.22,.15,.41),starboard=material(0x0aac72,.22,.15,.41)
const seatX=-.524,seatZ=-.673
const hub=new T.Vector3(seatX,1.335,-.157)
const axle=new T.Vector3(0,-.393,.92).normalize()
const wheelRadius=.164

// Cross sections from transom to stem. Each row pairs the outer gunwale
// [half beam, length, sheer] with the corresponding inner cockpit edge.
const stations=[
  [.933,-2.409,.755,.82,-2.18],[1.043,-2.373,.755,.892,-2.129],
  [1.115,-2.265,.758,.946,-2.034],[1.181,-1.46,.783,1.008,-1.46],
  [1.232,-.516,.814,1.052,-.516],[1.25,.38,.853,1.053,.148],
  [1.219,.82,.869,1.011,.341],[1.153,1.35,.909,.926,.376],
  [1.033,1.805,.943,.718,.396],[.827,2.247,.977,.517,.417],
  [.521,2.622,1.006,.347,.428],[.19,2.878,1.026,.211,.44],
  [.064,2.937,1.03,.113,.444],[0,2.948,1.031,0,.448]
]
function outline(half){
  const other=half.slice(0,-1).reverse().map(([x,a,b,inner,z])=>
    inner===undefined?[-x,a,b]:[-x,a,b,-inner,z])
  return [...half,...other]
}

function hull(m){
  const points=outline(m.far?stations.filter((_,i)=>[0,2,5,8,10,13].includes(i)):stations)
  const ring=(lift,width,inset=0,shade=1)=>points.map(([x,z,y])=>
    [x*width,y+lift,z-inset*Math.max(0,z)/2.948,24,24,shade])
  const inside=(depth,shade)=>points.map(([,,y,x,z])=>[x,Math.min(.848,y)-depth,z,24,24,shade])
  // Hard chines beneath the waterline, a boot stripe and a rolled rub rail.
  const keel=ring(-1.36,.34,.91,.61),chine=ring(-.911,.868,.496,.82)
  const waterline=ring(-.656,.929,.238),belt=ring(-.218,.998,.022)
  const top=ring(0,.988),coaming=inside(.009,.91)
  m.patch(paint,[keel,chine],false,true)
  m.face(paint,keel)
  m.patch(enamel,[chine,waterline],false,true)
  if(m.far){
    m.patch(paint,[waterline,belt],false,true)
    m.patch(enamel,[belt,top,coaming],false,true)
  }else{
    const stripe=ring(-.586,.945,.201),trim=ring(-.561,.95,.18)
    m.patch(paint,[waterline,stripe],false,true)
    m.patch(enamel,[stripe,trim],false,true)
    m.patch(paint,[trim,ring(-.39,.979,.081),belt],false,true)
    const lip=ring(-.114,1.004,.006),edge=ring(-.071,1.006)
    m.patch(enamel,[belt,lip],false,true)
    m.patch(chrome,[lip,ring(-.093,1.011),edge],false,true)
    m.patch(enamel,[edge,ring(-.026,1),top,coaming],false,true)
  }
  const floor=points.map(([,,,x,z])=>[x,.447,z,24,24,.34])
  m.patch(enamel,[coaming,inside(.057,.68),floor],false,true)
  m.face(0x613826,floor.slice().reverse())
}

// Varnished strips follow the deck crown. Stretch a small patch of the atlas's
// plain woven grain along each board and vary its tint across adjoining boards.
function planks(m,rows,n,x=0){
  for(let i=0;i<n;i++){
    const shade=.94+.13*sin(i*7.39)
    const strip=rows.map(([w,y,z],j)=>[.029,.971].map(u=>
      [x+w*(2*(i+u)/n-1),y,z,85+u*79+i%5*10,149+j*95/(rows.length-1),shade]))
    m.patch(teak,strip)
  }
}

function trim(m){
  planks(m,[[.914,.456,-2.076],[.995,.456,-1.41],[1.039,.456,-.51],[1.034,.456,.342]],19)
  const deck=stations.slice(6,-1).map(([x,z,y])=>[x*.866,y+.009,z])
  planks(m,deck,18)
  m.patch(enamel,deck.map(([x,y,z])=>[[-.024,y+.004,z],[.024,y+.004,z]]))
  for(const s of sides){
    // Recessed stern boarding platforms, side grab handles and a bow pulpit.
    m.box(enamel,.814*s,.279,-2.579,.492,.117,.482)
    planks(m,[[.216,.345,-2.79],[.216,.345,-2.435]],5,.814*s)
    const posts=[[1.127,.867,.906],[1.022,.924,1.627],[.739,.974,2.255],[.356,1.004,2.645],[0,1.018,2.785]]
    let last
    for(const [x,y,z] of posts){
      const foot=[s*x,y,z],tip=[s*x,y+.235,z]
      if(x){
        m.bar(chrome,foot,tip,.013)
        m.bar(steel,foot,[s*x,y+.018,z],.036,8)
      }
      if(last)m.bar(chrome,last,tip,.018,6)
      last=tip
    }
    for(const z of [-1.94,-1.22])m.bar(chrome,[s*1.046,.757,z],[s*1.046,.896,z],.016)
    m.bar(chrome,[s*1.046,.896,-1.94],[s*1.046,.896,-1.22],.019)
    for(const z of [-2.22,.477]){
      const x=(z<0?.982:1.154)*s,y=z<0?.754:.854
      m.box(chrome,x,y+.027,z,.042,.059,.093)
      m.bar(steel,[x,y+.059,z-.1],[x,y+.059,z+.1],.018)
    }
    m.oval(chrome,[[.858,.053,.116,.701,s*1.154],[.908,.061,.103,.701,s*1.154]],8)
    m.oval(s<0?starboard:port,[[.906,.054,.098,.701,s*1.154],[.941,.043,.064,.704,s*1.154]],8)
    m.bar(chrome,[.812+s*.158,.343,-2.668],[.812+s*.158,.357,-2.879],.019)
    m.bar(chrome,[.812+s*.158,.357,-2.879],[.812+s*.158,.065,-2.879],.019)
  }
  for(const y of [.086,.231])m.bar(steel,[.654,y,-2.88],[.97,y,-2.88],.015)
}

// Soft upholstery, the dashboard and the motor cowling all have a rounded
// rectangular footprint with a different taper and rake at each height.
function rim(x,y,z,w,d,shade=1,n=12){
  const round=f=>Math.sign(f)*sqrt(abs(f))
  return Array.from({length:n},(_,i)=>{
    const a=i*TAU/n
    return [x+w*round(cos(a)),y,z+d*round(sin(a)),24,24,shade]
  })
}

function seating(m,x,z,w,y,back){
  const pad=(h,dz,a,b,shade)=>rim(x,y+h,z+dz,w*a,b,shade)
  m.loft(vinyl,[pad(-.128,0,.91,.213,.54),pad(-.09,0,1,.25),pad(-.03,0,.989,.252),pad(0,0,.91,.221)])
  const seam=pad(back-.129,-.266,.993,.09)
  m.loft(saddle,[pad(-.077,-.206,.943,.085,.62),pad(.071,-.233,1,.091),seam])
  m.loft(vinyl,[seam,pad(back-.029,-.27,.955,.085),pad(back,-.279,.84,.053)])
  // Bolster piping and vertical channels stitched into the seat inserts.
  const n=w>.4?7:3
  for(let i=-n;i<=n;i++){
    const dx=w*.78*i/n
    m.bar(0xbaa78b,[x+dx,y+.001,z-.131],[x+dx,y+.001,z+.188],.005,4)
    m.bar(0x6e402f,[x+dx,y+.023,z-.313],[x+dx,y+back-.119,z-.355],.005,4)
  }
  m.bar(ivory,[x-w*.81,y+back-.129,z-.356],[x+w*.81,y+back-.129,z-.356],.006,5)
}

function cabin(m){
  const winds=m.far?m:(m.windows=new Model(true))
  const foot=outline([[1.125,.811,-.861],[1.137,.852,-.085],[1.088,1.082,.366],
    [.943,1.121,.517],[.28,1.136,.606],[0,1.135,.614]])
  const crown=outline([[1.125,.832,-.861],[1.043,1.192,-.318],[.979,1.389,-.014],
    [.818,1.466,.106],[.267,1.494,.219],[0,1.495,.225]])
  winds.patch(glass,[foot,crown])
  winds.patch(glass,[foot,crown],true)
  m.loft(enamel,[rim(0,.458,.312,1.053,.131,.4),rim(0,1.068,.38,1.089,.251)])
  m.loft(graphite,[rim(0,1.064,.37,1.088,.254),rim(0,1.142,.362,1.032,.227)])
  if(m.far){
    for(const s of sides)m.box(vinyl,s*seatX,1.031,seatZ-.254,.568,.491,.187)
    m.box(saddle,0,.837,-1.948,1.749,.364,.364)
    return
  }
  for(const row of [foot,crown]){
    for(let i=1;i<row.length;i++)m.bar(chrome,row[i-1],row[i],.017,6)
  }
  for(const i of [2,5,8])m.bar(steel,foot[i],crown[i],.018)
  for(const s of sides){
    const x=seatX*s
    m.oval(steel,[[.457,.145,.145,seatZ,x],[.488,.145,.145,seatZ,x],[.508,.061,.061,seatZ,x],
      [.695,.061,.061,seatZ,x],[.771,.152,.152,seatZ,x]],10)
    seating(m,x,seatZ,.306,.893,.422)
    m.box(saddle,x,.95,.15,.781,.16,.115)
    m.bar(chrome,[x-.223,1.036,.067],[x+.223,1.036,.067],.018)
    for(const t of sides)m.bar(chrome,[x+t*.223,1.036,.067],[x+t*.223,1.036,.18],.014)
  }
  m.loft(enamel,[rim(0,.446,-1.787,.853,.231,.5),rim(0,.638,-1.787,.873,.229)])
  seating(m,0,-1.777,.893,.767,.324)
  // Driver's console, instrument bezels, throttle and wheel.
  m.loft(graphite,[rim(seatX,1.119,.288,.362,.178),rim(seatX,1.276,.305,.327,.151),
    rim(seatX,1.304,.327,.29,.129)])
  for(const x of [seatX-.179,seatX,seatX+.179]){
    m.bar(chrome,[x,1.201,.187],[x,1.201,.106],.066,12)
    m.bar(black,[x,1.201,.112],[x,1.201,.104],.056,12)
    m.bar(ivory,[x,1.201,.098],[x-.019,1.236,.098],.004)
  }
  m.loft(graphite,[rim(-.935,.674,-.152,.141,.173),rim(-.929,.966,-.136,.088,.139)])
  m.bar(steel,[-.882,.957,-.161],[-.882,1.107,-.043],.018)
  m.bar(black,[-.917,1.107,-.043],[-.848,1.107,-.043],.033,8)
  m.bar(black,[seatX,1.185,.193],hub.toArray(),.041,8)
  m.joint('helm',hub.x,hub.y,hub.z)
  const pt=a=>[seatX+wheelRadius*cos(a),hub.y+wheelRadius*axle.z*sin(a),hub.z-wheelRadius*axle.y*sin(a)]
  for(let k=0;k<18;k++){
    m.bar(rubber,pt(k*TAU/18),pt((k+1)*TAU/18),.015,5)
    if(k===0||k===9||k===13)m.bar(chrome,hub.toArray(),pt(k*TAU/18),.011,5)
  }
  m.bar(steel,hub.toArray(),[seatX,hub.y+.011,hub.z-.026],.049,10)
  m.joint('base')
}

function motor(m){
  if(!m.far){
    m.box(steel,0,.411,-2.437,.392,.471,.103)
    for(const s of sides)m.bar(graphite,[s*.149,.213,-2.445],[s*.149,.486,-2.694],.046)
  }
  m.joint('motor',0,.402,-2.565)
  const shell=(h,w,d,z,shade)=>rim(0,h,z,w,d,shade,m.far?6:12)
  m.loft(graphite,[shell(-.503,.073,.142,-2.716),shell(.239,.15,.182,-2.726),
    shell(.424,.202,.234,-2.738),shell(.565,.287,.324,-2.778)])
  const cap=shell(.675,.302,.34,-2.788)
  m.loft(black,[shell(.553,.291,.327,-2.778),cap])
  m.loft(graphite,[cap,shell(.937,.303,.338,-2.789),shell(1.049,.26,.288,-2.76),
    shell(1.084,.179,.204,-2.756)])
  if(m.far)return
  m.loft(chrome,[shell(.651,.304,.342,-2.788),shell(.676,.305,.343,-2.788)])
  m.loft(paint,[shell(.691,.306,.347,-2.788),shell(.731,.308,.347,-2.789)])
  m.decal(0xffffff,[[.16,.878,-3.132],[-.16,.878,-3.132],[-.16,.796,-3.132],[.16,.796,-3.132]],517,667,488,120)
  for(const z of [-2.924,-2.865,-2.806,-2.747])m.box(black,0,1.086,z,.314,.009,.027)
  m.box(steel,0,.347,-2.88,.236,.104,.121)
}

export function boat(seed,far){
  return instantiate('boat',far,m=>{
    hull(m)
    if(!far)trim(m)
    cabin(m)
    motor(m)
  },{paint:finishes[seed%finishes.length]})
}

const reach=new T.Vector3(),elbow=new T.Vector3(),wrist=new T.Vector3(),axis=new T.Vector3()
const inverse=new T.Quaternion()

// Solve the two links in the shoulder's frame. The elbows hang down and
// outwards, and both hands continue to grip the rotating, inclined rim.
function grip(r,s,angle){
  const arm=r['arm'+s],forearm=r['elbow'+s]
  const a=angle+(s>0?.24:Math.PI-.24)
  const dy=wheelRadius*sin(a)
  reach.set(wheelRadius*cos(a),hub.y+dy*axle.z-.09,hub.z-dy*axle.y-seatZ)
  reach.sub(r.torso.position).applyQuaternion(inverse.copy(r.torso.quaternion).invert()).sub(arm.position)
  wrist.set(-.012*s,-.345,.04)
  const d=reach.length(),upper=forearm.position.lengthSq()
  const step=(upper+d*d-wrist.lengthSq())/(2*d)
  reach.divideScalar(d)
  elbow.set(.28*s,-1,0)
  elbow.addScaledVector(reach,-elbow.dot(reach)).setLength(sqrt(Math.max(0,upper-step*step)))
  elbow.addScaledVector(reach,step)
  reach.multiplyScalar(d).sub(elbow)
  arm.quaternion.setFromUnitVectors(axis.copy(forearm.position).normalize(),elbow.normalize())
  reach.applyQuaternion(inverse.copy(arm.quaternion).invert())
  forearm.quaternion.setFromUnitVectors(wrist.normalize(),reach.normalize())
}

export function animateBoat(group,time,speed,steer,occupied){
  const angle=-.582*steer
  group.rig.motor.rotation.y=-.52*steer
  group.rig.helm.quaternion.setFromAxisAngle(axle,angle)
  if(!occupied){
    if(group.pilot)group.pilot.visible=false
    return
  }
  if(!group.pilot){
    const pilot=group.pilot=person('player',0,false)
    pilot.position.set(seatX,.09,seatZ)
    for(const s of sides){
      pilot.rig['thigh'+s].rotation.x=-1.444
      pilot.rig['shin'+s].rotation.x=1.295
      pilot.rig['foot'+s].rotation.x=.149
    }
    group.add(pilot)
  }
  group.pilot.visible=true
  const r=group.pilot.rig,pace=Math.min(1,abs(speed)*.067)
  r.torso.rotation.set(.05+.065*pace+.012*sin(time*2.26),.082*steer,-.084*steer*pace)
  r.head.rotation.set(-.05-.049*pace,.254*steer+.047*sin(time*1.18),.052*steer*pace)
  for(const s of sides)grip(r,s,angle)
}
