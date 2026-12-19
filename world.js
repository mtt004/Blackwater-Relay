import {pierHalf,railing} from './structures.js'
import {entranceSolid} from './railNetwork.js'
import {coastalDistance,coastalElevation} from './coastalTerrain.js'
import {airportAt,airfieldReserve,airportSolid} from './airfields.js'
import {expand} from './region.js'
import {easternParcels} from './parcels.js'
import {sidewalkProfiles} from './junctions.js'
import {eastShore,eastHeight,bridges,crossing,bridgeY,easternDistrict,easternPiers,quayDeck} from './east.js'

export const clamp = (n,a,b)=>Math.max(a,Math.min(b,n))
export function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
const {sin,cos,hypot,abs,max,min}=Math
const smooth=t=>clamp(t,0,1)**2*(3-2*clamp(t,0,1))
export const beachLine=x=>282+21*sin(x/89)+13*sin(x/38)+46*smooth((-x-250)/180)
  +smooth((-x-628)/170)*(102+36*cos(x/46))-smooth((x-541)/144)*(33+20*cos(x/60))
export function shore(x,z){
  const coast=mainland(x,z)
  return z< -1050||x>3290?coastalDistance(x,z,coast):coast
}
function mainland(x,z){
  if(x>1472)return eastShore(x,z)
  const east=1430-abs(x+9*sin(z/58))+25*cos(z/46)+9*sin(z/17)
  const north=z+1512+36*cos(x/71)+24*sin(x/32)
  const south=beachLine(x)-z
  const headland=x>0?780:550
  const d=min(east,north,south,(east+north-headland)/1.42,(east+south-(x>0?148:344))/1.42)
  return x<925?d:max(d,eastShore(x,z))
}
export function bareHeight(x,z,d=shore(x,z)){
  if(d<0)return d*.23
  if(x>=1650){
    let datum=d
    if(x>3690&&z> -963&&x<4191){
      const quay=smooth((z+963)/233)*smooth((4191-x)/69)
      datum+=quay*(max(0,eastShore(x,z))-datum)
    }
    return coastalElevation(x,z,d,eastHeight(x,z,datum))
  }
  const ridge=smooth((-z-460)/585)
  const peak=59*Math.exp(-(((x-206)/496)**2+((z+1116)/454)**2))
  const cape=28*Math.exp(-(((x+1090)/268)**2+((z+465)/304)**2))
  const hills= 20*Math.exp(-(((x+220)/217)**2+((z+201)/165)**2))+
    12*Math.exp(-(((x-315)/226)**2+((z+65)/200)**2))
  const rise=max(0,170-z)
  const country=rise*.028+cape+hills+ridge*(peak+4*sin(x/86)*cos(z/72))+1.9*sin(x/85)*sin(z/71)
  const y=smooth(d/23)*1.65+smooth(d/174)*country
  const base=x<=1080?y:y+(eastHeight(x,z,d)-y)*smooth((x-1080)/570)
  return z< -1200?coastalElevation(x,z,d,base):base
}
export function height(x,z,d){
  const b=crossing(x,z)
  return b?bridgeY(b,x):quayDeck(x,z,d)??bareHeight(x,z,d)
}
export const bounds={left:-1872,right:5184,top:-3312,bottom:864}
// Signed distance along each dock from its shoreline origin. The inshore
// landing clears the promenade before a shallow slope down to the boats.
export const pierDeck=along=>1.457+.34*clamp((-along-13)/10,0,1)
export function pierApproach(x,z,dock){
  const base=height(x,z)+.014
  return base+(pierDeck(-28)-base)*smooth((z-dock.z+33)/5)
}
export function district(x,z){
  const field=airportAt(x,z)
  if(field&&airfieldReserve(x,z,36)&&shore(x,z)>0)return field.name
  const bridge=crossing(x,z)
  if(bridge)return bridge.name
  if(x>2300&&x<2870&&z> -879&&z<120&&shore(x,z)<0)return 'River Alder'
  if(shore(x,z)<0)return 'Mare Azzurro'
  if(z< -2350&&x<1480)return x< -320?'Capo Gabbiano':'Costa delle Ginestre'
  if(z< -1460&&x<1710)return x>960?'Piana Verde':'Baia delle Saline'
  if(x>4300&&z< -462)return 'East Head'
  if(x>1380||x>1160&&z< -950)return easternDistrict(x,z)
  if(z< -945&&x< -400)return 'Costa Selvaggia'
  if(z< -725&&x> -475&&x<704)return 'Passo del Falco'
  if(x< -622&&z> -201)return 'Riva d’Oro'
  if(x< -573&&z> -505)return 'Capo Rosso'
  if(x< -365&&z< -505)return 'Valle dei Vini'
  if(x>663&&z< -382)return 'Borgo Antico'
  if(x>843&&z> -184)return 'Saline'
  if(x>625&&z>= -382)return 'Darsena'
  if(x>335)return 'Porto Vecchio'
  if(x< -354)return 'Cala Bianca'
  if(z< -148)return 'Monte Sole'
  if(z>196)return 'Lungomare'
  if(z>75 && x<235)return 'Corso Lucente'
  return x>105?'San Rocco':'Centro Storico'
}
export function makeWorld(){
  const nodes=[
    [-531,111],[-373,189],[-189,193],[-40,219],[136,222],[298,191],[449,171],[551,89],
    [-477,14],[-308,78],[-188,112],[-47,145],[102,147],[245,114],[397,65],
    [-531,-137],[-346,-63],[-208,-8],[-71,24],[72,48],[212,-1],[351,-79],[544,-61],
    [-473,-280],[-276,-177],[-119,-100],[13,-92],[149,-144],[316,-211],[489,-240],
    [-296,-341],[-105,-303],[99,-249],[244,-339],[392,-328],
    [-36,-384],[3,12],[-121,59]
  ].map(([x,z])=>({x,z}))
  const roads=[],segments=[]
  function road(a,b,mx=0,mz=0,style='old',width=11,limit=40){
    const A=nodes[a],B=nodes[b],dx=B.x-A.x,dz=B.z-A.z
    const count=Math.ceil((hypot(dx,dz)+hypot(mx,mz)*2)/4)
    const points=[]
    let length=0
    for(let i=0;i<=count;i++){
      const t=i/count,s=4*t*(1-t)
      const x=A.x+dx*t+mx*s,z=A.z+dz*t+mz*s
      if(i)length+=hypot(x-points[i-1].x,z-points[i-1].z)
      points.push({x,z,d:length,yaw:Math.atan2(dx+mx*(4-8*t),dz+mz*(4-8*t))})
    }
    const r={points,a,b,width,limit,style,length,id:roads.length}
    roads.push(r)
    for(let i=1;i<=count;i++)segments.push({p:points[i-1],q:points[i],road:r})
  }
  const coast=(a,b,x,z)=>road(a,b,x,z,'coast',14,50)
  const corso=(a,b,x,z)=>road(a,b,x,z,'shop',12,30)
  const ridge=(a,b,x,z)=>road(a,b,x,z,'villa',10,40)
  const port=(a,b,x,z)=>road(a,b,x,z,'port',14,50)
  coast(0,1,-8,19);coast(1,2,0,-13);coast(2,3,0,9);coast(3,4,0,-6)
  coast(4,5,1,-9);port(5,6,0,8);port(6,7,17,14)
  road(0,8,-7,-5);road(1,9,-2,-2);road(2,10,3,0);road(3,11,3,0)
  road(4,12,-3,0);road(5,13,2,1,'office');port(6,14,5,-1);port(7,14,-1,-14)
  road(8,9,1,11,'villa');corso(9,10,-1,-3);corso(10,11,-1,12)
  corso(11,12,0,5);corso(12,13,0,-7);road(13,14,1,6,'office',13)
  ridge(8,15,-24,6);ridge(9,16,-12,0);road(10,17,-4,1);road(11,18,-3,3)
  road(12,19,6,0);road(13,20,-8,-2,'office',13);port(14,21,1,9);port(7,22,13,2)
  ridge(15,16,2,-10);road(16,17,-3,14);road(17,37,6,0);road(37,18,0,-3)
  road(18,36,0,-6);road(36,19,1,5);road(19,20,3,3,'office',13)
  road(20,21,3,-13,'office',14,50);port(21,22,0,-15)
  ridge(15,23,-8,-15);ridge(16,24,5,10);road(17,25,2,-11);road(36,26,5,-3)
  road(20,27,4,-1,'office',13);road(21,28,-10,2,'office',13);port(22,29,3,-10)
  ridge(23,24,4,12);ridge(24,25,-3,9);road(25,26,0,8);road(26,27,0,6)
  ridge(27,28,1,13);ridge(28,29,6,-12);ridge(23,30,-12,-21);ridge(24,30,8,0)
  ridge(25,31,-21,-2);ridge(26,32,-6,-8);ridge(28,33,-11,4);ridge(29,34,0,-18)
  ridge(30,31,-5,22);ridge(31,32,-14,10);ridge(32,33,5,12);ridge(33,34,-4,-9)
  ridge(31,35,-7,3);ridge(35,33,3,-16)
  const ids=expand(nodes,roads)
  const walks=sidewalkProfiles(roads)
  for(const road of roads)if(road.region)
    for(let i=1;i<road.points.length;i++)segments.push({p:road.points[i-1],q:road.points[i],road})
  const cell=48
  const key=(x,z)=>Math.floor(x/cell)*1000+Math.floor(z/cell)
  const lots=[],grid=new Map(),streets=new Map()
  function add(grid,obj,x,z,r){
    for(let i=Math.floor((x-r)/cell);i<=Math.floor((x+r)/cell);i++)
      for(let j=Math.floor((z-r)/cell);j<=Math.floor((z+r)/cell);j++){
        let k=i*1000+j
        if(!grid.has(k))grid.set(k,[])
        grid.get(k).push(obj)
      }
  }
  for(const s of segments)add(streets,s,s.p.x,s.p.z,28)
  // A wider carriageway can reach past the closest centreline at a fork.
  // Check every local segment before placing street furniture.
  function clearOfRoads(x,z,margin){
    for(const {p,q,road} of streets.get(key(x,z))||[]){
      const dx=q.x-p.x,dz=q.z-p.z
      const t=clamp(((x-p.x)*dx+(z-p.z)*dz)/(dx*dx+dz*dz),0,1)
      if((x-p.x-t*dx)**2+(z-p.z-t*dz)**2<(road.width*.5+margin)**2)return false
    }
    return true
  }
  function nearest(x,z){
    let dist=Infinity,closest=null,part=0
    for(const s of streets.get(key(x,z))||[]){
      const {p,q}=s,dx=q.x-p.x,dz=q.z-p.z
      const t=clamp(((x-p.x)*dx+(z-p.z)*dz)/(dx*dx+dz*dz),0,1)
      const u=p.x+t*dx,v=p.z+t*dz,d=(x-u)**2+(z-v)**2
      if(d<dist){dist=d;closest=s;part=t}
    }
    if(!closest)return {dist,road:null,point:null}
    const {road,p,q}=closest
    const point={x:p.x+part*(q.x-p.x),z:p.z+part*(q.z-p.z),yaw:p.yaw,d:p.d+(q.d-p.d)*part}
    return {dist:Math.sqrt(dist),road,point}
  }
  function intersects(b,x,z,r){
    let dx=x-b.x,dz=z-b.z
    return abs(dx*b.c-dz*b.s)<b.width/2+r && abs(dx*b.s+dz*b.c)<b.depth/2+r
  }
  function solid(x,z,r=.3){
    if((r<6&&entranceSolid(x,z,r))||airportSolid(x,z,r))return true
    for(const o of grid.get(key(x,z))||[])if(intersects(o,x,z,r))return true
    return false
  }
  const docks=[-429,35,405,-968,1008,...easternPiers].map(x=>{
    let z=150
    while(shore(x,z)>0)z+=.25
    return {x,z}
  })
  const moorings=[-496,-472,-388,-353,-241,-118,-86,-43,82,95,123,240,357,378,459,489].map((x,i)=>({
    x,z:beachLine(x)+38+19*cos(i*4.77),yaw:-.45+sin(i*1.7)*.43
  }))
  function pier(x,z,r=0){
    return docks.find(d=>abs(x-d.x)<pierHalf+r && z>d.z-28-r && z<d.z+27+r)
  }
  function drivable(x,z,r=1){
    return shore(x,z)>=r||!!crossing(x,z,-r-.36)
  }
  function blocked(x,z,r=.3){return solid(x,z,r)||!!railing(x,z,r)||(!drivable(x,z,r)&&!pier(x,z,-r))}
  function floor(x,z){
    const dock=pier(x,z)
    if(dock)return pierDeck(z-dock.z)
    if(z>110)for(const d of docks)if(abs(d.x-x)<2.9&&z<=d.z-28&&z>d.z-33)return pierApproach(x,z,d)
    return pavedHeight(x,z)??height(x,z)
  }
  const places=[
    ['wheel','Ruota del Sole',-1267,90,1.976,22,38,12],
    ['dome','Osservatorio Falco',286,-1160,-1.082,17,22,21],
    ['mill','Molino Rosso',-892,-320,-2.734,10,8,8],
    ['fort','Forte Stella',1202,-684,-.875,23,32,28],
    ['grandstand','Autodromo Saline',1205,-39,-2.897,22,38,14],
    ['abbey','Santa Lucia',-1002,-860,1.346,17,18,24],
    ['market','Mercato delle Erbe',847,-540,1.513,15,24,16]
  ].map(([type,name,x,z,yaw,r,width,depth])=>({type,name,x,z,yaw,r,width,depth,s:sin(yaw),c:cos(yaw)}))
  for(const b of places)add(grid,b,b.x,b.z,b.r+9)
  const rand=random(88317)
  let shopIndex=0
  // Oriented parcel tests allow curved frontages without overlapping corners.
  function overlaps(a,b){
    for(const axis of [a,b]){
      for(const [x,z] of [[axis.c,-axis.s],[axis.s,axis.c]]){
        const extent=o=>abs(o.c*x-o.s*z)*o.width/2+abs(o.s*x+o.c*z)*o.depth/2
        if(abs((a.x-b.x)*x+(a.z-b.z)*z)>extent(a)+extent(b)+.65)return false
      }
    }
    return true
  }
  function priority(r){return r.region?-1:({shop:5,coast:4,office:3,old:2,port:1})[r.style]||0}
  for(const r of [...roads].sort((a,b)=>priority(b)-priority(a))){
    if(r.rural||r.zone)continue
    for(let side of [-1,1]){
      if(r.style==='coast'&&side<0)continue
      let cursor=13
      while(cursor<r.length-21){
        let style=r.style==='coast'?'hotel':r.style
        if(style==='winery'&&rand()<.72){cursor+=39;continue}
        if(style==='resort'&&rand()<.22)style='villa'
        if(style==='market'&&rand()<.24)style='old'
        if(style==='hotel'&&rand()<.31)style='shop'
        if(style==='old'&&rand()<.24)style='shop'
        let width=style==='shop'?11+rand()*9:style==='old'?12+rand()*9:17+rand()*15
        width=min(width,r.length-12-cursor)
        if(width<10)break
        const depth=style==='shop'?12+rand()*6:style==='port'?20+rand()*8:13+rand()*8
        const p=r.points.find(p=>p.d>=cursor+width/2)
        const yaw=p.yaw-side*Math.PI/2,s=sin(yaw),c=cos(yaw)
        const setback=r.width/2+(style==='villa'?7+rand()*6:style==='port'?6:4.5)+depth/2
        const x=p.x-setback*s,z=p.z-setback*c
        const b={x,z,s,c,width,depth,yaw,style,seed:Math.floor(rand()*1e6)}
        let ok=true,low=Infinity,high=-Infinity
        for(let du of [-.5,0,.5])for(let dv of [-.5,0,.5]){
          const u=x+c*width*du+s*depth*dv,v=z-s*width*du+c*depth*dv
          const n=nearest(u,v)
          if(shore(u,v)<12||n.dist<(n.road?.width||0)/2+3.15||pier(u,v,4))ok=false
          low=min(low,height(u,v));high=max(high,height(u,v))
        }
        if(ok&&high-low<4.7&&!places.some(a=>intersects(b,a.x,a.z,a.r+6))&&
           !lots.some(a=>abs(x-a.x)<50&&abs(z-a.z)<50&&overlaps(a,b))){
          b.height=({winery:6.5,resort:14,market:9,villa:6.5,old:10,port:7,office:16,hotel:13,shop:10})[style]+
            Math.floor(rand()*({winery:2,resort:8,market:4,villa:2,old:4,port:2,office:12,hotel:9,shop:4})[style])*3.25
          b.base=height(p.x-s*(r.width/2+4),p.z-c*(r.width/2+4))-.08
          b.low=low;b.high=high
          b.nameId=style==='hotel'||style==='resort'?24+b.seed%4:shopIndex++%24
          lots.push(b);add(grid,b,x,z,hypot(width,depth)*.5+8)
          cursor+=width+(style==='villa'?6+rand()*8:1+rand()*1.7)
        }else cursor+=4
      }
    }
  }
  for(const b of lots)if(b.style==='hotel'&&b.x>-36&&b.x<0)b.height=22.75
  const campanile={x:-109,z:-28,width:9,depth:9,s:0,c:1}
  // Beach concessions follow the promenade. Preserve clear approaches to
  // every landing stage and register the actual pavilion footprints.
  const pavilions=[
    ['lido',-452,42],['baths',-390,44],['cafe',-313,43],['baths',-234,41],
    ['lido',-171,40],['cafe',10,42],['lido',64,44],['baths',95,42],
    ['cafe',174,41],['baths',250,42],['lido',286,42]
  ].map(([type,x,setback],i)=>{
    const yaw=Math.atan2(beachLine(x-4)-beachLine(x+4),8)
    const b={type,x,z:beachLine(x)-setback,yaw,c:cos(yaw),s:sin(yaw),
      width:type==='baths'?8.68:type==='cafe'?7.26:6.18,depth:type==='baths'?2.84:4.42,seed:41+i*23}
    b.base=height(x,b.z)-.085
    add(grid,b,b.x,b.z,14)
    return b
  })
  add(grid,campanile,campanile.x,campanile.z,13)
  // Check the actual frontage against road samples in neighbouring cells.
  // A large podium can cover an entire lane between its corner samples.
  function clear(b,margin){
    const r=hypot(b.width,b.depth)*.5+4
    for(let i=Math.floor((b.x-r)/cell);i<=Math.floor((b.x+r)/cell);i++)
      for(let j=Math.floor((b.z-r)/cell);j<=Math.floor((b.z+r)/cell);j++){
        const k=i*1000+j
        const objects=grid.get(k)
        if(objects)for(const a of objects)if(overlaps(a,b))return false
        const samples=streets.get(k)
        if(samples)for(const {p,road} of samples){
          const h=road.width*.5+margin
          if(intersects(b,p.x,p.z,h))return false
        }
      }
    for(const d of docks){
      if(abs(d.x-b.x)>r+5)continue
      for(let z=d.z-28;z>d.z-135;z-=4)if(intersects(b,d.x,z,4))return false
    }
    return true
  }
  const register=b=>add(grid,b,b.x,b.z,hypot(b.width,b.depth)*.5+8)
  const east=easternParcels({roads,ids,places,clear,register,shore,height,pier,random})
  for(const [i,b] of bridges.entries())for(const sign of [-1,1]){
    for(const end of [-1,1]){
      const x=b.x+end*b.pylon
      if(i===1){
        register({x:b.x+end*b.gate,z:b.z+sign*7.467,width:.88,depth:.62,c:1,s:0})
        for(const dz of [7.94,12.78])register({x,z:b.z+sign*dz,width:8.65,depth:.85,s:0,c:1})
      }else register({x,z:b.z+sign*b.foot,width:4.45,depth:5.2,s:0,c:1})
    }
  }
  // Store yard locations independently of the renderer. The vehicle can
  // subsequently leave the yard without leaving a static collider behind.
  const tractors=[]
  for(const b of east.farms){
    if(b.form!=='dairy'&&b.form!=='granary')continue
    const x=b.x+b.s*(b.depth/2+6)+b.c*5.7,z=b.z+b.c*(b.depth/2+6)-b.s*5.7
    if(!solid(x,z,3.3)&&clearOfRoads(x,z,5))
      tractors.push({x,z,yaw:b.yaw+1.16,seed:304+tractors.length})
  }
  register({x:2698,z:-747,width:11.69,depth:10.636,c:1,s:0})
  const market=places.find(b=>b.type==='market')
  const courts=[market,...pavilions]
  const paving=new Map()
  for(const court of courts){
    const plaza=court===market
    court.curb=plaza?14.5:court.width/2+(court.type==='cafe'?3.7:2.32)
    court.from=plaza?-9.8:-2.83
    court.to=plaza?19.3:court.type==='baths'?5.26:6.22
    add(paving,court,court.x,court.z,plaza?27:12)
  }
  market.deck=0
  for(const u of [-12,0,12])for(const v of [-8,0,8])
    market.deck=max(market.deck,height(market.x+market.c*u+market.s*v,market.z-market.s*u+market.c*v)+.18)
  function courtY(court,u,v,x,z){
    const y=height(x,z)+.018
    if(court!==market)return y
    // Almost level by the stalls, sloping down to the adjoining pavement.
    const away=max(0,(abs(u)-11.85)/2.64,(v-8.12)/10.5,(-v-8)/1.8)
    return y+max(0,court.deck-y-.042)*(1-smooth(away))
  }
  function pavedHeight(x,z){
    const cells=paving.get(key(x,z))
    if(!cells)return
    for(const court of cells){
      const u=(x-court.x)*court.c-(z-court.z)*court.s
      const v=(x-court.x)*court.s+(z-court.z)*court.c
      if(abs(u)<=court.curb&&v>=court.from&&v<=court.to)return courtY(court,u,v,x,z)
    }
  }
  // Expose the same oriented solids to the flight and debris solvers.
  // The query covers adjacent cells for a wingspan that straddles a seam.
  function airSolids(x,z,r,out){
    for(let i=Math.floor((x-r)/cell);i<=Math.floor((x+r)/cell);i++)
      for(let j=Math.floor((z-r)/cell);j<=Math.floor((z+r)/cell);j++){
        for(const o of grid.get(i*1000+j)||[])if(intersects(o,x,z,r))out.add(o)
      }
  }
  const spawn={x:-11,z:140.45,yaw:1.47}
  return {nodes,roads,walks,ids,lots,pavilions,courts,pavedHeight,courtY,docks,moorings,places,campanile,spawn,
    airSolids,blocked,solid,drivable,nearest,clearOfRoads,height:floor,pier,shore,bridges,tractors,...east,
    seaLimit:4320,seaCenter:{x:1530,z:-1010}}
}
