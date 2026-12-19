import {nearStation,destination} from './railNetwork.js'
import {atStop,nextStop,remaining,clockText,terminus} from './railway.js'
import {airportAt,inTerminal} from './airfields.js'
import {headingText,degrees} from './aerodynamics.js'
import {phaseNames,arrivalRunway,departureRunway,destinationField} from './airTraffic.js'
const $=id=>document.getElementById(id)
const {round,ceil,max,abs}=Math
const set=(id,str)=>{const el=$(id);if(el.textContent!==str)el.textContent=str}
const sep='   ·   '
export function travelHUD(g){
  const t=g.transport,r=t.railState,plane=t.plane,p=g.p,a=airportAt(p.x,p.z)
  const near=t.nearby(),s=near?.station
  const el=$('transit')
  el.hidden=true
  $('avionics').hidden=true
  if(!r&&!plane&&!s&&!near&&!a)return
  if(!r&&!plane&&p.mode!=='foot')return
  let title='',status='',info='',hint='',color='#73e4cc'
  const rate=t.rate>1?'  ×'+t.rate:''
  if(r){
    const {line,train,station,dir}=r,rail=t.rail
    color=line.color
    const here=train&&atStop(train)
    title=line.id+'   '+line.name+'   /   '+(train?terminus(train):destination(line,dir)).name
    if(train){
      const stop=nextStop(train)
      status=here?here.name+'   ·   '+(train.doors>.72?'Doors open':'Doors closing'):stop.name+'   ·   '+ceil(remaining(train))+' m'
      info=clockText(rail.time)+rate+sep+train.number+sep+round(train.speed*3.6)+' km/h'+sep+(r.leg?'Exit at '+r.leg.exit.name:r.alight?'Stopping at '+stop.name:'Next stop  '+stop.name)
      hint=(here&&train.doors>.72?'Walk out or E to leave':'E  Request next stop')+'   ·   V  Change view   ·   Hold N  Speed up'
    }else{
      const q=rail.departures(station,line).find(a=>a.dir===dir)
      status=station.name+'   /   Platform '+(dir>0?1:2)
      info=clockText(rail.time)+rate+sep+(q?.open?'Board now':q?'Arrives in '+ceil(q.arrive)+' s':'Terminus')+(r.leg?sep+'Exit at '+r.leg.exit.name:'')
      const stairs=r.stage==='hall'
      hint=stairs?'Walk into the lift'+(station.lines.length>1?'   ·   Tab  Select line':'')+'   ·   V  View':
        (q?.open?'Walk through the open doors':'Hold N to wait for the train')+'   ·   1 / 2  Platform'+(station.lines.length>1?'   ·   Tab  Change line':'')+'   ·   Centre lift to exit'
    }
    if(r.lift){
      title=station.name+'   /   LIFT'
      status=r.lift.to?.name||'Street concourse'
      hint='Walk out when the lift stops'
    }else if(r.stage==='hall'){
      title=station.name+'   /   CONCOURSE'
      status=line.id+'   '+line.name
      info='Lift to '+line.name+(station.lines.length>1?'   ·   Tab to change':'')
    }else if(!train&&r.selection){
      info='Centre lift   ·   '+r.selection.name
    }
    set('name',train?'On board  ·  '+train.number:station.name)
    set('nav','');set('chain','')
  }else if(plane){
    const f=plane,d=f.to||destinationField(f.home)
    color='#ffd072'
    title=f.registration+'   /   '+(f.call||'Aeroluce')+rate
    status=f.failed||phaseNames[f.phase]+sep+(f.phase==='stand'?f.home.name:d.name)
    const landing=['final','approach','land','parking'].includes(f.phase)
    info=clockText(t.aviation.time)+sep+(f.service&&f.phase==='stand'?'Pushback in '+ceil(f.wait)+' s':
      (landing?d.id+'  RWY '+arrivalRunway(d):f.home.id+'  RWY '+departureRunway(f.home)))+sep+(f.auto?'Auto':f.service?'Passenger':'Pilot')
    hint=plane.service||plane.auto?'V  View   ·   Hold N  Speed up'+(plane.service?'   ·   E  Leave when parked':'   ·   B  Take controls'):
      f.phase==='stand'?'B  Fly route   ·   W  Start manual   ·   V  View   ·   E  Leave':
      'W / S  Power   ·   A / D  Turn   ·   ↓ / ↑  Pitch   ·   Space  Brake   ·   L  Flaps   ·   U  Gear   ·   V  View'
    if(f.ditch||f.failed){
      status=f.failed||(f.flood>.4?'Taking on water':'Water landing')
      info=(f.ditch?'Hull flooded '+round(100*f.flood)+'%'+sep:'')+(f.lost||0)+' parts lost'+sep+round(f.speed*1.944)+' kt'
      hint='V  View   ·   E  '+(f.ditch?'Swim out':'Leave when stopped')+'   ·   Backspace  Recover at airport'
    }else if(!f.auto&&f.landing&&f.ground){
      const l=f.landing
      status=(l.at||l.surface[0].toUpperCase()+l.surface.slice(1))+' touchdown'+sep+round(l.speed*1.944)+' kt'
      info='Sink '+round(l.sink*196.85)+' ft/min'+sep+'Cross speed '+abs(l.cross).toFixed(1)+' m/s'+sep+(f.speed<1.2?'E  Leave':'Space  Brake')
    }
    set('name',f.service?'Aeroluce':'Pilot  ·  '+f.registration)
    set('nav','');set('chain','')
    if(!f.service||t.airView===1){
      $('avionics').hidden=false
      set('airSpeed',round(f.ias*1.944)+' kt')
      set('airAlt',round(f.y*3.281)+' ft')
      set('airHd',headingText(f.yaw)+'°')
      set('airData','THR '+round(100*f.throttle)+'%  ·  FLP '+round(30*f.flaps)+'°  ·  GEAR '+((f.parts&&['gear-1','gear1','noseGear'].some(id=>f.parts[id].body!==f.frame))?'FAIL':f.gear>.98?'DN':f.gear<.02?'UP':'…'))
      set('airAlert',f.failed||(f.ditch?'WATER  ·  E to evacuate':'')|| (f.stall?'STALL  ·  Lower nose':!f.ground&&f.gear<.99&&f.agl<19&&f.vy<-.1?'GEAR UP':f.ground&&f.brake>.8?'BRAKE':(f.vy>0?'+':'')+round(f.vy*196.85)+' ft/min'))
      $('bankAngle').style.transform='rotate('+(-f.bank*degrees)+'deg) translateY('+(f.pitch*61)+'px)'
    }
  }else if(s){
    title='METRO    /    '+s.lines.map(l=>l.id).join('   ')
    status=s.name
    info=s.access
    hint='Walk through the entrance   ·   M  Rail map'
  }else if(near?.plane&&(!a||near.plane.phase!=='stand')){
    // Parked in the countryside, on a road or beyond the airport perimeter.
    // The stairs belong to the aircraft. A departure board belongs to a terminal.
    const q=near.plane
    color='#ffd072'
    title=q.registration+'   /   AEROLUCE'
    status=q.service?'Passenger aircraft':'Pilot aircraft'
    const surface=q.landing?.surface
    info=surface?'Landed on '+surface+'   ·   '+round(q.landing.speed*1.944)+' kt':'Parked'
    hint='Walk to the stairs   ·   E  '+near.title
  }else if(a&&(near?.gate||near?.plane||inTerminal(a,p.x,p.z))){
    const d=t.aviation.departure(a)
    if(!d)return
    title=a.id+'    /    DEPARTURES'
    status=d.number+sep+d.to.name
    info=d.wait!==null?'Gate 2   ·   '+clockText(t.aviation.time+d.wait)+'   ·   Boarding':'Gate 2   ·   Awaiting aircraft'
    hint=near?.plane?'Walk to the stairs   ·   E  '+near.title:near?.gate?'Walk to the aircraft   ·   E  '+near.title:'Gate 1  Pilot   ·   Gate 2  Scheduled flight   ·   M  Map'
  }
  if(!title)return
  el.hidden=false;el.style.setProperty('--service',color)
  set('serviceName',title);set('serviceWhere',status);set('serviceInfo',info)
  set('hint',hint);$('hint').dataset.current='transit'
}
