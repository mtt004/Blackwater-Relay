import {shipNames} from './shipping.js'
// Sustainable atlas layout. Six 512-pixel columns: upper-floor treatments,
// six recessed retail interiors, eleven rows of fascia lettering and roofs.
export const lettering=[
  'The Copper Finch','ALDER  &  CO.','HALYARD','Bread & Butter','DOCKSIDE   BOOKS','BOWERY',
  'LOW TIDE','KINGS   PRINT','Field & Fern','WEST   CENTRAL','GRANGE','Albion House',
  'MERIDIAN','DUMONT','Fleet Provisions','CIVIC  BANK','MILLHOUSE','Baker’s Corner',
  'LANGFORD','NEWS  &  PAPER','Crown Coffee','ASPECT','RIVER   RECORDS','CORNISH',
  'THE   LANTERN','PARLIAMENT   HALL','ROYAL   EXCHANGE','ATLAS   TOWER','MERIDIAN   PINNACLE','NORTHSTAR',
  'CROWN   PLAZA','THE   ROTUNDA','HARBOUR   EXCHANGE','PORT   STERLING','ALDER   MILL','VALE   GRANARY',
  'ALDER   DAIRY','BALTIC   SKY','CASPIAN','ORIOLE','ESTUARY','STERLING   CUSTOMS',
  'ALDER   FERRY','SOUTHWARK   STEPS','EXCHANGE   LANDING','UPPER   DECK','GANGWAY','BRIDGE   LIFT',
  ...shipNames.slice(4).map(n=>n.toUpperCase()),'COASTGUARD','RESCUE   SERVICE','ALDER   STATION','WHEELHOUSE','NORTH   WATCH','RIVER   PATROL'
]
export const signPaint=['#17443b','#282b31','#344f67','#861a26','#16455e','#212c36',
  '#0c5c5e','#431c22','#4c5e42','#242932','#76422f','#253047',
  '#193441','#181e25','#89492d','#202836','#583b28','#0d5345',
  '#222529','#7c2528','#285b46','#202432','#30516a','#a02a2d']

export function districtArt(){
  const canvas=document.createElement('canvas')
  canvas.width=3072;canvas.height=2048
  const g=canvas.getContext('2d',{willReadFrequently:true})
  let state=102
  const rng=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  function panel(n,paint){
    g.save()
    g.translate((n%6)*512,Math.floor(n/6)*512)
    g.beginPath();g.rect(0,0,512,512);g.clip()
    paint()
    g.restore()
  }
  function fill(c,x=0,y=0,w=512,h=512){g.fillStyle=c;g.fillRect(x,y,w,h)}
  function line(c,t,...points){
    g.beginPath();g.moveTo(...points[0])
    for(const p of points.slice(1))g.lineTo(...p)
    g.lineWidth=t;g.strokeStyle=c;g.stroke()
  }
  function disc(c,x,y,r){
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=c;g.fill()
  }
  function gradient(y,h,...colors){
    const f=g.createLinearGradient(0,y,0,y+h)
    colors.forEach((col,i)=>f.addColorStop(i/(colors.length-1),col))
    return f
  }
  function label(t,x,y,s,w,color,font='Georgia',weight=600){
    g.fillStyle=color;g.textAlign='center';g.textBaseline='middle'
    g.font=weight+' '+s+'px '+font
    g.fillText(t,x,y,w)
  }
  function bar(x,y,w,h,c){
    fill(c,x,y,w,h);fill('#ffffff44',x,y,w,1.66)
    fill('#ffffff1b',x,y,2,h);fill('#00000077',x+w-1,y,2,h)
    fill('#00000064',x,y+h,w,2)
  }
  function brick(red,unitW,rows){
    const h=512/rows
    fill(red?'#ad8262':'#958a79')
    for(let j=0;j<rows;j++){
      for(let i=-1;i<512/unitW+1;i++){
        const x=(i+(j%2)*.5)*unitW,y=j*h
        const q=rng()
        const col=red?'rgb('+(129+q*45)+','+(63+q*25)+','+(44+q*20)+')':
          'rgb('+(197+q*25)+','+(182+q*27)+','+(159+q*28)+')'
        fill(col,x+1,y+1,unitW-2,h-2)
        fill('#24150b34',x+1,y+1,unitW-2,1.43)
        fill('#ffead724',x+1,y+h-2,unitW-2,1.35)
      }
    }
  }
  for(let i=0;i<6;i++)panel(i,()=>{
    const glass=i===3||i===5
    if(i===0)brick(true,512/12,32)
    else if(i===1)brick(false,128,10)
    else if(i===2)brick(true,512/10,28)
    else if(i===4)brick(false,128,8)
    else fill('#263540')
    const sides=[91,110,41,8,89,9],tops=[69,69,44,11,25,28],feet=[82,83,77,96,41,88]
    const x=sides[i],y=tops[i],w=512-2*x,h=512-y-feet[i]
    if(i===1||i===0){
      const pale=i===1?'#efe0c7':'#b6a28b'
      bar(x-17,y-18,w+34,h+32,pale)
      bar(x-26,y-30,w+52,19,pale)
      fill(gradient(y-13,38,'#130b048c','#180f0544','#180c0000'),x-21,y-13,w+42,38)
      for(let n=-4;n<=4;n++)line('#55362478',1.4,[256+n*42,y-18],[256+n*48,y-28])
      bar(238,19,36,41,'#d6bea0')
      for(const u of [x-13,x+w+3])bar(u,y-6,10,h+9,pale)
    }
    const frame=['#354048','#e1ddd6','#242c2e','#303b42','#4c4940','#7a6348'][i]
    bar(x-3,y-4,w+6,h+9,frame)
    fill(gradient(y,h,'#151c26','#233849','#556678','#2e404e','#152631'),x+6,y+6,w-12,h-12)
    if(!glass&&i!==2){
      for(const t of [-1,1])for(let j=0;j<17;j++){
        fill(j%4===0?'#837b706b':'#b4b3a836',256+t*(w*.5-15-j*3),y+11,3,h-18)
      }
    }else{
      for(let l=0;l<9;l++){
        const u=x+15+rng()*(w-30)
        fill('#b5b19929',u,y+h*(.74+rng()*.1),rng()*56,h*.108)
      }
      fill('#d4eef52b',x+11,y+21,w*.43,5)
      for(let j=0;j<15;j++)fill('#0a192344',x+6,y+j*5+6,w*.42,3)
    }
    const cols=[2,2,5,3,2,3][i],rows=[3,2,4,1,2,1][i]
    for(let k=0;k<cols;k++)for(let j=0;j<rows;j++){
      const dx=w/cols,dy=h/rows,xx=x+dx*k,yy=y+dy*j
      fill('rgba(16,20,24,'+rng()*.21+')',xx+4,yy+4,dx-8,dy-8)
      fill('#00000065',xx+5,yy+3,dx-9,5)
      fill('#ecfbff66',xx+6,yy+8,1.4,dy-13)
    }
    for(let j=0;j<=rows;j++)bar(x,y+h*j/rows-3,w,j>0&&j<rows?7:11,frame)
    for(let k=0;k<=cols;k++)bar(x+k*w/cols-4,y,8,h,frame)
    if(glass){
      fill(gradient(y+h+10,feet[i],'#182733','#374452','#243540','#101c24'),0,y+h+10,512,feet[i])
      bar(1,y+h+11,510,7,frame)
      for(let k=0;k<3;k++)bar(k*512/3,0,7,512,frame)
    }else{
      fill(gradient(y+h+13,44,'#170e0c99','#23170d00'),x-23,y+h+14,w+47,44)
      bar(x-25,y+h+5,w+50,18,i===4?'#736148':'#baa991')
      if(i===4)for(const u of [8,443])for(let j=0;j<3;j++)bar(u+j*20,0,17,512,'#d5c3a1')
    }
  })

  // Individual shops are drawn from the inside out. A separate glass layer
  // in the shader keeps mullions still as the rear wall moves with the eye.
  const books=['#bc5d43','#838c74','#be8e57','#d6c8a2','#4b777e','#5d443c','#6d2721']
  for(let n=0;n<6;n++)panel(6+n,()=>{
    const oak=n===4||n===1?'#493427':'#71452b',home=n===4||n===5
    fill(gradient(0,512,'#322721','#69594e','#83674d','#3b2819','#896956'))
    fill(gradient(53,368,'#1c1511','#694e32','#c39668','#6f4d2f'),52,53,408,368)
    for(let j=0;j<13;j++){
      const x=52+j*32
      fill('#0000003b',x,54,2,368)
      line('#2319126b',1,[x,421],[x+(x-256)*.6,514])
    }
    if(n===0||n===3){
      for(let j=0;j<3;j++){
        const y=165+j*54
        bar(57,y,398,7,oak)
        fill('#ffe891',61,y+6,390,2)
        for(let k=0;k<21;k++){
          const x=65+k*18,h=17+rng()*20
          fill(['#402015','#354026','#242223','#755035'][Math.floor(rng()*4)],x,y-h,11,h)
          fill('#3a2416',x+3,y-h-9,5,9)
          fill(books[Math.floor(rng()*7)],x+1,y-h*.67,9,11)
        }
      }
      bar(19,304,457,79,'#75523a')
      for(let u=0;u<14;u++)bar(23+u*32,305,27,73,'#5e402e')
      bar(15,299,470,11,'#d2ae7a')
      bar(206,269,78,30,'#a6a39f')
      bar(369,271,56,28,'#35271f')
      for(let j=0;j<3;j++){
        const x=95+163*j
        bar(x-24,361,48,12,'#3e2b1d')
        for(const a of [-1,1])line('#211811',5,[x+a*10,373],[x+a*21,460])
      }
    }else if(n===2){
      for(let j=0;j<5;j++){
        const y=135+j*64
        for(let x=66;x<438;){
          const h=27+rng()*31,w=4+rng()*9
          bar(x,y-h,w,h,books[Math.floor(rng()*7)])
          fill('#efd9be99',x,y-10,w,2);x+=w+2
        }
        bar(53,y,406,6,oak)
      }
      bar(75,355,370,91,'#533d29')
      for(let j=0;j<7;j++)bar(103+j*45,313+rng()*5,35,45,books[j])
      bar(74,354,371,6,'#b39062')
    }else if(n===1){
      bar(53,142,402,6,'#dcc18c')
      for(let j=0;j<9;j++){
        const x=80+j*42
        line('#dbc7a4',2,[x,145],[x,161],[x-31,178],[x+31,178],[x,161])
        fill(books[j%7],x-26,175,52,112+40*rng())
        fill('#0c050527',x-15,177,5,102)
      }
      for(const x of [153,356]){
        bar(x-38,379,76,33,'#dbd4c8')
        for(const p of [-1,1])bar(x+p*12-6,276,14,103,'#c8bcae')
        bar(x-35,188,70,134,x<200?'#183946':'#d9af85')
        disc('#d6c5ac',x,161,24)
        fill('#b1a69a',x-11,174,22,17)
      }
    }else{
      fill(gradient(80,270,'#161d20','#53636c','#171e24'),153,80,206,289)
      bar(248,76,8,295,'#101110')
      if(n===4){
        bar(71,282,342,93,'#977153')
        bar(60,273,365,15,'#c6b9a4')
        bar(189,236,70,39,'#262324')
      }
      for(const x of [93,420]){
        bar(x-21,326,42,65,'#998577')
        for(let i=0;i<15;i++){
          line('#324727',7,[x,339],[x+88*rng()-44,197+rng()*106])
        }
      }
    }
    for(const x of [107,255,402]){
      const y=home?62:109
      line('#342820',3,[x,0],[x,y])
      const l=g.createRadialGradient(x,y,3,x,y,75)
      l.addColorStop(0,'#ffeac59c');l.addColorStop(1,'#ffba4200')
      fill(l,x-76,y-76,152,152);disc('#fff3bf',x,y,9)
      bar(x-19,y-8,38,7,'#281f1c')
    }
    fill(gradient(386,126,'#0e0d0600','#0e0d0694'),0,386,512,126)
    for(const x of n===5?[6,252,499]:[5,499])bar(x,0,10,512,'#191e21')
    if(n===5)for(const x of [229,278])bar(x,246,6,101,'#e6d3a2')
    bar(3,2,506,12,'#191e21')
    bar(3,480,506,29,'#191e21')
  })
  for(let i=0;i<6;i++)panel(12+i,()=>{
    g.scale(1,8/11)
    for(let j=0;j<11;j++){
      const id=i*11+j,y=j*64,col=id>=48?(id===61?'#a62d22':'#192d40'):id>=42?['#155269','#215260','#215260','#116453','#136053','#863127'][id-42]:id===36?'#2a5335':signPaint[id]||'#1d2b38'
      fill(col,0,y,512,65)
      fill(gradient(y,64,'#0804056a','#edd3c60e','#281f181d'),0,y,512,64)
      for(const z of [y+4,y+59])fill('#ffd9a572',9,z,494,1.7)
      const roman=[0,3,4,8,11,17,19,23,25,26,27,34].includes(id)
      label(lettering[id],256,y+33,id>=24?33:38,454,roman?'#ffe0aa':'#f9f3e9',roman?'Georgia':'Arial',roman?500:600)
    }
  })
  panel(18,()=>{
    fill('#353a40')
    for(let j=0;j<16;j++)for(let i=-1;i<11;i++){
      const x=(i+j%2*.5)*51.2,y=j*32
      bar(x,y,50,30,['#545c63','#475761','#414d59','#49535e'][Math.floor(rng()*4)])
    }
  })
  panel(19,()=>{
    fill('#616669')
    for(let j=0;j<36;j++)bar(0,j*14.22,512,12,'#a7afb2')
    for(const x of [2,493])bar(x,0,17,512,'#41484d')
    for(let j=0;j<5;j++)bar(24+j*95,162,80,39,'#26353c')
    bar(0,498,512,14,'#3d4143')
  })
  panel(20,()=>{
    fill('#4b3827')
    for(const [r,c] of [[252,'#ba8d53'],[245,'#221e19'],[227,'#efdfad'],[159,'#685333'],[153,'#e4d4a2']])disc(c,256,256,r)
    for(let i=0;i<60;i++){
      g.save();g.translate(256,256);g.rotate(i*Math.PI/30)
      fill('#2f2921',-1.8,-225,3.6,i%5?7:13)
      if(i%5===0){
        label(['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][i/5],0,-187,46,72,'#241f19')
        line('#8b7146',2,[0,-154],[0,0])
      }
      g.restore()
    }
    line('#211e1a',16,[255,256],[144,185])
    line('#211e1a',10,[223,274],[423,159]);disc('#2e2922',256,256,17)
  })
  panel(21,()=>brick(false,128,9))
  for(const i of [22,23])panel(i,()=>{
    fill('#c0bfbe')
    if(i===22){
      for(let x=0;x<504;x+=12)bar(x,7,9,497,'#c2c0b9')
      for(const z of [0,495])bar(0,z,512,15,'#aaa9a1')
      label('NAUTICA',184,189,63,263,'#ffffff','Arial',800)
      label('MARINE   LOGISTICS',184,243,19,205,'#eff0e9','Arial',600)
      for(let j=0;j<3;j++)label(['HLXU 86264','45G1','22 380 KG'][j],427,92+j*21,14,129,'#e7e8df','Arial')
    }else{
      for(const x of [0,256]){
        for(let i=0;i<6;i++)bar(x+9,i*77+18,235,66,'#a29f99')
        for(const v of [62,194]){
          bar(x+v-7,7,14,485,'#e1ddd3')
          for(let i=0;i<4;i++)bar(x+v-13,37+132*i,26,16,'#727578')
          bar(x+v-46,352,49,7,'#ededeb')
        }
        label('24 000 KG',x+132,151,19,102,'#ffffff','Arial')
      }
    }
  })
  // Fine surface grain, in texture space so it minifies with the cornices.
  const data=g.getImageData(0,0,canvas.width,canvas.height)
  for(let k=0;k<data.data.length;k+=4){
    const noise=(rng()-.5)*14
    for(let i=0;i<3;i++)data.data[k+i]+=noise
  }
  g.putImageData(data,0,0)
  return canvas
}
