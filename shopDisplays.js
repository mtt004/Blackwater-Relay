import * as T from 'three'

// Display indexes use a second, transparent layer nearer the glass.
// Two adjacent windows of the same shop get different arrangements.
const rack=[0,1,2],food=[4,5,6,7],florist=[8,9],retail=[10,11]
const cases=[
  [4,5,6],[5,4],rack,[6,4,5], [6,7],florist,[2,3,0],[5,4,7],
  rack,[6,4],retail,[10,11], florist,[7,5,6],[1,0,3],[4,5],
  [7,4],[3,2,0],[12,11],[12,2,1], [6,7],[9,8,7],rack,[7,4,6]
]
export function merchandise(sign,index,seed,category){
  const hold=category==='winery'?[5,14]:
    category==='market'?[6,7,5,9]:cases[sign]||food
  return hold[(seed+index)%hold.length]+1
}

export function displayAtlas(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1536
  const c=canvas.getContext('2d')
  let state=123
  const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
  const fill=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  const ellipse=(color,x,y,w,h,angle=0)=>{
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);c.fill()
  }
  function shade(x,y,w,h,...colors){
    const g=c.createLinearGradient(x,y,x+w,y+h)
    colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s))
    return g
  }
  function glow(x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,color);g.addColorStop(1,'#ffd48900')
    fill(g,x-r,y-r,2*r,2*r)
  }
  const path=(color,d)=>{c.fillStyle=color;c.fill(new Path2D(d))}
  const brass=(x,w)=>shade(x,0,w,0,'#4f3825','#d5a466','#fde7a7','#876242')
  const black='#231f20'
  function shelf(x,y,w,h=10){
    fill('#140c0999',x+3,y+3,w,h+5)
    fill(shade(x,y,0,h,'#e3b376','#896443','#4f3728'),x,y,w,h)
    fill('#fff4ce88',x+.5,y+1,w-1,1.4)
  }
  function dais(x,y,w,h){
    ellipse('#160d0a91',x+w*.5,y+h,w*.66,8)
    fill(shade(x,y,w,0,'#977157','#f4dfbd','#ead3ac','#9b765c'),x,y,w,h)
    fill('#fff1d3',x,y,w,2.5)
  }
  function mannequin(cx,y,k,i){
    c.save()
    c.translate(cx,y)
    c.scale(k,k)
    ellipse('#100b0bfd',0,0,42,5)
    fill(brass(-18,35),-18,-4,36,3)
    fill(brass(-2,4),-2,-160,4,158)
    const linen=shade(-13,0,26,0,'#774e30','#fee7c9','#f6e0c5','#916c4b')
    fill(linen,-8,-202,16,23)
    ellipse('#bca17e',0,-202,8.5,2)
    ellipse('#6d4832',0,-206,4,4)
    const colors=[
      ['#72331d','#e48364','#f4b097','#953426'],
      ['#152d3f','#386677','#487893','#13283a'],
      ['#86715e','#f1e3c5','#ffeed0','#9d8060'],
      ['#252124','#694a39','#9b6d47','#271912']
    ][i]
    const cloth=shade(-38,0,76,0,...colors)
    path(linen,'M-8 -190 Q-32 -181 -33 -177 L-21 -145 L-15 -114 L-26 -78 L26 -78 L15 -114 L21 -145 L33 -177 Q32 -181 8 -190Z')
    if(i===2||i===0){
      path(cloth,'M-27 -181 L-15 -187 Q0 -156 15 -187 L27 -181 Q19 -165 27 -150 L17 -123 C24 -110 30 -77 44 -42 Q2 -32 -44 -42 C-30 -77 -24 -110 -17 -123 L-27 -150 Q-19 -165 -27 -181 Z')
      for(let d=-3;d<=3;d++){
        path('#210f142a','M'+d*5+' -120 L'+(d*11-4)+' -41 L'+(d*11+4)+' -41Z')
      }
      fill(brass(-18,36),-18,-126,36,5)
      fill('#fff1c9',-3,-126,6,4)
    }else{
      path('#242124','M-20 -115 L20 -115 L27 -15 L7 -15 L0 -87 L-7 -15 L-27 -15Z')
      path(cloth,'M-11 -190 L-34 -179 L-51 -101 L-38 -98 L-25 -149 L-32 -89 L32 -89 L25 -149 L38 -98 L51 -101 L34 -179 L11 -190 L0 -162Z')
      path('#1417186e','M-10 -189 L-17 -178 L0 -157 L17 -178 L10 -189 L0 -167Z')
      fill('#edd5b0aa',9,-158,13,2)
      for(let j=-151;j<-100;j+=12)ellipse('#e7c283',0,j,1.6,1.6)
    }
    c.restore()
  }
  function bottle(x,y,k,i){
    c.save();c.translate(x,y);c.scale(k,k)
    const col=['#354729','#712922','#9e5524','#3a2e28'][i%4]
    const glass=shade(-9,0,18,0,'#100c09',col,'#160f0e')
    path(glass,'M-4 -61 H4 V-44 Q10 -41 10 -32 L10 -3 Q10 0 8 0 H-8 Q-10 0 -10 -3 V-32 Q-10 -41 -4 -44Z')
    fill(brass(-4,8),-4,-65,8,12)
    fill(i%2?'#e8d4b2':'#a88f59',-9,-28,18,18)
    fill('#715535',-8,-14,16,1)
    ellipse('#7d3523',0,-22,3,3)
    fill('#ffffff55',-7,-36,1.3,31)
    c.restore()
  }
  function plant(cx,y,k,flowers=false){
    c.save();c.translate(cx,y);c.scale(k,k)
    ellipse('#110804bb',0,0,44,6.5)
    for(let i=0;i<38;i++){
      const x=rand()*95-47,h=55+rand()*(90-Math.abs(x))
      c.beginPath();c.moveTo(0,-36);c.quadraticCurveTo(x*.51,-h,x,-h);c.strokeStyle='#3a5031';c.lineWidth=1.5;c.stroke()
      ellipse(['#264325','#51612b','#647b31','#8c9d49'][i%4],x,-h+2,5,17,x*.044)
      if(flowers&&i%3===0)for(let j=0;j<7;j++)ellipse(['#f2b5aa','#b22f49','#f3d09e'][i%5%3],x+rand()*16-7,-h+rand()*12-5,5,4,rand())
    }
    path(shade(-25,0,50,0,'#69392a','#e4975f','#833e2a'),'M-16 0 L-24 -46 H24 L16 0Z')
    fill(shade(-26,0,52,0,'#884d2c','#ebb478','#ac5e3a'),-26,-48,52,8)
    c.restore()
  }
  function serving(x,y,w,bread){
    fill('#261308',x,y-4,w,6)
    for(let i=0;i<w-8;i+=20){
      const u=x+i+7,v=y-6-rand()*5
      if(bread){
        ellipse(shade(u,v-8,0,16,'#fbd884','#d57629','#653416'),u,v,14,9,-.22)
        for(let j=0;j<3;j++)ellipse('#ffe2a2',u-6+j*5,v-3,1.3,3,.4)
      }else{
        const col=['#b53c24','#7f9c50','#e48c2f','#deb546'][Math.floor(rand()*4)]
        for(let j=0;j<4;j++){
          const a=u+rand()*14-7,b=v+rand()*8-4
          ellipse(col,a,b,8,7);ellipse('#fff4b8ba',a-2,b-3,2,1.4)
        }
      }
    }
    shelf(x,y,w,6)
  }

  for(let i=0;i<16;i++){
    c.save()
    c.translate(i%4*384,Math.floor(i/4)*384)
    c.beginPath();c.rect(4,4,376,376);c.clip()
    const x=48+rand()*36
    glow(x+38,170,126,'#ffe49038')
    if(i<4){
      dais(29,307,326,35)
      mannequin(110,i===2?282:305,.94,(i+1)%4)
      if(i===2)dais(35,282,135,26)
      mannequin(255,305,1.04,i)
      const a=i%2?125:260
      dais(a-19,267,41,45)
      fill('#372a24',a-15,249,30,18)
      c.strokeStyle='#654833';c.lineWidth=4;c.beginPath();c.arc(a,249,9,Math.PI,Math.PI*2);c.stroke()
      fill('#be8e56',a-3,251,6,5)
    }else if(i===4){
      shelf(7,241,373,18)
      for(const cx of [87,273]){
        ellipse('#190e0c',cx,326,32,7)
        fill(brass(cx-6,12),cx-6,263,12,63)
        ellipse('#9e4a2a',cx,262,39,12)
        ellipse('#ca7548',cx,257,39,9)
        ellipse('#ffedcf',cx,238,21,3)
        fill('#ead1ad',cx-11,223,22,15)
        ellipse('#693f2a',cx,223,10,2)
      }
      plant(180,239,.47)
    }else if(i===5){
      dais(24,302,336,30)
      for(let row=0;row<2;row++){
        const y=289-row*95
        for(let j=0;j<9;j++)bottle(57+j*34,y,.83+rand()*.51,j+row)
        shelf(33,y,318,10)
      }
    }else if(i<8){
      dais(26,310,332,38)
      for(let j=0;j<3;j++) {
        serving(36,289-j*48,142,i===6)
        serving(193,289-j*48,145,i===6)
      }
      for(const x of [30,178,339])fill(brass(x,6),x,149,6,165)
      shelf(26,151,324,6)
      fill('#fcdaad29',34,159,304,149)
    }else if(i<10){
      for(let j=0;j<4;j++){
        const x=45+j*80,y=236+rand()*49
        dais(x-35,y,69,338-y)
        plant(x,y,1.16+rand()*.28,i===8)
      }
    }else if(i<12){
      shelf(23,208,338,8)
      shelf(23,285,338,8)
      for(let j=0;j<3;j++){
        for(let k=0;k<2;k++){
          const x=55+j*105,y=208+k*77
          const bg=['#24414a','#753822','#b98448','#2f6659','#d6ba94'][(i+j+k)%5]
          fill('#1b130e',x,y-61,49,61)
          fill(bg,x+3,y-62,45,59)
          for(let l=0;l<3;l++)fill('#fff1c6',x+10,y-51+l*4,32-rand()*20,1.6)
          ellipse('#efd9a2',x+26,y-24,6,7)
          fill('#ffffdc',x+9,y-11,20,1.5)
        }
      }
      plant(181,339,.76)
    }else if(i===12){
      for(let k=0;k<3;k++){
        const x=42+104*k,y=227+k*19
        dais(x,y,94,335-y)
        for(const l of [0,1])ellipse('#302927',x+34+l*27,y-12,12,10)
        fill('#e3b667',x+16,y-19,67,2)
        fill('#c3995d',x+31,y+14,32,4)
      }
    }else if(i===13){
      fill('#392318',40,222,310,105)
      for(let x=42;x<350;x+=7)fill('#af7744',x,222,5,105)
      shelf(36,213,318,11)
      fill('#1d2021',114,170,68,39);fill('#151813',143,205,5,9)
      plant(300,214,.6)
    }else{
      // Club chairs on turned feet, with a floor lamp or a big leafy plant.
      if(i===15){
        ellipse('#241817',294,328,39,6)
        fill(brass(291,6),291,147,6,181)
        glow(294,179,121,'#ffe197bb')
        path(shade(253,0,84,0,'#975831','#fff0a8','#da9351'),'M266 139 H322 L338 188 H250 Z')
        ellipse('#fff5b5',294,188,43,4)
      }else plant(77,322,1.38)
      const seat=(x,y)=>{
        c.save()
        c.translate(x,y)
        ellipse('#130c0b98',0,0,65,7)
        for(const s of [-1,1])fill('#402a22',s*43-3,-23,6,25)
        path(shade(-50,0,100,0,'#402217','#a56448','#965538','#66362a'),
          'M-49 -33 L-57 -76 Q-57 -93 -37 -94 L37 -94 Q57 -93 57 -76 L49 -33 Z')
        for(const y of [-76,-59])for(const x of [-24,0,24])ellipse('#4e291e',x,y,2,2)
        fill(shade(0,-38,0,26,'#e49d63','#91472c','#64321b'),-49,-38,98,26)
        for(const x of [-58,42])fill(shade(x,0,16,0,'#663025','#b3683d','#57291c'),x,-57,16,42)
        c.restore()
      }
      seat(i===14?243:129,324)
      if(i===15)dais(178,292,66,42)
    }
    c.restore()
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=2
  return tex
}
