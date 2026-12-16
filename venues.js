import {worldPoint,localPoint} from './marine.js'
const {abs,min,max,hypot,cos,sin,PI}=Math
// Width, depth and ceiling of each accessible room. The first two stations
// face the central aisle, leaving a clear exit through the entrance lobby.
export const venues=[
  ['Pier pavilion','Ride a gondola above the bay. Frame the sea from the top for your album.',15,8,4.4,'lagoon','Ride the wheel','Ticket desk'],
  ['Falco observatory','Find a clear sky and use the observatory telescope. Mark the old trading route on your chart.',16,16,9.2,'dome','Telescope','Hydrographic chart'],
  ['Rosso olive press','Press olives from the market, then sell the oil to the skyline restaurant or the port.',7.6,7.6,6.4,'press','Olive press','Orchard baskets'],
  ['Maritime museum','Recover relics below red dive markers and restore them at Customs. Every restored piece gets a display here.',22,18,7.2,'fort','Museum register','Coastal survey'],
  ['Salt racing club','Change the road car’s tyre compound, tune it for the weather and test it on a lap of Salt circuit.',30,12,5.4,'garage','Tyre bench','Start a lap'],
  ['Abbey of Santa Lucia','Bake flour from Alder Mill into bread. The market and rooftop dining room buy fresh loaves.',15,20,12.4,'abbey','Stone oven','Play the bells'],
  ['Market hall','Shop for olives, sell produce or trade sea glass. The most sought-after goods change with each market.',21,13,6.8,'market','Produce buyer','Olive stall'],
  ['Lantern marine club','Trade profits for swim fins or a longer air supply. Find new dive sites at the fort, Customs and observatory.',22,17,5.8,'club','Dive outfitter','Shipping chart'],
  ['Great clock chamber','Use the clock to change the hour. Watch the pendulum and play the bells over Kingshaven.',23,19,10.4,'clock','Set the hour','Westminster chimes'],
  ['Atlas picture gallery','Look across the city from the viewing terrace. Photos taken at special viewpoints hang here.',23,19,6.2,'gallery','Panorama','Photo archive'],
  ['Meridian dining room','Sell oil and fresh loaves to the kitchen. The chef pays a premium for a complete table.',24,18,5.8,'restaurant','Kitchen counter','Sky terrace'],
  ['Alder flour mill','Mill grain from Vale Granary or harvested fields. Sell the flour or bake it at Santa Lucia.',10,10,8.9,'mill','Millstones','Grain hopper'],
  ['Vale Granary','Pick up grain from the bins. Harvest full sacks with a tractor in wheat and barley fields.',25,14,7.4,'granary','Grain bins','Tractor yard'],
  ['Customs exchange','Restore finds for the fort museum, and export cargo at prices set by the ships currently in port.',27,17,6.1,'customs','Restore a find','Export desk']
].map(([name,info,width,depth,head,style,left,right],id)=>({id,name,info,width,depth,head,style,left,right}))

const heights={club:83,clock:22,gallery:189,restaurant:153}
export function publicDoors(world){
  return world.places.map((place,id)=>{
    const v=venues[id],depth=place.depth*.5
    let base=place.base??world.height(place.x,place.z)
    if(!place.base)for(const u of [-.5,0,.5])for(const z of [-.5,0,.5]){
      const pos=worldPoint(place,place.width*u,place.depth*z)
      base=max(base,world.height(pos.x,pos.z))
    }
    const deck=place.deck??base+.18
    // Select the nearest clear pedestrian arrival to the principal frontage.
    let entry,threshold
    for(const r of [1.57,2.72,3.87,4.98,6.3,7.2]){
      for(const u of [0,1.94,-1.94,3.74,-3.74,5.71,-5.71,8.91,-8.91]){
        if(abs(u)>place.width*.51)continue
        const pt=worldPoint(place,u,depth+r,PI)
        if(world.blocked(pt.x,pt.z,.61)||world.obstacle?.(pt.x,pt.z,.58))continue
        entry=pt
        threshold=worldPoint(place,u,depth+min(.3,r*.17),PI)
        break
      }
      if(entry)break
    }
    if(!entry)throw Error('No clear public entrance at '+place.name)
    threshold.y=world.height(entry.x,entry.z)
    const door={...v,place,entry,threshold,deck,x:place.x,z:place.z,yaw:place.yaw,c:place.c,s:place.s}
    const lift=heights[v.style]||0
    door.y=max(deck,world.height(place.x,place.z)+.37)+lift
    door.lift=lift
    const x=v.width*.5,z=v.depth*.5
    door.nav=[
      {id:'left',u:-x*.59,v:-z*.42,label:v.left,w:min(3.19,x*.53),d:min(1.68,z*.38)},
      {id:'right',u:x*.59,v:-z*.42,label:v.right,w:min(3.19,x*.53),d:min(1.68,z*.38)},
      {id:'exit',u:0,v:z-.173,label:lift?'Lift to street':'Exit',w:2.47,d:.14}
    ]
    // Room fixtures are also the player's physical obstacles and camera stops.
    door.furniture=door.nav.slice(0,2)
    const obstacle=(u,v,w,d)=>door.furniture.push({u,v,w,d})
    if(v.style==='abbey'){
      for(const k of [-1,1])for(let i=0;i<4;i++)obstacle(3.26*k,1.01+i*1.82,3.43,.759)
    }else if(v.style==='garage')obstacle(6.2,2.18,5.19,2.77)
    else if(v.style==='restaurant'||v.style==='market'){
      for(const k of [-1,1])for(const dist of [.36,.726])obstacle(x*k*dist,z*.438,2.24,2.18)
    }else if(v.style==='fort'){
      for(let i=0;i<5;i++)obstacle((i-2)*3.21,-z+1.163,1.68,1.382)
    }else if(v.style==='granary'||v.style==='customs'){
      for(const k of [-1,1])obstacle(k*.69*x,z*.46,4.321,3.1)
    }
    return door
  })
}
export function insidePosition(door,u,v,yaw=PI){
  return {...worldPoint(door,u,v,yaw),y:door.y}
}
export function roomClear(door,x,z,r=.347){
  const {u,v}=localPoint(door,{x,z})
  if(abs(u)>door.width*.5-.25-r||abs(v)>door.depth*.5-.25-r)return false
  for(const a of door.furniture)if(abs(u-a.u)<a.w*.5+r&&abs(v-a.v)<a.d*.5+r)return false
  return true
}
export function roomStation(door,p){
  const {u,v}=localPoint(door,p)
  let closest,dist=1.91
  for(const a of door.nav){
    const d=hypot(max(0,abs(u-a.u)-a.w*.5),max(0,abs(v-a.v)-a.d*.5))
    if(d<dist){closest=a;dist=d}
  }
  return closest
}
export function wheelRide(p,t){
  // Use the same pivot, angular velocity and cabin spacing as the wheel.
  const {door,pod}=p.ride
  const a=t*.106+pod*PI/10
  const point=worldPoint(door,18.9*cos(a),0)
  p.x=point.x;p.z=point.z
  p.y=door.deck+24+18.9*sin(a)-2.24
  p.ride.angle=a
}
