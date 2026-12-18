import {airports} from './airfields.js'
import {lines,stations,stationById,nearStation,streetPoint} from './railNetwork.js'
import {clockText,minutes,atStop,nextStop} from './railway.js'
import {stairFoot} from './airTraffic.js'
const {PI,abs,hypot,max,min}=Math
export function drawAirfields(c){
  for(const a of airports){
    c.save();c.translate(a.x,a.z);c.rotate(a.angle)
    const L=a.length,W=a.width
    c.fillStyle='#c1c3b4'
    c.fillRect(-L/2-16,-W/2-12,L+32,W+24)
    c.fillRect(a.hall.u-a.half-96,a.taxi-12,a.half*2+192,a.hall.v-a.taxi+31)
    c.fillStyle='#687977'
    c.fillRect(-L/2+74,a.taxi-11,L-148,22)
    for(const s of [-1,1])c.fillRect(s*(L/2-85)-11,0,22,a.taxi+9)
    c.fillStyle='#33474e';c.fillRect(-L/2,-W/2,L,W)
    c.fillStyle='#edf6ea'
    for(let i=-L/2+45;i<L/2-20;i+=65)c.fillRect(i,-3.6,34,7.2)
    for(const s of [-1,1])c.fillRect(s*(L/2-26)-5,-W/2+3,10,W-6)
    c.fillStyle='#163645'
    c.fillRect(a.hall.u-a.half,a.hall.v-a.hall.half,a.half*2,a.hall.half*2)
    c.fillRect(a.shed.u-31,a.shed.v-19,62,38)
    c.fillRect(a.tower.u-9,a.tower.v-9,18,18)
    c.fillStyle='#ffbf43'
    for(const g of a.gates)c.fillRect(g.u-6,g.v-10,12,20)
    c.restore()
  }
}
function chip(g,x,y,size,color,kind){
  g.save();g.translate(x,y);g.scale(size/22,size/22)
  g.beginPath();g.arc(0,0,22,0,PI*2);g.fillStyle='#092d3c';g.fill()
  g.lineWidth=3.2;g.strokeStyle=color;g.stroke();g.fillStyle=color
  if(kind==='air'){
    g.rotate(.69);g.beginPath()
    for(const p of [[0,-16],[3,-12],[3,-4],[15,3],[15,6],[3,3],[2,10],[6,14],[6,15],[0,14],[-6,15],[-6,14],[-2,10],[-3,3],[-15,6],[-15,3],[-3,-4],[-3,-12]])g.lineTo(...p)
    g.closePath();g.fill()
  }else{
    g.beginPath();g.roundRect(-10,-14,20,23,4);g.fill()
    g.fillStyle='#092d3c';g.fillRect(-7,-9,14,8)
    for(const i of [-1,1]){
      g.fillRect(i*5-1.6,2,3.2,3.2);g.beginPath();g.moveTo(i*4,7);g.lineTo(i*10,14);g.stroke()
    }
  }
  g.restore()
}
export function transitOverlay(game,g,full,pos,zoom,label,dot){
  const {p,transport:t}=game,network=full&&!!game.railMap,inside=t.railState
  const all=network||!full&&!!inside
  const size=full?23:16
  const current=inside?.line
  g.save()
  if(network){
    g.fillStyle='#061e2daa';g.fillRect(0,0,g.canvas.width,g.canvas.height)
  }
  if(all){
    for(const line of (network?lines:[current])){
      const path=new Path2D()
      for(let i=0;i<line.path.length;i+=4)path.lineTo(...pos(line.path[i]))
      g.lineWidth=full?15:10;g.strokeStyle='#092032';g.stroke(path)
      g.lineWidth=full?8:5;g.strokeStyle=line.color;g.stroke(path)
    }
    if(network)for(const t of game.transport.rail.trains){
      if(t.dwell||zoom<1.62&&t.line!==current)continue
      const path=t.line.path,p=path[Math.round((path.length-1)*t.s/t.line.length)]
      const [x,y]=pos(p)
      g.fillStyle=t.line.color;g.strokeStyle='#0b2432';g.lineWidth=3
      g.save();g.translate(x,y);g.rotate(-p.yaw+(t.dir<0?PI:0))
      g.beginPath();g.roundRect(-6,-13,12,26,5);g.fill();g.stroke();g.restore()
    }
  }
  for(const s of stations){
    const [x,y]=pos(s)
    if(x< -22||x>g.canvas.width+22||y< -22||y>g.canvas.height+22)continue
    const selected=s===game.mapStop||s===t.goal
    if(network){
      const accent=s.lines.length>1?'#fbfbeb':s.lines[0].color
      dot(x,y,selected?19:s.lines.length>1?13:10,'#072632',selected?'#ffce5a':accent,selected?8:6)
      const above=['porto','lido','west','sutton','docks','farm','liberty','grain','vines','market','orchard','hill','exchange','fort'].includes(s.id)
      const dy=above?-24:44
      if(!['PLU','KHV'].includes(s.id)||zoom>1.3)
        label(s.name,x,y+dy,zoom>=1.4?28:24,selected?'#ffd66a':'#fffff7')
    }else if(!full||zoom>2.5||['corso','lion','docks','PLU','KHV'].includes(s.id)){
      chip(g,x,y,full?size-3:16,selected?'#ffd468':'#a3fff6','rail')
      if(full&&(zoom>2.5||s.id==='corso'))label(s.name,x,y+48,25,'#cefffc')
    }
  }
  for(const a of airports){
    const anchor=a.world(0,0),[x,y]=pos(anchor)
    if(full){
      const ySign=a.id==='PLU'?-53:-62
      chip(g,x,y,28,'#ffe095','air')
      label(a.name.toUpperCase()+'  ·  '+a.id,x,y+ySign,28,'#ffdf90')
    }else if(abs(x-190)<176&&abs(y-190)<176)chip(g,x,y,18,'#ffe095','air')
    if(!full||zoom>=2.5){
      for(const gate of a.gates){
        const [u,v]=pos(a.world(gate.u,gate.v))
        if(abs(u-g.canvas.width/2)>g.canvas.width*.56||abs(v-g.canvas.height/2)>g.canvas.height*.56)continue
        dot(u,v,full?13:10,'#182e3b','#ffda94',2)
        label(''+gate.number,u,v+(full?7:5),full?18:14,'#fff4b2')
      }
    }
  }
  for(const q of t.aviation.planes)if(q.active&&q!==t.plane&&(!full||zoom>1.65||!q.ground)){
    const [x,y]=pos(q);chip(g,x,y,full?16:12,'#fff6ca','air')
  }
  g.restore()
}
export function selectTransport(game,pin,zoom){
  let s=nearStation(pin.x,pin.z,game.railMap?76/zoom:47/zoom)
  if(!game.railMap&&zoom<=2.5&&!['corso','lion','docks','PLU','KHV'].includes(s?.id))s=null
  for(const a of airports){
    const q=a.local(pin.x,pin.z)
    if(abs(q.u)<a.length/2+25&&q.v>=-120&&q.v<=a.hall.v+a.hall.half+8||
      hypot(pin.x-a.x,pin.z-a.z)<115/zoom)s=stationById[a.id]
  }
  if(s){
    game.mapStop=s;game.railMap=true
    return true
  }
  return !!game.railMap
}
export function transportMap(game,draw,play,update){
  const $=id=>document.getElementById(id)
  const chosen=$('stationChoice'),panel=$('network')
  for(const s of [...stations].sort((a,b)=>a.name.localeCompare(b.name))){
    const o=document.createElement('option');o.textContent=s.name+'  ·  '+s.lines.map(l=>l.id).join(' ');o.value=s.id;chosen.append(o)
  }
  const go=(point,after)=>{
    if(game.sim.stars)return
    game.tour.cancel();game.reset(point)
    after?.()
    play()
  }
  $('railLayer').onclick=()=>{game.railMap=!game.railMap;update()}
  $('showLines').onclick=()=>{game.railMap=true;update();chosen.focus()}
  $('trainStart').onclick=()=>{
    const s=stationById.corso
    go(streetPoint(s,0,5.25),()=>{game.transport.goal=stationById.PLU;game.toast('Walk down the stairs for the airport express')})
  }
  $('airStart').onclick=()=>go({...airports[0].entry,z:airports[0].entry.z+12,yaw:PI})
  $('eastStart').onclick=()=>go({...airports[1].entry,x:airports[1].entry.x-4,yaw:PI/2})
  $('flyStart').onclick=()=>{
    const p=game.transport.aviation.planes.find(q=>!q.service&&q.phase==='stand')
    if(!p)return $('flightBoard').textContent='Aircraft already in service'
    go({...stairFoot(p),yaw:p.yaw-PI/2},()=>game.transport.boardPlane(p))
  }
  $('rideStart').onclick=()=>{
    const t=game.transport,open=t.rail.trains.filter(q=>q.doors>.89&&q.dwell>2)
    const q=open.find(v=>v.line.id==='A')||open[0]
    if(!q)return $('trainStart').click()
    const s=atStop(q)
    go(streetPoint(s),()=>{t.platform(s,q.line,q.dir);t.board(q)})
  }
  chosen.onchange=()=>{game.mapStop=stationById[chosen.value];game.railMap=true;update()}
  $('toStation').onclick=()=>go(streetPoint(game.mapStop,0,4.4))
  $('followRail').onclick=()=>{
    const t=game.transport,s=game.mapStop
    t.setDestination(s)
    if(!t.railState)game.tour.waypoint(streetPoint(t.current,0,2.95),'Railway · '+t.current.name)
    play()
  }
  const legend=$('lineKey')
  for(const line of lines){
    const b=document.createElement('span');b.style.setProperty('--service',line.color)
    const icon=document.createElement('b');icon.textContent=line.id;b.append(icon,' '+line.name);legend.append(b)
  }
  return ()=>{
    const t=game.transport,locked=game.sim.stars
    game.mapStop??=stationById.PLU
    const dest=game.mapStop,from=t.railState?.train?nextStop(t.railState.train):t.current
    const air=airports.find(a=>a.id===dest.id)||airports[0],d=t.aviation.departure(air)
    chosen.value=dest.id
    for(const el of panel.querySelectorAll('button'))el.disabled=!!locked
    $('railLayer').setAttribute('aria-pressed',String(!!game.railMap))
    $('lineKey').hidden=!game.railMap
    $('flightBoard').textContent=d.number+'  ·  '+air.id+' → '+d.to.id+'   /   '+(d.wait!==null?'Gate 2  ·  '+clockText(t.aviation.time+d.wait):'Next arrival pending')
    $('routeDetails').hidden=!game.railMap
    $('railHelp').hidden=!!game.railMap
    if(game.railMap){
      const lead=t.railState?1:max(4,hypot(from.x-game.p.x,from.z-game.p.z)/4.8)
      const it=t.rail.plan(from,dest,lead)
      const path=it?.legs.map(l=>l.line.id+' '+l.from.name+' → '+l.exit.name+'  ·  '+clockText(t.rail.time+l.depart)).join('\n')
      $('planText').textContent=(it?.legs.length?path+'\n'+minutes(it.seconds)+' including wait':'Already near '+dest.name)+'\n'+dest.access
      $('followRail').hidden=dest===from
      $('toStation').textContent='Go to '+dest.name
    }
  }
}
