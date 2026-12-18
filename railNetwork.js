// Surveyed entrance coordinates. Yaw points out of the lift toward the footway.
// All chainages, grades and curve speeds below use SI units.
import {streetHeight} from './venues.js'
import {airports} from './airfields.js'
const {sin,cos,atan2,hypot,abs,min,max,sqrt,PI}=Math
export const liftOffset=11.9
const stops=[
  ['lido','Lido',-1250,63,1.862,'Ruota del Sole · West beach'],
  ['borgo','Borgo Marina',-519,104,-1.83,'Old town · West pier'],
  ['corso','Corso Centrale',-34,136,-.124,'High street · Shops · Waterfront'],
  ['porto','Porto Vecchio',511,134,.692,'Fishing wharf · Marina'],
  ['saline','Saline',1199,-65,-2.85,'Circuit · Car hire'],
  ['point','Pearl Bay',1560,55,-2.624,'Pearl Bay beach'],
  ['west','West End',2031,-116,1.604,'West End · Galleries'],
  ['lion','Parliament',2354,-116,.11,'Parliament Square · Tower Bridge'],
  ['sutton','Meridian',3093,-270,1.85,'Meridian Pinnacle · Central'],
  ['docks','Customs House',3427,-350,-1.756,'Sterling Customs · Freight terminal'],
  ['navy','Royal Basin',4006,-138,1.184,'Naval base · Cutter quay'],
  ['molino','Molino Rosso',-897,-335,-2.734,'Mill · Vineyards'],
  ['abbey','Santa Lucia',-979,-853,1.346,'Abbey · Olive groves'],
  ['vines','Olive Valley',-333,-864,-2.19,'Forester trail'],
  ['falco','Falco Summit',265,-1150,-1.082,'Observatory · Mountain pass'],
  ['market','Mercato',867,-541,1.508,'Mercato delle Erbe'],
  ['fort','Stella',1196,-661,-.241,'Fort · Harbour overlook'],
  ['orchard','Alder Mill',1880,-1404,-.504,'Alder Mill · Orchards'],
  ['farm','Granary',2437,-1362,-2.865,'Vale Granary · Tractor hire'],
  ['exchange','The Lantern',2441,-431,-1.202,'Exchange · Clock tower'],
  ['liberty','Atlas',2949,-587,3.129,'Atlas Tower · Financial district'],
  ['quay','Kings Quay',3054,102,.339,'Ferry piers · East beach'],
  ['hill','Chalk Hill',2124,-1712,.006,'Ridge trail'],
  ['moor','The Moors',2959,-1838,0,'Northern farms'],
  ['grain','Kingshaven Downs',3714,-1399,-.915,'Wind farm · East fields'],
  ...airports.map(a=>[a.id,a.id==='PLU'?'Lucente Airport':'East Airport',a.station.x,a.station.z,-a.angle,a.name+' · '+a.id])
]
export const stations=stops.map(([id,name,x,z,yaw,access])=>({id,name,x,z,yaw,access,lines:[]}))
for(const s of stations){
  s.hub={x:s.x-liftOffset*sin(s.yaw),z:s.z-liftOffset*cos(s.yaw)}
}
export const stationById=Object.fromEntries(stations.map(s=>[s.id,s]))
export const platformHalf=4.15,trackOffset=5.72,carPitch=18.8,doorOffsets=[-14.3,-4.5,4.5,14.3]
export const nearStation=(x,z,range=Infinity)=>{
  let best=null
  for(const p of stations){
    const r=(p.x-x)**2+(p.z-z)**2
    if(r<range*range){best=p;range=sqrt(r)}
  }
  return best
}
export function streetPoint(s,u=0,v=0){
  return {x:s.x+u*cos(s.yaw)+v*sin(s.yaw),z:s.z-u*sin(s.yaw)+v*cos(s.yaw),yaw:s.yaw+PI}
}
export function streetLocal(s,x,z){
  return {u:(x-s.x)*cos(s.yaw)-(z-s.z)*sin(s.yaw),v:(x-s.x)*sin(s.yaw)+(z-s.z)*cos(s.yaw)}
}
const entrances=new Map()
const zone=(x,z)=>Math.floor(x/80)*256+Math.floor(z/80)
for(const s of stations)for(const x of [-12,12])for(const z of [-12,12]){
  const k=zone(s.x+x,s.z+z)
  if(!entrances.has(k))entrances.set(k,new Set())
  entrances.get(k).add(s)
}
export function entranceApproach(x,z,pad=0){
  const nearby=entrances.get(zone(x,z))
  if(!nearby)return false
  for(const s of nearby){
    const {u,v}=streetLocal(s,x,z)
    if(abs(u)<2.51+pad&&v<6.63+pad&&v> -2.61-pad)return true
  }
  return false
}
export function entranceSolid(x,z,r=.3){
  const nearby=entrances.get(zone(x,z))
  if(!nearby)return false
  for(const s of nearby){
    if(abs(s.x-x)>5+r||abs(s.z-z)>5+r)continue
    const {u,v}=streetLocal(s,x,z)
    // The upper nosing is where the normal foot solver takes over. Prevent
    // vehicles and pavement walkers from crossing the open stairwell.
    if(v<2.36+r&&v> -3.66-r&&abs(u)<2.33+r&&(v<1.07+r||abs(u)>1.83-r))return true
  }
  return false
}
const diff=(a,b)=>atan2(sin(a-b),cos(a-b))
const mix=(a,b,t)=>a+(b-a)*t
const clip=t=>min(1,max(t,0))
const smooth=t=>t*t*(3-2*t)
const samples=4
function route(id,name,color,maxSpeed,elevation,headway,ids){
  const line={id,name,color,maxSpeed,headway,stops:[],path:[],blocks:[]}
  // Extra knots carry the alignment through the headland and into the city.
  const anchors=ids.map(k=>typeof k==='string'?{...stationById[k].hub,station:stationById[k]}:{x:k[0],z:k[1]})
  let total=0
  for(let i=0;i<anchors.length;i++){
    const p=anchors[i],a=anchors[i-1],b=anchors[i+1]
    const before=a?atan2(p.x-a.x,p.z-a.z):atan2(b.x-p.x,b.z-p.z)
    const after=b?atan2(b.x-p.x,b.z-p.z):before
    p.yaw=before+.5*diff(after,before)
    p.flat=p.station?40:0
  }
  const append=(x,z)=>{
    const prev=line.path.at(-1)
    if(prev){
      const d=hypot(x-prev.x,z-prev.z)
      if(d<.0001)return
      total+=d
    }
    line.path.push({x,z,s:total})
  }
  for(const [i,p] of anchors.entries()){
    const a=anchors[i-1],tx=sin(p.yaw),tz=cos(p.yaw)
    if(a){
      const ax=sin(a.yaw),az=cos(a.yaw)
      const x1=a.x+a.flat*ax,z1=a.z+a.flat*az,x2=p.x-p.flat*tx,z2=p.z-p.flat*tz
      const gap=hypot(x2-x1,z2-z1),h=gap*.365,N=Math.ceil(gap/samples)
      for(let j=1;j<=N;j++){
        const t=j/N,q=1-t,g=smooth(t)
        append(mix(x1,x2,g)+3*t*q*h*(q*ax-t*tx),mix(z1,z2,g)+3*t*q*h*(q*az-t*tz))
      }
    }else append(p.x-p.flat*tx,p.z-p.flat*tz)
    if(p.station){
      for(let j=-p.flat+samples;j<=0;j+=samples)append(p.x+j*tx,p.z+j*tz)
      line.stops.push({station:p.station,x:p.x,z:p.z,s:total,yaw:p.yaw,index:line.stops.length})
      p.station.lines.push(line)
      for(let j=samples;j<=p.flat;j+=samples)append(p.x+j*tx,p.z+j*tz)
    }
  }
  // Define zero at the initial stop marker. Retain the straight headshunts.
  for(const p of [...line.path,...line.stops])p.s-=40
  line.length=line.stops.at(-1).s
  for(let i=0;i<line.path.length;i++){
    const p=line.path[i],a=line.path[max(0,i-1)],b=line.path[min(line.path.length-1,i+1)]
    p.yaw=atan2(b.x-a.x,b.z-a.z)
    // A platform and the complete train fit on a level tangent. Ease the
    // vertical alignment back to full grade with a cubic Hermite join.
    let vertical=p.s
    for(const stop of line.stops){
      const u=p.s-stop.s,d=abs(u)
      if(d>=156)continue
      const f=clip((d-34)/122)
      vertical=stop.s+Math.sign(u)*(156*smooth(f)+122*f*f*(f-1))
      break
    }
    p.y=typeof elevation==='function'?elevation(vertical):elevation
  }
  for(let i=0;i<line.path.length;i++){
    const p=line.path[i],a=line.path[max(0,i-1)],b=line.path[min(line.path.length-1,i+1)]
    p.grade=(b.y-a.y)/(b.s-a.s)
    p.k=diff(b.yaw,a.yaw)/(b.s-a.s)
    const throat=min(p.s,line.length-p.s)<116
    // Allow a little cant in addition to 0.9 m/s² passenger lateral acceleration.
    p.limit=min(throat?12:maxSpeed,sqrt(1.35/max(.0001,abs(p.k))))
  }
  // Backward braking envelope from every permanent restriction, for both directions.
  for(const dir of [-1,1]){
    let v=maxSpeed,last=null
    for(let i=dir===1?line.path.length-1:0;line.path[i];i-=dir){
      const p=line.path[i]
      v=min(p.limit,last?sqrt(v*v+1.55*abs(p.s-last.s)):v)
      if(dir>0)p.plus=v
      else p.minus=v
      last=p
    }
  }
  for(const [i,stop] of line.stops.entries()){
    stop.y=pose(line,stop.s).y
    const next=line.stops[i+1]
    line.blocks.push(stop.s)
    if(next){
      const n=Math.ceil((next.s-stop.s)/150)
      for(let j=1;j<n;j++)line.blocks.push(mix(stop.s,next.s,j/n))
    }
  }
  return line
}
export function sampleIndex(path,s){
  let lo=0,hi=path.length-1
  while(hi-lo>1){
    const n=(lo+hi)>>1
    if(path[n].s<=s)lo=n
    else hi=n
  }
  return lo
}
export function pose(line,s,lateral=0){
  const i=sampleIndex(line.path,s),a=line.path[i],b=line.path[i+1],t=(s-a.s)/(b.s-a.s)
  const yaw=a.yaw+diff(b.yaw,a.yaw)*t
  return {x:mix(a.x,b.x,t)+cos(yaw)*lateral,z:mix(a.z,b.z,t)-sin(yaw)*lateral,y:mix(a.y,b.y,t),yaw,
    grade:mix(a.grade,b.grade,t),k:mix(a.k,b.k,t)}
}
// Arriving trains cross to the departure track before reversing at the buffer.
export function laneOffset(line,s,dir){
  const d=dir>0?line.length-s:s
  return dir*trackOffset*(2*smooth(clip((d-34)/80))-1)
}
export function trainPose(train,offset=0){
  const {line,dir}=train,s=(train.present??train.s)+offset*dir
  const p=pose(line,s,laneOffset(line,s,dir))
  p.yaw+=Math.atan((laneOffset(line,s+.5,dir)-laneOffset(line,s-.5,dir)))+(dir<0?PI:0)
  p.grade*=dir
  return p
}
export const lines=[
  route('C','Coast','#2aade2',30,s=>-12-15.5*smooth(clip((s-2919)/740)),70,
    ['lido','borgo','corso','porto','saline','point','west','lion','sutton','docks','navy']),
  route('V','Valley','#44c58f',33,s=>-22+5*smooth(clip((s-6960)/390)),73,
    ['lido','molino','abbey','vines','falco','market','fort','orchard','farm','exchange','liberty','sutton','quay']),
  route('A','Airport Express','#f6b744',46,s=>13.5-47*smooth(clip((s-395)/1830))-6*smooth(clip((s-2440)/1160)),67,
    ['PLU',[429,-1550],[330,-820],[-16,-183],'corso',[398,71],'lion','docks','KHV']),
  route('R','Regional','#bca4ff',41,-50,76,
    ['molino','corso','market','fort','farm','moor']),
  route('H','Highlands','#e88998',34,s=>-11-5*smooth(clip((s-2870)/650)),76,
    ['orchard','hill','moor','grain','KHV','navy'])
]
export const stopAt=(line,station)=>line.stops.find(q=>q.station===station)
export const destination=(line,dir)=>line.stops.at(dir===1?-1:0).station
export const departs=(line,station,dir)=>station!==destination(line,dir)
// All entrances, stairs, mezzanines and platforms occupy their actual world
// coordinates. Every platform at an interchange meets the same vertical shaft.
export function stairPlan(w,s){
  const start=1.38,end=-7.16
  const lip=streetPoint(s,0,1.69)
  const top=(w.nearest?streetHeight(w,lip.x,lip.z):w.height(lip.x,lip.z))+.028
  // More cover on falling ground. Keep a fixed going and constant risers
  // within a flight. Collision follows the line joining the nosings.
  const far=streetPoint(s,0,-16.35)
  const depth=s.id==='PLU'?0:max(5.26,top-w.height(far.x,far.z)+4.15)
  const steps=Math.ceil(depth/.177)||1
  return {top,depth,start,end,steps,bottom:top-depth,
    level:v=>top-depth*clip((start-v)/(start-end))}
}
export function platformLocal(stop,x,z){
  return {u:(x-stop.x)*cos(stop.yaw)-(z-stop.z)*sin(stop.yaw),v:(x-stop.x)*sin(stop.yaw)+(z-stop.z)*cos(stop.yaw)}
}
export function platformPoint(stop,u,v){
  return {x:stop.x+u*cos(stop.yaw)+v*sin(stop.yaw),z:stop.z-u*sin(stop.yaw)+v*cos(stop.yaw)}
}
