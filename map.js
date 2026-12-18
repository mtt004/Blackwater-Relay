import {drawAirfields,transitOverlay,selectTransport} from './transitMap.js'
import {relief} from './relief.js'
import {localPoint} from './marine.js'
import {diveSites} from './diveSites.js'
import {district,bounds,clamp} from './world.js'
import {dist} from './play.js'
import {images} from './assets.js'
import {fields} from './landuse.js'
import {circuit,voyageTime} from './shipping.js'
import {cargoHull,cutterHull,ferryHull,station,terminals,rampEnd} from './marine.js'
import {liftSite} from './harbour.js'
const tau=2*Math.PI
const {left,right,top,bottom}=bounds
export function cartography(game,mini,atlas){
  const w=game.world,chart=document.createElement('canvas')
  const width=right-left,depth=bottom-top
  const precision=.5
  chart.width=width*precision;chart.height=depth*precision
  atlas.width=width/3;atlas.height=depth/3
  const ctx=chart.getContext('2d',{alpha:false})
  ctx.scale(precision,precision)
  ctx.translate(-left,-top)
  ctx.drawImage((images.relief?.width===width/4&&images.relief?.height===depth/4?images.relief:relief(width,depth)),left,top,width,depth)
  for(const a of fields()){
    ctx.fillStyle=['','#cda5538c','#92a66f8c','#ba745889','#f4ca5e91','#c09a639c','#51855aa3','#e6b36d99'][a.type]
    ctx.beginPath()
    for(const [x,z] of a.points)ctx.lineTo(x,z)
    ctx.closePath();ctx.fill()
  }
  ctx.fillStyle='#b8ae99'
  for(const b of [...w.lots,...w.pavilions,...w.city,...w.depots,...w.farms,...w.yards,...w.green]){
    ctx.fillStyle=b.style==='metro'?(b.height>68?'#d7c39f':'#a3a397'):
      b.style==='stack'?'#bb826d':b.style==='farm'?'#f6cd89':b.style==='depot'?'#c6b2a5':
      b.side?'#abc3c4':b.style||b.type?'#b8ae99':'#4a774a'
    ctx.save();ctx.translate(b.x,b.z);ctx.rotate(-b.yaw)
    ctx.fillRect(-b.width/2,-b.depth/2,b.width,b.depth);ctx.restore()
  }
  ctx.lineJoin=ctx.lineCap='round'
  for(const outline of [true,false])for(const r of w.roads){
    ctx.strokeStyle=outline?'#526b63':r.style==='shop'?'#ffca77':r.style==='track'?'#ffc1a7':'#f4e9cf'
    if(r.bridge)ctx.strokeStyle=outline?'#173944':'#efb358'
    if(r.zone==='city'||r.zone==='bypass')ctx.strokeStyle=outline?'#526b63':'#ffda92'
    ctx.lineWidth=r.width+(outline?3:0)
    ctx.beginPath()
    for(const p of r.points)ctx.lineTo(p.x,p.z)
    ctx.stroke()
  }
  drawAirfields(ctx)
  ctx.fillStyle='#fff1cc'
  for(const d of w.docks)ctx.fillRect(d.x-4,d.z-28,8,56)
  for(const d of [station,...terminals]){
    ctx.fillRect(d.shore,d.z-2.4,d.edge-d.shore,4.8)
    ctx.fillRect(d.edge,d.z-6,Math.sign(d.shore-d.edge)*15,12)
  }
  // Leave sea room around the island so that the full shipping lane, and
  // vessels rounding the capes, remain visible on the regional chart.
  const span=width+756,rise=depth*span/width
  let zoom=1,midX=(left+right)/2,midZ=(top+bottom)/2
  function frame(x,z,f){
    zoom=clamp(f,1,6)
    midX=clamp(x,left+(width-span+span/zoom)/2,right-(width-span+span/zoom)/2)
    midZ=clamp(z,top+(depth-rise+rise/zoom)/2,bottom-(depth-rise+rise/zoom)/2)
    draw(true)
  }
  function pointer(e){
    const r=atlas.getBoundingClientRect()
    return {x:midX+((e.clientX-r.left)/r.width-.5)*span/zoom,
      z:midZ+((e.clientY-r.top)/r.height-.5)*rise/zoom}
  }
  let drag,panned=false
  atlas.onpointerdown=e=>{
    drag={x:e.clientX,y:e.clientY,u:midX,v:midZ}
    panned=false
    atlas.setPointerCapture(e.pointerId)
  }
  atlas.onpointermove=e=>{
    if(!drag)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!panned&&Math.hypot(dx,dy)<4)return
    panned=true
    const r=atlas.getBoundingClientRect()
    frame(drag.u-dx*span/(r.width*zoom),drag.v-dy*rise/(r.height*zoom),zoom)
  }
  atlas.onpointercancel=atlas.onpointerup=()=>{drag=null}
  atlas.onwheel=e=>{
    e.preventDefault()
    const p=pointer(e),f=clamp(zoom*Math.exp(-e.deltaY*.0025),1,6)
    frame(p.x+(midX-p.x)*zoom/f,p.z+(midZ-p.z)*zoom/f,f)
  }
  for(const [id,f] of [['zoomIn',1.6],['zoomOut',1/1.6],['fit',0]])
    document.getElementById(id).onclick=()=>frame(midX,midZ,zoom*f)
  document.getElementById('locate').onclick=()=>frame(game.p.x,game.p.z,4)
  function draw(full){
    const {p,boats,sim,tour}=game
    const canvas=full?atlas:mini,g=canvas.getContext('2d')
    if(!full&&p.inside&&!p.scope&&!p.ride){floorPlan(g,p,game.camYaw);return}
    const scale=full?atlas.width*zoom/span:p.mode==='plane'?clamp(1.11-Math.abs(p.speed)*.02,.149,1.11):p.metro?.55:p.deck&&!sim.stars?p.mode==='ship'?Math.min(.88,126/p.deck.depth):2.6:sim.stars?Math.min(1.24,143/Math.max(100,sim.searchRadius)):clamp(1.92-Math.abs(p.speed)*.033,.77,1.92)
    const x=full?atlas.width/2-midX*scale:190-p.x*scale,y=full?atlas.height/2-midZ*scale:190-p.z*scale
    const pos=a=>[x+a.x*scale,y+a.z*scale]
    const edge=a=>{
      const [u,v]=pos(a),m=full?1:Math.min(1,159/Math.max(1,Math.hypot(u-190,v-190)))
      return [190+(u-190)*m,190+(v-190)*m]
    }
    g.fillStyle='#245365';g.fillRect(0,0,canvas.width,canvas.height)
    g.drawImage(chart,(-x/scale-left)*precision,(-y/scale-top)*precision,
      canvas.width/scale*precision,canvas.height/scale*precision,0,0,canvas.width,canvas.height)
    g.textAlign='center';g.lineJoin='round'
    function dot(u,v,r,c,outline,width=3){
      g.beginPath();g.arc(u,v,r,0,tau)
      g.fillStyle=c;g.fill()
      if(outline){g.lineWidth=width;g.strokeStyle=outline;g.stroke()}
    }
    function label(txt,u,v,size,color){
      g.font='700 '+size+'px Segoe UI, Arial'
      g.lineWidth=5;g.strokeStyle='#092936df';g.strokeText(txt,u,v)
      g.fillStyle=color;g.fillText(txt,u,v)
    }
    const harbour=sim.harbour
    const inShip=p.deck&&p.deck.home
    if((full||p.mode==='ship')&&p.deck?.cargo){
      const route=circuit(p.deck.home).path
      g.strokeStyle='#9ceee5';g.lineWidth=full?3:2;g.setLineDash([9,11]);g.beginPath()
      for(let i=0;i<route.length;i+=7)g.lineTo(...pos(route[i]))
      g.lineTo(...pos(route[route.length-1]));g.lineTo(...pos(inShip));g.lineTo(...pos(route[0]))
      g.stroke();g.setLineDash([])
    }
    if(full){
      const labels=zoom<1.79?[
        [-946,61,'RIVA D’ORO'],[-950,-650,'VALLE DEI VINI'],[22,-76,'PORTO LUCENTE'],
        [38,-969,'PASSO DEL FALCO'],[925,-379,'BORGO ANTICO'],[1446,149,'OYSTER BAY'],
        [2376,-1524,'ALDER VALE'],[2138,-429,'WEST END'],[2749,-928,'KINGSHAVEN'],
        [3004,-67,'MERIDIAN'],[3750,-481,'PORT STERLING'],[3393,-1403,'BLACKTHORN DOWNS']
      ]:[[-435,1],[-131,-159],[411,-14],[-100,146],[-199,257],[-981,74],[-1132,-340],
        [-680,-668],[-597,-1034],[93,-1049],[939,-632],[1074,47],[1611,-629],[1690,70],
        [2163,-389],[2047,-33],[2373,-895],[2768,-947],[3008,-467],[2905,-46],[3767,-416],
        [2033,-1240],[1561,-1180],[3497,-1489],[2674,-250,'R. ALDER'],[2730,-745,'ALDER RESCUE'],[2580,-430,'FERRY'],[2680,-180,'LION BRIDGE']]
      for(const [u,v,txt] of labels){
        const name=txt||district(u,v).toUpperCase().replace('KINGSHAVEN · ','')
        const cx=x+u*scale,cy=y+v*scale,sz=zoom<1.79?26:24
        g.font='700 '+sz+'px Segoe UI, Arial'
        const margin=g.measureText(name).width*.5+8
        if(cx>margin&&cx<atlas.width-margin&&cy>sz&&cy<atlas.height-7)
          label(name,cx,cy,sz,'#fffaea')
      }
    }
    if(harbour.closed){
      const [bx,bz]=pos(liftSite)
      g.fillStyle='#ff6653';g.fillRect(bx-65*scale,bz-Math.max(4,10*scale),130*scale,Math.max(8,20*scale))
    }
    if(inShip&&!p.deck.docked){
      const pt=full?pos(inShip):edge(inShip)
      dot(...pt,full?21:15,'#09412f','#a8ffc8',3)
      label('H',pt[0],pt[1]+8,23,'#b7ffcc')
    }
    for(const q of harbour.vessels){
      const [u,v]=pos(q),len=q.depth*.5*scale
      if(u< -len-38||v< -len-38||u>canvas.width+len+38||v>canvas.height+len+38)continue
      const size=Math.max(len,full?15:10),wide=Math.max(q.width*.5*scale,full?7:5)
      const hull=q.ferry?ferryHull:q.cutter?cutterHull:cargoHull
      const tint=q.cutter?'#ff8257':q.ferry?'#83f1fd':q.docked?'#99e4bb':'#dae7de'
      g.save();g.translate(u,v);g.rotate(-q.yaw)
      g.beginPath()
      for(const [z,r] of hull)g.lineTo(-r*wide,z*size)
      for(let i=hull.length-1;i>=0;i--)g.lineTo(hull[i][1]*wide,hull[i][0]*size)
      g.closePath()
      g.fillStyle=q===p.deck?'#ffc458':tint;g.fill()
      g.strokeStyle='#062b39';g.lineWidth=2.7;g.stroke()
      g.fillStyle='#204453';g.fillRect(-wide*.67,-size*(q.ferry?.16:q.cutter?.25:.75),1.34*wide,size*.28)
      if(!full||zoom>3){
        if(q.cargo&&q.docked){
          g.fillStyle='#ffc763';g.fillRect(wide-1,q.gangway*scale-3,rampEnd*scale-wide+2,6)
        }
        if(p.deck===q&&!p.cabin&&q.cargo)for(const n of [-1,1])
          dot(n*9.71*scale,(-q.depth*.345+6.42)*scale,4.8,'#6affd2','#164233',2)
      }
      g.restore()
      if(full&&(q===p.deck||zoom>2.25&&!q.docked&&!q.landing)){
        const arrival=q.cargo&&!q.manual&&!q.docked&&!q.pilot?'   '+Math.ceil((voyageTime-q.progress)/60)+' min':''
        label(q.name+arrival,u,v+size+19,21,'#ffffff')
      }
    }
    for(const tractor of sim.tractors)if(!tractor.taken){
      const [u,v]=pos(tractor)
      if(u<0||v<0||u>canvas.width||v>canvas.height)continue
      dot(u,v,full?14:12,'#243c37','#b0db93',2)
      label('T',u,v+7,19,'#c6ffa0')
    }
    if(sim.stars&&sim.searchCenter){
      const [u,v]=pos(sim.searchCenter)
      const r=sim.searchRadius*scale
      g.setLineDash([10,7])
      dot(u,v,r,sim.searching?'#ff912b4f':'#f03c425f',sim.searching?'#ffba5c':'#ff4c49',5)
      g.setLineDash([])
      if(sim.searching){
        dot(...edge(sim.searchCenter),9,'#ff793a','#fff8e0')
        if(full)label('SEARCH',u,v+r+25,20,'#ffde88')
      }
    }
    const selected=tour.pin?.plot
    if(selected||p.vehicle?.kind==='tractor'){
      for(const field of fields()){
        if(field.type!==1&&field.type!==7||!full&&dist(p,field)>288)continue
        g.beginPath()
        for(const [u,v] of field.points)g.lineTo(x+u*scale,y+v*scale)
        g.closePath()
        g.fillStyle=field===selected?'#f3d26e70':'#ffcc5c25';g.fill()
        g.strokeStyle=field===selected?'#fff8c8':'#ffcb60';g.lineWidth=field===selected?5:2;g.stroke()
      }
    }
    if(tour.line.length){
      g.beginPath()
      for(const a of tour.line)g.lineTo(...pos(a))
      g.lineWidth=full?9:11;g.strokeStyle='#0826368c';g.stroke()
      g.lineWidth=full?5:6;g.strokeStyle='#5cffff';g.stroke()
    }
    for(const c of sim.cars){
      if(c.kind!=='police'||full&&!sim.stars)continue
      dot(...pos(c.officer||c),c.siren?8:5,c.siren&&Math.sin(sim.time*11)>0?'#fa5247':'#1b62e3','white',2)
    }
    if(sim.starter&&!sim.starter.taken){
      const [u,v]=pos(sim.starter)
      dot(u,v,13,'#042c34','#ffc850')
      label('P',u,v+7,19,'#ffc850')
    }
    for(const [i,a] of w.places.entries()){
      const door=game.life.doors[i]
      const [u,v]=pos(a),found=tour.record.places.includes(a.name)
      if(!full&&dist(p,door.entry)<105||full&&zoom>3){
        const [dx,dz]=pos(door.entry)
        g.save();g.translate(dx,dz);g.rotate(-a.yaw)
        g.fillStyle='#123039';g.strokeStyle='#ffe384';g.lineWidth=3.6
        g.fillRect(-7,-7,14,14);g.strokeRect(-7,-7,14,14)
        g.beginPath();g.moveTo(-6,16);g.lineTo(0,10);g.lineTo(6,16);g.stroke()
        g.restore()
      }
      dot(u,v,full?17:12,found?'#ffe2a0':'#133744','#fff2cb')
      g.fillStyle=found?'#183e43':'#fff7dc';g.font='bold '+(full?22:17)+'px Arial';g.fillText(i+1,u,v+(full?8:6))
    }
    for(const a of boats){
      if(a===p.vehicle)continue
      const [u,v]=pos(a)
      dot(u,v,full?21:14,'#072637')
      label('⚓︎',u,v+(full?10:7),full?30:20,'#fff4cb')
    }
    for(const id of game.life.record.charts){
      const site=diveSites[id]
      if(!site)continue
      const [u,v]=pos(site)
      if(u< -28||v< -28||u>canvas.width+28||v>canvas.height+28)continue
      const color=game.life.record.finds.includes(id)?'#68e9d0':'#f47458'
      // A red/white diagonal divers' flag, matching the mooring at sea.
      const r=full?15:12
      g.lineWidth=3;g.strokeStyle='#0c2533';g.strokeRect(u-r,v-r*.75,r*2,r*1.5)
      g.fillStyle=color;g.fillRect(u-r,v-r*.75,r*2,r*1.5)
      g.beginPath();g.moveTo(u-r,v-r*.75);g.lineTo(u+r,v+r*.75)
      g.lineWidth=5;g.strokeStyle='#fff6e7';g.stroke()
      if(full&&zoom>1.73)label(site.name,u,v+37,22,'#fff6e7')
    }
    if(tour.target){
      const [u,v]=edge(tour.target)
      dot(u,v,17,'#0f525140','#70ffff',4)
      if(dist(tour.target,p)>114&&!full)dot(u,v,8,'#8fffff','#104349',3)
    }
    transitOverlay(game,g,full,pos,zoom,label,dot)
    label('N',full?atlas.width-54:190,full?62:40,full?32:22,'white')
    g.save()
    g.translate(...pos(p));g.rotate(-p.yaw)
    g.beginPath();g.moveTo(0,19);g.lineTo(-13,-13);g.lineTo(0,-8);g.lineTo(13,-13);g.closePath()
    g.strokeStyle='#0a2a32';g.lineWidth=6;g.stroke();g.fillStyle='#ffbd44';g.fill()
    g.restore()
    if(!full&&sim.stars){
      g.lineWidth=12;g.strokeStyle=sim.searching?'#062739':'#ec5549'
      g.beginPath();g.arc(190,190,182,0,tau);g.stroke()
      if(sim.searching){
        g.strokeStyle='#41ffd5';g.beginPath()
        g.arc(190,190,182,-tau/4,tau*(sim.escapeProgress-.25));g.stroke()
        g.fillStyle='#071e2dea';g.fillRect(90,287,200,41)
        label('ESCAPE '+Math.round(sim.escapeProgress*100)+'%',190,316,25,'#6affde')
      }
    }
  }
  atlas.onclick=e=>{
    if(panned)return
    const pin=pointer(e)
    if(selectTransport(game,pin,zoom)){draw(true);return}
    const site=diveSites.find(a=>game.life.record.charts.includes(a.id)&&dist(a,pin)<49/zoom)
    const place=game.life.doors.find(a=>Math.min(dist(a,pin),dist(a.entry,pin))<55/zoom)
    if(game.tour.run||game.tour.pin&&dist(pin,game.tour.pin)<40/zoom)game.tour.cancel()
    else if(site)game.life.pinDive(site)
    else if(place)game.life.route(place.id)
    else game.tour.waypoint(pin)
    draw(true)
  }
  // The journal uses the same real streets and building footprints as M.
  draw.postcard=(canvas,a,range=430)=>{
    const g=canvas.getContext('2d'),s=canvas.width/range
    const h=canvas.height/s
    g.fillStyle='#245365';g.fillRect(0,0,canvas.width,canvas.height)
    g.drawImage(chart,(a.x-range/2-left)*precision,(a.z-h/2-top)*precision,
      range*precision,h*precision,0,0,canvas.width,canvas.height)
    const x=canvas.width/2,y=canvas.height/2
    g.save()
    g.translate(x,y)
    g.lineWidth=1;g.strokeStyle='#fff9e852'
    for(const n of [-2,-1,0,1,2]){
      g.beginPath();g.moveTo(n*122,-y);g.lineTo(n*122,y);g.moveTo(-x,n*122);g.lineTo(x,n*122);g.stroke()
    }
    g.beginPath();g.arc(0,0,36,0,tau);g.stroke()
    g.lineWidth=6;g.strokeStyle='#092332';g.fillStyle='#ffc75e'
    g.beginPath();g.arc(0,0,14,0,tau);g.stroke();g.fill()
    const dx=(game.p.x-a.x)*s,dz=(game.p.z-a.z)*s
    const len=Math.hypot(dx,dz)
    if(len>33){
      const f=Math.min(1,(x-22)/Math.abs(dx),(y-22)/Math.abs(dz))
      g.translate(f*dx,f*dz);g.rotate(Math.atan2(dz,dx))
      g.beginPath();g.moveTo(15,0);g.lineTo(-12,11);g.lineTo(-8,0);g.lineTo(-12,-11);g.closePath()
      g.fillStyle='#65efeb';g.stroke();g.fill()
    }
    g.restore()
  }
  return draw
}

function floorPlan(g,p,yaw){
  const a=p.inside,{u,v}=localPoint(a,p)
  const street=!a.lift||p.lobby
  const front=street?a.outer:a.cabEnd
  const rear=p.lobby?a.edge:-a.edge
  const w=p.lobby?a.lobbyWidth*2:a.width
  const s=302/Math.max(w,front-rear)
  g.fillStyle='#0a2a33';g.fillRect(0,0,380,380)
  g.save();g.translate(190,185-s*(front+rear)*.5)
  const box=(x,z,w,d,color)=>{
    g.fillStyle=color;g.fillRect((x-w/2)*s,(z-d/2)*s,w*s,d*s)
  }
  if(!p.lobby){
    box(0,0,a.width+.68,a.depth+.68,'#fff5d5')
    box(0,0,a.width,a.depth,'#466765')
    for(const q of a.furniture)box(q.u,q.v,q.w,q.d,'#203d3e')
  }
  if(street){
    const start=a.lift?a.cabEnd:a.edge
    box(0,(a.front+start)*.5,2*a.lobbyWidth,a.front-start,'#466765')
    box(0,(a.front+a.outer)*.5,2*a.half,a.outer-a.front,'#abc6bb')
    for(const q of a.lobbyFixtures)box(q.u,q.v,q.w,q.d,'#203d3e')
  }
  g.font='bold 20px Segoe UI';g.textAlign='center'
  if(a.lift){
    box(0,a.edge+1.82,2*a.half,3.64,'#bb853b')
    g.fillStyle='#fff';g.fillText('LIFT',0,(a.edge+1.82)*s+7)
  }
  if(street){
    g.fillStyle='#85f1e9';g.fillText('EXIT',0,front*s+25)
  }
  if(!p.lobby)for(const q of a.nav.slice(0,2)){
    const x=q.u*s,y=q.v*s
    g.fillStyle='#092d38';g.beginPath();g.arc(x,y,17,0,tau);g.fill()
    g.fillStyle='#ffd374';g.fillText(q.id==='left'?1:2,x,y+7)
  }
  g.translate(u*s,v*s);g.rotate(a.yaw-yaw)
  g.beginPath();g.moveTo(0,18);g.lineTo(-12,-12);g.lineTo(0,-7);g.lineTo(12,-12);g.closePath()
  g.strokeStyle='#12282b';g.lineWidth=6;g.stroke();g.fillStyle='#ffbf54';g.fill()
  g.restore()
}
