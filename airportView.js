import * as T from 'three'
import {Kit,group,shadow,side,ink,alum,coal,ivory,brass,lagoon,screen,lettering,recycle} from './transitKit.js'
import {airports,terminalFixtures} from './airfields.js'
import {aircraftModel,poseAircraft} from './planeModel.js'
import {clockText} from './railway.js'
import {headingText} from './aerodynamics.js'
import {phaseNames} from './airTraffic.js'
const {cos,sin,PI,min,max,abs,hypot}=Math
const charcoal=0x354654,paint=0xfcf6d8,dark=0x30363d,steel=0x8b9da5,timber=0xb8814f
const airportRoot=(parent,a)=>group(parent,a.x,a.y,a.z,-a.angle)
function paving(a,root){
  const k=new Kit(root),L=a.length,W=a.width,exit=L*.5-85
  const stripe=(u,v,w,d,c=paint,y=.09)=>k.pad(c,u,y,v,w,d)
  k.pad(0xbac0be,0,.033,0,L+27,W+17,'slabs')
  k.pad(0xe7e5e1,0,.06,0,L,W,'tar')
  k.pad(0xc2c5c1,0,.051,a.taxi,L-146,22,'tar')
  k.pad(0xc8c9bc,a.hall.u,.032,a.taxi+(a.hall.v-a.taxi)/2,a.half*2+203,a.hall.v-a.taxi+20,'concrete')
  k.pad(0xbbc0bf,a.hall.u,.039,a.apron,a.half*2+186,(a.hall.v-a.taxi)*.774,'slabs')
  stripe(0,a.taxi,2*exit,.19,brass)
  for(const s of side){
    k.pad(0xc3c6c5,s*exit,.055,a.taxi/2,22,a.taxi,'tar')
    stripe(s*exit,a.taxi/2,.19,a.taxi,brass,.085)
    for(let j=0;j<4;j++)stripe(s*exit,W*.5+18+.48*j,22,.219,brass)
    stripe(0,s*(W*.5-1),L-4,.42)
    stripe(s*(L*.5-6),0,.78,W-3)
    for(let j=-6;j<=6;j++)if(j)stripe(s*(L*.5-24),j*W*.068,29,W*.039)
    for(const t of side){
      stripe(s*(L*.5-243),W*.236*t,43,5.2)
      for(const [x,n] of [[142,3],[353,2],[456,1]])for(let j=0;j<n;j++)stripe(s*(L*.5-x),(W*.198+j*1.7)*t,22,1.05)
    }
    const runway=a.runway[s<0?0:1]
    k.text(runway,s*(L*.5-64),.105,0,16,25,s*PI*.5,null,'#fffcf2',61,-PI*.5)
    for(let u=0;u<L*.5;u+=49){
      for(const v of side)k.post(0xe8f2ff,u*s,.164,v*(W/2+.8),.177,.182,'lamp',6)
      if(u<L*.5-112)stripe(s*(u+10.5),0,23,.825)
    }
    for(let j=-5;j<=5;j++){
      k.post(0x55ffc0,s*(L*.5-4),.111,j*W*.084,.13,.167,'lamp',6)
      k.post(0xff5244,s*(L*.5+2),.111,j*W*.084,.128,.171,'lamp',6)
    }
    for(let j=1;j<6;j++)for(let n=-1;n<=1;n++){
      const x=s*(L*.5+18*j)
      k.box(ink,x,.387,n*2.62,.115,.767,.115)
      k.box(0xffebb2,x,.776,n*2.62,.472,.211,.382,'lamp')
    }
    for(let j=0;j<4;j++){
      const x=s*(L*.5-185),v=s*(W/2+7+j*3.8)
      k.box(0xc33631,x,.492,v,1.23,.907,.891)
      k.box(j<2?0xfffbdc:0xff2922,x+s*.62,.625,v,.124,.419,.749,'lamp')
    }
    const pos=exit*s
    k.box(ink,pos+14,.648,W/2+18,4.84,1.18,.142)
    k.text('A   '+a.runway.join(' - '),pos+14,.655,W/2+18.081,4.769,1.12,0,'#9d2621','#fff9df',45)
    for(let j=0;j<L-154;j+=33)k.post(0x397df6,-exit+j,.181,a.taxi+11.2*s,.132,.188,'lamp',6)
    for(let j=0;j<17;j++){
      // Uneven rubber transfer fan at the touchdown zone.
      for(const t of side)stripe(s*(L/2-144-8.64*j),t*(2.55+1.17*sin(j*78.91)),61+56*cos(j*25.47),.141+.136*sin(j*95.2),0x3b4044,.073)
    }
  }
  for(const g of a.gates){
    stripe(g.u,(g.v+a.taxi)/2+8,.18,g.v-a.taxi+16,brass)
    stripe(g.u,g.v-4.96,4.9,.21,brass)
    for(const s of side)stripe(g.u+s*12.6,g.v,.18,24,paint)
    stripe(g.u,g.v+12,25.4,.16,paint)
    k.text('0'+g.number,g.u,.094,g.v+17,4.23,3.45,PI,'#293036','#ffcd4b',53,-PI*.5)
  }
  for(let i=0;i<35;i++){
    const u=a.hall.u-a.half-67+i*(2*a.half+134)/34
    stripe(u,a.hall.v-a.hall.half-8,2.2,.24,ivory)
  }
  for(const s of side)for(const g of a.gates.slice(0,2)){
    const front=a.hall.v-a.hall.half
    stripe(g.u+2.14*s,(front+a.apron+15)/2,.164,front-a.apron-15,ivory)
  }
  k.finish(false)
}
function controlTower(a,root){
  const {u:x,v:z}=a.tower
  const k=new Kit(group(root,x,0,z)),h=a.id==='PLU'?41:31
  k.post(0xc2c5bd,0,h*.5,0,5.6,h,'concrete',12,3.23)
  for(let j=0;j<12;j++){
    const a=j*PI/6,b=(j+1)*PI/6
    const pos=(a,r,y)=>[cos(a)*r,y,sin(a)*r]
    k.pipe(steel,pos(a,5.61,.18),pos(a,3.22,h),.157,'metal')
    k.quad(pos(a,5.85,h+.5),pos(b,5.85,h+.5),pos(b,7.39,h+5.1),pos(a,7.39,h+5.1),0x386078,'window')
    k.pipe(alum,pos(a,5.91,h+.56),pos(a,7.41,h+5.2),.152,'metal')
    k.box(0x1b3244,cos(a)*4.96,h+1.13,sin(a)*4.96,1.33,1.21,.78,'paint',PI/2-a)
  }
  k.post(ink,0,h-1.6,0,3.13,3.94,'paint',12,6.92)
  k.post(0xcfdbd8,0,h+.32,0,7.73,.594,'metal',12)
  k.post(0x305065,0,h+5.27,0,8.2,.66,'metal',12)
  k.post(ivory,0,h+5.748,0,8.281,.371,'paint',12)
  k.post(steel,0,h+7,0,3.42,2.23,'solid',12)
  for(const s of side){
    k.post(ink,s*2.76,h+9.3,1.16,.062,8.2,'metal',6)
    k.post(0xff4337,s*2.76,h+13.45,1.16,.127,.22,'lamp',6)
  }
  k.post(coal,0,h+9,0,.234,5.04,'metal')
  const radar=group(k.parent,0,h+11,0)
  const aerial=new Kit(radar)
  aerial.box(0xbb4938,0,0,0,5.4,1.69,.88)
  aerial.box(ivory,0,0,.437,5.11,1.46,.124)
  aerial.finish()
  k.finish()
  const shed=new Kit(group(root,a.shed.u,0,a.shed.v))
  shed.box(0xa1a6a1,0,6.6,0,62,13.2,38,'concrete')
  for(let i=-30;i<=30;i+=2.5){
    shed.box(0x73858a,i,6.63,-19.082,.171,13.23,.247,'metal')
    shed.box(0x394556,i,9.64,-19.147,2.317,2.471,.246,'paint')
    shed.box(0xd4d8d3,i,13.3,0,.221,.264,39)
  }
  shed.box(0x305d62,0,13.41,-19.351,62.51,1.13,1.13,'paint')
  shed.text('AEROLUCE    /    ENGINEERING',0,11.737,-19.76,26,1.79,PI,'#125960','#faf7ee',43)
  shed.finish()
  return radar
}
function terminal(a,root){
  const W=a.half,H=a.hall.half,h=a.id==='PLU'?12.2:9.7
  const k=new Kit(group(root,a.hall.u,0,a.hall.v))
  k.box(0xe1e1d8,0,-.024,0,W*2+3,.172,H*2+6,'concrete')
  k.pad(0xfffaea,0,.067,0,W*2,H*2,'deck')
  k.pad(0xcacbc4,0,.078,H+8,W*2+65,13.5,'slabs')
  for(const b of terminalFixtures(a)){
    const {u:x,v:z,w,d}=b
    if(b.kind==='glass'){
      const sideWall=w<d,N=Math.ceil(Math.max(w,d)/3.21)
      k.box(0x568697,x,h/2,z,w,h,d,'glass')
      for(let j=0;j<=N;j++){
        const u=x+(sideWall?0:(j/N-.5)*w),v=z+(sideWall?(j/N-.5)*d:0)
        k.box(0x395464,u,h*.5,v,.184,h,.187,'metal')
      }
      for(let y=.4;y<h;y+=2.59)k.box(0x435561,x,y,z,w+.01,.123,d+.01,'metal')
      k.box(0x839398,x,.192,z,w,.386,d)
    }else if(b.kind==='column'){
      k.post(0x889fa6,x,h*.5,z,.51,h,'metal',16,.419)
      k.post(alum,x,.471,z,.56,.942,'metal',16)
    }else if(b.kind==='seats'){
      k.box(0x565b64,x,.332,z,w,.15,.264,'metal')
      for(let i=0;i<12;i++){
        const u=x+(i-5.5)*.728,s=z<0?1:-1
        k.box(0x225065,u,.535,z,.677,.143,.619,'upholstery')
        k.box(0x18536c,u,.857,z+s*.325,.677,.687,.125,'upholstery',0,0,s*.15)
        k.box(0xa8bfbe,u+.341,.773,z,.043,.048,.599,'metal')
        if(i%3===1)k.box(steel,u,.208,z,.138,.422,.581,'metal')
      }
      shadow(k,x,.081,z,11,2.2)
    }else if(b.kind==='bags'){
      k.box(0x6c7376,x,.343,z,w,.68,d,'metal')
      k.box(0x192732,x,.687,z,w-.164,.054,d-.143)
      for(let j=0;j<w;j+=.52)k.box(0x475158,x-w/2+j,.719,z,.031,.011,d-.185)
      k.box(alum,x,.807,z,w-2,.262,1.02,'metal')
      k.text('02    /    BAGGAGE CLAIM',x,2.966,z+1.5,8.7,1,0,'#163646','#ffce56',44)
    }else{
      const cafe=b.kind==='coffee',shop=b.kind==='shop',name=cafe?'CAFFÈ    PORTO':shop?'RIVIERA   /   MARKET':b.kind==='gate'?'GATE   0'+(x<0?1:2):'AEROLUCE    /    CHECK IN'
      k.box(cafe?timber:ink,x,.606,z,w,1.223,d,'deck')
      k.box(0xd0c7b3,x,1.246,z,w+.194,.105,d+.103)
      k.box(ink,x,3.133,z,w,.844,d+.03)
      for(const s of side)k.text(name,x,3.13,z+s*(d/2+.032),w-.133,.783,s>0?0:PI,cafe?'#72422a':'#112e40','#ffda85',39)
      for(let u=-w/2+1;u<w/2;u+=2.76){
        k.post(steel,x+u,1.489,z,.041,.445,'metal')
        k.box(ink,x+u,1.699,z,.661,.448,.099)
        k.box(0x416c77,x+u,1.7,z+.054,.614,.358,.016,'lamp')
      }
    }
  }
  for(const s of side){
    for(const x of [-W*.485,0,W*.485]){
      const z=s*H,gate=x<0?'1   /   PILOT':'2   /   FLIGHTS'
      k.box(0x2f4852,x,(h+3.44)/2,z,6.22,h-3.44,.34,'glass')
      k.box(ink,x,3.639,z,6.414,.842,1.183)
      for(const f of side)k.text(f*s>0?(s>0?'DEPARTURES':'ARRIVALS'):s>0?'EXIT   /   METRO':x?gate:'TO AIRCRAFT',x,3.639,z+f*.613,6.223,.779,f>0?0:PI,'#102e3d','#ffda78',43)
      for(const side of [-1,1])k.box(ink,x+side*3.03,1.747,z,.202,3.496,1.31,'metal')
      k.pad(0x36545d,x,.085,z,5.83,3.71,'upholstery')
    }
    k.box(0x134353,0,h-1.33,s*(H+.45),W*2+2,2.745,1.31,'paint')
    k.box(brass,0,h-2.771,s*(H+.848),W*2+2.08,.123,1.158,'lamp')
    k.text(a.name.toUpperCase()+'      /      '+a.id,0,h-1.343,s*(H+1.127),min(37,W*.772),2.243,s>0?0:PI,'#134353','#ffffff',48)
    k.box(0x748286,0,5.67,s*(H+4.32),W*2+.95,.392,9.234,'metal')
    for(let j=-5;j<=5;j++){
      const x=W*j/5.36
      k.pipe(steel,[x,h-.71,s*(H+.607)],[x,5.737,s*(H+8.67)],.062,'metal',6)
      k.box(0xfff2ca,x,5.45,s*(H+4.294),4.201,.05,.155,'lamp')
    }
    for(const d of [-1,1]){
      const u=W*.485*d
      k.pad(0xffbd4e,u+1.14*d,.089,H*s*.516,.12,H-.811)
    }
    k.box(0x30546a,s*(W-1.11),4.816,0,.39,1.83,24)
    k.text('AEROLUCE',s*(W-1.338),4.807,0,16.33,1.728,-s*PI/2,'#165e65','#f5f6e8',45)
  }
  for(let i=-7;i<=7;i++){
    const x=W*i/7
    for(const a of side){
      k.pipe(steel,[x,h-.112,0],[x,h+1.567,H*a],.204,'metal',8)
      k.pipe(steel,[x,h-1.419,0],[x,h+.09,H*a],.124,'metal',8)
      for(let j=0;j<9;j++)k.pipe(steel,[x,h-.15+j*.178,H*a*j/9],[x,h-1.21+j*.144,H*a*(j+1)/9],.064,'metal',5)
    }
    if(i!==0)k.box(0xfff6e5,x,h-1.742,0,.116,.052,H*1.722,'lamp')
  }
  for(const a of side){
    k.box(0xc5c7be,0,h+.838,H*.5*a,W*2+3.82,.361,H+1.8,'metal',0,0,-a*Math.atan(1.71/H))
    for(let j=0;j<22;j++)k.box(timber,0,h+.387+j*.072,(j+.5)*H/22*a,W*2,.109,.211,'deck')
  }
  k.box(ink,0,4.367,-7.61,8.613,2.729,.347)
  k.finish()
  return screen(k.parent,0,4.368,-7.425,8.375,2.493,0,1024,320)
}
function board(image,a,traffic){
  const sec=Math.floor(traffic.time)
  if(image.last===sec)return
  image.last=sec
  const {ctx:c,map}=image,d=traffic.departure(a),manual=traffic.planes.find(p=>p.home===a&&!p.service&&p.phase==='stand')
  c.fillStyle='#0d2637';c.fillRect(0,0,1024,320)
  lettering(c,'DEPARTURES    /    '+a.id,27,40,35,'#ffce69')
  lettering(c,clockText(sec),995,40,37,'#f7f1d8',600,'right')
  for(const i of [0,1]){
    const y=112+i*89
    c.fillStyle='#193d4e';c.fillRect(0,y-35,1024,74)
    lettering(c,i?d.number:'PILOT',25,y,31)
    lettering(c,i?d.to.name:manual?.registration||'Away',217,y,32,'#edf9f6',600,'left',346)
    lettering(c,'G'+(i+1),621,y,34,'#ffdc81')
    lettering(c,i?(d.wait!==null?clockText(sec+d.wait):'Inbound'):'Free flight',998,y,32,'#96e6cf',600,'right')
  }
  lettering(c,'METRO    /    AIRPORT  EXPRESS       •       EXIT THROUGH ARRIVALS',24,286,23,'#bcd7d8')
  map.needsUpdate=true
}
export function airportView(scene,game){
  const world=group(scene),sites=new Map(),fleet=new Map(),shadowPlanes=new Map()
  world.userData.waterSolid=false
  const eye=new T.Vector3(),look=new T.Vector3()
  function update(p){
    const t=game.transport,traffic=t.aviation
    for(const a of airports){
      const q=a.local(p.x,p.z)
      const near=abs(q.u)<a.length*.5+680&&abs(q.v)<1034||t.plane&&hypot(q.u,q.v)<2900
      if(!near){
        const old=sites.get(a)
        if(old){recycle(old.root);sites.delete(a)}
        continue
      }
      if(!sites.has(a)){
        const root=airportRoot(world,a)
        paving(a,root)
        sites.set(a,{root,radar:controlTower(a,root),image:terminal(a,root)})
      }
      const info=sites.get(a)
      info.radar.rotation.y=traffic.time*.62
      board(info.image,a,traffic)
    }
    for(const [a,r] of fleet)if(!traffic.planes.includes(a)||hypot(a.x-p.x,a.z-p.z)>(t.plane?1560:660)){
      recycle(r.root);recycle(r.shade);fleet.delete(a)
    }
    for(const a of traffic.planes){
      const d=hypot(a.x-p.x,a.z-p.z)
      if(d>(t.plane?1310:588))continue
      let r=fleet.get(a)
      if(!r||!r.close&&d<152||r.broken&&!a.damage){
        if(r){recycle(r.root);recycle(r.shade)}
        r=aircraftModel(a,d<190)
        world.add(r.root)
        const k=new Kit(group(world))
        shadow(k,0,.005,0,5.3,21);shadow(k,0,.007,.311,23.5,5.93)
        r.shade=k.finish(false)
        fleet.set(a,r)
      }
      poseAircraft(r,a,traffic.time,a===t.plane&&t.airView===1)
      r.broken=!!a.damage
      r.shade.visible=a.agl<13&&!a.ditch&&!a.lost&&game.world.shore(a.x,a.z)>0
      if(r.shade.visible){
        r.shade.position.set(a.x,game.world.height(a.x,a.z)+.11,a.z);r.shade.rotation.y=a.yaw
        r.shade.scale.setScalar(1+a.agl*.062)
      }
    }
  }
  function camera(cam){
    const t=game.transport,a=t.plane,view=t.airView
    game.hideAvatar=true
    const yaw=game.camYaw+(game.keys.has('KeyC')?PI:0),pitch=game.pitch
    const root=fleet.get(a).root
    if(view===0){
      const len=game.keys.has('KeyZ')?42:24
      const angle=max(.116,min(1.16,pitch))
      cam.position.set(a.x-len*sin(yaw)*cos(angle),a.y+1.215+len*sin(angle),a.z-len*cos(yaw)*cos(angle))
      cam.lookAt(a.x,a.y+.35,a.z)
    }else{
      const rel=yaw-a.yaw,tilt=view===1?pitch+.117:pitch
      if(view===1)eye.set(.387,.374,4.716)
      else if(view===2)eye.set(.756,.173,-1.659)
      else eye.set(0,.363,t.airWalk)
      const dir=rel+(view===2?1.613:0)
      look.set(sin(dir),-Math.tan(tilt),cos(dir)).add(eye)
      root.updateMatrixWorld()
      cam.position.copy(eye.applyMatrix4(root.matrixWorld))
      cam.lookAt(look.applyMatrix4(root.matrixWorld))
      cam.rotateZ(-a.bank*cos(dir)+a.pitch*sin(dir))
    }
  }
  return {update,camera}
}
