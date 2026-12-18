// Local ship coordinates use +u to port and +v forwards. The meshes,
// collision envelopes and boarding points all use the same deck plans.
import {riverX,halfChannel,quayDeck} from './east.js'
const {sin,cos,abs,min,max,hypot,floor,PI}=Math
// Cross sections from transom to stem. Each row pairs the outer gunwale
// [half beam, length, sheer] with the corresponding inner cockpit edge.
export const motorStations=[
  [.933,-2.409,.755,.82,-2.18],[1.043,-2.373,.755,.892,-2.129],
  [1.115,-2.265,.758,.946,-2.034],[1.181,-1.46,.783,1.008,-1.46],
  [1.232,-.516,.814,1.052,-.516],[1.25,.38,.853,1.053,.148],
  [1.219,.82,.869,1.011,.341],[1.153,1.35,.909,.926,.376],
  [1.033,1.805,.943,.718,.396],[.827,2.247,.977,.517,.417],
  [.521,2.622,1.006,.347,.428],[.19,2.878,1.026,.211,.44],
  [.064,2.937,1.03,.113,.444],[0,2.948,1.031,0,.448]
]
export const cargoHull=[[-1,.58],[-.974,.91],[-.84,1],[.595,1],[.757,.926],[.886,.703],[.978,.264],[1,.034]]
export const cutterHull=[[-1,.866],[-.864,1],[.379,1],[.617,.918],[.812,.682],[.954,.298],[1,.079]]
export const cutterDeck=3.558
export const cutterRise=t=>cutterDeck+max(0,t-.38)**2*2.85
export const ferryHull=[[-1,.485],[-.952,.763],[-.827,.957],[-.704,1],[.704,1],[.827,.957],[.952,.763],[1,.485]]
export const cargoRise=t=>7.37+max(0,t-.64)**2*18.1
export const wheelhouseHeight=q=>q.design<2?20.44:14.71
export const rampTop=11.7,rampEnd=26.5,rampWidth=1.33
export const rampHeight=u=>7.39-4.921*min(1,max(0,(u-rampTop)/(rampEnd-rampTop)))
export const railHeight=1.08
export const ferryDeck=4.81,ferryUpper=8.62
const terminal=(name,x,z)=>{
  const shore=riverX(z)-halfChannel(z)-3.5
  return {name,x,z,shore,y:quayDeck(shore,z),edge:x-14.36}
}
export const terminals=[terminal('Southwark Steps',2645,-28),terminal('Exchange Landing',2564,-413)]

const stationZ=-737,stationX=riverX(stationZ)+halfChannel(stationZ)+3.81
export const station={name:'Alder Rescue Station',z:stationZ,shore:stationX,y:quayDeck(stationX,stationZ),
  edge:2665.87,berth:{x:2649,z:stationZ,yaw:0}}
export const stationStart=()=>({x:station.edge+2.97,z:station.z,yaw:-PI/2})

export function localPoint(q,p){
  const dx=p.x-q.x,dz=p.z-q.z
  return {u:dx*q.c-dz*q.s,v:dx*q.s+dz*q.c}
}
export function worldPoint(q,u,v,yaw=0){
  return {x:q.x+u*q.c+v*q.s,z:q.z-u*q.s+v*q.c,yaw:q.yaw+yaw}
}
export function hullSize(q,v){
  const t=v*2/q.depth,outline=q.cutter?cutterHull:q.ferry?ferryHull:cargoHull
  if(abs(t)>1)return {beam:0,deck:0}
  for(let i=1;i<outline.length;i++){
    const [b,y]=outline[i]
    if(t>b)continue
    const [a,x]=outline[i-1],f=(t-a)/(b-a)
    const rise=q.cutter?cutterRise:cargoRise
    return {beam:(x+(y-x)*f)*q.width*.5,deck:q.ferry?ferryDeck:rise(a)*(1-f)+rise(b)*f}
  }
}
export function nearHull(q,x,z,r=0){
  if(abs(x-q.x)>q.depth*.5+r||abs(z-q.z)>q.depth*.5+r)return false
  const {u,v}=localPoint(q,{x,z}),L=q.depth*.5
  return abs(v)<L+r&&abs(u)<hullSize(q,min(L,max(-L,v))).beam+r
}
export function cargoStart(q){return worldPoint(q,rampEnd+2.12,q.gangway,-PI/2)}
export function dockAt(x,z,r=0){
  if(x<2500-r||x>2700+r)return
  if(x>=station.edge-r&&x<=station.shore+r&&abs(z-station.z)<(x<station.edge+14?6.35:2.44)+r)return station
  return terminals.find(d=>x>=d.shore-r&&x<=d.edge+r&&abs(z-d.z)<(x>d.edge-18?5.89:2.36)+r)
}
export function landingY(d,x){
  if(d===station)return d.y+(cutterDeck-d.y)*min(1,max(0,(d.shore-x)/(d.shore-d.edge-14)))
  return d.y+(ferryDeck-d.y)*min(1,max(0,(x-d.shore)/(d.edge-d.shore-18)))
}
export function dockStart(d){return {x:d.edge-3,z:d.z,yaw:PI/2}}
export function onGangway(q,u,v,r=0){
  return q.cargo&&q.docked&&abs(v-q.gangway)<=rampWidth-r&&u>=rampTop-.5&&u<=rampEnd+.22
}
export function cargoAccess(ships,x,z){
  if(x<3400||x>3980||z<37||z>87)return
  for(const q of ships){
    if(!q.docked)continue
    const {u,v}=localPoint(q,{x,z})
    if(u>rampEnd-.66&&onGangway(q,u,v,.32))return q
  }
}
// Walkable pilot house and location of its console on the ship.
export function cabinPlan(q){
  if(q.cutter)return {width:7.12,length:8.8,z:1.45,y:6.086,head:3.214}
  const H=wheelhouseHeight(q)
  return {width:22.41,length:15.1,z:-q.depth*.345+2,y:H+7.206,head:3.484}
}
export function wheelPosition(q){
  const r=cabinPlan(q)
  return worldPoint(q,0,r.z+r.length*.5-2.956,0)
}
export function inCabin(q,u,v,r=.38){
  const plan=cabinPlan(q),x=abs(u),z=v-plan.z
  return x<plan.width*.5-r&&abs(z)<plan.length*.5-r&&
    !(x<min(4.8,plan.width*.36)+r&&z>plan.length*.5-2.07-r)
}
export function deckY(q,p,upper=false){
  const {u,v}=localPoint(q,p)
  const dy=(q.heave||0)+u*(q.roll||0)-v*(q.pitch||0)
  if(p.cabin)return cabinPlan(q).y+dy
  if(q.cutter)return hullSize(q,v).deck+dy
  if(q.ferry)return (upper?ferryUpper:ferryDeck)+dy
  if(upper)return wheelhouseHeight(q)+11.03+dy
  if(onGangway(q,u,v))return rampHeight(u)+dy
  return hullSize(q,v).deck+dy
}

// Return true inside a deck fitting, including the wheelhouse stairwell.
// Rail and side shell clearances are tested separately so a chase camera
// can swing over open water without intersecting stacked cargo.
export function fittings(q,u,v,upper,r=.33){
  const x=abs(u),z=abs(v)
  if(q.cutter)return x<3.24+r&&z<6.33+r||x<2.19+r&&abs(v+13.28)<4.91+r||x<1.31+r&&abs(v-14.7)<2.08+r
  if(q.ferry){
    if(upper)return x<3.93+r&&z<8.72+r||x<1.44+r&&abs(z-11.8)<1.08+r
    return x<4.96+r&&z<14.2+r||
      abs(x-4.08)<1.47+r&&abs(z-19)<.48+r
  }
  const L=q.depth*.5,centre=-L*.69
  if(upper)return x<.61+r&&abs(v-centre-.4)<.62+r||abs(x-9.24)<.57+r&&abs(v-centre-1.13)<.63+r
  if(x<8.47+r&&abs(v-centre)<9.34+r||x<3.67+r&&abs(v-centre+11.39)<2.89+r)return true
  if(x<4.55+r&&abs(v-L*.819)<L*.052+r)return true
  if(q.design===2){
    if(x<1.45+r&&v> -L*.49-r&&v<L*.73+r)return true
    for(let k=0;k<4;k++)if(hypot(x-4.9,v+L*(.391-k*.254))<3.72+r)return true
    return false
  }
  return x<9.06+r&&v> -L*.466-r&&v< -L*.466+floor(q.depth*.591/12.49)*12.47+r
}
export function deckFree(q,p,upper=false){
  const {u,v}=localPoint(q,p)
  if(fittings(q,u,v,upper))return false
  if(upper)return q.ferry?abs(u)<6.32&&abs(v)<15.84:abs(u)<11.43&&abs(v+q.depth*.345-2)<7.62
  if(onGangway(q,u,v,.36))return true
  return abs(v)<q.depth*.5-.49&&abs(u)<hullSize(q,v).beam-.465
}
export const onStairs=(q,u,v,upper)=>{
  const x=abs(u)
  if(q.cutter)return abs(v-4.48)<1.925&&x>3.38
  if(q.ferry)return abs(v)<2.35&&abs(x-(upper?4.83:5.78))<1.72
  return abs(v+q.depth*.345-6.42)<2.36&&x>8.42
}
export function stairExit(q,s,upper){
  if(q.cutter)return worldPoint(q,s*4.16,4.48)
  return q.ferry?worldPoint(q,s*(upper?4.94:5.97),0,q.dir<0?PI:0):
    worldPoint(q,s*(upper?9.95:10.28),-q.depth*.345+6.42,0)
}
export function boardFromBoat(ships,p){
  if(abs(p.speed)>2.3)return
  for(const q of ships){
    if(abs(q.speed)>2.35)continue
    const {u,v}=localPoint(q,p)
    if(u> -q.width*.5||u< -q.width*.5-6.65||abs(v)>q.depth*.35)continue
    return {q,v}
  }
}
export function returnBoat(boats,q,p){
  const {u,v}=localPoint(q,p)
  if(u> -9)return
  return boats.find(b=>{
    const t=localPoint(q,b)
    return t.u< -q.width*.5&&t.u> -q.width*.5-6.8&&abs(t.v-v)<4.28&&!b.occupied
  })
}

// Watertight collision surface for the articulated ship models. The top of
// this low-detail shell seals deck hatches. Cross sections follow the same
// stations and flare as the visible plating in the three mesh builders.
export function vesselSkin(q){
  const outline=q.cutter?cutterHull:q.ferry?ferryHull:cargoHull
  const rings=q.cutter?[[-1.86,.642],[.271,.903],[.428,.909],[3.12,.991]]:
    q.ferry?[[-2.8,.69],[.51,.923],[3.59,1]]:[[-3.6,.866],[1.07,1],[6.81,1]]
  const data=[]
  const quad=(a,b,c,d)=>data.push(...a,...b,...c,...a,...c,...d)
  const pt=(j,i,s)=>[s*q.width*.5*outline[j][1]*rings[i][1],rings[i][0],outline[j][0]*q.depth*.5]
  const top=rings.length-1
  for(let j=1;j<outline.length;j++){
    quad(pt(j-1,0,-1),pt(j-1,0,1),pt(j,0,1),pt(j,0,-1))
    quad(pt(j-1,top,-1),pt(j,top,-1),pt(j,top,1),pt(j-1,top,1))
    for(let i=1;i<=top;i++)for(const s of [-1,1]){
      const a=s>0?j-1:j,b=s>0?j:j-1
      quad(pt(a,i-1,s),pt(a,i,s),pt(b,i,s),pt(b,i-1,s))
    }
  }
  for(const j of [0,outline.length-1])for(let i=1;i<=top;i++){
    const s=j?1:-1
    quad(pt(j,i-1,-s),pt(j,i-1,s),pt(j,i,s),pt(j,i,-s))
  }
  return data
}
