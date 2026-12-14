import * as T from 'three'
import {baked} from './assets.js'
import {finishFacade,daylight} from './facadeMaterial.js'
import {skyline,hotelStyle} from './skyline.js'
import {merchandise} from './shopDisplays.js'

// One atlas for the whole town. Each upper facade panel covers six bays
// and three storeys. The shopfronts and painted signs have higher texel density.
export const names = [
  'Caffè Riviera', 'Limonata', 'Vela', 'Casa del Mare',
  'Forno Centrale', 'La Rosa', 'Onda Blu', 'Al Porto',
  'Seta', 'Gelateria Sole', 'Studio 32', 'Libreria Luna',
  'Fiori di Ada', 'Il Mercato', 'Zefiro', 'Bar Tramonto',
  'Pasta Fresca', 'Marina Sport', 'Ottica Roma', 'La Perla',
  'Panificio', 'Bottega Verde', 'Azzurro', 'Pizza al Taglio',
  'Hotel Bellavista', 'Palazzo Marina', 'Grand Hotel', 'Riviera Suites',
  'Villa Corallo', 'Acqua Serena', 'Miraggio', 'Duna Bianca',
  'Torre Alta', 'Vigna Rossa', 'Le Colline', 'Poggio d’Oro',
  'Antico Frantoio', 'Salumeria', 'San Pietro', 'Pescheria',
  'Cantiere Navale', 'Dogana'
]

const signColors = [
  '#16423e','#eca42c','#172e49','#a2382b','#6d3928','#a43c5b','#13698c','#085a4e',
  '#553b47','#f7e0ba','#35333a','#17344f','#fbdbbf','#486938','#423342','#ea6935',
  '#AD3834','#165b78','#ebe5d6','#39605e','#d5a356','#1b5b45','#2071a1','#b22f29',
  '#1e4356','#933f3c','#2b393a','#0f5b56','#2e6982','#16595f','#925250','#c08543',
  '#61313a','#732a40','#335748','#443039','#62462f','#934238','#396045','#115478',
  '#314650','#7b3731'
]
// Match the display to each business (food, retail, clothes, florist).
const displays = [0,0,2,0, 0,3,2,0, 2,0,1,1, 3,1,2,0, 0,2,1,2, 0,3,2,0]
const width = 4096, height = 2048
const rects = {}
const skins = ['casa','shutter','historic','villa','hotel','glass','deco','shed']
// Aperture size and head offset in each 160-square atlas bay. Geometry,
// glass response, and painted frames must all agree about these bounds.
const apertures={
  casa:[78,92,28],historic:[78,92,28],shutter:[62,92,28],villa:[62,92,28],
  glass:[156,140,4],deco:[88,122,16],hotel:[128,128,23],shed:[155,31,38]
}
const details = ['red','green','yellow','blue','tile','vent','iron','rail','stone','render','blind','leaves','white','rubble','board','pergola']
for (let i = 0; i < 8; i++) rects[skins[i]] = [(i%4)*1024,(i>>2)*512,1024,512]
for (let i = 0; i < names.length; i++) rects['sign'+i] = [(i%7)*512,1024+Math.floor(i/7)*64,512,64]
for (let i = 0; i < 10; i++) rects['front'+i] = [i*400,1408,400,384]
rects.front10 = [3584,1024,512,384]
for (let i = 0; i < details.length; i++) rects[details[i]] = [i*256,1792,256,256]

function paintAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const c = canvas.getContext('2d')
  let state = 777
  const rand = () => (state = Math.imul(state,1664525)+1013904223 >>> 0)/4294967296
  const fill = (color,x,y,w,h) => {
    c.fillStyle = color
    c.fillRect(x,y,w,h)
  }
  const fade = (y,h,a,b) => {
    const g = c.createLinearGradient(0,y,0,y+h)
    g.addColorStop(0,a)
    g.addColorStop(1,b)
    return g
  }
  function panel(key,w,h,draw) {
    const [x,y,b,d] = rects[key]
    c.save()
    c.translate(x,y)
    c.scale(b/w,d/h)
    c.beginPath()
    c.rect(0,0,w,h)
    c.clip()
    draw()
    c.restore()
  }
  function type(text,x,y,size,color,font='Arial',limit=480) {
    c.fillStyle = color
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold '+size+'px '+font
    c.fillText(text,x,y,limit)
  }
  function grain(w,h,count) {
    for (let i=0; i<count; i++) {
      fill(rand()>.5?'#34170512':'#ffffff22',rand()*w,rand()*h,1+rand()*3,1+rand()*2)
    }
  }
  // Sun shields, recesses and drawn curtains give each apartment a separate occupant.
  function bay(style) {
    const glass = style==='glass', art = style==='deco', hotel = style==='hotel'
    const villa = style==='villa', shutters = villa || style==='shutter'
    const old = style==='historic'
    const wall = glass ? '#485660' : old ? '#edd3ba' : style==='casa' ? '#ffd9b4' : villa ? '#fffcf1' : '#ffefdb'
    fill(fade(0,160,glass?'#233748':'#d1bbab',wall),0,0,160,160)
    fill(wall,0,26,160,134)
    if (style==='shed') {
      for (let x=0; x<160; x+=10) fill('#54382933',x,0,3,160)
      fill('#364b53',0,34,160,40)
      for(let x=0;x<160;x+=40) fill(fade(38,30,'#7f9b9e','#526169'),x+2,38,36,32)
      return
    }
    if (old || art) {
      for (let y=0;y<160;y+=20) {
        fill('#38231323',0,y,160,1.5)
        fill('#ffffff60',0,y+2,160,2)
      }
      fill('#fff1dc',2,0,12,160)
      fill('#49301e33',14,0,3,160)
    }
    const [w,h,y]=apertures[style]
    const x = 80-w/2
    fill('#53352440',x-6,y-4,w+16,h+18)
    fill(old?'#fff0da':glass?'#1b3046':'#f9ecda',x-6,y-6,w+12,h+12)
    fill('#17262e',x-1,y-1,w+2,h+2)
    const bright = rand()
    const reflected = glass ? ['#99bec8','#78a8b9','#92b5be'] : ['#496472','#5a7780','#87989a']
    fill(fade(y,h,reflected[Math.floor(rand()*3)],bright>.88?'#cda570':glass?'#446379':'#172635'),x+3,y+3,w-6,h-6)
    if (!glass && rand()>.25) {
      const a = 5+rand()*w*.34
      fill('#fff4d978',x+4,y+4,a,h-8)
      fill('#fff4d971',x+w-a-5,y+4,a,h-8)
    }
    if (bright<.32) {
      const n = Math.round(rand()*h/4)
      for(let i=0;i<n;i++) fill('#c4beb2',x+3,y+3+i*4,w-6,3)
    }
    const frame = glass || art ? '#2d4046' : '#efe5d0'
    fill(frame,78,y,4,h)
    fill(frame,x,y+h*.3,w,3)
    fill('#16100d44',x,y,w,7)
    if (shutters) {
      for (const left of [x-32,x+w+3]) {
        fill(villa?'#275a58':'#39566c',left,y,29,h)
        for(let i=5;i<h-3;i+=4) fill('#10253195',left+3,y+i,23,2)
      }
    }
    if (old) {
      fill('#f9f0d6',x-13,y-12,w+26,7)
      fill('#9e8970',x-10,y-5,w+20,3)
      fill('#fff8e8',x+w/2-6,y-16,12,17)
    }
    if (!glass) {
      fill('#fff6e3',x-10,y+h+3,w+20,5)
      fill('#69534055',x-10,y+h+8,w+20,4)
    }
  }
  for (const skin of skins) panel(skin,960,480,()=>{
    for (let i=0; i<18; i++) {
      c.save()
      c.translate((i%6)*160,Math.floor(i/6)*160)
      bay(skin)
      c.restore()
    }
    grain(960,480,4000)
    if(skin!=='glass') for(let k=0;k<250;k++){
      const y=rand()*480,h=rand()*52
      fill(fade(y,h,'#573b291c','#573b2900'),rand()*960,y,2+rand()*7,h)
    }
  })
  names.forEach((name,i)=>panel('sign'+i,512,96,()=>{
    fill(signColors[i],0,0,512,96)
    const ink=[1,9,12,18,20].includes(i)?'#1b3835':'#ffedc8'
    const icon='☕☀◢⚓✦✿≈⚓❖☀◆☾✿◆✧☼✦⚓◉◇✦❧≋▲'[i] || (i<32?'✧':'❖')
    const graphic=i%5!==0
    if(i%3===0 || i>=24) {
      fill(ink,9,9,494,2)
      fill(ink,9,85,494,2)
    }
    if(graphic) {
      type(icon,42,49,52,ink,'"Segoe UI Symbol", Georgia',58)
      fill(ink,80,21,2,54)
    }
    const x=graphic?293:256
    const font=['Georgia','Trebuchet MS','Arial','Georgia','Arial Narrow'][i%5]
    const title=i%3===0||i%5===0?name:name.toUpperCase()
    type(title,x+2,53,56,'#0005',font,graphic?383:460)
    type(title,x,50,56,ink,font,graphic?383:460)
    grain(512,96,350)
  }))
  for (let i=0;i<=10;i++) panel('front'+i,400,384,()=>{
    const door = i===4 || i===5, house = i===6 || i===7
    fill('#eedec4',0,0,400,384)
    if (house) {
      for (let y=0;y<384;y+=36) fill('#73655155',0,y,400,3)
      fill('#a99b8c',97,88,214,296)
      fill('#fff6da',92,81,216,303)
      fill(i===6?'#354f52':'#633a29',107,95,186,289)
      for (const px of [115,206]) {
        fill('#141b1e',px,104,79,65)
        fill(fade(107,59,'#73999e','#273938'),px+4,108,71,57)
        for (const py of [185,282]) {
          fill('#0005',px,py,79,82)
          fill('#ffffff15',px+5,py+5,72,74)
        }
      }
      fill('#f1c680',184,229,6,31)
      type(i===6?'28':'14',343,188,18,'#273c4e')
      return
    }
    if (i===8) {
      fill('#4c4642',0,0,400,384)
      for (let y=12;y<384;y+=10) fill('#9e9c93',9,y,382,8)
      for (let x=28;x<360;x+=70) fill('#435863',x,120,64,36)
      return
    }
    // Recessed rear wall and ceiling. Glass, frames and foreground cases
    // are independent of this plane, so a passer-by can see past them.
    fill(fade(0,384,'#100e0e','#866447'),0,0,400,384)
    fill(fade(301,83,'#624833','#c58f61'),0,301,400,83)
    for(let x=-50;x<460;x+=36){
      fill('#1c181605',x,5,16,291)
      fill('#351e0da5',x,5,1.6,292)
    }
    for(let y=0;y<116;y+=11){
      fill('#543626',0,y,400,6)
      fill('#9d7955',0,y,400,1.6)
    }
    for (let j=0; j<4; j++) {
      const x=50+j*100
      const y=113+rand()*22
      fill('#241e19',x,0,2,y)
      fill('#2c2623',x-4,y-9,10,16)
      fill('#b47a4d',x-11,y,23,9)
      fill('#ffe7a7',x-10,y+8,21,4)
      const g=c.createRadialGradient(x,y+12,0,x,y+12,43)
      g.addColorStop(0,'#ffeda0df')
      g.addColorStop(1,'#ffcf5f00')
      fill(g,x-43,y-31,86,86)
    }
    if(i===0) {
      // Chalkboard, cups and pendant lamps in the café.
      fill('#b5794a',34,132,131,92)
      fill('#292c28',37,135,125,86)
      type('MENU',100,152,18,'#fff3da','Georgia')
      for(let y=170;y<=209;y+=12) {
        fill('#dfd6b9',55,y,42+rand()*28,2)
        fill('#dfd6b9',134,y,12,2)
      }
      for(let row=0;row<3;row++) {
        const y=155+row*35
        fill('#36211e',217,y,165,7)
        for(let x=223;x<366;x+=23) {
          fill('#ecd8b4',x,y-14,17,13)
          fill('#d8af74',x+17,y-11,4,6)
        }
      }
      fill('#38241c',0,251,400,133)
      for(let x=5;x<400;x+=12) fill('#684027',x,262,10,120)
      fill('#b8895d',0,251,400,9)
      for(const x of [111,292]) {
        fill('#29251b',x,278,7,96)
        fill('#b46d33',x-26,278,58,11)
        fill('#eed590',x-38,117,78,12)
        fill(fade(129,145,'#fbc64d6e','#ffe0ac00'),x-38,129,78,145)
      }
    } else if (i===10) {
      // Warm display case and bread baskets.
      fill('#1c2731',0,181,400,203)
      for(const y of [199,246,293]) {
        fill(fade(y-12,55,'#ffcd7390','#ebb24211'),0,y-12,400,55)
        fill('#f6bc6c',0,y-12,400,3)
        for(let x=18;x<400;x+=35) {
          c.fillStyle=rand()>.5?'#efbc64':'#c58744'
          c.beginPath()
          c.ellipse(x,y+17,16,7+rand()*7,rand()-.5,0,Math.PI*2)
          c.fill()
          fill('#ffe2a2',x-5,y+12,6,3)
        }
        fill('#584432',0,y+28,400,5)
      }
      fill('#57392b',0,331,400,53)
      type('PORTO LUCENTE',200,157,22,'#e6ca91','Georgia')
    } else if (i===1) {
      for (let row=0;row<4;row++) {
        let y = 143+row*42
        fill('#251b18',0,y,400,7)
        for (let x=0;x<400;x+=13) {
          const h = 14+rand()*20
          fill(['#cc9261','#7d4d38','#faf0db','#ae482e','#57685b'][Math.floor(rand()*5)],x,y-h,11,h)
        }
      }
      fill('#443227',0,289,400,95)
      fill('#bb956c',0,289,400,5)
    } else if (i===2) {
      fill('#281c13',0,150,400,142)
      fill('#77523b',0,155,400,131)
      fill('#b38659',0,168,400,4)
      for(let x=0;x<410;x+=12+rand()*6){
        const h=45+rand()*48
        fill('#cab59a',x,169,2,10)
        fill(['#4c2820','#e2d4c6','#344352','#ad6a46','#977957'][Math.floor(rand()*5)],x-4,177,16,h)
        fill('#1c120f66',x+5,177,7,h)
        fill('#14100c',x+1,165,1,h*.4)
      }
      fill('#201611',0,285,400,11)
    } else if (i===3) {
      for (let x=27;x<400;x+=50) {
        const y=190+rand()*90
        fill('#b47155',x-19,y,38,41)
        for(let j=0;j<90;j++) {
          fill(['#9aca51','#456633','#b39333','#b85461','#ef9484'][Math.floor(rand()*5)],x-27+rand()*54,y-rand()*53,9,10)
        }
      }
    } else if(i===9){
      // Lobby gallery. Keep lift doors in the entrance bay only.
      fill('#b69a74',77,148,246,95)
      fill('#e3d0af',80,151,240,89)
      fill(fade(159,72,'#426783','#d6aca0'),92,159,216,72)
      for(let x=92;x<308;x++){
        const ridge=189+9*Math.sin(x*.028)+3*Math.sin(x*.097)+rand()*2
        fill('#4d5957',x,ridge,1,207-ridge)
      }
      fill(fade(206,25,'#c6a779','#345664'),92,206,216,25)
      for(let j=0;j<94;j++)fill('#ffedc18a',92+rand()*199,206+rand()*24,rand()*15,.7)
      fill('#3c241b',52,265,296,10)
      for(const x of [68,322])fill('#3a211c',x,275,8,26)
    } else if (door) {
      fill('#44362a',110,147,180,154)
      for(const x of [116,204]){
        fill('#171412',x,151,80,148)
        fill(fade(154,112,'#8c8064','#233038'),x+5,154,70,112)
        fill('#e4c388',x+33,217,4,24)
        for(let y=161;y<252;y+=15)fill('#c7d3c233',x+5,y,70,2)
      }
      for(const x of [22,316]){
        fill('#c18d52',x,166,62,68)
        fill(fade(170,51,'#50768b','#d8b77f'),x+4,170,54,60)
        for(let j=0;j<18;j++)fill('#1236309a',x+4+rand()*50,204+rand()*10,3,13)
      }
    }
    for(const x of [0,400]){
      const g=c.createLinearGradient(x,0,x===0?70:330,0)
      g.addColorStop(0,'#100904aa')
      g.addColorStop(1,'#0e040100')
      fill(g,x===0?0:330,0,70,384)
    }
    grain(400,384,350)
  })
  details.forEach((key,i)=>panel(key,256,256,()=>{
    fill('#fff',0,0,256,256)
    if (i<4) {
      fill('#fbedd5',0,0,256,256)
      for(let x=0;x<256;x+=32) fill(['#bb3e30','#1c6457','#e6a032','#2c6087'][i],x,0,16,256)
    } else if (key==='tile') {
      for(let y=0;y<256;y+=32) for(let x=0;x<256;x+=16) {
        fill(fade(y,32,'#ac5439','#e69865'),x,y,16,32)
        fill('#552c2277',x,y,4,32)
        fill('#ffdcc54a',x+4,y,3,32)
      }
    } else if (key==='vent' || key==='blind') {
      fill('#433e3a',0,0,256,256)
      for(let y=0;y<256;y+=10) fill(key==='vent'?'#948f87':'#e4d4be',0,y,256,7)
    } else if (key==='iron' || key==='rail') {
      c.clearRect(0,0,256,256)
      if(key==='rail') fill(fade(0,256,'#94b6c1','#558191'),0,0,256,256)
      for(let x=0;x<256;x+=key==='iron'?16:64) fill('#2d4043',x,0,5,256)
      for(const y of [0,28,232]) fill('#2d3434',0,y,256,y===0?13:6)
    } else if (key==='stone') {
      fill('#ab9783',0,0,256,256)
      for(let y=0;y<256;y+=64) for(let x=-(y%128);x<256;x+=128) {
        fill('#e3cdad',x,y,126,62)
      }
    } else if (key==='leaves') {
      fill('#36532d',0,0,256,256)
      for(let j=0;j<650;j++) fill(['#718239','#4c6d31','#828336','#bd4c59','#d67879'][Math.floor(rand()*5)],rand()*256,rand()*256,11,16)
    }
    if (key==='rubble') {
      fill('#92816c',0,0,256,256)
      for(let y=0;y<256;y+=24) {
        for(let x=-rand()*42;x<256;) {
          const w=22+rand()*32
          fill(['#ceb28d','#c2ad94','#dbc29e','#dfcfae','#af9678'][Math.floor(rand()*5)],x,y,w-1,22)
          fill('#ffe7bf82',x,y,w-2,2)
          fill('#46301e44',x,y+20,w-2,2)
          x+=w
        }
      }
    } else if (key==='board') {
      fill('#895b38',0,0,256,256)
      fill('#25332f',10,7,236,242)
      type('Oggi',128,41,40,'#fff1d5','Georgia')
      for(const [j,text] of ['Pasta del giorno','Insalata di mare','Tiramisù','Caffè'].entries()) {
        fill('#e6bc88',24,69+j*41,208,1.4)
        type(text,128,90+j*41,23,'#fff8d9','Georgia')
      }
    } else if (key==='pergola') {
      c.clearRect(0,0,256,256)
      for(let x=0;x<256;x+=24) fill('#9e6b3e',x,0,14,256)
      for(const y of [0,120,241]) fill('#67472d',0,y,256,15)
    }
    if(key!=='white') grain(256,256,1800)
  }))
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// Rough plaster and polished glazing share a draw, but have different
// responses to the sky and the sun. Match the atlas cells used by bay().
export function surfaceResponse(lit=false){
  const canvas=document.createElement('canvas')
  canvas.width=width/4;canvas.height=height/4
  const ctx=canvas.getContext('2d')
  ctx.fillStyle=lit?'#000000':'#00d600'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  function pane(key,u,v,w,h,glow='#ffdd9a'){
    const [x,y,a,b]=rects[key]
    ctx.fillStyle=lit?glow:'#ff3618'
    ctx.fillRect((x+u*a)/4,(y+v*b)/4,w*a/4,h*b/4)
  }
  for(const style of skins){
    const [w,h,y]=apertures[style]
    for(let i=0;i<6;i++)for(let j=0;j<3;j++){
      const unit=(i*13+j*19+skins.indexOf(style)*7)%11
      if(lit && unit<6) continue
      const u=(i*160+80-w/2)/960,v=(j*160+y)/480
      if(style!=='shed') {
        for(const dx of [3,w/2+3]) {
          const light=['#ffa86b','#ffc06f','#ffd497','#c7daff','#e59149'][unit-6]
          pane(style,u+dx/960,v+4/480,(w/2-6)/960,(h*.3-6)/480,light)
          pane(style,u+dx/960,v+(h*.3+4)/480,(w/2-6)/960,(h*.7-8)/480,light)
        }
      } else pane(style,u,v,w/960,h/480)
    }
  }
  for(let i of [0,1,2,3,4,5,9,10])pane('front'+i,.025,.04,.95,.91)
  if(lit){
    names.forEach((_,i)=>pane('sign'+i,.01,.05,.98,.9,'#ffd6a9'))
    const diffuse=paintAtlas()
    ctx.globalCompositeOperation='multiply'
    ctx.drawImage(diffuse.image,0,0,canvas.width,canvas.height)
    return {diffuse,glow:new T.CanvasTexture(canvas)}
  }
  pane('rail',0,0,1,1)
  return new T.CanvasTexture(canvas)
}
let material
let windowLight=0
export function setWindowLight(amount,day=1,rain=0) {
  windowLight=amount
  daylight.value.set(day,rain)
  if(material) material.emissiveIntensity=amount
}
const palette = new Map()
const trim = '#fff1da', sandstone = '#d9bb8d', charcoal = '#384344', ivory = '#ffffff'

// A flat-shaded, non-indexed mesh so the streamer can concatenate lots directly.
function facadeBuilder() {
  const positions=[], uvs=[], colors=[], shopfronts=[]
  function quad(a,b,c,d,skin='white',color=ivory,u=1,v=1,offset=0,row=0,pad=skin==='white'?120:3) {
    const [x,y,w,h]=rects[skin]
    const left=(x+offset*w+pad)/width, right=(x+(offset+u)*w-pad)/width
    const bottom=1-(y+(row+v)*h-pad)/height, top=1-(y+row*h+pad)/height
    let tint=palette.get(color)
    if (!tint) palette.set(color,tint=new T.Color(color))
    positions.push(...a,...b,...c)
    uvs.push(left,bottom,right,bottom,right,top)
    if(d) {
      positions.push(...a,...c,...d)
      uvs.push(left,bottom,right,top,left,top)
    }
    for(let i=0;i<(d?6:3);i++) colors.push(tint.r,tint.g,tint.b)
  }
  function face(x,z,r,t,y,h,...paint) {
    quad([x,y,z],[r,y,t],[r,y+h,t],[x,y+h,z],...paint)
  }
  function display(x,z,r,h,skin,caseId,endZ=z,y=0){
    if(caseId) shopfronts.push([positions.length/3,caseId])
    face(x,z,r,endZ,y,h,skin)
  }
  function roof(x,z,w,d,y,...paint) {
    quad([x,y,z+d],[x+w,y,z+d],[x+w,y,z],[x,y,z],...paint)
  }
  // All dimensions expressed from the lower left rear corner.
  function box(x,y,z,w,h,d,color,skin='white',bottom=false) {
    face(x,z+d,x+w,z+d,y,h,skin,color)
    face(x+w,z+d,x+w,z,y,h,skin,color)
    face(x+w,z,x,z,y,h,skin,color)
    face(x,z,x,z+d,y,h,skin,color)
    roof(x,z,w,d,y+h,'white',color)
    if (bottom) roof(x,z+d,w,-d,y,'white',color)
  }
  function mesh() {
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    const level=new Float32Array(positions.length/3*2)
    for(let i=0;i<positions.length/3;i++)level[2*i]=positions[3*i+1]
    for(const [start,id] of shopfronts)for(let i=0;i<6;i++)level[(start+i)*2+1]=id
    geo.setAttribute('facade',new T.BufferAttribute(level,2))
    geo.computeVertexNormals()
    const model=new T.Mesh(geo,material)
    model.castShadow=model.receiveShadow=true
    return model
  }
  return {quad,face,roof,box,mesh,display}
}

// Shared by the geometry and the reflected camera. The glass is set back
// from its canopy and the stone arcades by different amounts.
export function storeWindow({seed,style,name,nameId}){
  const id=name&&names.includes(name)?names.indexOf(name):nameId??seed
  const sign=style==='resort'?28+id%4:style==='winery'?32+id%4:style==='market'?36+id%4:
    style==='port'?40+id%2:style==='hotel'?24+id%4:id%24
  const arcade=style==='market'||style==='winery'||style==='shop'&&[3,7,11,20].includes(sign)
  const recess=arcade?1.28:style==='shop'?.26+((seed>>2)%4)*.15:
    style==='hotel'||style==='resort'?.79:0
  return {sign,arcade,recess}
}

export function building({width:w,depth:d,height:h,seed,style,name,nameId,low,base},lod=0) {
  if (!material) {
    const packed=baked('facadeProperties',false)
    const response=packed||(typeof document==='undefined'?null:surfaceResponse())
    const {diffuse=null,glow=null}=packed?
      {diffuse:baked('facades',true,4),glow:baked('illuminated',false)}:response?surfaceResponse(true):{}
    material=new T.MeshStandardMaterial({
      vertexColors:true,map:diffuse,emissiveMap:glow,emissive:0xffffff,emissiveIntensity:windowLight,
      roughness:1,metalness:response?1:0,roughnessMap:response,metalnessMap:response,alphaTest:.35
    })
    finishFacade(material)
  }
  const builder=facadeBuilder()
  const {quad,face,roof,box,mesh,display:shopWindow}=builder
  const winery=style==='winery', market=style==='market', resort=style==='resort'
  const shop=style==='shop'||market, hotel=style==='hotel'||resort, villa=style==='villa'||winery
  const old=style==='old', port=style==='port', office=style==='office'
  const art=office && seed%3===0
  const {sign,arcade,recess}=storeWindow({seed,style,name,nameId})
  const wall=['#fff3db','#f3ba99','#ffe9b5','#c1d9d5','#ebc9ab','#f6f3f3','#ffcfb1','#ebafa1',
    '#e0dfbe','#c4c6cd','#e0a570','#b4d4cf','#fffcf0','#ed995f','#c9deea','#efcf81'][(seed>>4)%16]
  const design=hotel?hotelStyle(seed,Math.round((h-4)/3.25)):null
  const skin=port?'shed':winery?'villa':market?'historic':old?['historic','shutter','historic','casa'][seed%4]:
    villa?'villa':office?art?'deco':'glass':hotel?design.skin:['casa','shutter','deco','villa','historic','hotel'][seed%6]
  const tint=office?['#ffffff','#f2faff','#d9e6e8','#f1e2cb'][seed%4]:
    hotel?design.tint:wall
  const half=w/2, front=d/2, y0=Number.isFinite(low-base)?Math.min(-.4,low-base-.5):-3
  const ground=port?h*.67:arcade&&!winery?4.65:shop||hotel?4:office?4.4:3.25
  const floors=Math.max(1,Math.round((h-ground)/3.25))
  const story=(h-ground)/floors
  const stepped=!port && (office || hotel || villa || market || seed%5!==0)
  const inset=stepped ? Math.min(1.5+((seed>>5)%7)*.48,d*.33) : 0
  const side=stepped ? (seed%2?1:-1) : 0
  const setback=office||hotel||winery||seed%3===0 ? Math.min(w*.24,inset) : 0
  const left=-half+(side===1?setback:0), right=half-(side===-1?setback:0)
  const back=-front, z=front-inset
  const pitched=port||winery||villa&&seed%5!==0||old&&seed%3!==0||market&&seed%3===0||shop&&seed%7===3
  const cornice=art||old?'#f8ead4':hotel?'#f8faf8':trim
  const wing=stepped && (!hotel&&!office||resort||seed%4!==1)
  const endBay=w*(.27+((seed>>7)%6)*.035)
  const wingLeft=side===1?-half:half-endBay, wingRight=wingLeft+endBay
  const wingFloors=winery?floors+1:resort?Math.ceil(floors*.6):office?
    Math.ceil(floors*.67):Math.max(1,floors+(seed>>3)%3-1)
  const wingTop=ground+story*wingFloors

  // Segmental openings with wedge-shaped stone courses and shaded reveals.
  function arch(x,r,faceZ,y,rise,depth) {
    const count=lod===0?10:5, radius=(r-x)/2
    const point=(i,edge,d)=>{
      const a=i*Math.PI/count
      return [x+radius-(radius+edge)*Math.cos(a),y+(rise+edge)*Math.sin(a),faceZ-d]
    }
    for(let i=0;i<count;i++) {
      const p=point(i,0,0),q=point(i+1,0,0)
      quad(p,q,point(i+1,.22,0),point(i,.22,0),'white',i%2?trim:'#e7cfab')
      quad(q,p,point(i,0,depth),point(i+1,0,depth),'white','#b49d80')
      const u=point(i,.22,.02),v=point(i+1,.22,.02)
      quad(u,v,[v[0],ground,faceZ-.02],[u[0],ground,faceZ-.02],'rubble')
    }
  }
  function pergola(x,y,z,w,d) {
    for (const xx of [x,x+w-.14]) for (const zz of [z,z+d-.14])
      box(xx,y,zz,.14,2.46,.14,'#774929')
    box(x,y+2.3,z+d-.16,w,.2,.18,'#8d5536')
    roof(x,z,w,d,y+2.5,'pergola')
    roof(x,z+d,w,-d,y+2.48,'pergola')
  }

  function windows(x1,z1,x2,z2,y,height,count,texture=skin,color=tint) {
    const dx=x2-x1,dz=z2-z1
    const bays=Math.max(1,Math.round(Math.hypot(dx,dz)/(port?5.5:3.15)))
    // Cut physical openings into street-facing bays. Side elevations keep
    // the same atlas behind the cornice without spending close-range geometry.
    if(!lod&&dx>2&&dz===0&&texture!=='shed'&&apertures[texture]){
      const [ww,hh,head]=apertures[texture]
      const left=.5-ww/320,right=1-left,top=1-head/160,bottom=top-hh/160
      const bw=dx/bays,bh=height/count
      const glass=texture==='glass'
      const depth=glass?.09:old||villa?.22:.15
      for(let j=0;j<count;j++)for(let i=0;i<bays;i++){
        const x=x1+i*bw,base=y+bh*j
        const col=(seed+i+Math.floor(j/3))%6,row=(seed+count-1-j)%3
        const l=x+bw*left,r=x+bw*right,b=base+bottom*bh,t=base+top*bh
        const section=(u,v,eu,ev,offset=0)=>{
          const a=x+u*bw,h=base+v*bh,k=x+eu*bw,q=base+ev*bh,s=z1-offset
          face(a,s,k,s,h,q-h,texture,color,(eu-u)/6,(ev-v)/3,(col+u)/6,(row+1-ev)/3,.1)
        }
        section(0,0,1,bottom)
        section(0,top,1,1)
        section(0,bottom,left,top)
        section(right,bottom,1,top)
        section(left,bottom,right,top,depth)
        const inner=z1-depth
        const shadow=glass?charcoal:'#a49b8c'
        face(l,inner,l,z1,b,t-b,'white',shadow)
        face(r,z1,r,inner,b,t-b,'white',shadow)
        roof(l,inner,r-l,depth,b,'white',glass?charcoal:trim)
        roof(l,z1,r-l,-depth,t,'white',glass?'#22383e':'#857969')
        if(glass)continue
        // A stone drip edge projects across the painted plaster.
        const overhang=old?.23:.14
        roof(l-.11,z1,r-l+.22,overhang,b,'white',cornice)
        face(l-.11,z1+overhang,r+.11,z1+overhang,b-.092,.092,'white',cornice)
        roof(l-.11,z1+overhang,r-l+.22,-overhang,b-.092,'white','#9a886e')
        for(const a of [l-.11,r+.11]){
          const step=a<l?overhang:0
          face(a,z1+overhang-step,a,z1+step,b-.092,.092,'white',cornice)
        }
        if(old||market){
          box(l-.18,t+.11,z1-.01,r-l+.36,.13,.19,trim,'white',true)
          if((i+j)%2===1)box((r+l)*.5-.097,t-.06,z1,.194,.36,.205,sandstone)
        }
      }
      return
    }
    const across=lod===2&&!hotel&&!office?1:Math.ceil(bays/6)
    const high=lod===2&&!hotel&&!office?Math.ceil(count/6):Math.ceil(count/3)
    for(let i=0;i<across;i++) for(let j=0;j<high;j++) {
      const a=Math.floor(i*bays/across), b=Math.floor((i+1)*bays/across)
      const c=Math.floor(j*count/high), e=Math.floor((j+1)*count/high)
      const u=Math.min(6,b-a), v=Math.min(3,e-c)
      face(x1+dx*a/bays,z1+dz*a/bays,x1+dx*b/bays,z1+dz*b/bays,
        y+height*c/count,height*(e-c)/count,texture,color,u/6,v/3,
        (seed+j+i)%(7-u)/6,(seed+i)%(4-v)/3)
    }
  }
  function sides(x,r,z1,z2,y,height,count) {
    windows(r,z1,r,z2,y,height,count)
    windows(r,z2,x,z2,y,height,count)
    windows(x,z2,x,z1,y,height,count)
  }

  windows(left,z,right,z,ground,h-ground,floors)
  sides(left,right,z,back,ground,h-ground,floors)
  if(wing) {
    // Projecting angled rooms and a lower or higher wing preserve a recognisable
    // silhouette as the streamer swaps detail. Return walls reach into the main block.
    const x=wingLeft+.035,r=wingRight-.035, y=wingTop+.08
    const cut=winery||seed%4===0?0:Math.min(endBay*.19,inset*.46)
    const rear=z-Math.min(2,d*.13)
    const skin2=office?art?'glass':'deco':resort?'villa':winery?'rubble':skin
    const tint2=winery||hotel?ivory:seed%3?trim:tint
    windows(x+cut,front,r-cut,front,ground,y-ground,wingFloors,skin2,tint2)
    if(cut) {
      for(const [a,b,c,e] of [[x,front-cut,x+cut,front],[r-cut,front,r,front-cut]]) {
        windows(a,b,c,e,ground,y-ground,wingFloors,skin2,tint2)
        quad([a,y,b],[c,y,e],[b===front? a:c,y,front-cut],null,'white',sandstone)
      }
    }
    sides(x,r,front-cut,rear,ground,y-ground,wingFloors)
    roof(x,rear,r-x,front-cut-rear,y,'white',sandstone)
    if(cut) roof(x+cut,front-cut,r-x-2*cut,cut,y,'white',sandstone)
    if(winery||pitched) {
      const t=[(x+r)/2,y+Math.min(endBay*.35,2.45),(front+rear)/2]
      const corners=[[x-.12,front+.12],[r+.12,front+.12],[r+.12,rear-.12],[x-.12,rear-.12]]
      corners.forEach(([a,b],i)=>{
        const [c,e]=corners[(i+1)%4]
        quad([a,y,b],[c,y,e],t,null,'tile')
      })
    }
    if(lod<2) {
      if(winery) {
        for (const x0 of [x+.15,r-1.35])
          face(x0,front+.02,x0+1.2,front+.02,y-2.12,1.46,'vent','#674029')
      }
      for(const k of [x+cut+.05,r-cut-.26]) box(k,ground,front,.21,y-ground,.17,cornice)
      if(!cut || pitched) box(x-.14,y-.18,rear,r-x+.28,.18,front-rear+.15,cornice,'white',true)
      else {
        face(x+cut,front+.04,r-cut,front+.04,y-.23,.34,'white',cornice)
        if(!lod && seed%2) pergola(x+.28,y,rear+.45,endBay-.56,front-cut-rear-.64)
      }
      if(!lod && !winery) for(let i=1;i<wingFloors;i++)
        box(x+cut,ground+i*story,front,r-x-2*cut,.15,.21,cornice)
    }
  }
  if(lod===2) {
    const retail=shop||hotel||office
    const fascia=arcade?.54:.86
    if(retail){
      const bays=Math.max(2,Math.round(w/4.1))
      for(let i=0;i<bays;i++){
        const x=-half+i*w/bays
        shopWindow(x,front,x+w/bays,ground-fascia,'front'+(hotel||office?9:displays[sign]??0),0)
      }
      face(-half,front,half,front,y0,-y0,'stone',sandstone)
      face(-half,front,half,front,ground-fascia,fascia,'white',office?charcoal:signColors[sign])
      if(!office){
        const width=Math.min(w-.5,hotel?6.5:5.1)
        face(-width/2,front+.03,width/2,front+.03,ground-fascia,fascia,'sign'+sign)
      }
    }else windows(-half,front,half,front,y0,ground-y0,1)
    sides(-half,half,front,back,y0,ground-y0,1)
    roof(-half,back,w,d,ground,'white',sandstone)
  } else {
    const glazing=front-recess
    if(winery||market) {
      for(const [x,z1,x2,z2] of [[half,glazing,half,back],[half,back,-half,back],[-half,back,-half,glazing]]){
        const length=Math.hypot(x-x2,z1-z2),n=Math.ceil(length/5),span=length/n
        const dx=(x2-x)/length,dz=(z2-z1)/length
        // Local axes follow each wall. A market block has three other
        // elevations facing the square, its lanes and service courtyards.
        const point=(u,v=0)=>[x+u*dx-v*dz,z1+u*dz+v*dx]
        function strip(u,q,v,y0,h,skin,paint){
          face(...point(u,v),...point(q,v),y0,h,skin,paint)
        }
        function frame(u,q,y0,h,depth,paint){
          const [cx,cz]=point((u+q)*.5,depth*.5)
          const width=dx?q-u:depth,d=dx?depth:q-u
          box(cx-width/2,y0,cz-d/2,width,h,d,paint,'white',true)
        }
        for(let i=0;i<n;i++){
          const u=span*i,q=u+span
          const id=(seed+7*i+(dx?0:dz<0?4:9))%11
          strip(u,q,0,0,ground,'rubble')
          const a=u+span*.172,e=q-span*.172,top=market?3.21:2.61
          const door=id===2||id===9
          const base=door?.03:winery?1.27:.78
          const [px,pz]=point(a,.026),[ex,ez]=point(e,.026)
          if(door||winery||id===8){
            strip(a,e,.029,base,top-base,door?'front7':'vent',door?ivory:'#516456')
          }else{
            const display=[10,9,0,1,0,3,1,10,2,0,9][id]
            shopWindow(px,pz,ex,top-base,'front'+display,merchandise(sign,id,seed,style),ez,base)
            if(i===Math.floor(n/2)||i===0&&n>4)strip(a-.1,e+.1,.076,top+.23,.41,'sign'+sign)
          }
          for(const t of [a-.132,e])frame(t,t+.132,base-.064,top-base+.064,.117,trim)
          frame(a-.21,e+.21,top,.17,.204,trim)
          if(!door)frame(a-.19,e+.19,base-.11,.11,.181,sandstone)
          if(!lod&&!door){
            if(!winery)frame((a+e)/2-.04,(a+e)/2+.04,base,top-base,.063,charcoal)
            if(market&&id%3!==1){
              const c=details[sign%4]
              const p=(u,y,v)=>{const [a,b]=point(u,v);return [a,y,b]}
              quad(p(a,top-.13,.48),p(e,top-.13,.48),p(e,top+.22,.13),p(a,top+.22,.13),c)
              strip(a,e,.48,top-.284,.161,c)
            }
          }
        }
        strip(0,length,.015,.02,.38,'stone',sandstone)
      }
    } else sides(-half,half,glazing,back,0,ground,1)
    // Extend the foundation below the sloped terrain to close the downhill side.
    box(-half,y0,back,w,-y0,d,'#b3a595','stone')
    if (shop||hotel||office||winery) {
      const bays=Math.max(3,Math.round(w/(arcade?4.1:3.15+sign%4*.28))), span=w/bays
      const entrance=hotel||office?Math.floor(bays/2):seed%bays
      const cap=office?'#4a5c64':signColors[sign]
      const wood=sign%2?'#66422d':'#3d3025'
      const frame=arcade?.48:office?.18:shop?.16+(sign%4)*.07:.32
      const shopColor=arcade?'#f7e9da':shop&&sign%3===0?cap:office?charcoal:tint
      const frontEdge=arcade?front:front-.02
      const archBase=winery?2.05:2.65
      for(let i=0;i<bays;i++) {
        const x=-half+span*i
        const door=i===entrance
        const lobby=hotel||office
        const cafe=hotel&&bays>=5&&(seed%2?i<entrance-1:i>entrance+1)
        const display=cafe?0:lobby?9:market?[10,0,1,3][i%4]:winery?i%2?1:9:
          displays[sign]===0 && (i+seed)%2===0?10:displays[sign]??0
        const deep=glazing-(door?.36:0)
        const goods=cafe?((i+seed)%2?6:5):lobby?(i===entrance-1?14:15+(i+seed)%2):
          merchandise(sign,i,seed,style)
        shopWindow(x,deep,x+span,ground,'front'+(door?(winery?7:hotel?5:4):display),
          door?0:goods)
        const px=x+(i===0?0:-frame/2)
        const py=arcade?archBase:ground
        box(px,0,glazing-.38,frame,py,frontEdge-glazing+.48,shopColor,arcade?'rubble':'white')
        if(arcade) {
          const a=px+frame-.1, b=x+span-(i===bays-1?frame:frame/2)+.1
          arch(a,b,front+.1,archBase,winery?.7:1.21,recess+.1)
          if(lod===0) box(px-.05,archBase-.18,glazing,frame+.1,.18,recess+.19,trim)
        }
        if (lod===0) {
          const metal=arcade||hotel?'#604c37':office?'#40545f':'#2e3433'
          const corn=arcade?archBase:ground-.86
          const mid=x+span*.5
          // Recesses, polished stops and separate door pulls at human height.
          for(const sx of [x+frame*.5,mid-.034,x+span-frame*.5-.064])
            box(sx,.02,deep-.02,.064,ground-.1,.098,metal)
          box(x+.05,corn-.38,deep,span-.10,.075,.083,metal,'white',true)
          if (!door) {
            box(x,.01,glazing-.05,span,shop?.41:.25,.22,shop?wood:charcoal)
            box(x,shop?.39:.24,glazing,span,.052,.21,'#b1a58c')
          }else if(!winery){
            for(const s of [-1,1]){
              const q=mid+s*.17
              box(q,1,deep+.13,.034,.62,.048,'#dfa75f')
              for(const py of [1.06,1.54])box(q,py,deep,.034,.033,.16,metal)
            }
          }
          box(px-.025,0,glazing,frame+.05,.48,recess+.18,arcade?'#b5a28b':shop&&sign%2?wood:sandstone)
          if(!arcade) {
            box(px-.012,2.96,glazing,frame+.03,.11,recess+.11,cornice)
            if(frame>.23)box(px+.07,.56,front+.08,frame-.14,2.35,.037,shopColor)
          }
          if (door) {
            box(x+.14,-.12,deep,span-.25,.24,front-deep+.32,'#ccbea5')
            box(x+.14,.10,deep,span-.25,.11,front-deep+.09,'#e8dacc')
          }else if(shop && (market||displays[sign]===3||i===0&&seed%2)) {
            box(x+.5,0,front-.31,span-.89,.54,.55,wood)
            box(x+.56,.54,front-.26,span-.98,.38,.47,ivory,'leaves')
          }
          if(shop && !door && (i+1)%bays===entrance && (market||displays[sign]===0)) {
            const l=x+span*.56
            box(l,.04,front-.12,.78,1.44,.23,wood)
            face(l,front+.13,l+.78,front+.13,.1,1.34,'board')
          }
        }
      }
      box(half-frame,0,glazing-.38,frame,arcade?archBase:ground,recess+.48,shopColor,arcade?'rubble':'white')
      if(!arcade) box(-half-.025,ground-.86,front-.03,w+.05,.86,.28,cap,'white',true)
      if(!office) {
        const sw=Math.min(w-.5,hotel?6.5:5.1), px=hotel?0:(seed%3-1)*(w-sw)*.35
        if(arcade) box(px-sw/2-.08,ground-.68,front+.06,sw+.16,.86,.2,wood,'white',true)
        if(!hotel)face(px-sw/2,front+.30,px+sw/2,front+.30,ground-(arcade?.61:.84),arcade?.73:.82,'sign'+sign)
        // Blade signs read along the street as well as across it.
        if(!lod && shop && seed%3!==0) {
          const x=px>0?-half+.5:half-.5
          box(x-.05,3.76,front-.22,.1,.08,1.8,charcoal)
          box(x-.04,3.29,front+.14,.08,.46,1.41,cap)
          face(x+.05,front+1.56,x+.05,front+.14,3.31,.42,'sign'+sign)
          face(x-.05,front+.14,x-.05,front+1.56,3.31,.42,'sign'+sign)
        }
      }
      if(shop && !arcade && sign%7!==2) {
        const cloth=details[sign%4]
        const solid=sign%3===1, canvas=solid?'render':cloth, shade=solid?cap:ivory
        for(let i=0;i<bays;i++) {
          const x=-half+i*span+.18, r=x+span-.2, lip=front+1.04+.25*(seed%3)
          if(i===entrance && seed%2) continue
          quad([x,2.71,lip],[r,2.71,lip],[r,3.13,front+.25],[x,3.13,front+.25],canvas,shade)
          face(x,lip,r,lip,2.48,.23,canvas,shade)
          if(lod===0) {
            quad([x,2.71,lip],[x,3.13,front+.25],[r,3.13,front+.25],[r,2.71,lip],canvas,shade)
            for(const bx of [x,r-.045]) box(bx,2.66,front,.045,.06,lip-front,charcoal)
          }
        }
      } else if (hotel||office) {
        const aw=Math.min(w-.23,3*span),x=-aw/2
        box(x,3.08,glazing,aw,.24,1.55+recess,hotel?sandstone:charcoal,'white',true)
        if(hotel){
          box(x-.08,3.13,front+1.51,aw+.16,.77,.18,cap,'white',true)
          const sw=Math.min(aw-.12,6.45)
          face(-sw/2,front+1.716,sw/2,front+1.716,3.15,.73,'sign'+sign)
          if(!lod)for(const y of [3.09,3.9])
            box(x-.11,y,front+1.46,aw+.22,.052,.26,'#d4ac6b','white',true)
        }
        if(!lod) for(const px of [x+.3,x+aw-.5]) box(px,0,front+.18,.2,3.08,.2,charcoal)
      }
    } else {
      const doorWidth=port?Math.min(6,w*.33):3.5
      const center=(seed%3-1)*w*.21
      const a=center-doorWidth/2,b=center+doorWidth/2
      windows(-half,front,a,front,0,ground,1)
      windows(b,front,half,front,0,ground,1)
      face(a,front,b,front,0,ground,'front'+(port?8:villa?6:7))
      if(lod===0) {
        for (const x of [a,b-.29]) box(x,0,front,.29,ground,.35,cornice)
        box(a,ground-.5,front,doorWidth,.2,port?.75:1.1,tint,'white',true)
        box(a,-.15,front,doorWidth,.27,.45,sandstone)
        if(port) {
          for(const px of [a-.7,b+.45]) box(px,0,front+.52,.2,1.1,.2,'#e7aa36')
        }
      }
    }
    box(-half-.13,ground,back-.12,w+.26,.21,d+.25,cornice,'white',true)
    if(lod===0) {
      if(old || shop || art) {
        for(let i=1;i<floors;i++) box(left-.09,ground+story*i-.04,back-.09,right-left+.18,.13,z-back+.18,cornice)
        for(const x of [left,right-.32]) box(x,ground,z,.32,h-ground,.16,cornice)
      }
      if (art) {
        const n=Math.round((right-left)/3.2)
        for(let i=1;i<n;i++) box(left+i*(right-left)/n-.2,ground,z,.4,h-ground+.65,.36,trim)
      }
      if (old||shop||villa) {
        const bays=Math.max(1,Math.round((right-left)/3.15)), span=(right-left)/bays
        const reach=.86
        for(let i=0;i<floors;i++) {
          const y=ground+i*story+.17
          for(let j=0;j<bays;j++) {
            if((j+seed+i)%3!==0) continue
            const x=left+span*j+.18, r=x+span-.36
            if(wing&&i<wingFloors&&(side===1?x<wingRight:r>wingLeft))continue
            box(x,y,z,r-x,.18,reach,trim,'white',true)
            face(x,z+reach,r,z+reach,y+.18,.94,'iron')
            face(r,z+reach,r,z,y+.18,.94,'iron')
            face(x,z,x,z+reach,y+.18,.94,'iron')
            if((i+j+seed)%2) {
              box(x+.11,y+.69,z+reach,.91,.26,.28,'#b25134')
              box(x+.08,y+.92,z+reach,.97,.23,.31,ivory,'leaves')
            }
          }
        }
      }
      // Downpipes draw a human-scale vertical edge and tie the cornice to the street.
      for (const x of [left+.1,right-.21]) box(x,0,back-.1,.11,h,.11,'#877b6f')
    }
  }
  const a=left, b=right, f=z
  if(pitched) {
    const peak=h+Math.min(3,(f-back)*.17), ridge=port?0:Math.min((b-a)*.32,(f-back)*.42)
    const center=(back+f)/2, l=a-.23, r=b+.23
    const p=[l+ridge,peak,center], q=[r-ridge,peak,center]
    const t=port?'blind':'tile'
    quad([l,h,f+.23],[r,h,f+.23],q,p,t)
    quad([r,h,back-.23],[l,h,back-.23],p,q,t)
    quad([r,h,f+.23],[r,h,back-.23],q,null,port?'render':t,tint)
    quad([l,h,back-.23],[l,h,f+.23],p,null,port?'render':t,tint)
    if(lod!==2) box(l,h-.23,back-.23,r-l,.23,f-back+.46,cornice,'white',true)
    if(!lod && !port) {
      box(l+.22*(r-l),h-.1,center-.5,.83,peak-h+.9,.89,trim)
      box(l+.22*(r-l)-.09,peak+.8,center-.6,1.01,.18,1.09,'#a45842')
    }
  } else {
    if(lod===2) roof(a,back,b-a,f-back,h,'white','#b5aa97')
    else {
      box(a-.15,h-.22,back-.15,b-a+.3,.22,f-back+.3,cornice,'white',true)
      box(a,h,f-.22,b-a,.54,.22,cornice)
      box(a,h,back,b-a,.54,.22,cornice)
      box(a,h,back,.22,.54,f-back,cornice)
      box(b-.22,h,back,.22,.54,f-back,cornice)
    }
    if(hotel){
      skyline(builder,{lod,design,sign,seed,left,right,back,z,h,ground,story,floors,wing,
        wingLeft,wingRight,wingFloors,side})
    }else if(office||seed%2) {
      const rw=(b-a)*.42, rh=art?4.2:office?2.9:1.9
      const rx=a+(b-a)*(.12+(seed%4)*.1)
      box(rx,h,back+2,rw,rh,Math.min(4.5,f-back-2.1),tint)
      if(!lod) {
        face(rx+.45,back+6.52,rx+rw-.45,back+6.52,h+.34,rh-.61,'vent')
        box(rx-.11,h+rh,back+1.89,rw+.22,.22,4.72,cornice)
        box(rx+rw*.6,h+rh,back+3,.085,3.15,.085,charcoal)
      }
    }
    if(!lod && !hotel && seed%4===2) {
      pergola(a+.6,h,f-3.4,(b-a)*.59,2.8)
      box(a+.55,h,f-.6,(b-a)*.6,.6,.38,'#b97b55')
      box(a+.55,h+.6,f-.6,(b-a)*.6,.38,.38,ivory,'leaves')
    } else if(!lod&&!hotel) for(let i=0;i<Math.min(4,(b-a)/3-1);i++) {
      box(a+1+i*2,h,f-3,1.6,.91,1.35,'#b6b1a5','vent')
    }
  }
  const group=new T.Group()
  group.add(mesh())
  return group
}
