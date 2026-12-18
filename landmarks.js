import {carve} from './openings.js'
import {reflectable} from './reflection.js'
import {Part} from './scenicPart.js'
import {harbourMaterial} from './harbourAtlas.js'
import * as T from 'three'

const { PI, sin, cos, hypot } = Math
const TAU = PI * 2
const chalk=0xfff1d6, limestone=0xd0b497, stone=0xac9483, coal=0x273b48, glass=0x345564
const rust=0xb64a2a, copper=0x4a877f, timber=0x79442a, teal=0x046c75, gold=0xffbe4a
const terracotta=0xaf553b
const sides=[-1,1]
const circle=angle=>[sin(angle),cos(angle)]

// The platform skirt extends into the downhill side. A single flat deck
// supports the animated pieces and keeps stairs aligned on steep terrain.
function plaza(base,w,d,y,depth,round=false){
  if(round){
    base.tube(stone,0,y-depth/2,0,w/2,w/2,depth,36)
    base.tube(limestone,0,y-.14,0,w/2+.11,w/2+.11,.27,36)
  }else{
    base.box(stone,0,y-depth/2,0,w,depth,d)
    base.box(limestone,0,y-.15,0,w+.08,.3,d+.08)
    base.box(chalk,0,y-.26,0,w+.12,.055,d+.12)
  }
}

function arch(b,x,y,z,w,h,trim=chalk,pane=glass){
  const r=w*.5,top=y+h-r
  b.box(pane,x,(y+top)/2,z,w,top-y,.14)
  b.shape(new T.CircleGeometry(r,12,0,PI),pane,x,top,z+.07)
  b.ring(trim,x,top,z+.11,r,.105,PI,14)
  for(const s of sides)b.box(trim,x+r*s,(y+top)/2,z+.1,.2,top-y,.19)
  b.box(trim,x,y,z+.12,w+.35,.12,.27)
  b.box(trim,x,top,z+.12,w+.22,.11,.14)
}

function stairs(b,x,y,z,w,count,step=.32){
  for(let i=0;i<count;i++)b.box(i%2?limestone:chalk,x,y-(i+1)*.17,z+step*i,w,.33,step+.03)
}

function wheel({base,glow,mesh,glowing,add,material,deck:y}){
  const axis=26.5+y
  for(const side of sides){
    for(const x of [-10,10]){
      base.box(chalk,x,y+.65,side*4.8,2.4,1.3,2.1)
      base.bar(teal,[x,y+.8,side*4.8],[0,axis,side*3],1.03)
      base.bar(chalk,[x,y+1.15,side*5.27],[0,axis,side*3.48],.21)
    }
    base.bar(teal,[-6.3,y+10,4.16*side],[6.3,y+10,4.16*side],.35)
    base.tube(gold,0,axis,3.43*side,1.83,1.83,.53,32,PI/2)
    glow.ring(0xffee94,0,axis,3.74*side,1.52,.078)
    for(let i=0;i<9;i++){
      const a=i*TAU/9
      base.bar(rust,[0,axis,3.74*side],[1.32*sin(a),axis+1.32*cos(a),3.74*side],.18)
    }
  }
  base.tube(coal,0,axis,0,.65,.65,8,16,PI/2)
  for(const s of sides){
    base.box(teal,14*s,y+1.6,1,6,3.2,6)
    base.box(glass,14*s,y+1.95,1,6.1,1.2,6.1)
    base.box(chalk,14*s,y+3.28,1,6.6,.27,6.6)
    glow.box(gold,14*s,y+3,4.12,6,.09,.08)
    for(let i=0;i<12;i++)base.box(i%2?chalk:rust,14*s-2.75+i*.5,y+2.6,4.69,.5,.18,1.62,.27)
  }
  // The lowest cabin clears the loading platform by 17 cm.
  base.box(teal,0,y+1.27,1.31,8.3,2.54,7.66)
  base.box(chalk,0,y+2.54,1.31,8.44,.12,7.78)
  for(let i=0;i<=10;i++)base.box(coal,(i-5)*.8,y+3.16,5.12,.053,1.12,.06)
  base.box(coal,0,y+3.7,5.12,8.11,.07,.07)
  for(const s of sides){
    for(let i=0;i<15;i++){
      const h=2.6-(i+1)*.17
      base.box(i%2?limestone:chalk,s*(4.28+i*.29),y+h/2,3.93,.3,h,2.19)
    }
    base.bar(coal,[4*s,y+3.7,5.12],[8.46*s,y+1.15,5.12],.078)
    base.box(coal,8.46*s,y+.61,5.12,.064,1.22,.064)
    base.box(coal,14+s*2,y+3.64,4.18,.08,.66,.08)
  }
  const circleFrame=new Part(),bulbs=new Part(),cab=new Part(),n=20,r=18.9
  for(const s of sides){
    const z=s*1.94
    circleFrame.ring(rust,0,0,z,r,.21,TAU,80)
    circleFrame.ring(chalk,0,0,z,r-1.5,.19,TAU,80)
    circleFrame.ring(teal,0,0,z,5,.15,TAU,40)
    bulbs.ring(gold,0,0,z+s*.19,r,.065,TAU,80)
    for(let i=0;i<n;i++){
      const a=i*TAU/n,b=a+PI/n
      const inner=[(r-1.5)*cos(b),(r-1.5)*sin(b),z]
      for(const t of [a,a+TAU/n]){
        circleFrame.bar(chalk,[cos(t)*r,sin(t)*r,z],inner,.097)
        circleFrame.bar(teal,[cos(t)*.65,sin(t)*.65,z],inner,.09)
      }
      bulbs.box(i%2?0xff755c:0xffefb1,inner[0],inner[1],z+s*.21,.33,.33,.16)
      if(s===1)circleFrame.bar(coal,[cos(a)*r,sin(a)*r,-z],[cos(a)*r,sin(a)*r,z],.16)
    }
  }
  const rotor=mesh(circleFrame),rim=glowing(bulbs)
  rotor.position.y=rim.position.y=axis
  cab.box(chalk,0,-1.9,0,2.18,.86,2.75)
  cab.box(glass,0,-1.06,0,2.09,.94,2.6)
  cab.box(chalk,0,-.54,0,2.4,.21,2.96)
  for(const s of sides){
    cab.bar(coal,[0,0,s*1.41],[0,-.55,s*1.41],.14)
    for(const t of sides)cab.box(chalk,t,-1.1,s*1.32,.09,.99,.09)
  }
  const pods=new T.InstancedMesh(cab.surface(),material,n)
  pods.frustumCulled=false
  pods.castShadow=pods.receiveShadow=true
  add(pods)
  const tint=[0xff6754,0xffc443,0x79e3d8,0xfff7da]
  for(let i=0;i<n;i++)pods.setColorAt(i,new T.Color(tint[i%4]))
  const matrix=new T.Matrix4()
  return (t,ride)=>{
    // Each cabin pivots about the moving axle and hangs under gravity.
    const spin=t*.106
    rotor.rotation.z=rim.rotation.z=spin
    for(let i=0;i<n;i++){
      const a=spin+i*TAU/n
      matrix.makeRotationZ(.025*sin(t*1.67+i)+.018*cos(a))
      matrix.setPosition(r*cos(a),axis+r*sin(a),0)
      if(ride&&((ride.pod%n)+n)%n===i)matrix.makeScale(0,0,0)
      pods.setMatrixAt(i,matrix)
    }
    pods.instanceMatrix.needsUpdate=true
  }
}

function mill({base,glow,deck:y,mesh}){
  base.tube(chalk,0,y+6.85,0,3.74,2.33,13.7,24)
  for(const [h,r] of [[.5,3.79],[1.01,3.73],[9.22,2.89],[13.65,2.48]])
    base.tube(terracotta,0,y+h,0,r,r-.02,.28,24)
  base.tube(terracotta,0,y+15.3,0,3.12,.13,3.46,24)
  base.tube(coal,0,y+17.3,0,.14,.1,1)
  arch(base,0,y+.1,3.67,1.42,2.5,rust,timber)
  for(let i=0;i<6;i++){
    const a=i*PI/3
    base.box(glass,3.06*sin(a),y+6.6,3.06*cos(a),.8,1.25,.2,0,a)
    base.box(chalk,3.19*sin(a),y+6,3.19*cos(a),1.07,.11,.3,0,a)
    glow.box(gold,3.17*sin(a),y+6.74,3.17*cos(a),.25,.68,.1,0,a)
  }
  const sails=new Part()
  for(let i=0;i<4;i++){
    const a=i*PI/2
    const pt=(u,v,z)=>[u*cos(a)-v*sin(a),v*cos(a)+u*sin(a),z]
    sails.bar(timber,pt(0,.1,0),pt(0,8.73,0),.27)
    sails.bar(timber,pt(1.77,2,.28),pt(1.77,8.65,.28),.117)
    for(let j=0;j<12;j++){
      const h=2+j*.59
      sails.bar(timber,pt(-.12,h,0),pt(1.93,h,.28),.104)
    }
    sails.tri(chalk,pt(0,2.1,-.02),pt(1.75,2.1,.22),pt(1.75,8.56,.22))
    sails.tri(chalk,pt(0,2.1,-.02),pt(1.75,8.56,.22),pt(0,8.56,-.02))
  }
  base.tube(coal,0,y+12.4,2.95,.5,.5,2.1,12,PI/2)
  const rotor=mesh(sails)
  rotor.scale.set(.89,.89,1)
  rotor.position.set(0,y+12.4,3.67)
  return t=>{rotor.rotation.z=t*.57+.17*sin(.28*t)}
}

function dome({base,glow,deck:y,mesh}){
  base.tube(limestone,0,y+4,0,10,9,8,40)
  for(let i=0;i<24;i++){
    const a=i*PI/12,[x,z]=circle(a)
    base.box(chalk,x*9.47,y+4.5,z*9.47,.45,7,1.21,0,a)
    const b=a+PI/24
    base.box(glass,sin(b)*9.38,y+5.67,cos(b)*9.38,1.8,2.08,.33,0,b)
    if(i%3===1)glow.box(gold,sin(b)*9.57,y+5.67,cos(b)*9.57,1.65,1.56,.04,0,b)
  }
  for(const [h,r,c] of [[.3,10.52,coal],[4.33,10.04,stone],[7.38,10.12,coal],[7.75,10.43,chalk],[8.23,9.38,copper]])
    base.tube(c,0,y+h,0,r,r,.39,40)
  base.box(coal,0,y+2.08,9.75,5.65,4.1,1.23)
  base.box(copper,0,y+4,10.09,6.45,.26,1.8)
  base.box(glass,0,y+1.97,10.39,3.6,3.38,.11)
  glow.box(gold,0,y+3.73,10.4,4.56,.097,.17)
  const shell=new Part(),r=8.95
  // Two shutter rails follow the arc beside the open observing slit.
  shell.shape(new T.SphereGeometry(r,40,14,0,TAU,0,PI/2),0xd8e4df,0,0,0)
  for(let i=0;i<24;i++){
    const a=i*PI/24,b=a+PI/24
    for(const x of [-1.4,1.4]){
      shell.bar(copper,[x,r*sin(a),r*cos(a)],[x,r*sin(b),r*cos(b)],.26)
    }
    const c=(b+a)/2
    shell.box(i<15?coal:0x93b3b6,0,r*sin(c),r*cos(c),2.67,1.25,.22,-c)
  }
  shell.tube(coal,0,6.66,6.66,1.03,.89,4,24,PI/4)
  shell.tube(copper,0,7.87,7.87,.994,.994,.57,24,PI/4)
  shell.tube(0x13232e,0,8.08,8.08,.75,.75,.12,24,PI/4)
  const upper=mesh(shell)
  upper.position.y=y+8.37
  return t=>{upper.rotation.y=.85*sin(t*.046)}
}

function fort({base,glow,deck:y}){
  const wall=0xc2aa8c
  base.box(wall,0,y+5,0,24,10,20)
  base.box(stone,0,y+1.5,0,25,3,21)
  for(const h of [3.02,9.4])base.box(limestone,0,y+h,0,25.28,.42,21.25)
  for(const s of sides){
    for(let i=-5;i<=5;i++){
      base.box(wall,i*2,y+10.65,s*9.66,1.08,1.5,.86)
      if(Math.abs(i)>1)base.box(coal,i*2,y+6.61,s*10,.19,1.65,.16)
    }
    for(let i=-4;i<=4;i++){
      base.box(wall,s*11.76,y+10.65,i*2,.87,1.5,1.09)
      base.box(coal,s*12,y+6.61,i*2,.16,1.65,.19)
    }
    for(const t of sides){
      const x=s*11.37,z=t*9.37,h=t===1?15:17
      base.tube(wall,x,y+h/2,z,4.32,3.62,h,16)
      for(const v of [2.3,7.95,h-1,h-.48])base.tube(stone,x,y+v,z,4.26,4.21,.33)
      for(let i=0;i<12;i++){
        const a=i*PI/6,[u,v]=circle(a)
        base.box(limestone,x+3.35*u,y+h+.68,z+3.35*v,1.1,1.58,.91,0,a)
        if(i%2===0)base.box(coal,x+3.73*u,y+h-3.71,z+3.73*v,.24,1.95,.2,0,a)
      }
      if(t===-1)base.tube(0x657679,x,y+h+2.3,z,3.29,.13,5.96)
    }
  }
  base.box(stone,0,y+3.65,10.68,8,7.3,1.7)
  arch(base,0,y+.22,11.61,5.39,6.49,limestone,timber)
  for(const s of sides){
    base.box(coal,s*3.31,y+3.6,11.95,.21,1.14,.22)
    glow.box(gold,s*3.31,y+4.24,11.96,.36,.57,.39)
  }
  for(let i=0;i<4;i++)base.box(coal,0,y+1.19+i*1.06,11.74,5.17,.127,.085)
  stairs(base,0,y,11.82,6.22,7)
  // The taller keep rises above the curtain wall.
  base.box(wall,0,y+15,-2,11,11,10)
  base.box(limestone,0,y+20,-2,11.4,.6,10.38)
  for(let i=-2;i<=2;i++){
    arch(base,i*2,y+15,3.06,1.09,2.54,stone)
    for(const s of sides)base.box(wall,i*2,y+21,-2+s*4.65,1.12,1.27,.83)
  }
  base.tube(coal,0,y+24,-2,.1,.07,8,6)
  base.box(rust,1.82,y+26.63,-2,3.64,1.94,.1)
  base.box(gold,1.82,y+26.63,-2,3.65,.27,.15)
}

function gable(base,x,y,z,w,h,d,c){
  const angle=Math.atan2(h,w/2)
  const slant=hypot(h,w/2)
  for(const s of sides){
    base.box(c===terracotta?0xebcfac:c,x+s*w*.25,y+h/2,z,slant+.18,.27,d,0,0,-s*angle,c===terracotta?'tiles':'planks')
    base.tri(limestone,[x-w*.5,y,z+s*d*.5],[x+w*.5,y,z+s*d*.5],[x,y+h,z+s*d*.5])
  }
  base.box(terracotta,x,y+h,z,.3,.25,d+.09)
}

function abbey({base,glow,deck:y}){
  base.box(limestone,0,y+5.4,-.59,16.86,10.8,21)
  base.box(chalk,0,y+12,-.6,9.04,6.8,21)
  gable(base,0,y+10.74,-.58,17.29,3.41,21.38,terracotta)
  gable(base,0,y+15.37,-.58,9.71,3.18,21.53,terracotta)
  for(const s of sides){
    for(let i=0;i<6;i++){
      base.box(stone,s*8.48,y+5.37,-10.37+i*3.86,.64,10.74,.73)
      if(i<5){
        base.box(glass,s*8.42,y+5.48,-8.43+i*3.86,.12,5.4,1.58)
        glow.box(0xffbe6c,s*8.51,y+5.47,-8.43+i*3.86,.07,5,.87)
      }
    }
    for(let i=0;i<2;i++){
      const x=s*(3.38+4.44*i)
      base.box(chalk,x,y+5.42,10.06,.74,10.84,.61)
      for(let j=0;j<4;j++)base.box(limestone,x,y+1.1+j*2.92,10.14,.89,.3,.93)
    }
    arch(base,s*5.45,y+1.43,10.1,2.09,5.42,stone)
    base.box(terracotta,s*2.36,y+13,10.13,.35,4.83,.46)
  }
  arch(base,0,y+.23,10.09,4.3,7.56,terracotta,timber)
  base.ring(chalk,0,y+5.64,10.23,2.53,.32,PI)
  base.box(stone,0,y+9.14,10.15,17.2,.51,.49)
  base.box(chalk,0,y+9.53,10.15,17.4,.29,.63)
  base.tube(glass,0,y+12.92,10.1,1.94,1.94,.32,28,PI/2)
  base.ring(limestone,0,y+12.92,10.32,2.02,.24)
  base.ring(gold,0,y+12.92,10.37,1.53,.1)
  for(let i=0;i<12;i++){
    const a=i*PI/6
    base.bar(chalk,[0,y+12.92,10.34],[1.92*sin(a),y+12.92+1.92*cos(a),10.34],.088)
    glow.ring(i%2?0xff8845:0x8acad9,1.1*sin(a),y+12.92+1.1*cos(a),10.35,.25,.078,TAU,9)
  }
  stairs(base,0,y,10.33,6.5,6)
  const x=-5.75,z=-5.85
  base.box(0xe0b282,x,y+16,z,5.18,16,5.18)
  for(let i=0;i<4;i++)base.box(chalk,x,y+13+i*3.59,z,5.57,.33,5.57)
  for(const s of sides){
    for(const t of sides)base.box(chalk,x+s*2.25,y+19,z+t*2.25,.71,13,.71)
    arch(base,x+s*.94,y+20.55,z+2.66,1.38,2.67,chalk,coal)
    base.box(coal,x+s*2.59,y+21.82,z,0.2,2.7,2.9)
  }
  base.shape(new T.SphereGeometry(2.71,20,10,0,TAU,0,PI/2),copper,x,y+24,z,1,1.43,1)
  base.tube(gold,x,y+28.31,z,.12,.085,1.52)
  base.box(gold,x,y+28.66,z,.9,.13,.13)
}

function grandstand({base,glow,deck:y}){
  const paint=[0xde4734,0xf6ead4,0x178b8e,0x384e61]
  base.box(coal,0,y+1.42,0,37.7,2.84,13.1)
  for(let i=0;i<10;i++){
    const z=4.64-i*1.035,h=i*.53
    base.box(stone,0,y+2.78+h*.5,z,37.7,h+.22,1.07)
    for(let j=0;j<38;j++){
      if(j%9===0)continue
      const x=j-18.5
      base.box(paint[Math.floor(j/10)],x,y+h+3.12,z,.8,.56,.66)
      if(sin(j*3.219+i*96)>.29){
        base.box(paint[(i+j)%4],x,y+h+3.66,z+.07,.46,.61,.41)
        base.box((i+j)%5===2?0xa97555:0xd3a481,x,y+h+4.07,z+.1,.21,.26,.24)
      }
    }
  }
  for(let i=-3;i<=3;i++){
    const x=i*6.1
    base.box(chalk,x,y+6.2,-6,.35,12.4,.48)
    base.bar(coal,[x,y+8,-6],[x,y+11.51,3.4],.26)
    base.bar(chalk,[x,y+12.3,-6.7],[x,y+11.14,6.61],.21)
    if(i<3){
      base.box(glass,x+3.05,y+1.42,6.57,5.04,1.96,.28)
      glow.box(chalk,x+3.05,y+2.29,6.74,4.78,.15,.09)
    }
    base.tube(coal,x,y+13.96,-5,.06,.06,3.8,6)
    base.box(paint[(i+3)%4],x+.74,y+15.21,-5,1.46,.85,.07)
  }
  base.box(chalk,0,y+11.82,0,38,.31,13.82,.086)
  base.box(rust,0,y+11.13,6.72,38,.9,.32)
  for(let i=0;i<76;i++)for(let j=0;j<2;j++){
    base.box((i+j)%2?chalk:coal,-18.75+i*.5,y+2.84+j*.43,6.59,.5,.43,.13)
  }
  for(const s of sides){
    base.bar(chalk,[s*18.74,y+3.54,6],[s*18.74,y+9.1,-5.9],.16)
    glow.box(gold,s*13.47,y+10.78,6.92,9,.094,.094)
  }
}

function market({base,glow,deck:y}){
  base.box(0xc48a5e,0,y+1.7,-.67,22.6,3.4,9.53,0,0,0,'planks')
  base.box(glass,0,y+3.98,-.67,22.65,1.47,9.62)
  const fruit=new T.IcosahedronGeometry(1)
  const fruitCol=[0xd54428,0xf3c03c,0x739640,0xefa04f,0xb6452d,0x9fac39]
  for(const s of sides){
    gable(base,5.89*s,y+5.86,0,11.87,2.68,15.89,copper)
    for(const t of sides){
      const u=5.89*s
      base.bar(teal,[u,y+8.51,t*7.98],[u+5.94,y+5.89,t*7.98],.129)
      base.bar(teal,[u,y+8.51,t*7.98],[u-5.94,y+5.89,t*7.98],.129)
      if(s===t){
        base.panel('shutter',u,y+7.441,t*7.976,1.99,.675,t===1?0:PI,teal)
      }else{
        // Enamel station clock in the opposite gable.
        const z=t*8.041,h=y+7.18
        base.tube(coal,u,h,z,.955,.955,.204,25,PI/2)
        base.tube(chalk,u,h,z+t*.12,.829,.829,.062,25,PI/2)
        for(let i=0;i<12;i++){
          const a=i*PI/6
          base.box(coal,u+.693*sin(a),h+.693*cos(a),z+t*.158,.046,.137,.035,0,0,-a)
        }
        base.bar(coal,[u,h,z+t*.176],[u-.412*t,h+.173,z+t*.176],.066)
        base.bar(coal,[u,h,z+t*.178],[u+.597*t,h+.24,z+t*.178],.04)
        base.tube(rust,u,h,z+t*.193,.069,.069,.062,9,PI/2)
      }
    }
    for(let i=-4;i<=4;i++){
      base.box(coal,s*11.416,y+2.99,i*1.524,.162,5.94,.121)
      if(i<4)base.panel(i%2?'shutter':'bar',s*11.335,y+2.165,(i+.5)*1.524,1.37,1.88,s*PI/2)
    }
    for(let i=-3;i<=3;i++){
      base.box(teal,i*3.8,y+3.02,s*7.2,.18,6.05,.18)
      base.box(terracotta,i*3.8,y+.56,s*7.2,.36,1.12,.36)
      for(const j of sides)if(Math.abs(i+j)<=3){
        base.bar(teal,[i*3.8,y+4.71,s*7.2],[i*3.8+j*1.3,y+5.9,s*7.2],.114)
        base.bar(teal,[i*3.8,y+5.22,s*7.2],[i*3.8+j*1.31,y+5.22,s*7.2],.069)
      }
      if(s===1)base.box(teal,i*3.8,y+5.88,0,.2,.24,15.59)
    }
    base.box(coal,0,y+5.91,7.36*s,23.95,.22,.34)
    base.box(0x27545d,0,y+5.24,7.16*s,22.82,1.075,.086)
    for(let i=-21;i<=21;i++)
      base.box(i%5?0x927658:0xc39c6c,i*.523,y+5.241,7.222*s,.464,.927,.065)
    base.box(teal,0,y+5.258,7.283*s,23.2,.058,.06)
    base.box(teal,0,y+4.65,7.283*s,23.2,.195,.17)
    for(let j=0;j<6;j++){
      const x=-9.5+j*3.8
      const paint=[teal,rust,gold,0x648157,0x9f513d,0x2f7088][j]
      for(let i=0;i<8;i++){
        const cloth=i%2?chalk:paint
        base.box(cloth,x-1.54+i*.44,y+3.85,s*6.15,.44,.16,2.84,s*.29,0,0,'cloth')
        base.box(cloth,x-1.54+i*.44,y+3.36,s*7.48,.44,.29,.09,0,0,0,'cloth')
      }
        base.box(timber,x,y+.443,s*6.72,3.3,.886,1.053,0,0,0,'planks')
        base.box(limestone,x,y+.907,s*6.72,3.54,.137,1.26)
      const yaw=s<0?PI:0
      base.box(coal,x,y+2.26,5.01*s,3.18,2.57,.16)
      base.panel(j===1||j===4?'bar':'fruit',x,y+2.246,5.463*s,3.48,2.46,yaw)
      base.panel(j===1?'bakery':j===4?'deli':'produce',x,y+3.296,s*7.54,2.56,.376,yaw)
        base.panel('price',x,y+.522,s*7.27,.673,.668,yaw)
      base.box(0xd2a368,x,y+.169,s*7.254,3.32,.09,.09)
      for(let i=0;i<3;i++){
        const u=x+(i-1)*1.06
          base.box(0xb68254,u,y+1.058,s*6.713,.97,.237,1.12,.16*s,0,0,'planks')
          base.box(0x854928,u,y+1.096,s*7.246,.957,.179,.056)
          base.box(chalk,u,y+1.099,s*7.288,.33,.142,.028)
        for(let k=0;k<16;k++){
          const a=k%4,b=Math.floor(k/4)
          const r=.1+.02*sin(k*6.12+j)
          const colour=fruitCol[(i+j+(k%11===0?1:0))%6]
          base.shape(fruit,j===1?0xb87a36:colour,u+(a-1.5)*.22+.036*sin(k*2),
              y+1.202+.048*b+.033*cos(k),s*(7.09-b*.252+.027*cos(a)),r,r*1.04,j===1?.191:r*1.2)
        }
      }
      base.bar(coal,[x,y+5.9,7.73*s],[x,y+4.59,7.73*s],.034)
      base.tube(teal,x,y+4.51,7.73*s,.268,.093,.23,11)
      glow.tube(0xffdca2,x,y+4.354,7.73*s,.107,.151,.132,9)
    }
  }
}

function lettering(group,place,y){
  if(typeof document==='undefined')return
  const labels={wheel:[14,3.92,4.21,6],grandstand:[0,11.15,6.94,12],market:[5.9,6.64,8.01,6.8]}
  if(!labels[place.type])return
  const [x,h,z,width]=labels[place.type]
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=68
  const context=canvas.getContext('2d')
  context.fillStyle=place.type==='wheel'?'#ab4025':'#0c4652'
  context.fillRect(0,0,768,68)
  context.textAlign='center';context.fillStyle='#fff5d4';context.font='bold 48px Georgia,serif'
  context.fillText(place.name.toUpperCase(),384,51,723)
  context.fillRect(0,2,768,2);context.fillRect(0,64,768,2)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const label=new T.Mesh(new T.PlaneGeometry(width,width*68/768),new T.MeshBasicMaterial({map}))
  label.position.set(x,h+y,z)
  group.add(label)
}

const models={wheel,dome,mill,fort,grandstand,abbey,market}

export function landmarks(scene,w){
  const material=harbourMaterial()
  const illuminated=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const objects=new Map()
  const places=w.places.filter(place=>models[place.type])
  function build(place){
    const {x,z,yaw,type,width,depth}=place
    const door=w.entrances?.find(a=>a.place===place)
    const group=new T.Group()
    group.name=place.name
    group.position.set(x,w.height(x,z),z)
    group.rotation.y=yaw
    scene.add(group)
    const add=m=>group.add(m)
    function mesh(part,mat=material){
      const surface=part.surface()
      const node=new T.Mesh(part===base||part===glow?carve(surface,door,group.position.y):surface,mat)
      node.castShadow=node.receiveShadow=mat===material
      add(reflectable(node))
      return node
    }
    const glowing=part=>mesh(part,illuminated)
    let min=0,max=0
    for(const u of [-.5,0,.5])for(const v of [-.5,0,.5]){
      const h=w.height(x+width*u*cos(yaw)+depth*v*sin(yaw),
        z-width*u*sin(yaw)+depth*v*cos(yaw))-group.position.y
      min=Math.min(min,h);max=Math.max(max,h)
    }
    const base=new Part(),glow=new Part(),deck=place.deck===undefined?max+.18:place.deck-group.position.y
    plaza(base,width,depth,deck,deck-min+.83,type==='mill'||type==='dome')
    const animate=models[type]({base,glow,mesh,glowing,deck,material,add})
    mesh(base)
    glowing(glow)
    lettering(group,place,deck)
    const item={group,animate}
    objects.set(place,item)
    return item
  }
  return (p,q,time,game)=>{
    material.userData.dusk.value=1-T.MathUtils.smoothstep(game.daylight,.14,.57)
    illuminated.color.setScalar(.89+1.47*(1-(game?.daylight??1)))
    for(const place of places){
      let item=objects.get(place)
      const distance=(p.x-place.x)**2+(p.z-place.z)**2
      if(distance>(q.range+38)**2){
        if(!item)continue
        item.group.visible=false
        if(distance>(q.range+153)**2){
          scene.remove(item.group)
          item.group.traverse(obj=>{
            obj.geometry?.dispose()
            if(obj.isInstancedMesh)obj.dispose()
            if(obj.material?.map?.isCanvasTexture&&obj.material!==material&&obj.material!==illuminated){
              obj.material.map.dispose();obj.material.dispose()
            }
          })
          objects.delete(place)
        }
        continue
      }
      if(!item)item=build(place)
      item.group.visible=true
      item.animate?.(time,p.ride)
    }
  }
}
