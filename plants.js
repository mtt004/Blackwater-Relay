import * as T from 'three'
import {baked} from './assets.js'
import {random} from './world.js'
import {tile,plantAtlas} from './plantAtlas.js'

const {sin,cos,PI}=Math
const V=(x,y,z)=>new T.Vector3(x,y,z)
const radial=(a,r,y=0)=>V(r*cos(a),y,r*sin(a))
const tau=PI*2
export const vegetation=new Set(['palm','pine','oak','hedge','fir','cypress','vine','pot','limestone','grass','scrub'])

// Per-vertex bending moves leaves in the same wind field in both passes.
// Bark, timber and stone have zero bend. Instance colours are baked once.
export function plantMaterials(){
  const map=baked('foliage',true,2)||plantAtlas(),clock={value:0}
  const visible=new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.32})
  const depth=new T.MeshDepthMaterial({map,depthPacking:T.RGBADepthPacking,side:T.DoubleSide,alphaTest:.32})
  for(const mat of [visible,depth])mat.onBeforeCompile=s=>{
    s.uniforms.breezeTime=clock
    s.vertexShader='uniform float breezeTime; attribute vec2 bend; varying float leaf;\n'+s.vertexShader
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      leaf=bend.x;
      #ifdef USE_INSTANCING
        vec2 seed=instanceMatrix[3].xz;
        float gust=sin(dot(seed,vec2(.127,.043))+breezeTime*1.7);
        float flutter=sin(position.x*1.6+position.z*2.1+seed.x+breezeTime*3.23);
        vec2 push=vec2(gust+.26*flutter, .43*gust+.35*flutter);
        transformed+=transpose(mat3(instanceMatrix))*vec3(push.x,.18*flutter,push.y)*bend.y;
        float crown=max(position.y-2.,0.);
        transformed.xz+=vec2(cos(seed.y*3.),sin(seed.x*5.))*.091*crown;
        transformed.xz*=1.+smoothstep(2.,4.5,position.y)*sin(seed*.17)*.18;
      #endif
    `)
    s.fragmentShader='varying float leaf;\n'+s.fragmentShader
    if(mat===visible)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      // Sprays are lit through the canopy, independent of the viewed side.
      if(leaf>.5)normal*=faceDirection;
    `)
  }
  return {visible,depth,clock,map}
}

// UVs stay a few texels inside the atlas cell to avoid neighbouring tiles
// contaminating mip levels on distant foliage.
export function atlasUv(n,u,v){
  return [(n%8+.025+.95*u)/8,(1-Math.floor(n/8)+.014+.972*v)/2]
}

export function plant(type,far=false){
  const pos=[],nor=[],uv=[],rgb=[],bend=[],index=[]
  const rng=random(10479),color=new T.Color()
  function add(point,normal,map,u,v,tint,brightness=1,flex=0,leaf=0){
    pos.push(point.x,point.y,point.z)
    nor.push(normal.x,normal.y,normal.z)
    uv.push(...atlasUv(map,u,v))
    color.setHex(tint).multiplyScalar(brightness).toArray(rgb,rgb.length)
    bend.push(leaf,flex)
  }
  function quad(a,b,c,d){index.push(a,b,c,b,d,c)}
  function branch(a,b,r0,r1,tint=0x97755b,map=tile.bark,n=far?4:7,light=1){
    const axis=b.clone().sub(a).normalize()
    const side=V(0,0,1).cross(axis).normalize()
    const normal=axis.clone().cross(side)
    const origin=pos.length/3
    for(let j=0;j<n;j++){
      const t=tau*j/n
      const norm=side.clone().multiplyScalar(cos(t)).addScaledVector(normal,sin(t))
      const u=1-Math.abs(2*j/n-1)
      add(a.clone().addScaledVector(norm,r0),norm,map,u,0,tint,light*.73)
      add(b.clone().addScaledVector(norm,r1),norm,map,u,1,tint,light)
      const i=origin+2*j,k=origin+2*((j+1)%n)
      quad(i,k,i+1,k+1)
    }
  }
  // A spray follows the branch axis. Varying card roll, normals, gradient
  // and radius breaks up the silhouette without a mesh per individual leaf.
  function spray(start,end,width,angle,map,tint,light,flex=.042,roll=0){
    const lateral=radial(angle+PI/2,width/2,roll*width)
    const normal=radial(angle,.7,.83).normalize()
    const rows=!far&&(type==='pot'||type==='pine'||type==='cypress')?2:1
    for(let j=0;j<=rows;j++){
      const t=j/rows
      const p=start.clone().lerp(end,t)
      const arch=4*t*(1-t)
      p.y+=arch*width*.17
      for(const side of [-1,1]){
        const v=p.clone().addScaledVector(lateral,side*(.84+arch*.21))
        const outward=normal.clone().addScaledVector(lateral,side*.68/width).normalize()
        add(v,outward,map,side<0?0:1,t,tint,(.58+.74*t)*light,flex*(.1+.9*t),1)
      }
      const i=pos.length/3-4
      if(j)quad(i,i+1,i+2,i+3)
    }
  }
  if(type==='palm'){
    const n=far?3:6
    const trunk=t=>V(.57*t*t,7.54*t-.16,.13*sin(PI*t))
    const radius=t=>.216-.065*t+.066*Math.exp(-16*t)+.014*sin(t*15)
    for(let j=0;j<n;j++){
      const a=j/n,b=(j+1)/n
      branch(trunk(a),trunk(b),radius(a),radius(b),0xb9a087,tile.palm,far?6:12,.87+.13*b)
    }
    if(!far)branch(V(0,-.14,0),trunk(.09),.341,.203,0x91755b,tile.bark,12)
    const hub=V(.57,7.45,0)
    branch(V(.55,6.89,0),hub,.20,.37,0x9e7833,tile.palm,8)
    if(!far)for(let i=0;i<23;i++){
      const a=i*2.4,r=.27+rng()*.12
      branch(V(.56,6.82+i*.023,0),hub.clone().add(radial(a,r,-.62+i*.026)),.091,.035,0x93683d,tile.palm,4)
    }
    // Date palm. Split, arched fronds fan into upright spears at the top,
    // with short ochre leaf skirts hanging under the living crown.
    const fronds=far?21:33
    for(let i=0;i<fronds;i++){
      const a=i*2.39996+.32*rng(),t=i/fronds,skirt=t<.146
      const reach=skirt?.69+rng()*.71:(2.34+rng()*1.68)*(1-.68*t**4)
      const rise=skirt?-.35:.81+3*t+.41*rng()
      const drop=skirt?1.38+rng()*.92:3.43-2.09*t+rng()*.84
      const width=skirt?.27:.395+rng()*.177
      const tint=skirt?0xa37e46:[0x99a544,0x627e46,0x839343,0x50793d,0x9ca957][i%5]
      const curl=.45*(rng()-.5)
      const rows=far?4:7,cols=far?2:3
      for(let j=0;j<=rows;j++){
        const u=j/rows
        const dir=a+.24*sin(i)*u+curl*u*u
        const c=hub.clone().add(radial(dir,reach*u,u*rise-u*u*drop+t*.21))
        for(let k=0;k<cols;k++){
          const side=k*2/(cols-1)-1
          const fold=-Math.abs(side)*(.115+.21*sin(PI*u))+side*(curl+u*.12*cos(i+.83*u))
          const p=c.clone().add(radial(dir+PI/2,side*width,fold))
          const norm=radial(dir,u*2*drop-rise,reach).add(radial(dir+PI/2,side*1.36)).normalize()
          add(p,norm,tile.frond,(side+1)/2,u,tint,.37+u*.76+t*.32,u*u*.19,1)
          const l=pos.length/3-1
          if(j>0&&k>0)quad(l-cols-1,l-cols,l-1,l)
        }
      }
    }
  }else if(type==='oak'){
    branch(V(0,-.54,0),V(.117,3.89,-.162),.39,.234,0x876f55)
    if(!far)for(let i=0;i<5;i++){
      const a=i*1.251
      branch(radial(a,.69,-.25),V(0,1.25,.04),.186,.149,0x705b48,tile.bark,4)
    }
    for(let j=0;j<(far?6:10);j++){
      const a=j*2.399,r=j===0?.24:1.07+rng()*2
      const h=7.63-r*.86+rng()*1.62
      const root=radial(a,.11,2.49+1.01*rng()),fork=radial(a,r*.66,3.81+rng())
      const tip=radial(a,r,h)
      if(!far){
        branch(root,fork,.182,.081,0x897054)
        branch(fork,tip,.104,.042,0x87694c)
      }
      for(let k=0;k<(far?3:7);k++){
        const b=a+2.4*k
        const end=tip.clone().add(radial(b,1.97+.43*cos(j*13+k),1.33+1.11*sin(k*9+j)))
        if(!far&&k%3===0)branch(fork,end.clone().lerp(fork,.43),.084,.032,0x735d43,tile.bark,4)
        const hue=[0x69903f,0x557939,0x869445,0x6d8734,0x557132][(j+3*k)%5]
        spray(tip.clone().add(V(0,far?-2.97:-1.33,0)),end,far?5.94:3.64,b,tile.grape,hue,1.06+.22*sin(k),.116,.29*cos(j+k))
      }
    }
  }else if(type==='hedge'||type==='crop'){
    const crop=type==='crop'
    const n=crop?3:far?4:10
    for(let j=0;j<n;j++){
      const a=2.399*j
      const begin=radial(a,crop?.1:.15,crop?-.094:-.34)
      const end=radial(a,crop?.18:.74,(crop?1.07:1.95)+sin(j*32)*.32)
      const hue=crop?0xfffafd:[0x749339,0x5c752e,0x7e943c,0x4c712d][j%4]
      spray(begin,end,crop?1.82:far?4.66:3.62,a,crop?tile.grass:tile.grape,hue,1.03,.065,.06*sin(j))
    }
  }else if(type==='pine'){
    // Mature stone pine. Main stems fork into uneven spreading crowns.
    branch(V(0,-.34,0),V(.13,3.6,.04),.275,.156)
    if(!far)branch(V(0,-.33,0),V(.02,.61,.008),.42,.23)
    for(let i=0;i<8;i++){
      const a=i*2.4,r=i===0?.13:1.33+rng()*1.25
      const fork=V(.12,2.46+rng()*.99,.04)
      const mid=radial(a,r*.71,3.98+.43*rng())
      const tip=radial(a,r,5.58-r*.43+.71*rng())
      if(far)branch(fork,tip,.11,.04)
      else{
        branch(fork,mid,.14,.084)
        branch(mid,tip,.097,.029)
      }
      const branches=far?6:10
      for(let j=0;j<branches;j++){
        const b=a+j*2.39996
        const radius=1.48+.66*sin(37*j+13*i)**2
        const begin=tip.clone().add(radial(b,.09,-.54))
        const end=tip.clone().add(radial(b,radius,1.42+.85*cos(j*8+i)))
        if(!far&&j%3===1)branch(begin,end.clone().lerp(begin,.43),.059,.012,0x84664c,tile.bark,4)
        const hue=[0x709448,0x648b43,0x7d9953,0x638443][(i+2*j)%4]
        spray(begin,end,far?3.22:2.62,b,tile.pine,hue,1.17-.18*cos(j*9),.084,.3*sin(j*7+i))
      }
    }
  }else if(type==='fir'||type==='cypress'){
    const fir=type==='fir',h=fir?10.68:9.78
    const base=fir?1.65:1.46
    branch(V(0,-.45,0),V(0,h-.4,0),fir?.31:.19,.044)
    const branches=far?56:90
    for(let i=0;i<branches;i++){
      const a=i*2.4,t=i/branches
      const r=fir?(.25+2.36*(1-t))*(.81+.21*sin(a*3)):1.18*(1-t**2)*(.86+.16*cos(a))
      const y=base+t*(h-base-1.21)
      const begin=V(0,y,0)
      const lift=fir?.17+1.19*t+.5*cos(i*.8):1.51+1.12*(1-t)
      const end=radial(a,r,y+lift)
      const width=fir?.83+1.09*(1-t):.5+.76*(1-t)
      const hue=fir?[0x416e50,0x507957,0x628957,0x3d6b50]:[0x416837,0x497641,0x588043,0x38623a]
      if(!far&&i%4===2)branch(begin,end.clone().lerp(begin,.39),.042,.011,0x84634a,tile.bark,4)
      spray(begin,end,width*(far?1.5:1),a,fir?tile.fir:tile.cypress,hue[i%4],1.01+t*.6,.057,.28*cos(a))
      if(fir&&(!far||i%2)){
        const tip=end.clone()
        tip.y-=.72*(1-t)+.08
        spray(begin,tip,width*(far?1.65:1.1),a,tile.fir,hue[(i+2)%4],.94+t*.57,.052,.45*sin(a))
      }
    }
  }else if(type==='vine'){
    for(const x of [-1.74,1.74])branch(V(x,-.5,0),V(x,1.63,0),.072,.061,0x98714e,tile.wood,4)
    branch(V(-1.8,1.1,0),V(1.8,1.1,0),.055,.055,0x75685b,tile.wood,4)
    if(!far){
      branch(V(.16,-.2,.03),V(-.19,1.14,0),.076,.039)
      branch(V(-1.72,.64,0),V(1.72,.64,0),.012,.012,0x665f52,tile.plain,3)
    }
    for(let i=0;i<(far?7:19);i++){
      const x=(i/(far?6:18)-.5)*3.24
      const a=i*2.4
      const start=V(x,.51+cos(i)*.13,0)
      const end=start.clone().add(radial(a,.51,1.44+.24*sin(i)))
      spray(start,end,far?1.8:1.27,a,tile.grape,[0x9ca840,0x689133,0x8caa42][i%3],1.15,.044,.21*sin(i))
    }
  }else if(type==='pot'){
    const n=far?8:22
    for(const [y,h,r,u,color] of [[.04,.12,.28,.32,0xb26441],[.12,.63,.31,.435,0xcc7951],[.63,.68,.44,.45,0xae5f38],[.68,.79,.47,.47,0xeb9960],[.79,.82,.47,.43,0xffba89]]){
      branch(V(0,y,0),V(0,h,0),r,u,color,tile.clay,n)
    }
    branch(V(0,.81,0),V(0,.815,0),.44,.0001,0x342616,tile.bark,n)
    for(let i=0;i<(far?13:37);i++){
      const a=i*2.4,r=.12+.55*sin(i*7)**2
      const start=radial(a,.09,.76)
      const end=radial(a,r,1.55-.66*r+.16*cos(i*9))
      const flower=i%3===1
      spray(start,end,far?.64:.44,a,flower?(i%4?tile.flowers:tile.bloom):tile.leaf,flower?0xfff1ef:0x76a748,1,.026,.28*cos(a))
    }
  }else if(type==='limestone'){
    // Tilted beds, scattered talus and weathered creases.
    for(const [x,z,w,h,d] of [[0,0,2.4,1.83,1.82],[-1.58,.51,1.16,.85,.94],[1.39,-.91,1.32,.88,.86]]){
      const g=new T.IcosahedronGeometry(1,far?0:x?1:2)
      const coords=g.getAttribute('position')
      const origin=pos.length/3
      for(let i=0;i<coords.count;i++){
        const v=V().fromBufferAttribute(coords,i)
        const size=1+.15*sin(v.x*6-v.y*4)*cos(v.z*5)+.127*cos(v.y*13)
        const point=V(x+v.x*w*size+.31*v.y,.13+v.y*h*size+v.z*.25,z+v.z*d*size)
        const tri=i-i%3,a=V().fromBufferAttribute(coords,tri),b=V().fromBufferAttribute(coords,tri+1),c=V().fromBufferAttribute(coords,tri+2)
        const norm=b.sub(a).cross(c.sub(a)).normalize().lerp(v,.22).normalize()
        const u=.5+v.x*.34+v.z*.14,y=.5+v.y*.4-v.z*.1
        add(point,norm,tile.rock,u,y,0xcdbaa3,.74+.21*v.y)
        index.push(origin+i)
      }
      g.dispose()
    }
  }else if(type==='grass'||type==='scrub'){
    const scrub=type==='scrub'
    for(let i=0;i<(scrub?9:7);i++){
      const a=i*2.4
      const begin=radial(a,.32*Math.abs(sin(i*5)),-.11)
      const end=begin.clone().add(radial(a,scrub?.49:.1,(.73+.3*sin(i*4))*(scrub?1:.74)))
      const map=scrub?(i===2?tile.bloom:tile.scrub):tile.grass
      const tint=scrub?[0x718646,0x929b50,0xb29c63]:[0xbac05f,0x9da44f,0xceb864]
      spray(begin,end,scrub?.96:.72,a,map,tint[i%3],1,.054,.09*sin(i))
    }
  }else throw new Error('Unknown plant: '+type)
  const geo=new T.BufferGeometry()
  for(const [key,arr,n] of [['position',pos,3],['normal',nor,3],['color',rgb,3],['uv',uv,2],['bend',bend,2]]){
    geo.setAttribute(key,new T.Float32BufferAttribute(arr,n))
  }
  geo.setIndex(index)
  return geo
}
