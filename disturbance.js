import * as T from 'three'
import {random} from './world.js'
import {swell,waveHeight} from './ocean.js'
const {sin,cos,min,max,abs,hypot,PI}=Math

// Keep short pressure waves and droplets in world space. The only surface
// fragments they touch are those inside the disturbance. No full-screen pass.
export function waterContact(scene,uniforms){
  const count=30,limit=258,r=random(8542),circles=[],drops=[]
  let last,previous=-1,next=0,side=1,session
  const base=new T.PlaneGeometry(2,2,13,13)
  const geo=new T.InstancedBufferGeometry()
  geo.setIndex(base.index)
  geo.setAttribute('position',base.attributes.position)
  const center=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
  const energy=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
  geo.setAttribute('center',center);geo.setAttribute('energy',energy)
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({uniforms,depthWrite:false,transparent:true,side:T.DoubleSide,
    vertexShader:`
      ${swell}
      attribute vec4 center,energy;
      varying vec2 uvLocal,world;
      varying vec4 amp;
      void main(){
        amp=energy;
        uvLocal=position.xy;
        vec2 d=position.xy*center.zw;
        world=center.xy+vec2(d.x*amp.w+d.y*amp.z,d.y*amp.w-d.x*amp.z);
        float height=waves(world).x+.036;
        gl_Position=projectionMatrix*viewMatrix*vec4(world.x,height,world.y,1.);
      }`,
    fragmentShader:`
      varying vec2 uvLocal,world;
      varying vec4 amp;
      uniform sampler2D normals;
      uniform float day,time;
      void main(){
        vec3 grain=texture2D(normals,world*.757+time*.064).rgb;
        float distance=length(uvLocal)+.085*(grain.x-.5);
        float crest=1.-smoothstep(.0,.146,abs(distance-.83));
        float trough=1.-smoothstep(.0,.187,abs(distance-.66));
        float white=(1.-smoothstep(.23,.747,distance))*(1.-amp.x)*grain.z;
        float rim=.68*crest+.25*(1.-smoothstep(.028,.173,abs(distance-.46)));
        float froth=(rim*(.43+.58*grain.z)+1.54*white)*amp.y;
        float dark=trough*.32*amp.y;
        float alpha=min(.92,froth+dark*(1.-froth));
        vec3 color=mix(vec3(.003,.043,.053),vec3(.75,.931,1.),froth/max(.01,alpha));
        gl_FragColor=vec4(color*(.13+.87*day),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}))
  mesh.material.forceSinglePass=true
  mesh.visible=mesh.frustumCulled=false;mesh.renderOrder=2
  mesh.layers.set(1)
  const sprayGeo=new T.BufferGeometry()
  const vertices=new T.BufferAttribute(new Float32Array(limit*3),3)
  const alpha=new T.BufferAttribute(new Float32Array(limit*2),2)
  sprayGeo.setAttribute('position',vertices)
  sprayGeo.setAttribute('drop',alpha)
  const spray=new T.Points(sprayGeo,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec2 drop;
      varying float strength;
      void main(){
        vec4 eye=viewMatrix*vec4(position,1.);
        strength=drop.y;
        gl_PointSize=clamp(drop.x*510./max(.05,-eye.z),1.,19.);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying float strength;
      uniform float day;
      void main(){
        float r=length(gl_PointCoord-.5);
        float sun=1.-smoothstep(.02,.25,length(gl_PointCoord-vec2(.37,.33)));
        gl_FragColor=vec4(vec3(.77,.94,1.)*(.34+.66*day),strength*(1.-smoothstep(.32,.5,r))*(.28+sun+1.4*r));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}))
  spray.visible=spray.frustumCulled=false;spray.renderOrder=4;spray.layers.set(3)
  scene.add(mesh,spray)
  const emit=(x,z,t,yaw,width,length,power,speed,lifetime,n,kick,wet)=>{
    if(circles.length===count)circles.shift()
    circles.push({x,z,t,s:sin(yaw),c:cos(yaw),width,length,power,speed,lifetime})
    if(!n)return
    const y=waveHeight(x,z,t,wet)
    for(let i=0;i<n;i++){
      const angle=r()*PI*2,rad=.23+r()*.72,launch=kick*(.29+r()*.74)
      if(drops.length===limit)drops.shift()
      drops.push({x:x+cos(angle)*rad*width,z:z+sin(angle)*rad*length,y:y+.069,t,
        vx:launch*cos(angle)*.78,vz:launch*sin(angle)*.78,vy:launch*(.66+.68*r()),
        size:.013+.051*r(),life:.16+launch*.188})
    }
  }
  return (g,q,t)=>{
    const p=g.p,moving=p.swim&&!p.swim.submerged,wet=p.mode==='car'&&p.vehicle?.hydro
    if(session!==g.sim.starter||previous>t||t-previous>2.4){
      circles.length=drops.length=0
      last=null;next=t;session=g.sim.starter
    }
    previous=t
    if(g.splash&&g.splash!==last){
      last=g.splash
      const {time,x,z,magnitude:size}=last
      if(t-time<1.1&&t>=time){
        const waterCar=p.mode==='car'
        emit(x,z,time,p.yaw,waterCar?1.21:.43,waterCar?2.02:.416,min(1.74,size+.55),
          1.42+size,1.7,Math.round((q.mirror?102:61)*size),2.53+size*1.5,g.wetness)
      }
    }
    if(t>=next&&(p.wading||moving||wet?.depth&&wet.y> -1.19&&wet.wet>.024)){
      const speed=abs(p.speed),s=sin(p.yaw),c=cos(p.yaw)
      const car=!!wet,radius=car?1:.32
      const push=car?min(1,.23+.13*speed):min(1,.21+speed*.28)
      const yaw=p.yaw
      const stride=car?1.37:.184
      const x=p.x+s*stride,z=p.z+c*stride
      if(!car){
        const reach=moving?.372:.115
        emit(x+c*side*reach,z-s*side*reach,t,yaw,radius,.35,push,.754+speed*.092,1.29,
          speed>.61?11:0,.64+min(1.07,speed*.42),g.wetness)
      }else{
        for(const n of [-1,1])emit(x+c*n*radius,z-s*n*radius,t,yaw,.45,.82,push,1.38,1.421,
          speed>1.6?13:0,min(3.84,.64+speed*.32),g.wetness)
      }
      next=t+(car?.172:moving?.56/(.65+speed*.5):.359/max(1,speed*.54))
      side=-side
    }
    let k=0
    for(let i=circles.length-1;i>=0;i--){
      const a=circles[i],age=t-a.t,fade=age/a.lifetime
      if(fade>=1||hypot(a.x-p.x,a.z-p.z)>66){circles.splice(i,1);continue}
      center.setXYZW(k,a.x,a.z,a.width+a.speed*age,a.length+a.speed*age)
      energy.setXYZW(k++,fade,a.power*(1-fade)**1.36,a.s,a.c)
    }
    geo.instanceCount=k
    mesh.visible=k>0
    if(k)center.needsUpdate=energy.needsUpdate=true
    k=0
    for(let i=drops.length-1;i>=0;i--){
      const a=drops[i],age=t-a.t,h=a.y+age*(a.vy-4.905*age)
      if(age>a.life||h<a.y-.082){drops.splice(i,1);continue}
      vertices.setXYZ(k,a.x+age*a.vx,h,a.z+age*a.vz)
      alpha.setXY(k++,a.size,(1-age/a.life)*.91)
    }
    sprayGeo.setDrawRange(0,k)
    spray.visible=k>0
    if(k)vertices.needsUpdate=alpha.needsUpdate=true
  }
}
