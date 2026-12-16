import {district,shore,bounds,height,clamp} from './world.js'
import {dist} from './play.js'
import {images} from './assets.js'
import {fields} from './landuse.js'
const tau=2*Math.PI
const {left,right,top,bottom}=bounds
// Paint the relief in a single bitmap. A four-metre sample matches the
// terrain mesh. Previous north and west samples give an oblique hillshade.
export function relief(width,heightPx){
  const tile=document.createElement('canvas')
  tile.width=width/4;tile.height=heightPx/4
  const ctx=tile.getContext('2d'),pixels=ctx.createImageData(tile.width,tile.height)
  const column=new Float32Array(tile.width)
  let k=0
  for(let z=top;z<bottom;z+=4){
    let west=0,i=0
    for(let x=left;x<right;x+=4,i++){
      const d=shore(x,z),h=d>0?height(x,z,d):0
      const colour=d< -35?0x245365:d<0?0x347487:d<26?0xe2cd9f:h>18&&h%10<.8?0x728a7c:
        h>87?0xb3ab8b:h>55?0x92a080:h>35?0x819777:0x688975
      const light=d>26?clamp((h*2-west-column[i])*17,-28,31):0
      pixels.data[k++]=(colour>>16)+light
      pixels.data[k++]=((colour>>8)&255)+light
      pixels.data[k++]=(colour&255)+light
      pixels.data[k++]=255
      west=column[i]=h
    }
  }
  ctx.putImageData(pixels,0,0)
  return tile
}
export function cartography(game,mini,atlas){
  const w=game.world,chart=document.createElement('canvas')
  const width=right-left,depth=bottom-top
  const precision=.5
  chart.width=width*precision;chart.height=depth*precision
  atlas.width=width/3;atlas.height=depth/3
  const ctx=chart.getContext('2d',{alpha:false})
  ctx.scale(precision,precision)
  ctx.translate(-left,-top)
  ctx.drawImage(images.relief||relief(width,depth),left,top,width,depth)
  for(const a of fields()){
    ctx.fillStyle=['','#cda5538c','#92a66f8c','#ba745889','#f4ca5e91','#c09a639c','#51855aa3','#e6b36d99'][a.type]
    ctx.beginPath()
    for(const [x,z] of a.points)ctx.lineTo(x,z)
    ctx.closePath();ctx.fill()
  }
  ctx.fillStyle='#b8ae99'
  for(const b of [...w.lots,...w.pavilions,...w.city,...w.depots,...w.farms,...w.yards,...w.ships,...w.green]){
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
  ctx.fillStyle='#fff1cc'
  for(const d of w.docks)ctx.fillRect(d.x-4,d.z-28,8,56)
  let zoom=1,midX=(left+right)/2,midZ=(top+bottom)/2
  function frame(x,z,f){
    zoom=clamp(f,1,6)
    midX=clamp(x,left+width/(2*zoom),right-width/(2*zoom))
    midZ=clamp(z,top+depth/(2*zoom),bottom-depth/(2*zoom))
    draw(true)
  }
  function pointer(e){
    const r=atlas.getBoundingClientRect()
    return {x:midX+((e.clientX-r.left)/r.width-.5)*width/zoom,
      z:midZ+((e.clientY-r.top)/r.height-.5)*depth/zoom}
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
    frame(drag.u-dx*width/(r.width*zoom),drag.v-dy*depth/(r.height*zoom),zoom)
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
    const scale=full?zoom/3:sim.stars?Math.min(1.24,143/Math.max(100,sim.searchRadius)):clamp(1.92-Math.abs(p.speed)*.033,.77,1.92)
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
    if(full){
      const labels=zoom<1.79?[
        [-946,61,'RIVA D’ORO'],[-950,-650,'VALLE DEI VINI'],[22,-76,'PORTO LUCENTE'],
        [38,-969,'PASSO DEL FALCO'],[925,-379,'BORGO ANTICO'],[1446,149,'OYSTER BAY'],
        [2376,-1524,'ALDER VALE'],[2138,-429,'WEST END'],[2749,-928,'KINGSHAVEN'],
        [3004,-67,'MERIDIAN'],[3750,-481,'PORT STERLING'],[3393,-1403,'BLACKTHORN DOWNS']
      ]:[[-435,1],[-131,-159],[411,-14],[-100,146],[-199,257],[-981,74],[-1132,-340],
        [-680,-668],[-597,-1034],[93,-1049],[939,-632],[1074,47],[1611,-629],[1690,70],
        [2163,-389],[2047,-33],[2373,-895],[2768,-947],[3008,-467],[2905,-46],[3767,-416],
        [2033,-1240],[1561,-1180],[3497,-1489],[2674,-250,'R. ALDER']]
      for(const [u,v,txt] of labels){
        const name=txt||district(u,v).toUpperCase().replace('KINGSHAVEN · ','')
        const cx=x+u*scale,cy=y+v*scale,sz=zoom<1.79?26:24
        g.font='700 '+sz+'px Segoe UI, Arial'
        const margin=g.measureText(name).width*.5+8
        if(cx>margin&&cx<atlas.width-margin&&cy>sz&&cy<atlas.height-7)
          label(name,cx,cy,sz,'#fffaea')
      }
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
      const [u,v]=pos(a),found=tour.record.places.includes(a.name)
      dot(u,v,full?17:12,found?'#ffe2a0':'#133744','#fff2cb')
      g.fillStyle=found?'#183e43':'#fff7dc';g.font='bold '+(full?22:17)+'px Arial';g.fillText(i+1,u,v+(full?8:6))
    }
    for(const a of boats){
      if(a===p.vehicle)continue
      const [u,v]=pos(a)
      dot(u,v,full?21:14,'#072637')
      label('⚓︎',u,v+(full?10:7),full?30:20,'#fff4cb')
    }
    if(tour.target)dot(...edge(tour.target),11,'#1ddfe2','#04394b',5)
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
    const place=w.places.find(a=>dist(a,pin)<55/zoom)
    if(place)Object.assign(pin,w.nearest(place.x,place.z).point)
    if(game.tour.run||game.tour.pin&&dist(pin,game.tour.pin)<40)game.tour.cancel()
    else game.tour.waypoint(pin)
    draw(true)
  }
  return draw
}
