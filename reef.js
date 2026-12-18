import {localWater} from './surfaceView.js'
import * as T from 'three'
import {Masonry} from './districtMesh.js'
import {random} from './world.js'
import {seabed,swell,waveHeight} from './ocean.js'
import {diveSites} from './diveSites.js'
import {texture} from './assets.js'
const {abs,sin,cos,floor,hypot,PI,max,min}=Math
const brass=0xd8a552,oxide=0x934c31,teal=0x32878a,iron=0x3e5554,limestone=0xbda777
const oak=0x896140,blue=0x205889,clay=0xcc7450,ivory=0xffedc4,coal=0x202e31
const sides=[-1,1],tau=2*PI

// Accessories attach to the same skeleton as the moving swimmer. They are
// built only for the player's first swim, outside the crowd geometry pool.
const kitMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.49,metalness:.23,side:T.DoubleSide})
export function swimGear(model,swim){
  if(!swim&&!model.diveKit)return
  if(!model.diveKit){
    const m=new Masonry(),rig=model.rig
    const attach=bone=>{
      const part=new T.Mesh(m.finish(),kitMaterial)
      part.layers.enable(6);part.frustumCulled=false
      rig[bone].add(part);return part
    }
    const fins=sides.map(k=>{
      const corners=[[-.084,-.063,.063],[.084,-.063,.063],[.121,-.187,.653],[-.121,-.187,.653]]
      m.quad(...corners,0x145962)
      m.box(0,-.109,.114,.15,.095,.144,coal,-1,true)
      for(const s of sides){
        m.beam([s*.079,-.058,.076],[s*.122,-.18,.649],.016,0x1a2427)
        m.beam([s*.047,-.078,.168],[s*.059,-.184,.617],.009,0xf9bc43)
      }
      return attach('foot'+k)
    })
    m.box(0,.04,-.104,.273,.412,.151,coal,-1,true)
    for(const s of sides){
      const x=s*.124
      m.beam([x,.116,-.16],[x,.495,-.106],.039,coal)
      m.beam([x,.495,-.106],[s*.142,.511,.052],.034,coal)
      m.beam([s*.142,.511,.052],[x,.167,.139],.036,coal)
      m.beam([x,.167,.139],[x,.116,-.16],.032,coal)
    }
    m.drum(0,.045,-.212,.195,.482,.195,0xfbb938,14)
    m.drum(0,.526,-.212,.195,.056,.195,0xffcc52,14,.43)
    m.drum(0,.58,-.212,.067,.059,.067,0x9eaaa6,9)
    for(const y of [.04,.182,.419])m.drum(0,y,-.212,.212,.054,.212,coal,14)
    m.beam([.011,.606,-.208],[.216,.519,-.111],.016,coal)
    m.beam([.216,.519,-.111],[.169,.551,.132],.016,coal)
    const tank=attach('torso')
    m.box(0,.063,.09,.218,.101,.105,0x0b181c,-1,true)
    m.box(0,.068,.118,.202,.087,.088,0x2f8194,-1,true)
    m.box(0,.073,.161,.018,.079,.01,coal)
    for(const k of sides)m.beam([k*.106,.125,.081],[k*.105,.119,-.083],.019,coal)
    model.diveKit={fins,tank,mask:attach('head')}
  }
  const {fins,tank,mask}=model.diveKit
  for(const fin of fins)fin.visible=!!swim?.fins
  tank.visible=!!swim?.scuba
  mask.visible=!!swim
}

function buoy(m){
  m.drum(0,-.29,0,.571,.43,.571,0xc83621,12,1.45)
  m.drum(0,.14,0,.829,.173,.829,ivory,12,.781)
  m.drum(0,.313,0,.645,.28,.645,0xd83723,12,.38)
  m.drum(0,.58,0,.12,1.27,.12,iron,8)
  m.drum(0,1.79,0,.162,.172,.162,0xffca27,9)
  m.box(.38,1.204,0,.788,.51,.024,0xe52318,-2,true)
  m.beam([.024,1.68,-.021],[.722,1.234,-.021],.059,ivory)
  m.beam([.024,1.68,.021],[.722,1.234,.021],.059,ivory)
}
function jar(m,x,y,z,size,c){
  const tier=(h,dh,w,d,col=c)=>m.drum(x,y+h*size,z,w*size,dh*size,w*size,col,14,d/w)
  tier(0,.27,.18,.49)
  tier(.27,.33,.49,.54)
  tier(.6,.15,.54,.236)
  tier(.75,.21,.236,.197)
  tier(.96,.07,.197,.31)
  tier(.42,.042,.524,.529,brass)
  tier(.54,.037,.536,.54,ivory)
  tier(1.03,.008,.205,.205,coal)
  for(const k of sides){
    m.beam([x+k*.23*size,y+.588*size,z],[x+k*.32*size,y+.86*size,z],.031*size,c)
    m.beam([x+k*.32*size,y+.86*size,z],[x+k*.1*size,y+.94*size,z],.031*size,c)
  }
}
export function artefact(m,id,x,y,z){
  if(!id)jar(m,x,y,z,1.13,blue)
  if(id===1){
    m.drum(x,y,z,.863,.167,.863,brass,16,.78)
    m.drum(x,y+.166,z,.673,.528,.673,brass,16,.772)
    m.drum(x,y+.693,z,.519,.144,.519,brass,16,.38)
    m.drum(x,y+.48,z,.603,.04,.603,oxide,16)
    m.drum(x,y+.83,z,.095,.25,.095,iron)
  }
  if(id===2||id===4){
    m.box(x,y,z,1,.23,.71,oak,-2,true)
    m.beam([x,y+.57,z-.12],[x,y+.57,z+.131],.489,id===4?brass:teal,-2,20,true)
    m.beam([x,y+.57,z+.13],[x,y+.57,z+.16],.409,ivory,-1,24,true)
    for(let i=0;i<12;i++){
      const a=i*PI/6
      m.beam([x+.343*cos(a),y+.57+.343*sin(a),z+.17],
        [x+.291*cos(a),y+.57+.291*sin(a),z+.17],.014,coal)
    }
    m.beam([x,y+.57,z+.186],[x+.164,y+.804,z+.186],.024,oxide)
    m.beam([x,y+.57,z+.186],[x-.179,y+.513,z+.186],.021,iron)
  }
  if(id===3){
    m.drum(x,y,z,.54,.105,.54,blue,18,1.45)
    m.drum(x,y+.1,z,.32,.478,.32,ivory,18,1.78)
    m.drum(x,y+.485,z,.525,.04,.525,blue,18,1.042)
    m.drum(x,y+.574,z,.57,.039,.57,brass,18)
    m.drum(x,y+.61,z,.507,.006,.507,coal,18)
    for(let i=0;i<10;i++){
      const handle=a=>[x+.251+.163*cos(a),y+.347+.17*sin(a),z]
      m.beam(handle(-1.81+i*.37),handle(-1.81+(i+1)*.37),.027,ivory)
    }
  }
}
function ruins(m,id){
  const r=random(8417+id)
  if(id===1){
    for(const k of sides)for(const j of sides){
      const x=3.22*k,z=3.32*j
      const n=j>0?7:11
      for(let i=0;i<n;i++)m.drum(x,-2+i*.663,z,1.09,.64,1.08,i%2?limestone:0x968665,9,.983)
      m.box(x,-2+n*.663,z,1.67,.373,1.67,limestone)
    }
    for(let i=0;i<16;i++){
      const point=a=>[3.19*cos(a),5.632+2.51*sin(a),-3.32]
      m.beam(point(i*PI/16),point((i+1)*PI/16),.534,i%2?limestone:0xa1977c,-1,6,true)
    }
    for(let i=0;i<4;i++)m.box(0,-1.3+i*.239,3.5+i*.39,6,.32,.57,limestone)
    return
  }
  if(id===2){
    const color=0xd99b52
    m.beam([-4,1.46,-6],[-4,.74,4],.946,0xb1baba,-2,12,true)
    m.beam([-4,1.456,-6],[-4,1.76,-9],.491,iron,-2,10,true)
    m.box(-4,1.72,-8.2,4.11,.159,1.24,color,-2,true)
    m.box(-4,1.71,-8.3,.136,1.84,1.398,teal,-2,true)
    m.box(-4,1.886,-1.1,1.417,.849,2.21,teal,-2,true)
    for(const k of sides){
      for(let i=0;i<8;i++){
        const a=i*PI/8
        m.box(-4+k*(i+.5),1.88-i*.071,-1.3+i*.132,1.029,.26,2.28+sin(a)*.24-i*.145,i%5?color:teal,-2,true)
      }
      m.beam([-4+k*.53,1.78,1.86],[-4+k*2,0,1.3],.069,iron)
      m.beam([-4+k*2,.024,-4.2],[-4+k*2,-.083,2.26],.39,teal,-2,8,true)
    }
    m.beam([-4,.74,4],[-4,.74,4.67],.366,teal,-2,9,true)
    for(let n=0;n<3;n++)m.beam([-4,.74,4.5],[-4+cos(n*tau/3+.44)*1.75,.74+sin(n*tau/3+.44)*1.75,4.55],.126,coal)
    return
  }
  const len=id===0?7:11
  const width=t=>.19+3.5*(1-Math.min(1,abs(t/len))**3.31)
  const timber=[0x77563b,0x875e44,0x765b45,0x956b44,0x816b4e]
  const oakTone=()=>timber[floor(r()*timber.length)]
  // Hull strakes and broken timbers follow the moulded outline. The deck
  // straddles the local shingle and the outer planks extend under the sand.
  m.beam([0,-.44,-len-.13],[0,-.44,len+.22],.279,0x61432e)
  for(let j=-len;j<len;j++){
    const a=width(j)
    m.box(0,-.48,j,a*1.91,.467,.163,oakTone(),-1,true)
    for(let k=0;k<4;k++){
      const z=j+k*.25,w=width(z),end=z+.232,h=width(end)
      const x0=-w*(.945+(r()-.5)*.04)
      const x1=w*(j===3?.63:.956)+r()*.09
      const level=.165+r()*.018
      m.quad([x0,level,z],[x0*h/w,level,end],[x1*h/w,level,end],[x1,level,z],oakTone())
      m.quad([x0,level,z],[x1,level,z],[x1,-.042,z],[x0,-.042,z],0x4e3f32)
    }
    for(const k of sides){
      const torn=k>0&&j>=1&&j<5
      const high=torn?.28:.724+r()*(id?1.37:.739)
      const pt=(z,band)=>[k*width(z)*(.87+.044*band),-.453+band*.241,z]
      for(let l=0;l<(torn?3:4+floor(high*2.1));l++){
        const f=pt(j,l),g=pt(j+1,l),i=pt(j+1,l+.971),h=pt(j,l+.971)
        if(!torn&&l>4&&r()<.24){m.quad(f,g,h,null,oakTone());continue}
        m.quad(f,g,i,h,l===4&&j%5?0x316867:oakTone())
      }
      m.beam([k*a*.945,-.34,j],[k*a*1.16,high,j],.103,0x544532,-1,5,true)
      if(!torn&&j%5!==2)m.beam(pt(j,5.31),pt(j+1,5.31),.087,0x9d7c5b)
      for(let n=0;n<(torn?1:5);n++){
        const z=j+r(),x=k*width(z)*1.093
        const c=r(),w=.117+c*.112
        m.drum(x,.72-c*.45,z,w,w*.37,w,c>.5?0x568b59:0x89856c,6,.663)
      }
    }
  }
  for(let i=0;i<9;i++){
    const z=-len+r()*len*2.1,k=r()>.5?1:-1,x=k*(width(z)+.2+r()*.55)
    m.beam([x,-.06,z],[x+k*r()*.7,.061,z+r()*1.62],.117,oakTone(),-1,4,true)
  }
  if(id===4){
    m.box(0,.16,-6.81,5.11,2.4,3.27,teal,-2,true)
    m.drum(-1.53,2.41,-6.87,1.48,4.3,1.48,oxide)
    m.drum(-1.53,6.29,-6.87,1.53,.58,1.53,coal)
    for(const k of sides)for(let i=0;i<16;i++){
      const pt=(a,d=0)=>[k*(4.33+d),1+sin(a)*2.48,-3+cos(a)*2.48]
      m.beam(pt(i*PI/8),pt((i+1)*PI/8),.149,oxide)
      m.beam([k*4.33,1,-3],pt(i*PI/8),.091,iron)
      m.beam(pt(i*PI/8,-.521),pt(i*PI/8,.521),.136,oak)
    }
  }else if(id===3){
    m.beam([-2,-.155,-6],[1.5,7.7,-4],.181,oak)
    m.beam([-4.1,5.13,-4.4],[5.22,6.31,-4.4],.113,oak)
    for(const k of sides)m.beam([k*3.37,.56,-7],[1.5,7.7,-4],.048,coal)
    for(let i=0;i<12;i++)m.box(-2.29+i%4*1.412,-.34,5.5+floor(i/4)*1.241,1.28,1.239,1.128,i%3?oak:0xb67f5e)
  }else{
    for(let i=0;i<13;i++){
      const a=i*2.4,d=1.1+.57*cos(i*7.2)
      jar(m,-.67+d*cos(a),.153,3.05+sin(a)*2.23,.53+r()*.54,i%2?clay:0xc39167)
    }
    m.beam([-2.16,.12,-3.64],[-3.41,2.36,1.31],.143,0x605139)
    m.beam([-2.19,.12,-3.64],[-3.85,.91,-4.37],.139,0x423729)
    for(let j=0;j<4;j++)for(let i=0;i<6;i++){
      const p=k=>[1.13+k*.32,.186+j*.07+.051*sin(k+.53*j),-1.35+.131*j+.38*cos(k*.8)]
      m.beam(p(i),p(i+1),.039,0x827159)
    }
  }
}

function abyssMaterial(uniforms,plants=false,wreck=false){
  return new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexColors:true,
    defines:{FOLIAGE:plants?1:0,FINDS:wreck?1:0},
    vertexShader:`
      varying vec3 pos,vColor,dir;
      uniform float time;
      void main(){
        vColor=color;
        pos=(modelMatrix*vec4(position,1.)).xyz;
        dir=normalize(mat3(modelMatrix)*normal);
        #if FOLIAGE
          pos.x+=pow(max(uv.y,0.),1.7)*.343*sin(1.36*time+position.z*.5+position.x*.46);
          vColor*=.36+.81*uv.y;
        #endif
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      uniform sampler2D bottom,lightMap;
      uniform vec3 murk;
      uniform vec4 shade;
      uniform float time,day;
      varying vec3 pos,vColor,dir;
      void main(){
        vec2 uv=pos.xz+vec2(.16,.288)*pos.y;
        vec3 tex=texture2D(bottom,uv*.18).rgb;
        vec3 variation=texture2D(lightMap,uv*.058).rgb;
        float a=texture2D(lightMap,uv*.138+time*.024+variation.xy*.19).b;
        float b=texture2D(lightMap,uv*.219-vec2(.027,.015)*time).b;
        float caustic=pow(.55*a+.46*b,.69)*.69+smoothstep(.43,.81,.71*a+.43*b);
        vec3 eye=pos-cameraPosition;
        float d=length(eye);
        vec3 ray=eye/max(.02,d);
        float up=max(.0,dot(dir,normalize(vec3(.34,1.,-.26))));
        float solar=day*exp(.086*min(0.,pos.y))*(.27+.83*up);
        vec3 sand=vColor*mix(.54,1.56,tex.g)*(.63+.48*variation.x);
        #if FINDS
          float stain=smoothstep(.28,.66,variation.y+tex.g*.12);
          sand=mix(sand,sand*vec3(.42,.78,.54),.65*stain);
          sand*=.73+.41*abs(dir.y)+.24*up;
        #else
          float occlusion=length((pos.xz-shade.xy)*shade.zw);
          sand*=.54+.42*smoothstep(.74,1.41,occlusion);
        #endif
        vec3 lit=sand*(vec3(.08,.21,.245)+solar*vec3(.63,.96,1.06)*(.48+1.84*caustic));
        // Red wavelengths are absorbed close to the surface. A narrow
        // dive light returns colour to objects immediately ahead.
        vec3 extinction=exp(-vec3(.148,.054,.041)*d);
        float focus=smoothstep(.57,1.,dot(ray,normalize(-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]))));
        lit+=sand*(.36+.92*focus)/(1.+d*d*.072);
        vec3 result=mix(murk,lit,extinction);
        gl_FragColor=vec4(result,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`})
}
function reef(scene,uniforms){
  const bed=new T.Mesh(new T.BufferGeometry(),abyssMaterial(uniforms))
  const grass=new T.Mesh(new T.BufferGeometry(),abyssMaterial(uniforms,true))
  for(const a of [bed,grass]){a.layers.set(6);scene.add(a)}
  let x=Infinity,z=Infinity
  return p=>{
    if(abs(p.x-x)<13&&abs(p.z-z)<13)return
    x=Math.round(p.x/16)*16;z=Math.round(p.z/16)*16
    const m=new Masonry(),foliage=new Masonry()
    const C=(i,j)=>[i,seabed(i,j),j]
    const points=[]
    for(let j=-56;j<=56;j+=4)for(let i=-56;i<=56;i+=4)points.push(C(x+i,z+j))
    for(let j=-56,k=0;j<56;j+=4,k++)for(let i=-56;i<56;i+=4,k++){
      const a=points[k],b=points[k+1],c=points[k+29],d=points[k+30]
      m.quad(a,c,b,null,0xd5b987)
      m.quad(b,c,d,null,0xd5b987)
      const r=random(893+Math.imul(x+i,37891)+Math.imul(z+j,3953))
      if(a[1]>-1.65||r()<.49)continue
      const u=a[0]+r()*4,v=a[2]+r()*4
      if(diveSites.some(o=>hypot(o.x-u,o.z-v)<3.23))continue
      if(r()<.32){
        const w=.47+r()*2.63
        m.drum(u,seabed(u,v)-w*.45,v,w*1.23,w*.98,w*(.73+r()*.63),r()<.58?0x596354:0x957f59,7,.52)
      }
      const tall=r()>.61,h=tall?1.65:.86
      for(let n=0;n<(tall?26:12);n++){
        const X=u+(r()-.5)*3.1,Z=v+(r()-.5)*3.1,Y=seabed(X,Z)-.08
        const a=r()*tau,width=.054+r()*.119,b=.28+r()*h
        const c=X+r()*.438-.09,d=Z+r()*.25
        foliage.quad([X-width*cos(a),Y,Z-width*sin(a)],[X+width*cos(a),Y,Z+width*sin(a)],
          [c+.024*cos(a),Y+b,d+.024*sin(a)],[c-.024*cos(a),Y+b,d-.024*sin(a)],
          r()<.4?0x94ad45:0x367a54)
      }
    }
    bed.geometry.dispose();grass.geometry.dispose()
    bed.geometry=m.finish();grass.geometry=foliage.finish()
  }
}
function upperSurface(scene,uniforms){
  const plane=new T.PlaneGeometry(130,130,68,68).rotateX(-PI/2)
  const water=new T.Mesh(plane,new T.ShaderMaterial({
    side:T.DoubleSide,uniforms,
    vertexShader:`
      ${swell}
      ${localWater}
      varying vec3 world;
      varying vec2 grad;
      void main(){
        world=position;
        world.xz+=floor(cameraPosition.xz);
        vec3 wave=waves(world.xz)+disturbanceAt(world.xz).xyz;
        world.y=wave.x;
        grad=wave.yz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform vec3 murk;
      uniform float day,time;
      uniform sampler2D lightMap;
      varying vec3 world;
      varying vec2 grad;
      void main(){
        vec2 n=texture2D(lightMap,world.xz*.095+time*.032).xy-.5;
        vec3 ray=normalize(world-cameraPosition);
        float gap=dot(ray,normalize(vec3(-grad.x-.41*n.x,1.,-grad.y-.41*n.y)));
        float d=length(cameraPosition-world);
        float light=smoothstep(.56,.78,gap);
        float shine=pow(max(0.,dot(ray,normalize(vec3(.45,1.,.09)))),22.);
        vec3 c=mix(murk,vec3(.19,.65,.66),.23+light*.77);
        c+=shine*vec3(1.,1.,.89)*max(0.,gap);
        gl_FragColor=vec4(mix(c*(.14+.86*day),murk,smoothstep(3.,43.,d)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  water.layers.set(6);water.frustumCulled=false
  scene.add(water)
}
function silt(scene,uniforms){
  const rnd=random(47121),geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:3*1160},rnd),3))
  const points=new T.Points(geo,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float time;
      varying float fade;
      void main(){
        vec3 delta=mod(position*18.+time*vec3(.049,.073,.023)-cameraPosition,18.)-9.;
        vec4 eye=viewMatrix*vec4(cameraPosition+delta,1.);
        fade=.27*(1.-smoothstep(4.,9.,length(delta)));
        gl_PointSize=min(5.,.95+4./max(.14,-eye.z));
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying float fade;
      void main(){
        gl_FragColor=vec4(.68,.936,1.,fade*(1.-smoothstep(.13,.51,length(gl_PointCoord-.5))));
      }`
  }))
  points.layers.set(6);points.frustumCulled=false
  scene.add(points)
}
function fishSchool(scene){
  const m=new Masonry(),count=46
  const rings=[[-.286,.011,.014],[-.178,.033,.05],[-.065,.054,.102],[.049,.061,.128],[.165,.049,.088],[.247,.012,.011]]
  for(let i=1;i<rings.length;i++)for(let j=0;j<10;j++){
    const p=([z,w,h],k)=>[w*sin(k*PI/5),h*cos(k*PI/5),z]
    m.quad(p(rings[i-1],j),p(rings[i-1],j+1),p(rings[i],j+1),p(rings[i],j),
      j===2||j===7?0x98e8df:j<2||j>7?0x265c78:0xbdbea1)
  }
  for(const k of sides){
    m.quad([0,-.027,-.235],[0,.027,-.235],[0,k*.106,-.352],null,0xdca655)
    m.beam([k*.038,.024,.169],[k*.052,.024,.169],.015,coal,-1,6,true)
    m.quad([k*.05,.009,.09],[k*.048,-.035,.043],[k*.136,-.041,-.086],null,0xa8a675)
  }
  m.quad([0,.094,.106],[0,.173,-.118],[0,.065,-.14],null,teal)
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const time={value:0}
  mat.onBeforeCompile=shader=>{
    shader.uniforms.swimTime=time
    shader.vertexShader='uniform float swimTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      'vec3 transformed=position; transformed.x+=.089*pow(max(.0,-position.z*3.),1.5)*sin(12.*swimTime+position.z*12.+instanceMatrix[3].z);')
  }
  const fish=new T.InstancedMesh(m.finish(),mat,count),dummy=new T.Object3D()
  fish.frustumCulled=false;fish.layers.set(6)
  scene.add(fish)
  let x=Infinity,z=Infinity,y,then=0
  return(p,t)=>{
    time.value=t
    if(hypot(x-p.x,z-p.z)>22){x=p.x;z=p.z;y=p.swim.head}
    y+=Math.min(1,Math.max(0,t-then)*.68)*(p.swim.head-y)
    then=t;fish.count=0
    for(let i=0;i<count;i++){
      const school=floor(i/12)
      const a=t*(school%2?.176:.216)+school*1.581+i%12*.052
      const rad=6.32+1.7*sin(i*65)+.85*cos(.396*t+i)
      let u=x+cos(a)*rad+1.26*sin(i*12),v=z+sin(a)*rad+1.13*cos(i*72)
      const near=Math.max(0,3.2-hypot(u-p.x,v-p.z))
      u+=near*cos(a);v+=near*sin(a)
      const Y=min(-.838,y-.4+.746*sin(4*i)+.43*sin(1.06*t+i*.58)+school*.468)
      if(Y<seabed(u,v)+.8)continue
      dummy.position.set(u,Y,v)
      dummy.rotation.set(-.147*cos(t+i),-a,.103*sin(t+i),'YXZ')
      dummy.scale.setScalar(.97+.319*sin(i*7))
      dummy.updateMatrix()
      fish.setMatrixAt(fish.count++,dummy.matrix)
    }
    fish.instanceMatrix.needsUpdate=true
  }
}

export function marineLife(scene,game){
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.74,metalness:.16})
  const m=new Masonry()
  function mesh(geometry,layer=6,material=mat){
    const a=new T.Mesh(geometry,material)
    a.layers.set(layer);scene.add(a);return a
  }
  buoy(m)
  const marker=m.finish(),rope=new T.CylinderGeometry(.024,.034,1,6),lineMat=new T.MeshBasicMaterial({color:0xfde4a9})
  const gold=new T.MeshStandardMaterial({vertexColors:true,emissive:0x73420b,roughness:.34,metalness:.4,side:T.DoubleSide})
  const entries=diveSites.map(site=>{
    const flag=mesh(marker,0)
    flag.layers.enable(6)
    const line=mesh(rope,6,lineMat)
    return {site,flag,line}
  })
  let uniforms,plants,school,weathered
  function setup(){
    uniforms={...game.world.surfaceView.uniforms,time:{value:0},rain:{value:0},day:{value:1},murk:{value:new T.Color(0x085467)},
      bottom:{value:texture('beach')},lightMap:{value:game.world.seaTexture}}
    uniforms.shade={value:new T.Vector4(0,0,1,1)}
    weathered=abyssMaterial(uniforms,false,true)
    plants=reef(scene,uniforms)
    school=fishSchool(scene)
    upperSurface(scene,uniforms)
    silt(scene,uniforms)
    for(const a of scene.children)if(a.isLight)a.layers.enable(6)
  }
  return function(focus,t,renderer,camera,quality){
    const {p}=game,submerged=p.swim?.submerged&&p===focus
    if(submerged){
      if(!uniforms)setup()
      game.world.surfaceView.update(game.sim.water)
      uniforms.shade.value.set(0,0,1,1)
    }
    for(const item of entries){
      const {site,flag,line}=item
      const {x,z,y,id}=site,dist=hypot(x-focus.x,z-focus.z)
      flag.visible=dist<quality.range*.91
      line.visible=dist<57
      if(item.shell)item.shell.visible=item.art.visible=false
      if(!flag.visible)continue
      const level=waveHeight(x,z,t,game.wetness,game.sim.water)
      flag.position.set(x,level,z)
      flag.rotation.set(.089*sin(t*1.7+id),t*.14,.125*sin(t*1.5-.76))
      line.position.set(x,(y+level)*.5,z)
      line.scale.y=level-y
      if(!submerged||dist>54)continue
      uniforms.shade.value.set(x,z,1/4.51,id===0?1/7.7:1/11)
      if(!item.shell){
        ruins(m,id)
        item.shell=mesh(m.finish(),6,weathered)
        item.shell.position.set(x,y,z)
        const normal=new T.Vector3(-site.dx,1,-site.dz).normalize()
        item.shell.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),normal)
        artefact(m,id,0,0,0)
        item.art=mesh(m.finish(),6,gold)
        const bed=id===2||id===1?.014:.18
        item.art.position.set(.746,bed,-.317).applyQuaternion(item.shell.quaternion).add(item.shell.position)
        item.art.quaternion.copy(item.shell.quaternion)
      }
      item.shell.visible=true
      item.art.visible=!game.life?.record.finds.includes(id)
    }
    if(!submerged)return false
    uniforms.time.value=t
    uniforms.day.value=game.daylight
    uniforms.rain.value=game.wetness
    const deep=uniforms.murk.value.set(0x0d7884).multiplyScalar((.32+.68*game.daylight)*Math.exp(-p.swim.depth*.061))
    plants(p);school(p,t)
    const oldFog=scene.fog,bg=scene.background,mask=camera.layers.mask
    const near=1.54,far=(43-game.wetness*10)*(1-min(.348,p.swim.depth*.016))
    scene.fog=new T.Fog(deep,near,far)
    scene.background=deep
    camera.layers.set(6)
    try{renderer.render(scene,camera)}finally{
      camera.layers.mask=mask;scene.fog=oldFog;scene.background=bg
    }
    return true
  }
}
