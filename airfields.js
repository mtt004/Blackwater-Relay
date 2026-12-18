// Metres, +Z south. U runs along the runway, V toward the terminal.
// One airfield chart drives surveying, collision, signs, movement and ATC.
const {max,min,abs,hypot,PI}=Math
const ease=v=>{const f=max(0,min(1,v));return f*f*(3-2*f)}
function site(id,name,x,z,angle,y,length,width,taxi,apron,hall,designators,frequency){
  const c=angle===0?1:0,s=angle===0?0:1
  const world=(u,v,h=0)=>({x:x+u*c-v*s,z:z+u*s+v*c,y:y+h})
  const local=(X,Z)=>({u:(X-x)*c+(Z-z)*s,v:(Z-z)*c-(X-x)*s})
  const half=id==='PLU'?70:49
  const entry=world(hall.u,hall.v+hall.half+5)
  return {id,name,x,z,y,c,s,angle,world,local,length,width,taxi,apron,hall,half,entry,
    runway:designators,frequency,yaw:PI/2-angle,
    station:world(hall.u-half-22,hall.v+hall.half+9),
    gates:[-half*.485,half*.485,half+55].map((offset,i)=>({number:i+1,u:hall.u+offset,v:apron})),
    tower:{u:hall.u+half+58,v:hall.v-7},shed:{u:hall.u-half-105,v:hall.v-22}}
}
export const airports=[
  site('PLU','Lucente International',385,-2380,0,4.15,1900,42,123,239,{u:136,v:348,half:30},['09','27'],'119.35'),
  site('KHV','Kingshaven East',4452,-974,PI/2,3.28,1320,32,83,154,{u:86,v:229,half:23},['18','36'],'121.70')
]
export function airportAt(x,z){
  if(x>=-699&&x<=1469&&z>=-2512&&z<=-1924)return airports[0]
  if(x>=4125&&x<=4582&&z>=-1721&&z<=-220)return airports[1]
  return null
}
export function airfieldReserve(x,z,gap=0){
  const a=airportAt(x,z)
  if(!a)return false
  const {u,v}=a.local(x,z)
  const hall=a.hall
  return abs(u)<a.length*.5+71+gap&&v> -79-gap&&v<a.taxi+38+gap||
    abs(u-hall.u)<a.half+150+gap&&v>a.taxi-20&&v<hall.v+hall.half+48+gap
}
export const localHall=(a,x,z)=>{
  const {u,v}=a.local(x,z)
  return {u:u-a.hall.u,v:v-a.hall.v}
}
export function inTerminal(a,x,z){
  if(!a)return false
  const {u,v}=localHall(a,x,z)
  return abs(u)<a.half&&abs(v)<a.hall.half
}
export function terminalFixtures(a){
  if(a.fixtures)return a.fixtures
  const boxes=[]
  const add=(u,v,w,d,kind)=>boxes.push({u,v,w,d,kind})
  const W=a.half,H=a.hall.half
  for(const sign of [-1,1]){
    add(sign*W,0,.48,H*2,'glass')
    for(const end of [-1,1]){
      const door=W*.485,gap=3.1
      add(sign*(door-gap+2.9)/2,end*H,door-gap-2.9,.48,'glass')
      add(sign*(W+door+gap)/2,end*H,W-door-gap,.48,'glass')
    }
    add(sign*W*.805,H*.41,W*.24,3.7,sign<0?'bags':'check')
    add(sign*W*.806,-H*.5,W*.216,3.1,sign<0?'coffee':'shop')
    for(const row of [0,1]){
      add(sign*W*.247,-H*.52+row*3.8,8.8,1.15,'seats')
      add(sign*W*.247,H*.45+row*3.5,8.8,1.15,'seats')
    }
    for(const k of [-1,1])add(sign*W*.624,k*(H-5),1.04,1.04,'column')
    add(sign*W*.61,0,5.4,1.1,'gate')
  }
  return a.fixtures=boxes
}
export function airportSolid(x,z,r=.3){
  const a=airportAt(x,z)
  if(!a)return false
  const {u,v}=a.local(x,z)
  if(abs(u-a.tower.u)<6.3+r&&abs(v-a.tower.v)<6.3+r)return true
  if(abs(u-a.shed.u)<31+r&&abs(v-a.shed.v)<19+r)return true
  if(abs(u-a.hall.u)>a.half+r+1||abs(v-a.hall.v)>a.hall.half+r+1)return false
  for(const b of terminalFixtures(a))
    if(abs(u-a.hall.u-b.u)<b.w*.5+r&&abs(v-a.hall.v-b.v)<b.d*.5+r)return true
  return false
}
export function nearestStrip(x,z){
  const [a,b]=airports
  return hypot(x-a.x,z-a.z)<hypot(x-b.x,z-b.z)?a:b
}
export function runwayAt(x,z,margin=0){
  const a=airportAt(x,z)
  if(!a)return null
  const {u,v}=a.local(x,z)
  if(abs(u)<a.length*.5+margin&&abs(v)<a.width*.5+margin)return a
  return null
}
export function connectAirports(nodes,ids,link,roads){
  const hubs={airBend:[848,-1221],airRoad:[927,-1570],airFork:[861,-1909],
    lucenteArrivals:[520,-1957],airTurn:[292,-1945],eastAccess:[4167,-783],
    eastArrivals:[4179,-895],eastLoop:[4189,-1105],
    prato:[1153,-1497],frutta:[1267,-1173],ginepro:[1213,-1938],vigna:[1506,-1684],
    salita:[1604,-2040],olmo:[1688,-2269],leccio:[1458,-2522],gabbiani:[884,-2620],
    terrazza:[504,-2566],monte:[-72,-2615],capo:[-577,-2495],riserva:[-319,-2530],
    hazel:[4028,-1356],groveEast:[3852,-1575],beeches:[4012,-1595]}
  for(const [id,[x,z]] of Object.entries(hubs))ids[id]=nodes.push({x,z})-1
  const road=(a,b,path=[],v=60)=>link(a,b,'express',path,v,12)
  road('cairn','airBend',[[691,-1159],[791,-1190]])
  road('airBend','airRoad',[[914,-1312],[961,-1421],[955,-1506]])
  road('airRoad','airFork',[[874,-1641],[826,-1766],[830,-1853]],70)
  road('airFork','lucenteArrivals',[[826,-1951],[674,-1958]],40)
  road('lucenteArrivals','airTurn',[[341,-1959]],40)
  road('airTurn','airFork',[[315,-1901],[643,-1887]],50)
  road('wind','eastAccess',[[4077,-762]])
  road('eastAccess','eastArrivals',[],40)
  road('eastArrivals','eastLoop',[[4179,-1050]],40)
  road('eastLoop','wind',[[4113,-1112],[4012,-938]])
  // Through lanes link the old ridge, orchards and terminal without forcing
  // rural journeys onto an airport service road or across a runway.
  function lane(a,b,path=[],limit=50,width=8.8){
    link(a,b,'pass',path,limit,width)
    roads.at(-1).zone='lane'
  }
  lane('airBend','frutta',[[1036,-1217],[1146,-1163]])
  lane('frutta','fieldgate',[[1300,-1035],[1394,-973]])
  lane('frutta','orchard',[[1371,-1207]])
  lane('frutta','prato',[[1200,-1280],[1141,-1341]])
  lane('airRoad','prato',[[1018,-1594],[1090,-1555]])
  lane('prato','vigna',[[1267,-1486],[1394,-1569]])
  lane('prato','ginepro',[[1201,-1615],[1195,-1809]])
  lane('airFork','ginepro',[[982,-1903],[1122,-1973]],60)
  lane('ginepro','salita',[[1343,-1914],[1520,-2008]],60)
  lane('salita','vigna',[[1633,-1923],[1610,-1818]])
  lane('salita','chalkhill',[[1791,-1928],[1896,-1810]])
  lane('vigna','windmill',[[1610,-1571],[1640,-1488]])
  lane('salita','olmo',[[1647,-2130]])
  lane('olmo','leccio',[[1645,-2376],[1562,-2486]])
  lane('leccio','gabbiani',[[1298,-2587],[1148,-2579],[971,-2642]])
  lane('gabbiani','terrazza',[[739,-2594],[592,-2541]])
  lane('terrazza','monte',[[350,-2538],[163,-2547],[44,-2613]])
  lane('monte','capo',[[-212,-2666],[-369,-2631],[-486,-2587]],40,7)
  lane('monte','riserva',[[-205,-2552]],40,7)
  lane('riserva','capo',[[-453,-2502]],40,7)
  lane('eastLoop','hazel',[[4193,-1190],[4140,-1259]])
  lane('grain','hazel',[[3888,-1326]])
  lane('hazel','beeches',[[4083,-1503],[4067,-1583]])
  lane('beeches','groveEast',[[3923,-1621]])
  lane('groveEast','lea',[[3709,-1591],[3559,-1670]])
  lane('groveEast','grain',[[3811,-1465]])
}
