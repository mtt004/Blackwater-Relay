import {coping} from './structures.js'
import {dockAt,landingY} from './marine.js'
import {beachLine,height,clamp,pierDeck,pierApproach} from './world.js'
import {terrainHeight} from './terrain.js'
import {quayDeck} from './east.js'
import {kerbDrop} from './junctions.js'

const {sin,cos,atan,abs,max}=Math
// Visual surface elevations. The driving solver keeps its continuous height
// field, while shoes, tyres and their shadows can follow individual kerbs.
export function floorAt(w,x,z){
  const {road,dist,point}=w.nearest(x,z),edge=dist-(road?.width||0)/2
  const sidewalk=road&&!road.rural&&edge>0&&edge<5.5
  let y
  if(edge<=0)y=height(x,z)+.004
  else if(sidewalk)y=height(x,z)+.14-max(0,edge-3.5)*.05-kerbDrop(road,point.d,edge)
  else if(road?.rural&&edge<3.2)
    y=height(x,z)+.004-.014*clamp(edge/.48,0,1)-.08*clamp((edge-.48)/2.72,0,1)
  else {
    y=w.pavedHeight(x,z)??coping(x,z)??quayDeck(x,z)??terrainHeight(x,z)
    const coast=beachLine(x)-z
    const approach=z>110&&w.docks.find(d=>z<=d.z-28&&z>d.z-115&&abs(x-d.x)<2.9)
    if(approach)y=pierApproach(x,z,approach)
    else if(x>=-476&&x<=337&&coast>=27.25&&coast<=33.25)y=height(x,z)+.014
  }
  const landing=dockAt(x,z)
  if(landing)y=landingY(landing,x)
  const dock=w.pier(x,z)
  if(dock)y=pierDeck(z-dock.z)
  return {y,edge,sidewalk}
}

const corners=['rear-1','rear1','front-1','front1']
// Fit a plane to four contact patches. The body can pitch and roll on its
// suspension without raising the inside tyres off the ground.
export function fitCar(model,car,world){
  const rig=model.rig,s=sin(car.yaw),c=cos(car.yaw)
  const points=model.contact??=corners.map(name=>({wheel:rig[name],brake:name.startsWith('front')?rig[name.replace('front','caliper')]:null}))
  for(const point of points){
    const {x,z}=point.wheel.rest
    point.x=car.x+c*x+s*z
    point.z=car.z-s*x+c*z
    point.y=floorAt(world,point.x,point.z).y
    // An axle hanging over an edge extends to the suspension stop.
    // The river bed is not a wheel contact until the chassis reaches it.
    point.free=car.roadY!==undefined&&point.y<car.roadY-.65
    if(point.free)point.y=car.roadY-.143
  }
  const [a,b,d,e]=points
  const {x,z}=rig.front1.rest
  const pitch=atan((a.y+b.y-d.y-e.y)/(4*z))
  const roll=atan((b.y+e.y-a.y-d.y)/(4*x))
  const y=(a.y+b.y+d.y+e.y)*.25
  const angle=pitch+(car.dive||0),bank=roll+(car.lean||0)
  const axleUp=cos(angle)*cos(bank)
  for(const point of points){
    const {wheel,brake}=point,r=wheel.rest
    const travel=(point.y-y+r.y+sin(angle)*r.z-cos(angle)*sin(bank)*r.x)/axleUp-r.y
    wheel.position.y=r.y+clamp(travel,-.15,.15)
    if(brake)brake.position.y=wheel.position.y
  }
  return {pitch,roll,y}
}
