import {baked} from './assets.js'
import * as T from 'three'
import {Masonry} from './districtMesh.js'
import {random} from './world.js'

export const colors={
  plaster:0xe6dbc5,stone:0xc5b598,slate:0x344348,navy:0x153643,teal:0x105451,
  oak:0x965835,walnut:0x542e22,brass:0xcb9751,steel:0x919da1,iron:0x243338,
  black:0x101e24,green:0x627742,orange:0xe38932,blue:0x2d81a5,red:0xa13230,
  white:0xfff0cf,warm:0xffe2a4,aqua:0x71c7bf,deep:0x20344c
}
const {plaster,stone,slate,navy,teal,oak,walnut,brass,steel,iron,black,green,orange,red,white,warm}=colors
const {min,max,abs,PI,sin,cos,hypot,floor}=Math
export const sides=[-1,1],tau=PI*2
const styles=[
  [0x0d5257,0xc7a579,0xf3e5c4,5],[0x162439,0x475059,0x294156,4],
  [0x542f21,0xb98650,0xd2af84,1],[0x4f4a42,0xada397,0xc8bb9d,2],
  [0x962f20,0x585f60,0x6d7878,2],[0x543521,0xc1a67b,0xd7c2a1,2],
  [0x16483d,0xd3b286,0xf7dfa9,5],[0x115059,0xbd905f,0xa9d3c8,1],
  [0x36291c,0x855234,0xad8259,1],[0x192e36,0x91765b,0xe7ded0,2],
  [0x39262a,0x985f45,0x874e3c,1],[0x452d24,0xb6804d,0xddba89,1],
  [0x603721,0xa29579,0xd5b980,2],[0x163644,0x786a55,0xccc3a1,5]
]
let book
export function textureBook(){
  if(book)return book
  book=baked('insideTiles',false,3)
  if(book)return book
  const n=512,c=document.createElement('canvas')
  c.width=n*3;c.height=n*2
  const g=c.getContext('2d'),r=random(86959)
  const base=(id,grey)=>{
    g.setTransform(1,0,0,1,id%3*n,floor(id/3)*n)
    g.fillStyle='rgb('+grey+','+grey+','+grey+')';g.fillRect(0,0,n,n)
  }
  base(0,207)
  base(1,58)
  for(let j=0;j<12;j++){
    const y=j*n/12,h=n/12
    for(let i=-1;i<2;i++){
      const x=i*256+(j%2)*128
      const k=floor(171+67*r())
      g.fillStyle='rgb('+k+','+(k-4)+','+(k-10)+')'
      g.fillRect(x+1,y+1,254,h-2)
      for(let v=0;v<66;v++){
        const u=y+3+r()*(h-6),w=r()*2.41
        g.beginPath()
        g.moveTo(x+1,u)
        g.bezierCurveTo(x+66,u+w,x+148,u-w,x+255,u)
        g.strokeStyle=v%3?'#2b0e001c':'#fffadb38';g.lineWidth=.26+r()*1.67;g.stroke()
      }
    }
  }
  base(2,128)
  for(let i=0;i<4;i++)for(let j=0;j<5;j++){
    const s=185+floor(r()*45)
    g.fillStyle='rgb('+s+','+s+','+s+')'
    g.fillRect(i*128+1.5,j*102.4+1.4,125,99.7)
    for(let k=0;k<6;k++){
      const a=i*128+r()*127,b=j*102.4+r()*101
      const grad=g.createRadialGradient(a,b,1,a,b,35)
      grad.addColorStop(0,'#543b261a');grad.addColorStop(1,'#543b2600')
      g.fillStyle=grad;g.fillRect(i*128+1,j*102.4+1,126,100)
    }
  }
  base(3,206)
  for(let j=0;j<n;j++){g.fillStyle=j%6?'#656a6d47':'#fffcf580';g.fillRect(0,j,n*r(),.91)}
  base(4,211)
  for(let i=0;i<22;i++){
    g.beginPath();let x=r()*n
    g.moveTo(x,0)
    for(let y=1;y<=n;y+=3)g.lineTo(x+=1.04+7*(r()-.66),y)
    g.lineWidth=r()*3;g.strokeStyle='#47392f44';g.stroke()
  }
  base(5,206)
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    const x=i*64,y=j*64
    g.strokeStyle='#433e38aa';g.lineWidth=2;g.strokeRect(x,y,64,64)
    g.fillStyle='#463b33aa';g.beginPath()
    for(let a=0;a<16;a++){
      const b=a*PI/8,f=a%2?13:28
      g.lineTo(x+32+f*cos(b),y+32+f*sin(b))
    }
    g.closePath();g.fill()
    g.strokeStyle='#ffefb4';g.strokeRect(x+25,y+25,14,14)
  }
  const pixels=g.getImageData(0,0,c.width,c.height)
  for(let i=0;i<pixels.data.length;i+=4){
    const v=(r()-.5)*43
    for(let j=i;j<i+3;j++)pixels.data[j]+=v
  }
  g.putImageData(pixels,0,0)
  const map=new T.CanvasTexture(c);map.anisotropy=3
  return book=map
}
function occlusion(door){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=384
  const ctx=canvas.getContext('2d')
  ctx.scale(384/door.width,384/door.depth);ctx.translate(door.width*.5,door.depth*.5)
  ctx.fillStyle='#fff'
  ctx.fillRect(-door.width*.5,-door.depth*.5,door.width,door.depth)
  for(const {u,v,w,d} of door.furniture)for(let i=20;i>=0;i--){
    const r=i*.045
    ctx.fillStyle='#1505000b';ctx.fillRect(u-w*.5-r,v-d*.5-r,w+2*r,d+2*r)
  }
  for(const k of [-1,1])for(let i=0;i<3;i++){
    const u=k*door.width*.271,v=(i-1)*door.depth*.305
    const r=min(1.5,door.width*.17)
    for(let j=0;j<7;j++){
      const l=r*(1-j*.05)
      ctx.fillStyle='#3522110a';ctx.fillRect(u-l,v-.28,l*2,.55)
    }
  }
  const tex=new T.CanvasTexture(canvas)
  return tex
}
export function interiorMaterial(door){
  const {width,depth,head}=door
  return new T.ShaderMaterial({
    uniforms:{pages:{value:textureBook()},occlusion:{value:occlusion(door)},day:{value:1},
      halfRoom:{value:new T.Vector3(width*.5,head,depth*.5)},origin:{value:new T.Vector3(door.x,door.y,door.z)},
      basis:{value:new T.Vector2(door.c,door.s)}},
    side:T.DoubleSide,vertexColors:true,
    vertexShader:`
      attribute vec3 panel;
      varying vec3 p,n,base;
      varying float page;
      uniform vec2 basis;
      uniform vec3 origin;
      void main(){
        vec3 world=(modelMatrix*vec4(position,1.)).xyz;
        vec3 a=world-origin;
        mat2 rotation=mat2(basis.x,basis.y,-basis.y,basis.x);
        p=vec3(rotation*a.xz,a.y).xzy;
        vec3 b=mat3(modelMatrix)*normal;
        n=normalize(vec3(rotation*b.xz,b.y).xzy);
        base=color;
        page=panel.x;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform sampler2D pages,occlusion;
      uniform float day;
      uniform vec3 halfRoom,origin;
      uniform vec2 basis;
      varying vec3 p,n,base;
      varying float page;
      void main(){
        vec3 N=gl_FrontFacing?n:-n;
        vec2 tc=abs(N.y)>.58?p.xz:(abs(N.x)>.56?p.zy:p.xy);
        float index=clamp(page,0.,5.);
        vec2 start=vec2(mod(floor(index+.5),3.),floor((index+.5)/3.));
        vec2 tile=vec2(.333333,.5);
        vec2 repeatUV=tc/(index==1.?2.38:index>4.5?2.16:3.25);
        vec2 st=(start+.006+.988*fract(repeatUV))*tile;
        vec3 tex=textureGrad(pages,st,dFdx(repeatUV)*tile,dFdy(repeatUV)*tile).rgb;
        vec3 light=vec3(.24,.235,.226)+N.y*.096;
        vec3 extent=halfRoom-abs(p);
        vec3 a=cameraPosition-origin;
        vec2 eye=mat2(basis.x,basis.y,-basis.y,basis.x)*a.xz;
        vec3 v=normalize(vec3(eye.x,a.y,eye.y)-p);
        float specular=0.;
        // Local tungsten fixtures along the aisles, plus diffuse daylight from the window bays.
        for(int k=0;k<2;k++){
          float side=k==0?-1.:1.;
          vec3 dir=vec3(side*halfRoom.x*.542,min(4.19,halfRoom.y-.48),clamp(floor(p.z/(halfRoom.z*.61)+.5),-1.,1.)*halfRoom.z*.61)-p;
          float attenuation=1./(1.+dot(dir,dir)*.115);
          dir=normalize(dir);
          light+=vec3(1.71,1.29,.83)*(.39+max(0.,dot(dir,N)))*attenuation;
          specular+=pow(max(0.,dot(N,normalize(v+dir))),31.)*attenuation;
        }
        vec3 sun=normalize(vec3(-.49,.63,-.68));
        float daylight=.19+.81*day;
        float floorMask=1.-smoothstep(.025,.46,p.y);
        float shafts=smoothstep(.24,.34,abs(sin(p.x*1.18+p.z*.51)))*smoothstep(.1,.21,abs(cos(p.z*.82)));
        float edge=1.-smoothstep(.03,halfRoom.z*.86,extent.z);
        light+=vec3(.84,.92,1.03)*daylight*(.28+.68*max(0.,dot(sun,N))+.3*edge);
        light+=vec3(1.1,.93,.61)*day*floorMask*shafts*edge*edge;
        vec2 shadeUV=vec2(.5)+vec2(.5,-.5)*p.xz/halfRoom.xz;
        float ao=mix(1.,texture2D(occlusion,shadeUV).r,floorMask);
        ao*=.59+.41*smoothstep(-.05,.82,min(extent.x,extent.z)+.53*(1.-abs(N.y)));
        vec3 c=base*mix(vec3(1.),tex*1.33,.85)*light*ao;
        float metal=step(2.5,page)*(1.-step(3.5,page));
        c+=vec3(.95,.81,.6)*specular*(.062+1.38*metal);
        if(page>5.9)c=base*(1.68+.61*(1.-day));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
}

export function sign(parent,text,x,y,z,w,h,angle=0,panel=navy,sub='',role=''){
  const c=document.createElement('canvas')
  c.width=768;c.height=max(96,min(480,round(768*h/w)))
  const g=c.getContext('2d'),H=c.height
  function round(n){return Math.round(n)}
  g.fillStyle='#'+panel.toString(16).padStart(6,'0')
  g.fillRect(0,0,768,H)
  g.strokeStyle='#e3c383';g.lineWidth=4;g.strokeRect(7,7,754,H-14)
  g.lineWidth=1.5;g.strokeRect(14,14,740,H-28)
  g.textBaseline='middle';g.textAlign='center'
  g.fillStyle='#fff3cf'
  g.font='bold '+min(H*(sub?.384:.52),99)+'px Georgia'
  g.fillText(text,384,H*(sub?.358:.495),693)
  if(sub){
    g.fillStyle='#edc384'
    g.font='600 '+min(H*.175,41)+'px Segoe UI'
    g.fillText(sub.toUpperCase(),384,H*.741,692)
  }
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  const obj=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,toneMapped:false}))
  obj.position.set(x,y,z);obj.rotation.y=angle;obj.name=role||text
  parent.add(obj)
  return obj
}

export function arch(m,x,y,z,r,h,color,depth=.28,n=16){
  const H=y+h-r
  for(const k of sides){
    m.box(x+k*r,y,z,depth,h-r,depth,color,2)
    m.box(x+k*r,H-.18,z,depth*1.41,.22,depth*1.4,color,2)
    m.box(x+k*r,y,z,depth*1.54,.32,depth*1.56,color,2)
  }
  for(let i=0;i<n;i++){
    const a=i*PI/n,b=a+PI/n
    m.beam([x+r*cos(a),H+r*sin(a),z],[x+r*cos(b),H+r*sin(b),z],depth*.7,color,2,6,true)
  }
}
export function column(m,x,z,h,colour){
  m.drum(x,0,z,.722,.214,.722,colour,12,.955,2)
  m.drum(x,.214,z,.62,.15,.62,brass,12,.92,3)
  m.drum(x,.35,z,.536,h-.721,.536,colour,12,.827,2)
  for(let i=0;i<10;i++){
    const a=i*tau/10
    m.beam([x+.242*sin(a),.403,z+.242*cos(a)],[x+.201*sin(a),h-.383,z+.201*cos(a)],.028,colour,2,5)
  }
  m.drum(x,h-.49,z,.584,.169,.584,brass,12,1.23,3)
  m.box(x,h-.335,z,.762,.331,.764,colour,2,true)
}
export function fixture(m,x,z,y,h){
  m.drum(x,h-.136,z,.309,.145,.309,iron,10,1,3)
  m.beam([x,h,z],[x,y+.38,z],.021,brass,3)
  m.drum(x,y+.243,z,.741,.288,.741,brass,14,.239,3)
  m.drum(x,y+.177,z,.789,.083,.789,walnut,14,1,1)
  m.drum(x,y-.043,z,.251,.241,.251,warm,12,1.36,6)
  m.drum(x,y-.087,z,.174,.071,.174,white,12,1.37,6)
}
export function pot(m,x,y,z,scale=1){
  const s=scale
  m.drum(x,y,z,.414*s,.5*s,.414*s,0xb35b3f,13,1.34,0)
  m.drum(x,y+.42*s,z,.612*s,.104*s,.612*s,0xc57853,13)
  for(let i=0;i<17;i++){
    const a=i*2.43,l=(.217+.242*(1+sin(i*74)))*s,H=y+(1.46+.531*cos(i*35))*s
    const o=[x,y+.5*s,z],v=[x+cos(a)*l,H-.17*s,z+sin(a)*l]
    const leaf=k=>[x+cos(a)*l*.537+k*.084*s*sin(a),H,z+sin(a)*l*.537-k*.084*s*cos(a)]
    m.quad(o,leaf(-1),v,leaf(1),i%3?0x396036:0x759645)
  }
}
function doorway(m,room,signage){
  const z=room.edge-.143,trim=styles[room.id][0],gate=room.half
  for(const k of sides){
    m.box((gate+.082)*k,0,z,.164,3.33,.43,trim,1)
    m.box((gate+.074)*k,.01,z-.184,.12,3.31,.094,brass,3)
    m.box((gate+.094)*k,0,z,.237,.51,.53,brass,3)
    m.box((gate+.094)*k,2.92,z,.248,.207,.53,brass,3)
  }
  m.box(0,room.lintel,z,2*gate+.5,.45,.44,trim,1)
  sign(signage,room.lift?'Street lift':'Exit',0,3.313,z-.23,2.28,.425,PI,trim)
}
export function interiorShell(m,q,signage){
  const x=q.width*.5,z=q.depth*.5,h=q.head
  const [trim,floorColor,wall,mode]=styles[q.id]
  const timber=[0,2,6,10,11,12,13].includes(q.id)
  const classical=[3,5,8].includes(q.id)
  m.box(0,-.317,0,2*x+.41,.317,2*z+.41,floorColor,mode)
  for(const t of [.21,.352])for(const k of sides){
    m.box(k*(x-t),.004,0,.047,.01,2*(z-t),brass,3)
    m.box(0,.005,k*(z-t),2*(x-t),.012,.043,brass,3)
  }
  m.box(0,h,0,2*x+.57,.423,2*z+.57,timber?0xc3a078:plaster,timber?1:0,true)
  for(const k of sides)m.box(k*(x+q.half)*.5,-.083,z,x-q.half,h+.1,.268,wall,0,true)
  m.box(0,q.lintel,z,2*q.half,h-q.lintel+.017,.268,wall,0,true)
  const ledge=q.lift?.64:classical?1.615:1.08
  const openHeight=max(1.4,h-ledge-(classical?2.23:1.21))
  // Four walls are built from sills, lintels, jambs and open window bays.
  // The camera sees the running city, water and weather through the glazing.
  for(let side=-1;side<=1;side++){
    const length=side?z:x,N=max(3,round(length/(q.lift?2.3:1.48))),step=2*length/N
    function round(n){return Math.round(n)}
    const block=(u,y,w,H,d,col,mode=0,off=0)=>{
      const a=side?side*(x-off):u,b=side?u:off-z
      m.box(a,y,b,side?d:w,H,side?w:d,col,mode,true)
    }
    block(0,0,length*2,ledge,.361,wall,classical?2:0)
    block(0,ledge+openHeight,length*2,h-ledge-openHeight,.34,wall,timber?1:0)
    block(0,ledge-.153,length*2,.154,.512,trim,1)
    block(0,ledge+.014,length*2,.053,.469,brass,3)
    for(let i=0;i<=N;i++){
      const u=-length+i*step
      const width=q.lift?.142:min(.57,step*.23)
      block(u,0,width,h,.382,trim,timber?1:2)
      block(u,0,width+.131,.37,.478,brass,3)
      block(u,h-.782,width+.21,.463,.517,trim,timber?1:2)
      if(i===N)continue
      const centre=u+step*.5
      const blank=side===0&&abs(centre)<step*.496&&N>3&&!q.lift
      if(blank)block(centre,ledge,step,openHeight,.321,wall,classical?2:0)
      else{
        if(!q.lift)block(centre,ledge,.049,openHeight,.097,trim,3)
        for(const t of classical?[.252,.542,.765]:[.774])block(centre,ledge+t*openHeight,step,.062,.128,trim,3)
      }
      if(q.style==='abbey'&&side!==0){
        for(let j=0;j<5;j++)for(let k=0;k<8;k++){
          const col=[0xf8bc4e,0x4271bf,0xa32a28,0x17888d,0xffdf89][(j===2||k===5)?4:(j+k*3+i)%4]
          block(centre+(j-2)*(step-width)*.2,ledge+k*openHeight/8,(step-width)*.188,openHeight/8-.057,.064,col,6)
        }
      }
    }
  }
  for(const k of sides){
    m.box(k*(x-.188),.041,0,.126,.24,z*2,trim,1)
    if(k<0)m.box(0,.046,-z+.188,x*2,.24,.126,trim,1)
    else for(const s of sides)m.box(s*(x+q.half)*.5,.046,z-.188,x-q.half,.24,.126,trim,1)
    if(x>5)pot(m,k*(x-.93),0,z-.98,1.1)
    if(x>6)pot(m,k*(x-.894),0,-z+.886,.94)
    for(let i=-1;i<=1;i++)fixture(m,k*x*.542,z*.61*i,min(h-.628,classical?5.25:4.18),h)
    for(let i=-2;i<=2;i++){
      const v=z*i*.448
      if(k===1)m.box(0,h-.313,v,x*2,.355,.22,trim,timber?1:2,true)
      if(!i)m.box(k*x*.682,h-.268,0,.171,.275,2*z,trim,1,true)
      if(classical)column(m,k*(x-.445),v,h-.03,stone)
      if(timber)m.beam([k*(x-.251),h-1.17,v],[k*(x-1.513),h-.178,v],.118,trim,1)
    }
  }
  doorway(m,q,signage)
  sign(signage,q.place.name,0,h-.69,-z+.296,min(x*1.14,8.73),.806,0,trim)
  for(const counter of q.nav.slice(0,2)){
    const {u,v,w,d}=counter
    m.box(u,.027,v,w,.061,d,brass,3)
    m.box(u,.088,v,w-.134,.963,d-.11,trim,1)
    m.box(u,1.041,v,w+.086,.123,d+.073,mode===1?oak:stone,mode===1?1:4,true)
    for(let i=0;i<7;i++)m.box(u+(i-3)*(w-.27)/6,.139,v+d*.5-.035,.038,.82,.036,brass,3)
    const face=min(w*.876,2.53)
    m.box(u,.321,v+d*.5+.016,face+.08,.532,.105,walnut,1)
    sign(signage,counter.label,u,.586,v+d*.5+.073,face,.463,0,trim)
    const hang=min(h-1.01,3.098)
    for(const k of sides)m.beam([u+k*w*.33,hang,v+.066],[u+k*w*.33,h-.073,v+.066],.016,brass,3)
    m.box(u,hang-.294,v,w+.174,.588,.116,trim,1,true)
    sign(signage,counter.label,u,hang,v+.061,w+.139,.551,0,trim)
  }
}
