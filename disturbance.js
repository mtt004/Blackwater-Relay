import * as T from 'three'
import {responses,radii,times,kernels,unscale} from './capillary.js'
import {gravity} from './ocean.js'

const {min,max}=Math

// Sum the calculated wave packets in world coordinates, in one instanced
// pass. Using the same radial response for CPU samples and for the surface
// keeps heights and slopes consistent, including at crossing wave fronts.
function rippleView(uniforms){
  const capacity=196,clear=new T.Color(),scene=new T.Scene(),camera=new T.Camera()
  const pos=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
  const mode=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
  const geo=new T.InstancedBufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  geo.setIndex([0,1,2,0,2,3])
  geo.setAttribute('footprint',pos)
  geo.setAttribute('mode',mode)
  const shape={value:null}
  const material=new T.ShaderMaterial({
    uniforms:{shape},depthTest:false,depthWrite:false,transparent:true,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,
    blendEquation:T.AddEquation,
    vertexShader:`
      attribute vec4 footprint,mode;
      varying vec2 local;
      varying vec4 band;
      void main(){
        local=position.xy*footprint.w;
        band=mode;
        gl_Position=vec4(footprint.xy+position.xy*footprint.z,0.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D shape;
      varying vec2 local;
      varying vec4 band;
      void main(){
        float r=length(local);
        if(r>=1.)discard;
        float u=(sqrt(.0625+3.*r)-.25)/1.5;
        vec2 st=vec2((.5+u*${radii-1}.)/${radii}.,band.x);
        vec4 response=texture2D(shape,st);
        vec2 value=(response.rb*(256.*255.)+response.ga*255.-32768.)/131072.;
        value*=band.y*min(1.,(1.-r)*4.);
        vec3 delta=vec3(value.x*band.z*8.,value.y*local/max(r,.00001));
        // Signed additive blending also on devices with RGBA8 targets.
        float offset=max(0.,-min(delta.x,min(delta.y,delta.z)));
        gl_FragColor=vec4(delta+offset,offset);
      }`
  })
  const patch=new T.Mesh(geo,material)
  patch.frustumCulled=false
  scene.add(patch)
  let previous=-1,field,target
  return (renderer,impacts,q)=>{
    const area=uniforms.impactArea.value
    if(!impacts?.waves.length){area.z=0;return}
    const side=q.economy?224:q.shadow<=1024?448:q.shadow<=2048?672:896
    if(previous===impacts.revision&&field===impacts&&target?.width===side)return
    if(!target){
      const table=shape.value=new T.DataTexture(responses(),radii,times*kernels.length,T.RGBAFormat)
      table.magFilter=table.minFilter=T.LinearFilter
      table.needsUpdate=true;table.name='Impulse responses'
      target=new T.WebGLRenderTarget(side,side,{depthBuffer:false})
      target.texture.name='Local capillary surface'
      uniforms.impactMap.value=target.texture
    }
    if(target.width!==side)target.setSize(side,side)
    field=impacts;previous=field.revision
    const {time,x,z,width}=field
    area.set(x-width*.5,z-width*.5,1/width,width/side)
    let count=0
    for(const a of field.waves){
      const age=time-a.t,fraction=age/a.life
      if(fraction<=0||fraction>=1||count>=capacity)continue
      // Trim overdraw ahead of the fastest energetic modes.
      const extent=min(a.radius,5.6*a.a+age*(.66+Math.sqrt(gravity*a.a)*1.39))
      const row=a.layer*times+unscale(fraction)*(times-1)+.5
      pos.setXYZW(count,(a.x-x)*2/width,(a.z-z)*2/width,extent*2/width,extent/a.radius)
      mode.setXYZW(count,row/(times*kernels.length),a.amplitude*min(1,(1-fraction)*4),a.a,0)
      count++
    }
    geo.instanceCount=count
    pos.needsUpdate=mode.needsUpdate=true
    const last=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
    renderer.getClearColor(clear)
    try{
      renderer.setClearColor(0,0)
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
    }finally{
      renderer.setClearColor(clear,alpha)
      renderer.setRenderTarget(last)
    }
  }
}

export function waterContact(scene,uniforms){
  const paint=rippleView(uniforms),limit=366
  const sprayGeo=new T.BufferGeometry()
  const vertices=new T.BufferAttribute(new Float32Array(limit*3),3)
  const alpha=new T.BufferAttribute(new Float32Array(limit*3),3)
  sprayGeo.setAttribute('position',vertices)
  sprayGeo.setAttribute('drop',alpha)
  const spray=new T.Points(sprayGeo,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 drop;
      varying vec2 shape;
      void main(){
        vec4 eye=viewMatrix*vec4(position,1.);
        shape=drop.yz;
        gl_PointSize=clamp(drop.x*570./max(.05,-eye.z),1.,21.);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 shape;
      uniform float day;
      void main(){
        vec2 q=gl_PointCoord-.5;
        if(shape.y>.5)q.x=(q.x-q.y*.173)*9.;
        float r=length(q);
        if(r>.5)discard;
        float sun=1.-smoothstep(.02,.25,length(q+vec2(.13,.17)));
        gl_FragColor=vec4(vec3(.77,.94,1.)*(.34+.66*day),shape.x*(1.-smoothstep(.3,.5,r))*(.31+sun+1.3*r));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}))
  spray.visible=spray.frustumCulled=false;spray.renderOrder=4;spray.layers.set(3)
  scene.add(spray)
  return (renderer,g,q,t)=>{
    const w=g.sim.water?.impacts
    paint(renderer,w,q)
    let k=0
    if(w){
      const dt=min(.034,max(0,t-w.time))
      for(const list of [w.drops,w.showers]){
        const falling=list===w.showers
        for(const a of list){
          if(k>=limit)break
          vertices.setXYZ(k,a.x+a.vx*dt,a.y+a.vy*dt-(falling?0:.5*gravity*dt*dt),a.z+a.vz*dt)
          const size=falling?-a.vy*.014:a.d*1.96
          alpha.setXYZ(k++,size,falling?.34*g.wetness:.87,falling?1:0)
        }
      }
    }
    sprayGeo.setDrawRange(0,k)
    spray.visible=k>0&&uniforms.showFoam.value>0
    if(k)vertices.needsUpdate=alpha.needsUpdate=true
  }
}
