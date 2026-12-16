import {seabed} from './ocean.js'
const {hypot,abs}=Math

// Local chart soundings. The mooring line of each red-and-white buoy
// leads down to the centre of a recognisable part of the island's past.
export const diveSites=[
  ['Glass Bay',53,338.5,'Blue amphora','Trading skiff','Central pier'],
  ['Riva Sound',-1033,475.5,'Bronze bell','Drowned bell tower','Riva pier'],
  ['Salt Shoal',1068,308.25,'Pilot compass','Mail seaplane','Saline pier'],
  ['King’s Reef',2952,284.75,'Porcelain cup','Tea clipper','Meridian pier'],
  ['Cape Sterling',4074,247,'Brass clock','Paddle tug','Port pier']
].map(([name,x,z,relic,wreck,pier],id)=>({
  id,dock:[1,3,4,6,7][id],name,x,z,y:seabed(x,z),relic,wreck,pier,
  dx:(seabed(x+4,z)-seabed(x-4,z))/8,dz:(seabed(x,z+6)-seabed(x,z-6))/12
}))
export function closestSite(p,max=100){
  let nearest
  for(const site of diveSites){
    const d=hypot(p.x-site.x,p.z-site.z)
    if(d<max){nearest=site;max=d}
  }
  return nearest
}
// Collision is expressed in metres along the seabed. Broken hulls have
// open sections the diver can actually swim through.
export function swimFloor(x,z,eye=false){
  const bed=seabed(x,z)
  for(const q of diveSites){
    const u=x-q.x,v=z-q.z,a=abs(u),b=abs(v)
    if(a>13||b>13)continue
    const y=q.y+q.dx*u+q.dz*v
    let top=0
    if(q.id===1){
      if(abs(a-3.23)<.86&&abs(b-3.31)<.93)top=v<0?5.67:2.997
      if(abs(v+3.32)<.71&&a<3.51&&a>2.63)top=6.37
    }else if(q.id===2){
      if(abs(u+4)<1.083&&v> -8.93&&v<4.25)top=2.22
      if(abs(u+4)<8.2&&abs(v+.97)<1.43)top=Math.max(top,1.927-abs(u+4)*.07)
      if(abs(u+4)<2.2&&abs(v+8.18)<.89)top=2.036
      if(abs(u+4)<.56&&abs(v+8.29)<.8)top=3.64
    }else{
      const len=q.id?11:7
      if(b<len+.63){
        const width=3.484*(1-(Math.min(1,b/len))**4)+.223
        if(a<width)top=.178
        if(abs(a-width)<(eye?.95:.44)&&!(u>0&&v>.47&&v<4.45))top=eye?1.921:1.12
        if(eye&&!q.id&&abs(u+.67)<2.18&&v>.12&&v<5.81)top=Math.max(top,1.39)
      }
      if(q.id===4){
        if(a<2.76&&abs(v+6.81)<1.88)top=2.89
        if(abs(u+1.51)<1.06&&abs(v+6.88)<1.1)top=6.92
        if(abs(a-4.34)<.81&&abs(v+3)<2.68)top=3.673
      }else if(q.id===3&&a<2.43&&v>4.69&&v<8.71)top=1.314
    }
    return Math.max(y+top,bed)
  }
  return bed
}
export function discoveryAtSea(game){
  const {p,life}=game
  if(!p.swim||!life)return
  const site=closestSite(p,4.5)
  if(!site)return
  const d=life.record
  if(abs(p.swim.head-site.y-.87)<2.74){
    if(!d.finds.includes(site.id))return {title:'Recover '+site.relic,run:()=>{
      d.finds.push(site.id)
      life.chart(site)
      life.keep('Recovered '+site.relic+'  ·  Restore at Sterling Customs')
    }}
    if(life.shellReady(site))return {title:'Collect sea glass',run:()=>life.shell(site)}
  }else if(!p.swim.submerged){
    return {title:'Read dive marker',run:()=>{
      life.chart(site)
      life.keep(site.wreck+'  ·  '+Math.round(-site.y)+' m below  ·  Hold X to descend')
    }}
  }
}
export function diveHint(game){
  const {p,life}=game,site=closestSite(p,35)
  if(!site||!life)return ''
  const dist=Math.round(hypot(p.x-site.x,p.z-site.z))
  if(p.swim&&dist<5)return site.wreck+'   ·   '+Math.round(-site.y)+' m below the buoy'
  if(p.swim||p.mode==='boat')return site.name+'   ·   Dive marker   '+dist+' m'
  return ''
}
