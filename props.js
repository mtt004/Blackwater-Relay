import {firstPost,postSpacing,postOffset} from './structures.js'
import {entranceApproach} from './railNetwork.js'
import {airfieldReserve} from './airfields.js'
import {waveHeight} from './ocean.js'
import {reflectable} from './reflection.js'
import * as T from 'three'
import {addFields} from './farmstead.js'
import {crops} from './crops.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {random,height,shore,beachLine} from './world.js'
import {canvasMap} from './streets.js'
import {plant,plantMaterials,vegetation,atlasUv} from './plants.js'
import {tile} from './plantAtlas.js'
import {floorAt} from './contact.js'
import {signalSite} from './junctions.js'
import {beachSet,parasol} from './beach.js'
import {seafront,fitPier} from './seafront.js'
const {sin,cos,PI}=Math
const tau=PI*2
function model(type,far=false){
  const list=[]
  const rng=random(1642)
  function shape(geometry,x,y,z,color,rx=0,ry=0,rz=0,grain=color===wood?tile.wood:tile.plain){
    let g=geometry.index?geometry.toNonIndexed():geometry
    g.rotateX(rx);g.rotateZ(rz);g.rotateY(ry);g.translate(x,y,z)
    const c=new T.Color(color),a=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<a.length;i+=3)c.toArray(a,i)
    g.setAttribute('color',new T.BufferAttribute(a,3))
    const coords=g.getAttribute('uv')||new T.BufferAttribute(new Float32Array(g.attributes.position.count*2),2)
    const offset=grain===tile.wood?rng()*.5:0
    for(let i=0;i<coords.count;i++){
      if(type.startsWith('limit')){
        if(geometry.type!=='CircleGeometry')coords.setXY(i,.018,.018)
      }else{
        const u=coords.getY(i),v=coords.getX(i)
        coords.setXY(i,...atlasUv(grain,offset+u*(1-offset),offset>.22?1-v:v))
      }
    }
    g.setAttribute('uv',coords)
    list.push(g)
  }
  const box=(x,y,z,w,h,d,c,rx,ry,rz)=>shape(new T.BoxGeometry(w,h,d),x,y,z,c,rx,ry,rz)
  const cyl=(x,y,z,a,b,h,c,n=8,rx,ry,rz)=>shape(new T.CylinderGeometry(a,b,h,n),x,y,z,c,rx,ry,rz)
  const ball=(x,y,z,a,b,d,c,detail=0)=>shape(new T.IcosahedronGeometry(1,detail).scale(a,b,d),x,y,z,c)
  const iron=0x314048,light=0xf9f4d8,wood=0xb37246,zinc=0x9caaa8
  if(type.startsWith('limit')){
    cyl(0,1.35,0,.045,.053,2.7,zinc)
    cyl(0,.19,0,.07,.092,.43,iron)
    cyl(0,2.52,.069,.468,.468,.048,0x525d60,28,PI/2)
    shape(new T.CircleGeometry(.45,32),0,2.52,.095,0xffffff)
    for(const h of [2.35,2.69])box(0,h,.007,.52,.047,.069,zinc)
  }else if(type==='marker'){
    box(0,.45,0,.16,1.09,.16,0xd2cfc1)
    box(0,.074,0,.187,.18,.198,0x54585a)
    box(0,.8,0,.17,.28,.17,iron)
    box(0,.8,0,.086,.158,.18,0xff7623)
    box(0,.965,0,.16,.12,.17,light,.18)
  }else if(type==='cargo'||type==='freight'){
    const tint=type==='cargo'?0xa54b33:0x31657b
    box(0,1.2,0,2.4,2.65,6,tint)
    for(const s of [-1,1]){
      for(let i=-5;i<=5;i++)box(1.2*s,1.2,i*.52,.055,2.49,.16,tint)
      for(let i=-1;i<=1;i++)box(i*.87,1.2,3*s,.065,2.55,.07,iron)
      box(-.76,1.91,3.04*s,.39,.32,.06,light)
    }
  }else if(type==='lamp'||type==='signal'){
    const y=type==='lamp'?6.25:3.75
    cyl(0,y/2,0,.053,.1,y+.15,iron)
    cyl(0,.39,0,.127,.176,.86,iron,10)
    cyl(0,.82,0,.102,.163,.14,0x465057,10)
    cyl(0,.75,0,.152,.152,.068,iron,10)
    cyl(0,.17,0,.19,.214,.16,0x465057,12)
    cyl(0,y-.98,0,.092,.092,.07,0x737b7d,10)
    box(0,.51,.132,.132,.32,.039,0x455051)
    if(type==='lamp'){
      cyl(0,y+.18,.67,.05,.05,1.56,iron,6,1.28)
      cyl(0,y-.11,.49,.029,.029,1.21,iron,5,.96)
      cyl(0,y+.07,0,.087,.087,.26,iron,8)
      box(0,y+.443,1.48,.425,.142,.83,iron,.07)
      box(0,y+.405,1.48,.46,.049,.85,0x69716d,.07)
      box(0,y+.35,1.47,.365,.072,.712,light,.07)
    }else{
      box(0,3.22,.068,.55,1.28,.082,iron)
      box(0,3.2,.12,.45,1.16,.32,0x20292b)
      for(let i=-1;i<2;i++){
        cyl(0,3.2+i*.35,.29,.133,.133,.04,0x121b23,10,PI/2)
        shape(new T.CylinderGeometry(.131,.154,.196,8,1,true,-PI/2,PI),0,3.2+i*.35,.387,iron,-PI/2)
      }
    }
  }else if(type==='bench'){
    for(let x of [-.77,.77]){
      box(x,.16,0,.195,.092,.576,iron)
      for(let s of [-1,1])box(x,.332,.131*s,.082,.476,.074,iron,-s*.3)
      box(x,.527,0,.112,.054,.563,iron)
      box(x,.824,-.233,.071,.672,.062,iron,-.1)
      shape(new T.TorusGeometry(.219,.026,5,10,PI),x,.61,0,iron,0,PI/2)
      for(let i=0;i<3;i++)cyl(x,.746+i*.14,-.142-.014*i,.015,.015,.038,zinc,6,PI/2)
    }
    for(let i=0;i<4;i++)box(0,.588,.14*i-.21,1.96,.059,.12,wood)
    for(let i=0;i<3;i++)box(0,.75+.14*i,-.175-.014*i,1.96,.114,.049,wood,-.1)
  }else if(parasol(type)){
    beachSet(type,far,{box,cyl,shape,wood,iron,light,zinc})
  }else if(type==='shade'){
    cyl(0,1.24,0,.038,.04,2.66,wood)
    for(let i=0;i<12;i++){
      const tint=i%2?light:0xb43b27
      shape(new T.CylinderGeometry(.045,1.47,.41,4,1,true,i*PI/6,PI/6),0,2.43,0,tint)
      shape(new T.CylinderGeometry(1.468,1.49,.129,4,1,true,i*PI/6,PI/6),0,2.164,0,tint)
    }
    cyl(0,2.72,0,.059,.084,.145,iron)
    cyl(0,.877,0,.52,.52,.062,light,24)
    cyl(0,.851,0,.529,.526,.034,iron,24)
    for(const s of [-1,1]){
      cyl(s*.283,.916,.066,.096,.098,.015,light,12)
      cyl(s*.283,.961,.066,.055,.048,.081,s===1?0x205773:0xcf783d,10)
      cyl(s*.283,1.003,.066,.047,.047,.004,0x4a301f,10)
    }
    for(const s of [-1,1]){
      for(let i=0;i<5;i++)box(s*.868,.565,(i-2)*.092,.451,.041,.08,wood)
      for(let i=0;i<3;i++)box(s*(1.106+.013*i),.818+i*.102,0,.038,.081,.465,wood,0,0,-.124*s)
      for(const q of [-1,1]){
        box(s*.844,.516,q*.202,.497,.049,.039,iron)
        cyl(s*.674,.322,q*.203,.019,.025,.471,iron,6,0,0,-.112*s)
        cyl(s*1.097,.586,q*.203,.02,.023,.994,iron,6,0,0,-.126*s)
      }
    }
  }else if(type==='pier'){
    const beam=(x,y,width,thick,color)=>{
      for(const [a,b] of [[-27.5,-22.5],[-22.5,-12.5],[-12.5,27.5]])
        box(x,y,(a+b)/2,width,thick,b-a,color)
    }
    beam(0,1.23,6.16,.35,0x50392b)
    const plank=new T.PlaneGeometry(3.104,.292)
    for(let i=-90;i<=90;i++){
      const seam=[-.6,1.15,0,.68,-1.15][(i+90)%5]
      for(const side of [-1,1]){
        const g=plank.clone().scale(1-seam*side/3.12,1,1)
        const color=[0xc89b79,0xd2ac84,0xcba887,0xbf9674,0xbb8e67][Math.floor(rng()*5)]
        shape(g,side*1.56+seam*.5,1.457,i*.304,color,-PI/2,0,0,tile.wood)
      }
    }
    for(const s of [-1,1]){
      beam(3.098*s,1.405,.101,.131,wood)
      beam(2.69*s,1.455,.112,.015,0x755642)
      for(let i=-26;i<=26;i+=2)box(2.69*s,1.465,i,.061,.01,.069,0xa79074)
    }
    for(let s of [-1,1])for(let i=firstPost;i<28;i+=postSpacing){
      shape(new T.CylinderGeometry(.16,.17,2.39,12),postOffset*s,.68,i,0x946f56,0,0,0,tile.bark)
      box(postOffset*s,1.04,i,.24,.27,6,0x74513a)
      cyl(postOffset*s,1.88,i,.17,.17,.16,light,12)
      cyl(postOffset*s,1.785,i,.173,.171,.036,iron,12)
      cyl(postOffset*s,1.59,i,.174,.176,.053,0xe76c3c,12)
      cyl(postOffset*s,1.1,i,.182,.184,.101,iron,12)
      if((i+26)%12)continue
      shape(new T.TorusGeometry(.268,.087,6,14),3.17*s,.61,i,0x2e3032,0,PI/2)
      cyl(3.17*s,1.124,i,.022,.026,.51,0x90704d,5)
      box(postOffset*s,1.732,i,.067,.067,.61,zinc)
    }
  }else if(type==='sloop'){
    const hull=new T.CylinderGeometry(1.7,1.12,1.29,14).scale(.93,1,2.73)
    shape(hull,0,.37,0,0xfbf6e9)
    shape(new T.CylinderGeometry(1.52,1.42,.21,14).scale(.945,1,2.81),0,.48,0,0x214556)
    box(0,1.13,0,2.12,.51,4.1,0xeae8de)
    box(0,1.51,0,1.75,.38,3.25,0x344552)
    box(0,1.74,0,1.96,.14,3.39,light)
    cyl(0,6.89,.7,.043,.082,10.8,light)
    cyl(0,2.46,-1.3,.066,.066,4.2,light,6,PI/2)
    cyl(0,6.46,2.54,.019,.019,11.56,light,4,-.321)
    cyl(0,6.46,-1.58,.019,.019,11.56,light,4,.405)
    for(const jib of [false,true])for(let i=0;i<12;i++){
      const xyz=[]
      const sail=(u,v)=>{
        const depth=(1-v)*(jib?2.96:4.06)
        xyz.push(sin(u*PI)*depth*.105,(jib?2:2.54)+v*9.4,.7+(jib?1:-1)*(.12+depth*u))
      }
      for(let j=0;j<6;j++){
        const u=j/6,v=i/12,b=(i+1)/12,r=(j+1)/6
        sail(u,v);sail(r,v);sail(u,b)
        if(i<11){sail(u,b);sail(r,v);sail(r,b)}
      }
      const cloth=new T.BufferGeometry()
      cloth.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
      cloth.computeVertexNormals()
      shape(cloth,0,0,0,i===1||i===2?(jib?0x265776:0xd76936):light)
    }
    for(const s of [-1,1]){
      for(const z of [-2,-1,0,1,2]){
        cyl(s*(1.46-.037*z*z),.85,z,.099,.099,.155,iron,7,0,0,PI/2)
      }
    }
  }else if(type==='campanile'){
    box(0,13,0,8.4,32,8.4,0xc67b52)
    for(let y of [1,23,29,36]){
      box(0,y,0,9.25,.57,9.25,0xf7e3b7)
      box(0,y-.48,0,8.87,.39,8.87,0xe5c28f)
    }
    for(let i of [-1,1]){
      for(let j of [-1,1]){
        box(i*3.86,17,j*3.86,.91,37,.91,0xf6deb0)
        box(i*3.68,35.4,j*3.68,1.62,1.3,1.62,0xefd6a9)
        for(let y of [9,14,19]){
          box(i*.59,y,j*4.21,.45,2,.1,iron)
          box(j*4.21,y,i*.59,.1,2,.45,iron)
        }
      }
      for(let axis of [0,1]){
        const x=axis?i*4.22:0,z=axis?0:i*4.22
        cyl(x,26,z,2.13,2.13,.24,0xf9eac8,24,PI/2,axis*PI/2)
        for(let k=0;k<12;k++){
          const a=k*PI/6
          box(x+(axis?i*.13:sin(a)*1.85),26+cos(a)*1.85,z+(axis?sin(a)*1.85:i*.13),.17,.18,.17,iron)
        }
        box(x*1.046,26.58,z*1.046,.15,1.6,.15,iron,0,axis*PI/2,.45)
        box(x*1.046,26.19,z*1.046,.14,1.14,.14,iron,0,axis*PI/2,-1.19)
      }
    }
    cyl(0,33,0,.76,1.65,2.6,0x906136,14)
    cyl(0,36.56,0,4.55,6.36,1.01,0x387269,4,0,PI/4)
    cyl(0,41.24,0,.16,4.8,8.46,0x477f74,4,0,PI/4)
    ball(0,45.46,0,.42,.42,.42,0xd4a35c,1)
    cyl(0,46,0,.052,.063,2,iron)
  }else if(type==='lighthouse'){
    cyl(0,1,0,4,5,4,0xb9a891,16)
    for(let i=0;i<5;i++)cyl(0,i*4+5,0,3-i*.24,3.24-i*.24,4,i%2?0xad3930:light,20)
    cyl(0,23.15,0,2.9,2.9,.38,iron,20)
    cyl(0,24.58,0,1.68,1.68,2.6,0x84a8af,12)
    cyl(0,26.4,0,.24,2.35,1.66,0x9f3226,16)
    for(let i=0;i<12;i++)cyl(1.7*sin(i*PI/6),24.5,1.7*cos(i*PI/6),.064,.064,2.8,iron,5)
  }else if(type==='crane'){
    for(const s of [-1,1]){
      box(0,11,3*s,1.35,26,1.3,0xc46133,s*.16)
      box(0,28,8*s,.25,20,.25,iron,s*1.03)
    }
    box(0,28,0,1.5,10,1.5,0xef8737)
    box(0,24,6,1.63,1.7,46,0xd46a2f)
    box(0,23,-14,3,4,5,0x6d6e62)
    box(0,22,2,2.4,3.4,3.2,light)
    box(0,22.6,2,2.47,1.14,3.23,0x344858)
    box(0,17,21,.1,13,.1,iron)
  }
  const geometry=mergeGeometries(list)
  return type==='pier'?fitPier(geometry):geometry
}

export function streetLife(scene,w,sim){
  const rand=random(2997),items={},signals=[]
  w.lamps=[]
  w.benches=[]
  w.signals=signals
  const plants=plantMaterials()
  const cropRows=crops(scene,plants,w)
  const mat=new T.MeshLambertMaterial({map:plants.map,vertexColors:true,side:T.DoubleSide})
  const dummy=new T.Object3D()
  const obstacles=new Map(),approaches=new Map()
  // Keep the full width of each stair flight plus the pavement in front
  // clear before either a prop mesh or its obstacle/seat is registered.
  for(const a of w.entrances||[]){
    const {x,z}=a.entry
    for(let i=Math.floor((x-10)/48);i<=Math.floor((x+10)/48);i++)
      for(let j=Math.floor((z-10)/48);j<=Math.floor((z+10)/48);j++){
        const key=i*1000+j
        if(!approaches.has(key))approaches.set(key,[])
        approaches.get(key).push(a)
      }
  }
  function slope(object,x,z,yaw){
    const s=sin(yaw),c=cos(yaw)
    object.rotation.set(-Math.atan((w.height(x+s,z+c)-w.height(x-s,z-c))*.5),yaw,
      Math.atan((w.height(x+c,z-s)-w.height(x-c,z+s))*.5),'YXZ')
  }
  function place(type,x,z,yaw=0,scale=1,y=height(x,z)){
    if(type!=='signal'&&entranceApproach(x,z,1.15))return
    if(type!=='signal'&&airfieldReserve(x,z,5))return
    const doors=approaches.get(Math.floor(x/48)*1000+Math.floor(z/48))
    if(doors&&type!=='signal')for(const a of doors){
      const dx=x-a.x,dz=z-a.z,u=dx*a.c-dz*a.s,v=dx*a.s+dz*a.c
      const r=(type==='bench'||type==='shade'?1.62:.82)*scale
      if(Math.abs(u)<a.half+.38+r&&v>a.front-1.9-r&&v<a.outer+5+r)return
    }
    if(type==='lamp')w.lamps.push({x,y,z,yaw,scale})
    if(parasol(type)){
      y=floorAt(w,x,z).y
      slope(dummy,x,z,yaw)
      const c=cos(yaw),s=sin(yaw)
      for(const u of [-1.082,1.082])for(const n of [-.62,0,.62]){
        const v=.287+n+Math.sign(u)*.21*(type==='beach'?1:-1)
        obstacle(x+(c*u+s*v)*scale,z+(-s*u+c*v)*scale,.406*scale)
      }
    }else if(type==='bench'||type==='pot'||type==='shade'){
      const foot=type==='bench'?.13:type==='pot'?.05:.094
      y=floorAt(w,x,z).y-foot
      if(type==='shade')for(const s of [-1,1])obstacle(x+s*.87*cos(yaw),z-s*.87*sin(yaw),.29)
      slope(dummy,x,z,yaw)
    }else dummy.rotation.set(0,yaw,0)
    dummy.position.set(x,y,z);dummy.scale.setScalar(scale);dummy.updateMatrix()
    ;(items[type]??=[]).push({x,z,m:dummy.matrix.clone()})
    if(type==='bench')w.benches.push({x,z,yaw,y:y+.618,
      approach:{x:x+1.055*sin(yaw),z:z+1.055*cos(yaw)}})
    const r=({fir:.23,oak:.33,limestone:1.85,vine:.81,palm:.21,pine:.21,cypress:.24,lighthouse:3.85,pot:.43,bench:.6,lamp:.09,signal:.13,shade:.56,beach:.18,coral:.18,furled:.18,crane:3})[type]
    if(type==='cargo'||type==='freight'){
      for(const dz of [-1.85,0,1.85])obstacle(x,z+dz,1.24)
    }
    if(!r)return
    const high=({fir:11,oak:9.4,limestone:2.1,vine:1.36,palm:10.2,pine:8.95,cypress:8.2,lighthouse:24,pot:.83,bench:1.02,lamp:6.3,signal:4.5,shade:2.67,beach:2.25,coral:1.8,furled:2.44,crane:13})[type]||1.8
    obstacle(x,z,r*scale,y+high*scale)
  }
  function obstacle(x,z,r,top=w.height(x,z)+1.9){
    const item={x,z,r,top}
    for(const key of new Set([-6,6].flatMap(a=>[-6,6].map(b=>Math.floor((x+a)/48)*1000+Math.floor((z+b)/48))))){
      if(!obstacles.has(key))obstacles.set(key,new Set())
      obstacles.get(key).add(item)
    }
  }
  w.airProps=(x,z,r,out)=>{
    for(let i=Math.floor((x-r)/48);i<=Math.floor((x+r)/48);i++)
      for(let j=Math.floor((z-r)/48);j<=Math.floor((z+r)/48);j++){
        const list=obstacles.get(i*1000+j)
        if(list)for(const o of list)if((x-o.x)**2+(z-o.z)**2<(r+o.r)**2)out.add(o)
      }
  }
  w.propTop=(x,z,r)=>{
    const list=obstacles.get(Math.floor(x/48)*1000+Math.floor(z/48))
    let y=-Infinity
    if(list)for(const o of list)if(o.top>y&&(x-o.x)**2+(z-o.z)**2<(r+o.r)**2)y=o.top
    return y
  }
  w.obstacle=(x,z,r)=>{
    const list=obstacles.get(Math.floor(x/48)*1000+Math.floor(z/48))
    if(list)for(const o of list)if((x-o.x)**2+(z-o.z)**2<(r+o.r)**2)return true
    return false
  }
  for(const road of w.roads){
    const {points,width,style}=road
    const h=width/2
    for(const side of [-1,1]){
      const node=side===1?road.a:road.b
      if(sim.outgoing[node].length>=3){
        const site=signalSite(w,road,side,signals)
        if(site){
          const {x,z,yaw}=site
          site.y=floorAt(w,x,z).y
          place('signal',x,z,yaw,1,site.y)
          signals.push(site)
        }
      }
      const at=(p,l)=>[p.x+cos(p.yaw)*l*side,p.z-sin(p.yaw)*l*side]
      for(let d=15;d<road.length-12;d+=style==='shop'?12:18){
        const p=points.find(p=>p.d>=d)
        let [x,z]=at(p,h+.78)
        if(Math.hypot(x-w.spawn.x,z-w.spawn.z)<4||w.solid(x,z,1)||w.nearest(x,z).road!==road)continue
        const index=Math.round((d-15)/(style==='shop'?12:18))
        const angle=p.yaw-PI/2*side
        if(road.rural&&w.clearOfRoads(x,z,.42))place('marker',x,z,p.yaw,1,floorAt(w,x,z).y)
        const kind=index%3===1?'lamp':road.zone?'oak':style==='coast'||style==='shop'?'palm':style==='villa'?'cypress':'pine'
        if(!road.rural&&(!['port','bridge','dock'].includes(style)||kind==='lamp'&&!road.bridge)){
          const rotation=kind==='lamp'?angle:rand()*tau,scale=.83+rand()*.27
          if(w.clearOfRoads(x,z,.47)&&!w.obstacle(x,z,.56))place(kind,x,z,rotation,scale,height(x,z)+.09)
        }
        if(index===1){
          let next=points.find(v=>v.d>p.d+3)
          // Keep the initial view of the car clear of the back of the sign.
          if(next){
            const [u,v]=at(next,h+.55)
            if(Math.hypot(u-w.spawn.x,v-w.spawn.z)<6){
              let j=points.length-1
              while(j>=0&&points[j].d>=p.d-3)j--
              next=points[j]
            }
          }
          if(next){
            const [u,v]=at(next,h+.55)
            if(w.clearOfRoads(u,v,.31)&&!w.obstacle(u,v,.38))
              place('limit'+road.limit,u,v,next.yaw+(side===1?0:PI),1,floorAt(w,u,v).y)
          }
        }
        if(!road.rural&&!road.bridge&&style!=='dock'&&(index%3===2||style==='shop')){
          const q=points.find(v=>v.d>p.d+4)
          if(q){
            const [u,v]=at(q,h+.86)
            const kind=style==='shop'&&rand()<.65?'pot':'bench'
            if(w.clearOfRoads(u,v,.57)&&!w.obstacle(u,v,.68))place(kind,u,v,angle+PI)
          }
        }
      }
    }
  }
  for(let b of w.lots)if(b.style==='shop'&&b.width>13){
    const d=b.depth/2+2.15
    for(const t of [-1,1]){
      if((b.seed+t)%3!==0)continue
      const x=b.x+b.s*(d-.91)+b.c*t*(b.width/2-2),z=b.z+b.c*(d-.91)-b.s*t*(b.width/2-2)
      if(w.nearest(x,z).dist>7.7&&Math.hypot(x-w.spawn.x,z-w.spawn.z)>4)
        place(t===1&&b.seed%4===0?'shade':'pot',x,z,b.yaw)
    }
  }
  for(let i=0;i<2800;i++){
    const x=rand()*1310-655,z=rand()*800-480,d=shore(x,z)
    if(d<21||w.solid(x,z,3)||w.pier(x,z,5)||w.nearest(x,z).dist<15||Math.abs(x-35)<5&&z>217)continue
    if(z>226){
      if(d>45&&rand()<.26)place('palm',x,z,rand()*tau,.9+rand()*.44)
    }else place(rand()<.3?'cypress':'pine',x,z,rand()*tau,.64+rand()*.86)
  }
  const open=(x,z,r)=>{
    if(airfieldReserve(x,z,r)||w.tractors.some(t=>(t.x-x)**2+(t.z-z)**2<(5.8+r)**2))return false
    if(shore(x,z)<r+2||w.solid(x,z,r)||w.pier(x,z,r+2)||w.obstacle(x,z,r))return false
    if(w.places.some(a=>(a.x-x)**2+(a.z-z)**2<(a.r+3+r)**2))return false
    const n=w.nearest(x,z)
    return n.dist>(n.road?.width||0)/2+4+r
  }
  for(const [u,v,angle] of [[-1007,-691,.36],[-688,-710,-.24],[-844,-521,.27],[-554,-794,.7]]){
    for(let j=-9;j<=9;j++)for(let i=-14;i<=14;i++){
      const x=u+3.75*i*cos(angle)+5*j*sin(angle),z=v+5*j*cos(angle)-3.75*i*sin(angle)
      if(open(x,z,1.9))place('vine',x,z,angle,.95+rand()*.1)
    }
  }
  for(const [u,v] of [[881,-261],[1089,-344],[783,-158],[1227,-348]]){
    for(let i=0;i<9;i++)for(let j=0;j<4;j++){
      const x=u+i*3,z=v+j*9
      if(rand()<.2||!open(x,z,1.55)||w.solid(x,z,4))continue
      for(let k=0,n=1+Math.floor(3*rand());k<n;k++)
        place(rand()<.52?'cargo':'freight',x,z,0,1,height(x,z)+k*2.64)
    }
  }
  // Windbreaks along the ridge, scrub and limestone on exposed slopes.
  for(let i=0;i<1860;i++){
    const u=rand()*2800-1400,v=rand()*1920-1490
    if(Math.abs(u)<618&&v>-465||u>795&&v>-360)continue
    const rock=rand()<.24
    for(let j=0;j<9;j++){
      const x=u+(rand()-.5)*74,z=v+(rand()-.5)*42
      if(!open(x,z,3.8))continue
      if(rock)place('limestone',x,z,rand()*tau,.56+rand()*1.47)
      else place(z< -800?'fir':z>120?'palm':rand()<.56?'cypress':'pine',x,z,rand()*tau,.67+rand()*.79)
    }
  }
  const linen=random(81399)
  for(let x=-1100;x<338;x+=7+rand()*4){
    const z=beachLine(x)
    if(w.docks.some(d=>Math.abs(d.x-x)<6))continue
    const safe=(a,b)=>w.nearest(a,b).dist>13&&open(a,b,3)
    const offset=34+rand()*5
    const apron=w.pavilions.some(k=>{
      const dx=x-k.x,dz=z-offset-k.z
      return Math.abs(dx*k.c-dz*k.s)<k.width/2+1.26 && dx*k.s+dz*k.c<10.3
    })
    if(!apron&&safe(x,z-offset)){
      place('palm',x,z-offset,rand()*tau,.89+rand()*.58)
      if(rand()<.4)place('bench',x+3,z-offset,Math.atan(beachLine(x-1)-z))
    }
    if(sin(x*.051)>-.3&&safe(x,z-23)){
      const type=rand()<.5?'coral':'beach'
      const yaw=Math.atan2(beachLine(x-1)-beachLine(x+1),2)+rand()*.49-.245
      place(linen()<.135?'furled':type,x,z-24+linen()*4,yaw)
      if(linen()<.73&&safe(x+2,z-15))
        place(linen()<.18?'furled':type,x+2,z-15+linen()*1.9,yaw-.27+linen()*.64)
    }
  }
  const coast=seafront(scene,w,place)
  w.farmLife=addFields(w,place,obstacle,open)
  const plaza=w.places.find(a=>a.type==='market')
  for(const s of [-1,1]){
    const set=(kind,u,v,yaw=0)=>{
      const x=plaza.x+u*plaza.c+v*plaza.s,z=plaza.z-u*plaza.s+v*plaza.c
      if(!w.obstacle(x,z,.92))place(kind,x,z,plaza.yaw+yaw)
    }
    set('pot',s*11.42,8.89)
    set('pot',s*5.52,8.91)
    set('shade',s*8.85,12.11,s*.57)
    set('bench',s*11.88,15.13,-s*PI/2)
    set('pot',s*12.41,16.96)
  }
  for(const d of w.docks)place('pier',d.x,d.z-.5,0,1,0)
  for(const x of [460,503]){
    let z=145
    while(shore(x,z)>20)z++
    place('crane',x,z,-.22,1.12)
  }
  place('lighthouse',-579,208,0,1,Math.max(.1,height(-579,208)))
  place('campanile',w.campanile.x,w.campanile.z)
  // Scatter the low vegetation separately. Changing these blades or shrubs
  // never changes the seeded obstacle positions or traffic layout.
  const cover=random(3525)
  for(const road of w.roads)if(road.rural){
    for(const side of [-1,1]){
      for(let d=18;d<road.length-17;d+=4+cover()*15){
        const p=road.points.find(pt=>pt.d>=d)
        const offset=(road.width/2+3.79+cover()*2.8)*side
        const x=p.x+cos(p.yaw)*offset,z=p.z-sin(p.yaw)*offset
        if(w.nearest(x,z).dist<road.width/2+3.24||w.solid(x,z,2))continue
        for(let j=0;j<5;j++){
          const u=x+(cover()-.5)*3.6,v=z+(cover()-.5)*3.6
          const scrub=j===0&&cover()<.36
          place(scrub?'scrub':'grass',u,v,cover()*tau,.41+cover()*.73,height(u,v)-.06)
        }
      }
    }
  }
  for(const type of ['limestone','fir','pine','cypress'])for(const {x,z} of items[type]){
    if(cover()>.74||w.nearest(x,z).dist<14)continue
    for(let i=0;i<3;i++){
      const a=cover()*tau,r=1.17+cover()*2.1
      const u=x+r*cos(a),v=z+r*sin(a)
      place(i===0?'scrub':'grass',u,v,cover()*tau,.46+cover()*.91,height(u,v)-.06)
    }
  }
  w.benches=w.benches.filter(({approach:{x,z}})=>!w.obstacle(x,z,.33)&&
    !w.blocked(x,z,.4)&&w.clearOfRoads(x,z,.51))
  const shadeMap=canvasMap(64,64,ctx=>{
    const g=ctx.createRadialGradient(32,32,0,32,32,32)
    g.addColorStop(0,'#0e1010be');g.addColorStop(.3,'#0f0d116a')
    g.addColorStop(.69,'#130f131e');g.addColorStop(1,'#130d1000')
    ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
  })
  const shade=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),
    new T.MeshBasicMaterial({map:shadeMap,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),1200)
  shade.frustumCulled=false
  scene.add(shade)
  const grilleMap=canvasMap(256,256,c=>{
    c.translate(128,128)
    c.fillStyle='#4a3d2b';c.fillRect(-128,-128,256,256)
    for(let i=0;i<64;i++){
      c.rotate(PI/32)
      c.fillStyle=i%2?'#77756b':'#726f60';c.fillRect(55,-2,69,4)
      c.fillStyle='#9c9b8b';c.fillRect(55,-2,69,1)
    }
    for(let i=0;i<4;i++){
      c.lineWidth=i===3?12:5;c.strokeStyle='#71716a'
      c.beginPath();c.arc(0,0,55+i*22.5,0,tau);c.stroke()
    }
    for(let i=0;i<16;i++){
      c.rotate(PI/8)
      c.fillStyle='#36312c';c.fillRect(120,-2,4,4)
    }
  })
  const grille=new T.InstancedMesh(new T.CircleGeometry(.616,24).rotateX(-PI/2),
    new T.MeshLambertMaterial({map:grilleMap}),120)
  grille.frustumCulled=false;grille.receiveShadow=true
  scene.add(grille)
  const contact={palm:[2,2],oak:[6.7,6.7],hedge:[3.3,3.3],fir:[5.6,5.6],pine:[4.9,4.9],cypress:[2.8,2.8],vine:[5.6,2.4],pot:[1.56,1.56],
    limestone:[7.5,6.9],lamp:[1,1],bench:[3.66,1.54],signal:[.93,.93],shade:[3.67,3],beach:[5,4],coral:[5,4],furled:[5,4],scrub:[2.34,2.34]}
  const transform=new T.Object3D()
  function contactAt(obj,kind){
    const {x,z,m}=obj
    const {y,edge,sidewalk}=floorAt(w,x,z)
    const scale=m.elements[5]
    const [width,depth]=contact[kind]
    const yaw=Math.atan2(m.elements[8],m.elements[0])
    transform.position.set(x,y+.027,z)
    slope(transform,x,z,yaw)
    if(sidewalk&&edge>.67&&edge<3&&['palm','pine','cypress','oak'].includes(kind)){
      transform.position.y-=.013
      transform.scale.setScalar(1)
      transform.updateMatrix()
      obj.grille=transform.matrix.clone()
      transform.position.y+=.013
    }
    transform.scale.set(width*scale,1,depth*scale)
    transform.updateMatrix()
    return transform.matrix.clone()
  }
  function speedSign(limit){
    const map=canvasMap(256,256,c=>{
      c.fillStyle='#fffef7';c.fillRect(0,0,256,256)
      c.strokeStyle='#c8341f';c.lineWidth=37
      c.beginPath();c.arc(128,128,111,0,tau);c.stroke()
      c.fillStyle='#141920';c.font='bold 136px Arial';c.textAlign='center';c.fillText(limit,128,174)
      c.fillStyle='#685948'
      for(const y of [58,198]){c.beginPath();c.arc(128,y,3,0,tau);c.fill()}
    })
    return new T.MeshLambertMaterial({map,vertexColors:true})
  }
  const batches=[]
  for(const [kind,data] of Object.entries(items)){
    const plantKind=vegetation.has(kind),low=kind==='grass'||kind==='scrub'
    const make=far=>{
      const material=plantKind?plants.visible:kind.startsWith('limit')?speedSign(kind.slice(5)):mat
      const mesh=new T.InstancedMesh(plantKind?plant(kind,far):model(kind,far),material,data.length)
      mesh.castShadow=!far&&!low
      mesh.receiveShadow=true
      if(plantKind)mesh.customDepthMaterial=plants.depth
      mesh.frustumCulled=false
      if(!low&&['lamp','signal','lighthouse','crane','pier','campanile','palm','pine','oak'].includes(kind))
        reflectable(mesh,!plantKind||!far)
      mesh.name=kind+(far?' distant':'')
      scene.add(mesh)
      return mesh
    }
    const near=make(false),distant=plantKind&&!low||parasol(kind)?make(true):null
    const cells=new Map()
    for(const o of data){
      const x=128*Math.floor(o.x/128)+64,z=128*Math.floor(o.z/128)+64,key=x*10000+z
      if(!cells.has(key))cells.set(key,{x,z,items:[]})
      cells.get(key).items.push(o)
    }
    batches.push({near,distant,kind,plantKind,low,cells:[...cells.values()]})
  }
  dummy.scale.setScalar(1)
  const bulbs=new T.InstancedMesh(new T.CircleGeometry(.115,9),new T.MeshBasicMaterial(),signals.length)
  const glow=canvasMap(64,64,ctx=>{
    const g=ctx.createRadialGradient(32,32,0,32,32,32)
    g.addColorStop(0,'#fffce6');g.addColorStop(.048,'#fff2bcb3')
    g.addColorStop(.12,'#ffdaa145');g.addColorStop(.27,'#ffca751b')
    g.addColorStop(.55,'#ffbb6607');g.addColorStop(1,'#ffbd5100')
    ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
  })
  const lamps=new T.InstancedMesh(new T.PlaneGeometry(3.1,3.1),
    new T.MeshBasicMaterial({map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),items.lamp.length)
  lamps.frustumCulled=false;scene.add(reflectable(lamps))
  bulbs.frustumCulled=false;scene.add(reflectable(bulbs))
  const ships=new T.InstancedMesh(model('sloop'),mat,w.moorings.length)
  ships.userData.waterInstances=[]
  ships.frustumCulled=false;ships.castShadow=ships.receiveShadow=true
  const wing=new T.BufferGeometry()
  wing.setAttribute('position',new T.Float32BufferAttribute([
    0,0,-.16, .42,.16,.12, 0,.02,.14, 0,0,-.16, .48,.14,-.03, .42,.16,.12,
    .42,.16,.12, .48,.14,-.03, .87,.06,-.22
  ],3))
  const gulls=new T.InstancedMesh(wing,new T.MeshBasicMaterial({color:0xf5f2e9,side:T.DoubleSide}),60)
  gulls.frustumCulled=false
  scene.add(reflectable(ships,false),gulls)
  const green=new T.Color(0x23ff7c),red=new T.Color(0xff3012),yellow=new T.Color(0xffaf16)
  const frustum=new T.Frustum(),view=new T.Matrix4(),sphere=new T.Sphere()
  let lastX=Infinity,lastZ=Infinity,lastRange,staticAt=-1,built=false
  const lastView=new T.Quaternion()
  return (p,camera,range,daylight,economy=false,frame=0)=>{
    // Static instance buffers persist across frames. Camera changes and
    // movement invalidate the cull immediately. Wind still animates on GPU.
    const stable=economy&&lastRange===range&&Math.abs(lastView.dot(camera.quaternion))>.99941&&
      (lastX-p.x)**2+(lastZ-p.z)**2<1.47**2
    plants.clock.value=sim.time
    if(stable&&built&&frame%2===1)return
    coast(p,range,sim.time)
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const t=sim.time
    let visible=0
    for(const a of w.moorings){
      if((a.x-p.x)**2+(a.z-p.z)**2>range*range)continue
      const s=sin(a.yaw),c=cos(a.yaw)
      const wave=(x,z)=>waveHeight(a.x+x,a.z+z,t,sim.wetness,sim.water)
      const bow=wave(s*2.4,c*2.4),stern=wave(-s*2.4,-c*2.4)
      const port=wave(-c,s),starboard=wave(c,-s)
      dummy.position.set(a.x,(bow+stern+port+starboard)*.208,a.z)
      dummy.rotation.set((stern-bow)*.17,a.yaw,(starboard-port)*.4,'YXZ')
      dummy.updateMatrix()
      ships.userData.waterInstances[visible]=a
      ships.setMatrixAt(visible++,dummy.matrix)
    }
    ships.count=visible;ships.instanceMatrix.needsUpdate=true
    let wings=0
    for(let i=0;i<30;i++){
      const a=t*(.14+.015*(i%3))+i*.63,k=i%w.docks.length
      const x=w.docks[k].x+(48+i*.81)*sin(a)
      const z=w.docks[k].z+(43+i*.51)*cos(a)
      if((x-p.x)**2+(z-p.z)**2>range*range)continue
      dummy.position.set(x,10+6*sin(i*73)+3*cos(a*3),z)
      for(const s of [-1,1]){
        dummy.rotation.set(0,a+PI/2+(s===1?0:PI),.45*sin(t*8+i)*Math.max(0,cos(a*4)),'YXZ')
        dummy.updateMatrix()
        gulls.setMatrixAt(wings++,dummy.matrix)
      }
    }
    gulls.count=wings;gulls.instanceMatrix.needsUpdate=true
    dummy.rotation.set(0,0,0)
    const previousLight=lamps.material.opacity
    lamps.material.opacity=1-T.MathUtils.smoothstep(daylight,.14,.57)
    if(!stable||Math.abs(previousLight-lamps.material.opacity)>.02||t-staticAt>.44||staticAt>t){
    built=true;staticAt=t;lastX=p.x;lastZ=p.z;lastView.copy(camera.quaternion);lastRange=range
    lamps.count=0
    cropRows(p,range)
    shade.count=grille.count=0
    const detail=Math.min(range*.27,112)
    for(const {near,distant,kind,plantKind,low,cells} of batches){
      const landmark=['lighthouse','crane','pier','campanile'].includes(kind)
      const far=landmark?range*1.4:low?detail*1.35:['pot','bench','shade'].includes(kind)?Math.min(range*.55,145):range
      near.count=0
      if(distant)distant.count=0
      sphere.radius=landmark?48:low?1.8:plantKind?13:5
      for(const cell of cells){
        if((cell.x-p.x)**2+(cell.z-p.z)**2>(far+91)**2)continue
        for(const obj of cell.items){
          const d2=(p.x-obj.x)**2+(p.z-obj.z)**2
          if(d2>far*far)continue
          sphere.center.setFromMatrixPosition(obj.m);sphere.center.y+=low?.45:4
          if(d2>32**2&&!frustum.intersectsSphere(sphere))continue
          const group=distant&&d2>detail**2?distant:near
          if(plantKind){
            if(!obj.tint){
              const variation=1.05+.16*sin(obj.x+obj.z*5.2)
              obj.tint=new T.Color(variation+.067*cos(obj.z*13),variation,variation+.12*sin(obj.x*7))
            }
            group.setColorAt(group.count,obj.tint)
          }
          group.setMatrixAt(group.count++,obj.m)
          if(contact[kind]&&d2<85**2&&shade.count<1200){
            obj.contact??=contactAt(obj,kind)
            shade.setMatrixAt(shade.count++,obj.contact)
            if(obj.grille&&grille.count<120)grille.setMatrixAt(grille.count++,obj.grille)
          }
          if(kind==='lamp'&&lamps.material.opacity>0){
            dummy.position.set(0,6.52,1.47).applyMatrix4(obj.m)
            dummy.quaternion.copy(camera.quaternion);dummy.updateMatrix()
            lamps.setMatrixAt(lamps.count++,dummy.matrix)
          }
        }
      }
      for(const group of distant?[near,distant]:[near]){
        group.visible=group.count>0
        if(group.visible){
          group.instanceMatrix.addUpdateRange(0,group.count*16)
          group.instanceMatrix.needsUpdate=true
          if(group.instanceColor){
            group.instanceColor.addUpdateRange(0,group.count*3)
            group.instanceColor.needsUpdate=true
          }
        }
      }
    }
    shade.visible=!!shade.count
    if(shade.count)shade.instanceMatrix.needsUpdate=true
    grille.visible=!!grille.count
    if(grille.count)grille.instanceMatrix.needsUpdate=true
    dummy.rotation.set(0,0,0)
    lamps.visible=!!lamps.count
    if(lamps.count)lamps.instanceMatrix.needsUpdate=true
    }
    let n=0
    for(const a of signals){
      if((p.x-a.x)**2+(p.z-a.z)**2>160**2)continue
      const phase=sim.signalPhase(a.node,a.yaw),go=phase<8.15,amber=!go&&phase<9.5
      dummy.position.set(a.x,a.y+3.2+(go?-.35:amber?0:.35),a.z)
      dummy.rotation.y=a.yaw;dummy.translateZ(.324);dummy.updateMatrix()
      bulbs.setMatrixAt(n,dummy.matrix);bulbs.setColorAt(n++,go?green:amber?yellow:red)
    }
    bulbs.count=n;bulbs.instanceMatrix.needsUpdate=true
    if(n)bulbs.instanceColor.needsUpdate=true
  }
}
