import {profile} from './vehicleSpecs.js'
import * as T from 'three'
import {random} from './world.js'

const {abs,sin,cos,min,max}=Math
const {smoothstep}=T.MathUtils

// Precompute a small tile of turbulent noise once. The same mip-mapped tile
// represents road mist, kicked-up sand, rubber smoke and propeller spray.
function mistMap(){
  const rand=random(301),side=128
  const noise=new Float32Array(side*side)
  for(let cells=4;cells<=side;cells*=2){
    const table=Float32Array.from({length:cells*cells},()=>rand()-.5)
    const sample=(x,y)=>table[(x%cells)+(y%cells)*cells]
    for(let i=0;i<noise.length;i++){
      const u=i%side*cells/side,v=(i>>7)*cells/side
      const x=u|0,y=v|0,t=u-x,w=v-y
      noise[i]+=((sample(x,y)*(1-t)+sample(x+1,y)*t)*(1-w)
                +(sample(x,y+1)*(1-t)+sample(x+1,y+1)*t)*w)*Math.pow(4/cells,.42)
    }
  }
  const field=Uint8Array.from(noise,n=>min(255,max(0,126+172*n)))
  const map=new T.DataTexture(field,side,side,T.RedFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

function clouds(capacity){
  const geom=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
  for(const name of ['origin','pigment','plume']){
    geom.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(4*capacity),4).setUsage(T.DynamicDrawUsage))
  }
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{mist:{value:mistMap()}},
    vertexShader:`
      attribute vec4 origin,pigment,plume;
      varying vec4 c;
      varying vec2 coord,st;
      varying float drops;
      void main(){
        vec4 centre=viewMatrix*vec4(origin.xyz,1.);
        float a=plume.y;
        vec2 offset=mat2(cos(a),sin(a),-sin(a),cos(a))*vec2(position.x,position.y*plume.x);
        centre.xy+=offset*origin.w;
        gl_Position=projectionMatrix*centre;
        coord=position.xy*2.;
        st=uv*.69+plume.z;
        c=pigment;
        drops=plume.w;
      }
    `,
    fragmentShader:`
      uniform sampler2D mist;
      varying vec4 c;
      varying vec2 coord,st;
      varying float drops;
      void main(){
        float n=texture2D(mist,st).r;
        float edge=1.-smoothstep(.0,1.,dot(coord,coord));
        float stream=smoothstep(.08,.82,n)+drops*.71*smoothstep(.68,.91,texture2D(mist,st*3.).r);
        gl_FragColor=vec4(c.rgb,min(1.,c.a*edge*stream));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  const mesh=new T.Mesh(geom,material)
  mesh.frustumCulled=mesh.visible=false
  mesh.renderOrder=4
  // Local reflections are at water/road level. Do not render the same spray
  // in the mirror or in the camera used for car paint.
  mesh.layers.set(3)
  return mesh
}

export function drivingEffects(scene){
  const capacity=340,mesh=clouds(capacity)
  const {origin,pigment,plume}=mesh.geometry.attributes
  const rand=random(883)
  const pool=Array.from({length:capacity},()=>({age:1,life:0}))
  let index=0,last=-1,session,past=new WeakMap()
  scene.add(mesh)
  function reset(){
    for(const v of pool)v.life=0
    index=0;past=new WeakMap()
  }
  // The emitters advance by distance, interpolating the tyre positions if
  // more than one sample is required in a slow frame.
  function emit(a,y,speed,intensity,type,high){
    let data=past.get(a)
    const s=sin(a.yaw),c=cos(a.yaw),boat=type===3,water=boat||type===0
    const rear=boat?1.38:(a.speed<0?-1:1)*profile(a).base*.5
    const x=a.x-s*rear,z=a.z-c*rear
    if(!data){
      data={x,y,z,excess:0}
      past.set(a,data)
    }
    const dx=x-data.x,dz=z-data.z,dist=Math.hypot(dx,dz)
    if(dist>12)data.excess=0
    else if(dist>.001){
      const step=(high?.33:.52)*(boat?.68:1)*(.87+.32*(1-intensity))
      let along=step-data.excess
      for(;along<=dist;along+=step){
        const u=along/dist
        for(let side=-1;side<=1;side+=2){
          const lateral=side*(boat?.89:profile(a).trans.track*.5)+rand()*.12-.06
          const spread=side*(boat?2.72+rand()*1.85:rand()*1.1+.29)
          const v=pool[index]
          index=(index+1)%capacity
          v.x=data.x+u*dx+c*lateral
          v.z=data.z+u*dz-s*lateral
          v.y=data.y+(y-data.y)*u+(boat?.05:.115)
          const drift=water?a.speed*(boat?.19:.035):a.speed*.13
          v.vx=s*drift+c*spread
          v.vz=c*drift-s*spread
          v.vy=boat?1.65+rand()*2.21:water?.81+rand()*1.75+min(1.6,speed*.045):.46+rand()*.86
          v.life=boat?.39+rand()*.32:water?.31+rand()*.29:.68+rand()*.55
          v.angle=(rand()-.5)*.93
          v.turn=(rand()-.5)*1.3
          v.uv=rand()
          v.power=intensity*(.65+rand()*.51)*(high?.83:1.23)
          v.type=type
          v.age=0
        }
      }
      data.excess=dist-along+step
    }
    data.x=x;data.y=y;data.z=z
  }
  function begin(game){
    const t=game.sim.time
    if(session!==game.sim.starter||t<last||t-last>1){
      reset();session=game.sim.starter
    }
    const dt=max(0,t-last)
    last=t
    for(const v of pool)if(v.age<v.life)v.age+=dt
  }
  function trace(game,a,y,d,q){
    const speed=abs(a.speed),boat=a.kind==='boat',own=a===game.p.vehicle
    if(!own&&(d>(q.mirror?53:33)||!a.occupied))return
    if(!boat&&a.hydro?.wet>.023){
      if(a.hydro.y> -1.04&&speed>1.13)emit(a,0,speed,Math.min(1,speed*.18),3,q.mirror)
      else past.delete(a)
      return
    }
    const dust=!boat&&own&&game.p.offroad
    const mist=game.wetness*smoothstep(speed,3.5,18)
    const smoke=(a.skid||0)*smoothstep(speed,3.5,13)
    const type=boat?3:dust?2:smoke>mist?1:0
    const amount=boat?smoothstep(speed,2.5,13):dust?smoothstep(speed,2.8,15)*(1-game.wetness*.78):max(mist,smoke)
    if(amount<.063){past.delete(a);return}
    emit(a,y,speed,amount,type,q.mirror)
  }
  function draw(day){
    const gain=.22+day*.78
    let n=0
    for(const v of pool){
      if(v.age>=v.life)continue
      const t=v.age,u=t/v.life,smoke=v.type===1,dust=v.type===2,boat=v.type===3
      const water=!smoke&&!dust
      const size=(boat?.48:water?.58:.68)+u*(boat?1.31:water?1.67:2.27)
      const y=v.y+v.vy*t-(boat?4.9:water?3.8:.17)*t*t
      if(y<v.y-.28)continue
      const alpha=v.power*(boat?.69:water?.215:dust?.34:.26)*(1-smoothstep(u,.025,.99))
      origin.setXYZW(n,v.x+v.vx*t,y,v.z+v.vz*t,size)
      const k=gain*(boat?1.12:.72)
      pigment.setXYZW(n,dust?k*.84:k*.87,dust?k*.61:k*.94,dust?k*.39:k,alpha)
      plume.setXYZW(n,water?.57+.24*u:.78+.18*u,v.angle+v.turn*t,v.uv,water?1:0)
      n++
    }
    mesh.visible=n>0
    mesh.geometry.instanceCount=n
    if(n)for(const attr of [origin,pigment,plume]){
      attr.addUpdateRange(0,4*n)
      attr.needsUpdate=true
    }
  }
  return {begin,trace,draw}
}
