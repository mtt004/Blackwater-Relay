import {lines,stations,sampleIndex,stopAt,departs,destination} from './railNetwork.js'
const {min,max,abs,sqrt,round,ceil,floor}=Math
const clip=(v,a,b)=>min(b,max(a,v))
const dt=.05,g=9.80665
const dwellAt=(line,index)=>index===0||index===line.stops.length-1?14:line.stops[index].station.lines.length>1?11:9
export const clockText=time=>new Date((8*3600+floor(time))*1000).toISOString().slice(11,19)
export const minutes=s=>floor(round(s)/60)+'m '+String(Math.round(s)%60).padStart(2,'0')+'s'
export const nextStop=t=>t.line.stops[t.origin+t.dir].station
export const atStop=t=>t.dwell>0?t.line.stops[t.origin].station:null
const target=t=>t.line.stops[t.origin+t.dir].s
export const remaining=t=>abs(target(t)-t.s)
export const terminus=t=>destination(t.line,t.dir)
function makeTrain(line,n=0){
  return {line,number:line.id+String(n+1).padStart(2,'0'),n,s:0,dir:1,origin:0,load:48,alight:0,board:0,
    speed:0,accel:0,dwell:dwellAt(line,0),doors:0,hold:false,brake:0,slip:0,phase:0,trips:0,lag:0}
}
// Two-car electric multiple unit. Tractive effort changes from torque-limited to
// power-limited. Davis rolling/aerodynamic resistance, gradient and powered axle
// adhesion are opposing forces in N. AW passenger load adds to axle weight.
export function trainForces(t,request,grade,wet=0){
  const v=t.speed,mass=78200+76*t.load,weight=mass*g,effective=mass*1.065
  const mu=(.304-.16*wet)*(.72+.28/(1+v*.075))
  const grip=weight*mu,drive=min(147000,2680000/max(v,.1))
  const drag=1280+33*v+5.85*v*v+weight*grade
  const force=request*effective+drag
  const motor=min(drive,grip*.744),brakes=min(145000,grip)
  const net=clip(force,-brakes,motor)
  t.slip=max(0,min(abs(force),force>0?drive:145000)-abs(net))/weight
  t.brake=max(0,-net/brakes)
  t.effort=net
  t.adhesion=mu
  return (net-drag)/effective
}
function run(t,h,wet,red=Infinity){
  const {line,dir}=t
  t.phase+=h
  if(t.dwell>0){
    t.dwell=t.dwell<=h+1e-8?0:t.dwell-h
    const elapsed=dwellAt(line,t.origin)-t.dwell
    t.doors=clip(min((elapsed-.28)/.96,(t.dwell-.55)/1.08),0,1)
    t.accel=t.speed=0;t.brake=1
    return
  }
  const i=sampleIndex(line.path,t.s),a=line.path[i],b=line.path[i+1]
  const grade=a.grade*dir,d=remaining(t),v=t.speed
  const lineSpeed=dir>0?min(a.plus,b.plus):min(a.minus,b.minus)
  const dryStop=max(.64,.99-.16*wet+min(0,grade*7))
  const aim=min(d,red)
  const limit=min(lineSpeed,sqrt(max(0,2*dryStop*aim)))
  // Approach the braking parabola with a jerk-limited controller. Below a
  // walking pace use a position servo to align the four pairs of doors.
  let request=clip(1.75*(limit-v),-1.34,1.36)
  if(aim<v*v/(2*dryStop)+v*1.5+.35)request=min(request,-v*v/(2*max(.08,aim)))
  if(aim<1.3&&v<1.9)request=clip(-v*v/(2*max(.0001,aim)),-1.34,-.12)
  if(aim>.025&&v<.09)request=.35
  request=clip(request,t.accel-1.34*h,t.accel+1.05*h)
  t.accel=trainForces(t,request,grade,wet)
  const speed=max(0,v+t.accel*h),ds=(v+speed)*.5*h
  t.hold=red<=.13&&speed<.5
  t.speed=speed
  t.s+=dir*min(ds,aim)
  if(red<=ds){t.speed=0;t.accel=0}
  if(d<=ds+.0008||d<=.025&&speed<.065){
    t.entrySpeed=t.speed
    t.s=target(t)
    t.speed=t.accel=t.slip=0
    t.dwell=dwellAt(line,t.origin+=dir)
    const reverse=t.origin===0||t.origin===line.stops.length-1
    if(reverse)t.dir*=-1
    const busy=line.stops[t.origin].station.lines.length>1
    t.trips++
    t.alight=reverse?t.load:min(t.load,6+(t.n*23+t.trips*11)%(busy?27:16))
    t.board=min(138-t.load+t.alight,(reverse?24:7)+(t.n*5+t.trips*17)%(busy?34:18))
    t.load+=t.board-t.alight
    t.phase=0
    t.hold=false
  }
}
// Use the motion controller itself to produce working times. Keep just one
// event per platform, then distribute actual trains along the diagram.
function schedule(line){
  if(line.calls)return
  const t=makeTrain(line),calls=[]
  let time=0
  while(time<3000){
    const call={index:t.origin,dir:t.dir,arrive:time,leave:time+t.dwell}
    calls.push(call)
    const trips=t.trips
    do{run(t,dt,0);time+=dt}while(t.trips===trips&&time<3000)
    if(!t.origin)break
  }
  if(time>=3000)throw Error('Railway alignment failed on '+line.name)
  line.calls=calls
  line.period=time
  line.count=max(2,round(time/line.headway))
  line.interval=time/line.count
}
function callFor(t){return t.line.calls.find(c=>c.index===t.origin&&c.dir===t.dir)}
function spawn(line,n,age){
  const t=makeTrain(line,n)
  age=(age+line.period)%line.period
  const call=line.calls.findLast(c=>c.arrive<=age)
  Object.assign(t,{dir:call.dir,origin:call.index,dwell:dwellAt(line,call.index),
    load:38+(n*19+11*call.index)%50,trips:call.index+3*n,s:line.stops[call.index].s,board:12,alight:8})
  for(let time=call.arrive;time<age-dt*.5;time+=dt)run(t,dt,0)
  return t
}
function blockStart(line,value,dir){
  const b=line.blocks
  let lo=0,hi=b.length-1
  while(hi-lo>1){const m=(lo+hi)>>1;if(b[m]<value)lo=m;else hi=m}
  return b[dir>0?lo:hi]
}
function authority(train,crew){
  const {line,dir,s}=train
  let red=Infinity
  for(const other of crew){
    if(other===train)continue
    const separation=(other.s-s)*dir
    if(separation<=0)continue
    if(other.dir===dir){
      if(separation>red+220)continue
      const block=blockStart(line,other.s-19*dir,dir)
      red=min(red,max(0,(block-s)*dir-24))
    }else if((dir>0?line.length-other.s:other.s)<138){
      // Keep the points locked until the departing set has cleared the turnout.
      red=min(red,max(0,(dir>0?line.length-s:s)-155))
    }
  }
  return red
}
export function signalAspect(rail,line,s,dir){
  const trains=rail.byLine.get(line)
  let free=Infinity
  for(const t of trains){
    const d=(t.s-s)*dir
    if(d< -19)continue
    if(t.dir===dir)free=min(free,(blockStart(line,t.s-19*dir,dir)-s)*dir)
    else if((dir>0?line.length-t.s:t.s)<138)free=min(free,(dir>0?line.length-s:s)-132)
  }
  return free<1?'red':free<=155?'amber':'green'
}
export function journeyTime(line,from,to){
  schedule(line)
  const l=stopAt(line,from),r=stopAt(line,to)
  if(l===r)return 0
  const dir=l.index<r.index?1:-1
  const depart=line.calls.find(c=>c.dir===dir&&c.index===l.index)
  const next=line.calls.find(c=>c.index===r.index&&c.arrive>depart.arrive)
  return (next?.arrive??line.period)-depart.leave
}
export class Railway{
  constructor(){
    this.trains=[]
    this.byLine=new Map()
    this.time=this.debt=0
    for(const line of lines){
      schedule(line)
      const first=line.calls.find(c=>c.dir===1&&line.stops[c.index].station.id==='corso')
      const offset=first?first.leave-(line.id==='A'?27:20):line.interval*.42
      const fleet=Array.from({length:line.count},(_,i)=>spawn(line,i,offset+i*line.interval))
      this.trains.push(...fleet)
      this.byLine.set(line,fleet)
    }
  }
  step(seconds,wetness=0){
    this.debt+=seconds
    while(this.debt>=dt-1e-8){
      this.debt-=dt;this.time+=dt
      for(const [line,fleet] of this.byLine){
        for(const t of fleet){
          // Tunnels are sheltered. Viaducts collect rain and lose adhesion.
          const wet=line.id==='A'&&t.s<500?wetness:wetness*.12
          run(t,dt,wet,authority(t,fleet))
        }
      }
    }
    // Present both the car bodies and the player's moving floor at render
    // time. Physics and interlocking continue to use the fixed-step axle.
    for(const t of this.trains)t.present=t.s+t.dir*min(remaining(t),
      max(0,this.debt*(t.speed+.5*t.accel*this.debt)))
  }
  departures(station,line,after=0){
    const list=[]
    for(const path of line?[line]:station.lines){
      const stop=stopAt(path,station)
      if(!stop)continue
      for(const dir of [1,-1]){
        if(!departs(path,station,dir))continue
        const call=path.calls.find(c=>c.index===stop.index&&c.dir===dir)
        let best=Infinity,train=null
        for(const t of this.byLine.get(path)){
          const current=callFor(t)
          let wait=call.leave-(current.arrive+t.phase)
          if(current===call&&t.dwell>0)wait=t.dwell
          if(wait<after+.55)wait+=path.period*ceil((after+.55-wait)/path.period)
          if(wait<best){best=wait;train=t}
        }
        list.push({line:path,dir,train,to:destination(path,dir),depart:best,
          arrive:max(0,best-dwellAt(path,stop.index)),open:best<=dwellAt(path,stop.index)&&train.doors>.65&&atStop(train)===station})
      }
    }
    return list.sort((a,b)=>a.depart-b.depart)
  }
  // Time-dependent earliest arrival with platform changes. A single edge can
  // stay on a train for many stops. Changing lines costs lift and walking time.
  plan(from,to,lead=0){
    if(!from||!to||from===to)return {legs:[],seconds:0}
    const pending=new Set(stations),cost=new Map([[from,lead]]),prev=new Map()
    while(pending.size){
      let here,soonest=Infinity
      for(const s of pending)if(cost.get(s)<soonest){soonest=cost.get(s);here=s}
      if(!here||here===to)break
      pending.delete(here)
      for(const trip of this.departures(here,null,soonest+(here===from?0:7))){
        const {line,dir}=trip,origin=stopAt(line,here).index
        for(let j=origin+dir;line.stops[j];j+=dir){
          const there=line.stops[j].station
          if(!pending.has(there))continue
          const arrival=trip.depart+journeyTime(line,here,there)
          if(arrival+.01<(cost.get(there)??Infinity)){
            cost.set(there,arrival)
            prev.set(there,{...trip,from:here,exit:there,arrival,stops:abs(j-origin)})
          }
        }
      }
    }
    const legs=[]
    for(let p=to;p!==from;){
      const leg=prev.get(p)
      if(!leg)return null
      legs.unshift(leg)
      p=leg.from
    }
    return {legs,seconds:cost.get(to)}
  }
}
