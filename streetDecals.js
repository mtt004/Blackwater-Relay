import * as T from 'three'
import {random} from './world.js'

// Four 256 px stamps share the lane paint batches. The text is stretched
// along the lane in world space to read correctly from the driver's seat.
const DRAIN=0,COVER=1,SLOW=2,COUNTRY=3
export function streetDecals(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d')
  function disc(x,y,r,colour){
    ctx.fillStyle=colour
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
  }
  function slab(x,y,w,h,colour){
    ctx.fillStyle=colour
    ctx.fillRect(x,y,w,h)
  }
  // Cast drain frame with two rows of slotted openings and anchor bolts.
  slab(9,9,238,238,'#202020')
  slab(14,14,228,228,'#6e6b60')
  slab(18,18,220,220,'#413e39')
  slab(23,23,210,210,'#191918')
  slab(27,27,202,202,'#5d5953')
  for(let y=41;y<=210;y+=20)for(const x of [39,135]){
    slab(x,y,82,14,'#8f8b7c')
    slab(x,y,82,12,'#090b0c')
  }
  for(const x of [33,223])for(const y of [33,223]){
    disc(x,y,6,'#161615');disc(x,y+1,3.5,'#8f867a')
  }
  ctx.save()
  ctx.translate(384,128)
  for(const [r,col] of [[122,'#26221f'],[117,'#787367'],[112,'#45403c'],[103,'#211e1b'],[98,'#69635b'],[94,'#403f3a']])
    disc(0,0,r,col)
  ctx.save()
  ctx.beginPath();ctx.arc(0,0,89,0,Math.PI*2);ctx.clip()
  ctx.rotate(.63)
  for(let x=-90;x<90;x+=14)for(let y=-90;y<90;y+=14){
    slab(x,y,10,8,'#2a2621')
    slab(x,y+1,9,6,'#625f57')
    slab(x,y+5,9,2,'#857c70')
  }
  ctx.restore()
  for(const x of [-75,75])disc(x,0,9,'#17191a')
  disc(0,0,31,'#2c2825');disc(0,0,28,'#6c665a');disc(0,0,24,'#413e39')
  ctx.restore()
  ctx.strokeStyle=ctx.fillStyle='#fff'
  ctx.lineWidth=12
  ctx.font='bold 134px Arial'
  ctx.textAlign='center'
  for(const [x,label] of [[128,'30'],[384,'50']]){
    ctx.beginPath();ctx.arc(x,384,111,0,Math.PI*2);ctx.stroke()
    ctx.fillText(label,x,430)
  }
  const atlas=new T.CanvasTexture(canvas)
  atlas.flipY=false
  atlas.colorSpace=T.SRGBColorSpace
  atlas.anisotropy=4
  return atlas
}

export function placeDecals(road,stamp){
  const {length,width,rural,limit,style}=road,h=width/2
  const rng=random(7281+road.id*4389)
  const retail=limit===30&&(style==='shop'||road.id%2===0)
  const highway=limit===50&&(style==='pass'?length>410:style==='coast'&&road.id%2===0)
  const sign=length<72?0:retail?21:highway?38:0
  if(!rural){
    const side=rng()<.5?-1:1
    for(let d=28+rng()*14;d<length-17;d+=46+rng()*19)
      if(Math.abs(d-(side>0?sign:length-sign))>3)stamp(COVER,d,side*(.82+.43*rng()),.93,.93)
    for(const s of [-1,1])
      for(let d=13+rng()*7;d<length-11;d+=27+13*rng())
        stamp(DRAIN,d,s*(h-.29),.48,.8)
  }
  if(!sign)return
  for(const s of [-1,1]){
    // Positive transverse offsets are on the lane travelling toward road.a.
    stamp(retail?SLOW:COUNTRY,s>0?sign:length-sign,s*Math.min(2.25,width*.177),1.77,retail?3.45:4.17)
  }
}
