import * as T from 'three'
import {random} from './world.js'

// Two rows of 256 by 512 pixels. The stem and complete branches are painted
// together so the same sprays can be used at both mesh detail levels.
export const tile={
  bark:0,palm:1,frond:2,fir:3,pine:4,cypress:5,leaf:6,flowers:7,
  grape:8,grass:9,scrub:10,bloom:11,wood:12,rock:13,clay:14,plain:15
}

export function plantAtlas(){
  const canvas=document.createElement('canvas')
  canvas.width=2048;canvas.height=1024
  const c=canvas.getContext('2d'),r=random(9531)
  const {sin,cos,PI}=Math
  const tint=n=>'rgb('+n+','+n+','+n+')'
  const grey=(a,b)=>tint(Math.floor(a+(b-a)*r()))
  function curve(x,y,a,b,u,v,w,color){
    c.strokeStyle=color;c.lineWidth=w
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(a,b,u,v);c.stroke()
  }
  function leaf(x,y,dx,dy,w,color){
    const m=w/(Math.hypot(dx,dy)||1),u=dy*m,v=-dx*m
    c.fillStyle=color;c.beginPath();c.moveTo(x,y)
    c.quadraticCurveTo(x+.67*dx+u,y+.67*dy+v,x+dx,y+dy)
    c.quadraticCurveTo(x+.46*dx-u,y+.46*dy-v,x,y)
    c.fill()
  }
  function bark(palm){
    c.fillStyle=palm?'#dbc2a4':'#ddc7af';c.fillRect(0,0,256,512)
    if(palm){
      for(let j=-1;j<16;j++){
        const y=j*34+3*sin(j*2)
        curve(0,y,132,y+3,256,y,6,'#48312791')
        for(let i=-1;i<=10;i++){
          const x=i*28+(j%2)*14,y0=y+3*r(),len=12+18*r()
          c.fillStyle=grey(132,241)
          c.beginPath();c.moveTo(x-16,y0);c.lineTo(x+15,y0-2)
          c.lineTo(x+11,y0+len*.55);c.lineTo(x,y0+len);c.lineTo(x-10,y0+len*.48);c.fill()
          curve(x-14,y0,x-7,y0+len,x+9,y0+len*.72,3,'#48322b8e')
          curve(x-12,y0,x-3,y0+7,x+12,y0-1,2,'#fffae9a5')
        }
      }
    }else{
      for(let i=0;i<560;i++){
        const x=r()*256,y=r()*550-39,d=12+r()*83,w=4+r()*21
        curve(x,y,x-12*r(),y+d*.65,x+3,y+d,w,grey(117,237))
        curve(x,y,x-10*r(),y+d*.64,x+3,y+d,1+r()*4,'#3a241f96')
        curve(x+3,y+9,x-5*r(),y+d*.67,x+6,y+d,1.3,'#fff1c6b1')
      }
    }
    for(let i=0;i<1500;i++){
      const x=r()*256,y=r()*512
      curve(x,y,x+.4,y+6,x+(r()-.5)*5,y+r()*20,.5+r()*1.5,i%3?'#331e1747':'#fffae74d')
    }
  }
  function palmLeaf(){
    const mid=y=>128+5*sin(y*.009)
    for(const sign of [-1,1])for(let i=0;i<72;i++){
      const t=(i+r()*.77)/73,y=484-446*t
      const spread=(.7+.29*r())*(19+96*sin(PI*(.1+.87*t))**.7)
      const x=mid(y),u=x+sign*spread,v=y-15-(.33+.29*r())*spread
      // Split ends and rippled leaflets, each with a contrasting midrib.
      if(r()<.05)continue
      const color=grey(135+32*t,218+36*t)
      c.fillStyle=color;c.beginPath();c.moveTo(x,y-6)
      c.quadraticCurveTo(x+(u-x)*.26,v+2,u,v+sin(i)*7)
      c.quadraticCurveTo(x+(u-x)*.26,v+16,x,y+6);c.fill()
      curve(x,y,x+(u-x)*.3,v+10,u,v+sin(i)*7,1.6,'#f5ffd872')
    }
    curve(128,510,143,269,126,14,7,'#aeb465')
    curve(128,510,142,269,126,14,2,'#fff2b8')
  }
  function conifer(upright){
    curve(127,505,137,312,123,30,7,'#8d744d')
    for(let j=0;j<24;j++)for(const s of [-1,1]){
      const t=(j+r()*.8)/24,y=495-t*432
      const w=(32+60*sin(PI*(.34+.63*t)))*(.75+r()*.25),dy=56+r()*26
      const tx=130+s*w,ty=Math.max(64+r()*12,y-dy*(upright?1.6:1))
      curve(129,y,130+s*25,y-15,tx,ty,3,grey(90,154))
      for(let i=0;i<44;i++){
        const k=(r()+i)/44,x=129+(tx-129)*k,z=y+(ty-y)*k
        const len=8+r()*29,dx=len*s*(r()-.24),dz=-len*(upright?1.35:.79)
        leaf(x,z,dx,dz,2+r()*5,grey(108,186+62*k))
      }
    }
  }
  function spray(mode){
    const flowers=mode===tile.flowers||mode===tile.bloom,broad=mode===tile.grape
    const pine=mode===tile.pine,shrub=mode===tile.scrub
    const count=flowers?9:pine?24:18
    for(let i=0;i<count;i++){
      const t=(r()+i)/count,y=435-t*314,s=i%2?1:-1
      const tx=128+s*(.48+.52*r())*72*sin(PI*(.17+.76*t)),ty=y-16-r()*37
      curve(127,505,124+(tx-128)*.3,y,tx,ty,2+r()*4,flowers?'#547729':shrub?'#a48e50':'#b3a470')
      const leaves=pine?56:broad?14:flowers?12:24
      for(let j=0;j<leaves;j++){
        const u=r()-.5,v=r()-.5
        const x=tx+u*57,z=ty+v*87
        const a=r()*PI*2,h=(pine?18:shrub?20:broad?28:22)*(.5+r())
        const color=flowers?['#536d2e','#89aa43','#336733','#5d8432'][j%4]:grey(127+35*t,220+35*t)
        const dx=h*cos(a),dy=h*sin(a)*1.48
        if(x+dx<10||x+dx>246||z+dy<14||z+dy>487)continue
        leaf(x,z,dx,dy,pine?4:broad?19:shrub?6:12,color)
      }
      if(flowers&&(t>.36||r()>.68)){
        const x=tx+r()*10,y=ty+r()*8
        for(let k=0;k<5;k++){
          const u=x+cos(k*2.4)*16,v=y+sin(k*2.4)*31
          for(let j=0;j<5;j++){
            const a=j*1.257
            leaf(u,v,cos(a)*15,sin(a)*25,12,mode===tile.flowers?
              ['#db2850','#f7587d','#ff896c'][j%3]:['#fff6ee','#eadcee','#fff1d0'][j%3])
          }
          c.fillStyle='#ffbc54';c.fillRect(u-2,v-4,4,8)
        }
      }
    }
  }
  function grass(){
    for(let i=0;i<270;i++){
      const x=40+r()*176,y=512-(72+r()*306)*sin(x/256*PI)**.52
      const tx=x+(r()-.5)*58,ty=y-r()*72,w=1.6+4*r()
      const tint=c.createLinearGradient(x,501,tx,y)
      tint.addColorStop(0,grey(70,134));tint.addColorStop(.67,grey(155,227))
      tint.addColorStop(1,grey(207,255))
      c.fillStyle=tint;c.beginPath();c.moveTo(x,507)
      c.quadraticCurveTo(x+sin(i)*11,y+47,tx,ty)
      c.quadraticCurveTo(x+sin(i)*11+w,y+47,x+w,507);c.fill()
      if(i%9===2)leaf(tx,ty,(r()-.5)*7,-38,5,'#ffe090')
    }
  }
  function timber(){
    c.fillStyle='#eacfb5';c.fillRect(0,0,256,512)
    for(let i=0;i<1150;i++){
      const x=r()*256,y=r()*790-350
      curve(x,y,x+r()*9-3,y+134,x+r()*6-3,y+150+r()*226,.6+r()*2.7,i%4?'#48261228':'#fff4ce66')
    }
    for(let j=0;j<7;j++){
      const x=r()*256,y=r()*512
      for(let i=1;i<7;i++){
        c.lineWidth=i===1?6:1;c.strokeStyle='#4c342667';c.beginPath()
        c.ellipse(x,y,2*i,4*i,.08,0,2*PI);c.stroke()
      }
    }
  }
  function surface(rock){
    c.fillStyle=rock?'#d6d4c8':'#ecd1bf';c.fillRect(0,0,256,512)
    for(let i=0;i<4500;i++){
      const x=r()*256,y=r()*512,d=1+Math.pow(r(),9)*(rock?35:10)
      c.fillStyle=i%2?'#3c30121a':'#fffdf238'
      c.beginPath();c.moveTo(x,y);c.lineTo(x+d,y+d*1.2);c.lineTo(x-d*r(),y+d*1.5);c.fill()
    }
    for(let i=0;i<44;i++){
      let x=r()*256,y=r()*512
      const slope=.4-r()*.75
      for(let j=0;j<12;j++){
        const u=x+r()*12,v=y+13*slope+(rock?r()*15-7:0)
        curve(x,y,x,y,u,v,rock?1.5:.7,'#44332336')
        x=u;y=v
      }
    }
  }
  for(const n of Object.values(tile)){
    c.save()
    c.translate(n%8*256,Math.floor(n/8)*512)
    c.beginPath();c.rect(0,0,256,512);c.clip()
    if(n===tile.bark||n===tile.palm)bark(n===tile.palm)
    else if(n===tile.frond)palmLeaf()
    else if(n===tile.fir||n===tile.cypress)conifer(n===tile.cypress)
    else if(n===tile.grass)grass()
    else if(n===tile.wood)timber()
    else if(n===tile.rock||n===tile.clay)surface(n===tile.rock)
    else if(n===tile.plain){c.fillStyle='#fff';c.fillRect(0,0,256,512)}
    else spray(n)
    c.restore()
  }
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=2
  return texture
}
