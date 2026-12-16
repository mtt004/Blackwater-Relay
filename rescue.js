import {bridges} from './east.js'
import {fairway,intersects,helmStep,pilotStep,berthShip} from './shipping.js'
import {nearHull,station} from './marine.js'
const {abs,min,max,sin,cos,PI,atan2,sqrt}=Math
const ease=t=>t<0?0:t>=1?1:t*t*(3-2*t)
const lift=bridges[1]
const entrance=station.berth
// Starboard traffic lane at Lion Bridge. The ferry uses the other half
// of the channel. The patrol continues past the mouth before turning.
const knots=[[entrance.x,entrance.z],[entrance.x,-716],[2621,-662],[2582,-611],
  [2566,-573],[2564,-552],[2566,-527],[2585,-466],[2623,-389],
  [2664,-299],[2683,-236],[2689,-182],[2689,-150],[2689,-121],
  [2687,-73],[2672,-19],[2653,47],[2642,119],[2640,184],[2640,229]]
const outbound=fairway(knots)
const turn=fairway([[2640,229],[2640,257],[2627,304],[2583,325],[2532,311],
  [2513,272],[2526,226],[2574,184],[2624,135],[2642,80]])
const inbound=fairway([[2642,80],[2643,60],[2651,29],[2672,-19],...knots.slice(2,15).reverse()])
const fold=z=>ease((abs(z+552)-40)/52)
const endPoint=inbound.sample(inbound.length)
const stern=fairway([[endPoint.x,endPoint.z],[2646,-693],[entrance.x,-717],[entrance.x,entrance.z]])
const dockTurn=stern.sample(0).yaw+PI-endPoint.yaw
const segments=[outbound,turn,inbound,null,stern]
export function rescueCutter(){
  const q={cutter:true,name:'North Watch',home:entrance,side:1,depth:44,width:10.22,
    wait:31,dir:1,ramp:1,heave:0,visits:-1,mast:1,airDraft:17.8}
  berthShip(q)
  q.wait=31
  return q
}
export function patrolSamples(consider){
  for(const leg of [0,1,2,4]){
    const path=segments[leg].path
    for(let i=0;i<path.length;i+=2){
      const point=path[i]
      consider(leg===4?{...point,yaw:point.yaw+PI}:point,
        {leg,progress:point.length,dir:leg>=2?-1:1})
    }
  }
}
function safe(h,p,q,pose){
  if((p.mode==='boat'||p.swim)&&nearHull(pose,p.x,p.z,3.19))return false
  for(const ship of h.vessels)if(ship!==q&&intersects(ship,pose,1.78))return false
  return true
}
export function rescueStep(h,w,p,q,t,dt){
  q.mast=fold(q.z)
  q.airDraft=9.64+8.16*q.mast
  if(q.pilot)return pilotStep(w,h,q,dt)
  if(q.manual)return helmStep(w,h,q,dt)
  if(q.docked){
    if(q.helm)return
    q.wait=max(0,q.wait-dt)
    q.ramp=ease(min(q.wait,49-q.wait)/2.35)
    if(q.wait>0)return
    q.docked=false;q.leg=0;q.progress=0;q.dir=1;q.wait=49
  }
  if(q.leg===3){
    // Turn in the pool before backing down onto the service berth.
    q.progress=min(1,q.progress+dt/15.4)
    q.yaw=endPoint.yaw+atan2(sin(dockTurn),cos(dockTurn))*ease(q.progress)
    q.c=cos(q.yaw);q.s=sin(q.yaw)
    if(q.progress>=1){q.leg=4;q.progress=0}
    return
  }
  const route=segments[q.leg],left=route.length-q.progress,reverse=q.leg===4
  const distance=(lift.z-q.z)*q.dir
  const waiting=distance>0&&distance<162&&h.bridge.phase!=='open'
  const ahead=waiting?max(0,distance-52):Infinity
  const braking=q.leg===2||reverse?left:Infinity
  const cruise=reverse?3.71:q.leg===1?8.4:10.15
  const target=min(cruise,sqrt(min(ahead,braking)*2.59))
  const current=abs(q.speed)
  const speed=current+min(dt*1.27,max(-1.64*dt,target-current))
  const next=min(route.length,q.progress+min(ahead,speed*dt))
  const pose=route.sample(next,q.trial??={width:q.width,depth:q.depth,cutter:true})
  if(reverse)pose.yaw+=PI
  pose.c=cos(pose.yaw);pose.s=sin(pose.yaw)
  if(!safe(h,p,q,pose)){q.speed=0;q.obstructed=true;return}
  q.obstructed=false
  Object.assign(q,pose)
  q.speed=reverse?-speed:speed;q.progress=next
  if(route.length-q.progress>.001)return
  if(reverse){
    berthShip(q);q.ramp=0;q.dir=1
    return
  }
  q.progress=0;q.leg++
  if(q.leg===2)q.dir=-1
  if(q.leg===3)q.speed=0
}
