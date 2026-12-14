import * as T from 'three'
import {images,texture} from './assets.js'
import {random} from './world.js'
import {trafficLighting} from './roadLight.js'

// Reuse the same material for the waterfront, plaza furniture and landmark
// buildings. Keep a white corner for unprinted painted metal and plaster.
export const swatches={
  planks:[0,0,512,256],shutter:[512,0,256,256],cloth:[768,0,256,256],
  stone:[1024,0,512,256],tiles:[1536,0,512,256],
  gelato:[0,256,768,128],baths:[0,384,768,128],
  produce:[768,256,512,128],bakery:[768,384,512,128],
  board:[1280,256,256,256],price:[1536,256,256,256],steps:[1792,256,256,256],
  bar:[0,512,640,384],fruit:[640,512,640,384],gear:[1280,512,512,384],
  lamp:[1792,512,256,128],open:[1792,640,256,128],deli:[1792,768,256,128],
  marina:[128,896,640,128],apartment:[768,896,512,128],ferry:[1280,896,768,128]
}

function print(){
  const c=document.createElement('canvas')
  c.width=2048;c.height=1024
  const g=c.getContext('2d'),rand=random(92452)
  const paper='#fff5cf',navy='#153840',rust='#aa4331',mint='#166e72',pine='#163530'
  const fill=(x,y,w,h,colour)=>{g.fillStyle=colour;g.fillRect(x,y,w,h)}
  function area(name,fn){
    const [x,y,w,h]=swatches[name]
    g.save();g.translate(x,y)
    g.beginPath();g.rect(0,0,w,h);g.clip()
    fn(w,h)
    g.restore()
  }
  const type=(label,x,y,font,ink=paper,limit=900)=>{
    g.textAlign='center';g.textBaseline='middle'
    g.font=font;g.fillStyle=ink;g.fillText(label,x,y,limit)
  }
  const ellipse=(x,y,rx,ry,color)=>{
    g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill()
  }
  fill(0,0,c.width,c.height,'white')
  area('planks',(w,h)=>{
    for(let x=0;x<w;x+=32){
      const k=211+34*rand()
      fill(x,0,32,h,`rgb(${k},${k*.99},${k*.96})`)
      for(let i=0;i<48;i++)fill(x+32*rand(),rand()*h,.37+rand(),rand()*88,'#72594314')
      fill(x,0,2,h,'#3d240eb5');fill(x+2,0,2,h,'#fffef8')
      for(const y of [12,h-12])ellipse(x+17,y,1.6,1.6,'#594e47')
    }
  })
  area('shutter',(w,h)=>{
    fill(0,0,w,h,'#ccccca')
    for(let y=0;y<h;y+=13){
      fill(11,y,w-22,13,'#585550')
      fill(11,y+3,w-22,8,'#c7c5be')
      fill(11,y+10,w-22,3,'#fafbf3')
    }
    for(const x of [0,118,236]){
      fill(x+2,0,22,h,'#37343155')
      fill(x,0,19,h,'#f6f3ee')
    }
  })
  area('cloth',(w,h)=>{
    for(let x=0;x<w;x+=3)fill(x,0,1,h,'#77736347')
    for(let y=0;y<h;y+=4)fill(0,y,w,1,'#77564b22')
    for(const y of [9,244])for(let x=0;x<w;x+=9)fill(x,y,6,2,'#8d8779')
  })
  area('stone',(w,h)=>g.drawImage(images.slabs,0,0,w,h))
  area('tiles',(w,h)=>g.drawImage(images.terracotta,0,0,w,h))
  area('steps',(w,h)=>{
    for(let y=0;y<h;y+=32){
      fill(0,y,w,32,y%64?'#ccb38f':'#d4b792')
      for(let i=0;i<145;i++)fill(w*rand(),y+32*rand(),rand()*99,1,'#66371713')
      fill(0,y,w,2,'#583e27')
      fill(0,y+2,w,1,'#fff5d5')
      for(const x of [17,239])ellipse(x,y+18,1.9,1.9,'#443832')
    }
  })
  for(const [key,label,bg,fg,font] of [
    ['gelato','Gelateria Sole',rust,paper,'italic bold 91px Georgia'],
    ['baths','B A G N I    A U R O R A',mint,paper,'bold 56px Georgia'],
    ['produce','FRUTTA  &  VERDURA',pine,paper,'bold 46px Georgia'],
    ['bakery','Il Fornaio',rust,paper,'italic bold 74px Georgia'],
    ['marina','P O N T I L E    •    L U C E N T E',navy,paper,'bold 38px Georgia'],
    ['apartment','CAMERE  •  MARE','#e0d3b4',navy,'bold 48px Georgia'],
    ['ferry','NOLEGGIO   •   BARCHE',navy,paper,'bold 54px Arial'],
    ['open','CAFFÈ',rust,paper,'bold 57px Georgia'],
    ['deli','VINI',pine,paper,'bold 67px Georgia']
  ])area(key,(w,h)=>{
    fill(0,0,w,h,bg)
    for(const y of [7,h-11])fill(5,y,w-10,3,fg)
    for(const x of [17,w-17])ellipse(x,h/2,4,4,fg)
    type(label,w/2,h*.52,font,fg,w-68)
  })
  for(const menu of [false,true])area(menu?'board':'price',(w,h)=>{
    fill(0,0,w,h,'#76512e');fill(7,8,w-14,h-16,'#222f2c')
    type(menu?'Gelati':'Oggi',w*.5,49,'italic bold 46px Georgia','#f7dfa0')
    fill(29,79,w-58,2,paper)
    const list=menu?['Limone      2,50','Nocciola    3,00','Pistacchio  3,50','Granita     3,00']:
      ['Limoni      2,50','Pesche      3,50','Pomodori  2,00','Melone      2,90']
    for(const [i,l] of list.entries())type(l,w*.5,104+35*i,'italic 25px Georgia','#e4e9db',198)
  })
  const produce=['#c93b23','#bddd60','#7d9930','#e17930','#f3d353','#a3403e','#bd7038']
  for(const key of ['bar','gear','fruit'])area(key,(w,h)=>{
    const back=g.createLinearGradient(0,0,0,h)
    back.addColorStop(0,'#0d181c');back.addColorStop(.45,'#61422c');back.addColorStop(1,'#1a211c')
    fill(0,0,w,h,back)
    for(let i=0;i<5;i++){
      const x=(i+.5)*w/5
      const wash=g.createRadialGradient(x,43,3,x,53,104)
      wash.addColorStop(0,'#ffdda6bb');wash.addColorStop(1,'#ffa83e00')
      fill(x-112,0,224,168,wash);fill(x-20,34,40,6,paper)
    }
    if(key==='bar'){
      for(let i=0;i<3;i++){
        const y=154+83*i
        fill(0,y,w,8,'#a67a48');fill(0,y+8,w,13,'#2d1e1c')
        for(let x=17;x<w;x+=23){
          if(rand()<.15)continue
          const top=y-31-rand()*29
          const colour=['#3d5431','#825235','#aa6128','#253b33','#983a23'][Math.floor(rand()*5)]
          fill(x-8,top,16,y-top,colour);fill(x-4,top-11,8,17,colour)
          fill(x-7,y-26,14,17,rand()<.51?'#d8bc79':'#d9d8c8')
          fill(x-5,top-4,2,y-top-5,'#fff6db65')
        }
      }
    }else if(key==='fruit'){
      for(let j=0;j<3;j++)for(let i=0;i<5;i++){
        const x=9+i*126,y=86+j*93
        fill(x,y,120,83,'#3c2b1a')
        for(let k=0;k<28;k++){
          const a=x+12+96*rand(),b=y+13+53*rand()
          ellipse(a,b+3,12,11,'#190c069b')
          ellipse(a,b,11,10,produce[(j*3+i)%7]);ellipse(a-3,b-4,4,2,'#ffffcf5e')
        }
        fill(x-1,y+60,122,21,'#b88751');fill(x+48,y+51,37,22,'#f6ead6')
        type('€ '+(i+2),x+66,y+62,'bold 14px Arial','#202222')
      }
    }else{
      for(let x=48;x<w;x+=106){
        fill(x-4,52,8,250,'#c89960')
        const tint=rand()<.45?mint:rust
        ellipse(x,283,30,64,tint);ellipse(x,279,3,63,paper)
      }
      for(let i=0;i<3;i++){
        const x=98+160*i
        ellipse(x,187,60,60,'#dd5d2a');fill(x-9,128,18,117,paper);fill(x-58,178,116,18,paper)
        ellipse(x,187,39,39,'#453228')
      }
    }
    const vignette=g.createLinearGradient(0,0,w,0)
    vignette.addColorStop(0,'#091321ae');vignette.addColorStop(.45,'#16090a12');vignette.addColorStop(1,'#120e19a6')
    fill(0,0,w,h,vignette)
  })
  area('lamp',(w,h)=>fill(0,0,w,h,'#ffe5ac'))
  const map=new T.CanvasTexture(c)
  map.flipY=false;map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
  return map
}

let shared
export function harbourMaterial(){
  if(shared)return shared
  const dusk={value:0}
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:print()})
  mat.userData.dusk=dusk
  mat.onBeforeCompile=shader=>{
    trafficLighting(shader)
    shader.uniforms.coastDusk=dusk
    shader.uniforms.wornPaint={value:texture('stucco')}
    shader.vertexShader='varying vec3 coastPos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 p=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        p=instanceMatrix*p;
      #endif
      coastPos=(modelMatrix*p).xyz;`)
    shader.fragmentShader='varying vec3 coastPos; uniform float coastDusk; uniform sampler2D wornPaint;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        vec3 wear=texture2D(wornPaint,(coastPos.xy+coastPos.z*vec2(-.61,.32))*.171).rgb;
        bool lit=vMapUv.y>.501&&vMapUv.y<.875;
        outgoingLight*=clamp(.69+.66*wear,.72,1.16);
        if(lit){
          float intensity=vMapUv.x>.875&&vMapUv.y<.625?1.91:.71;
          outgoingLight+=diffuseColor.rgb*vec3(1.,.86,.71)*(.12+intensity*coastDusk);
        }
        outgoingLight+=trafficAt(coastPos.xz)*diffuseColor.rgb*.27;
        #include <opaque_fragment>`)
  }
  shared=mat
  return mat
}
