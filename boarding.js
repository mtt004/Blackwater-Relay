import {leaveHelm} from './shipping.js'
import {station,stationStart,cabinPlan,wheelPosition,boardFromBoat,cargoStart,dockAt,dockStart,localPoint,onStairs,returnBoat,stairExit,worldPoint,rampEnd} from './marine.js'
const {abs,PI}=Math

// All deck transfers leave the normal walking controller in charge.
// Maintain the same player object, camera, wanted level and world clock.
export function board(game,q,point,upper=false,cabin=false){
  const p=game.p
  if(p.vehicle)game.release()
  Object.assign(p,point,{deck:q,upper,cabin,speed:0,impact:null,offroad:false})
  game.jump=game.vy=game.vx=game.vz=game.lookTimer=0
  p.y=game.ground(p)
  game.camYaw=p.yaw
  game.pitch=.168
  game.message=''
}
const facing=(q,u,v,yaw)=>worldPoint(q,u,v,yaw)
export function embarkFerry(game){
  const f=game.sim.harbour.ferry
  const pos=facing(f,0,f.dir*23.4,f.dir===1?0:PI)
  game.reset(pos)
  board(game,f,pos)
  game.toast('Alder Ferry  ·  Walk the deck or take the stairs beside the saloon',4)
}

export function boardingAction(game){
  const {p,world:w,sim}=game,q=p.deck,f=sim.harbour.ferry
  if(q){
    const {u,v}=localPoint(q,p)
    if(p.mode==='ship')return {title:'Leave helm',run:()=>{
      const handover=leaveHelm(q,sim.harbour,w)
      p.mode='foot'
      board(game,q,wheelPosition(q),false,true)
      game.toast(handover||'Move to either side door to return to the deck',4)
    }}
    if(p.cabin){
      const cabin=cabinPlan(q),x=abs(u),z=v-cabin.z
      if(x<2.68&&z>cabin.length*.5-5.13)return {title:'Take the helm',run:()=>{
        board(game,q,wheelPosition(q),false,true)
        q.helm=true;q.retry=0
        if(q.pilot?.resume)q.pilot=null
        q.brake=false
        q.engine=0
        q.order=q.wheel=q.thrust=0
        p.mode='ship'
        game.shipView=0
        game.camYaw=q.yaw+.54
        game.pitch=.411
        game.toast('W / S  Engines   ·   A / D  Rudder   ·   V  Wheelhouse view   ·   E  Leave helm',5)
      }}
      if(x>cabin.width*.5-2.53){
        const up=!q.cutter&&z<0
        return {title:up?'Climb to observation deck':'Down to main deck',run:()=>{
          board(game,q,stairExit(q,Math.sign(u),up),up)
          game.toast(up?'Observation deck':'Main deck')
        }}
      }
      return
    }
    if(!p.upper){
      if(q.cutter){
        if(q.docked&&q.ramp===1&&u>3.41&&abs(v)<2.41)
          return {title:'Disembark at rescue station',run:()=>board(game,null,{...stationStart(),yaw:PI/2})}
      }else if(q.ferry){
        if(f.landing&&f.ramp===1&&u< -5&&abs(v)<4)return {title:'Disembark at '+f.landing.name,run:()=>{
          const d=f.landing
          board(game,null,{...dockStart(d),yaw:-PI/2})
        }}
      }else{
        if(q.docked&&abs(v-q.gangway)<2.34&&u>9.1)
          return {title:'Return to quay',run:()=>board(game,null,{...cargoStart(q),yaw:q.yaw+PI/2})}
        const boat=returnBoat(game.boats,q,p)
        if(boat)return {title:'Return to motorboat',run:()=>game.enter(boat)}
      }
    }
    if(onStairs(q,u,v,p.upper)){
      if(!q.ferry&&!p.upper)return {title:'Enter wheelhouse',run:()=>{
        board(game,q,wheelPosition(q),false,true)
        game.toast('E to take the helm  ·  Side doors to the decks')
      }}
      const upper=!p.upper
      return {title:upper?'Climb to upper deck':'Down to main deck',run:()=>{
        board(game,q,stairExit(q,Math.sign(u),upper),upper)
        game.toast(q.name+(upper?'  ·  Upper deck':'  ·  Main deck'))
      }}
    }
    return
  }
  if(p.mode==='boat'){
    const point=boardFromBoat(sim.harbour.ships,p)
    if(point)return {title:'Board '+point.q.name,run:()=>{
      board(game,point.q,facing(point.q,-10.39,point.v,0))
      game.toast('E   Return to your boat at this rail',3)
    }}
  }
  if(p.mode!=='foot')return
  const d=dockAt(p.x,p.z)
  if(d===station){
    const c=sim.harbour.cutter
    if(p.x>station.edge+6)return
    if(c.docked&&c.ramp===1)return {title:'Board North Watch',run:()=>{
      board(game,c,worldPoint(c,4.129,0,0))
      game.toast('North Watch  ·  Wheelhouse through the forward doors')
    }}
    return {title:'Check patrol',run:()=>game.toast(c.manual?'North Watch  ·  Under manual control':
      'North Watch  ·  '+(c.dir>0?'Outbound':'Returning to station'))}
  }
  if(d&&p.x>d.edge-6.6){
    if(f.landing===d&&f.ramp===1)return {title:'Board Alder Ferry',run:()=>{
      board(game,f,facing(f,-6.24,0,f.dir===1?0:PI))
      game.toast('Stairs on either side  ·  Exit at the yellow gate while docked',4)
    }}
    return {title:'Check ferry',run:()=>game.toast(f.landing?'Boarding at '+f.landing.name:
      'Alder Ferry  ·  '+(f.dir===1?'Southbound':'Northbound')+'  ·  M for a deck shortcut',4)}
  }
  if(p.x<3400||p.x>3990||p.z<35||p.z>90)return
  for(const ship of sim.harbour.ships){
    if(!ship.docked)continue
    const {u,v}=localPoint(ship,p)
    if(abs(v-ship.gangway)>2.56||abs(u-rampEnd)>4.36)continue
    return {title:'Board '+ship.name,run:()=>{
      board(game,ship,facing(ship,10.52,ship.gangway,PI))
      game.toast(ship.name+'  ·  Follow the side passage aft to the wheelhouse',4.6)
    }}
  }
}

export function deckHint(game){
  const p=game.p,q=p.deck,f=game.sim.harbour.ferry
  if(q){
    if(p.cabin)return q.cutter?'Move to a side door to leave':'Side doors  ·  Forward for main deck, aft for observation deck'
    if(q.ferry&&f.landing&&!p.upper)return 'Yellow gate amidships to disembark'
    return q.cutter?'Wheelhouse through the green doors':q.ferry?'Stairs on both sides of the saloon':p.upper?'Return via either green hatch':'Gangway on the quay side  ·  Wheelhouse at the green doors'
  }
  const dock=dockAt(p.x,p.z)
  if(dock===station)return 'Alder Rescue Station  ·  Cutter berth at the end of the jetty'
  if(dock&&p.mode==='foot')return f.landing===dock?'Alder Ferry  ·  Departing in '+Math.ceil(f.wait)+' s':'Alder Ferry  ·  Board at the end of the pier'
  return ''
}
