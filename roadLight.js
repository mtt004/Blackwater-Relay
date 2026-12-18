import * as T from 'three'

const {sin,cos,abs,min}=Math
const span=112
const uniforms={
  mobileMap:{value:null},
  mobileField:{value:new T.Vector3()}
}

// Project light onto the same surfaces that receive sun and shop lighting.
// A world-space atlas follows the player, so a beam crosses a sloping street,
// painted lines, kerbs and a shop wall without floating above the pavement.
export function trafficLighting(shader){
  Object.assign(shader.uniforms,uniforms)
  shader.fragmentShader=`
    uniform sampler2D mobileMap;
    uniform vec3 mobileField;
    vec3 trafficAt(vec2 point){
      if(mobileField.z==0.)return vec3(0.);
      vec2 uv=(point-mobileField.xy)*mobileField.z;
      float fade=1.-smoothstep(.41,.499,max(abs(uv.x),abs(uv.y)));
      return textureLod(mobileMap,uv+.5,0.).rgb*fade;
    }
  `+shader.fragmentShader
}

export function roadLight(){
  const field=uniforms.mobileField.value
  const camera=new T.OrthographicCamera(),stamp=new T.Object3D(),tint=new T.Color()
  const geometry=new T.PlaneGeometry(1,1)
  // One instance is one light distribution. The third matrix column stores
  // the type of lens, leaving the first two axes for width and direction.
  const material=new T.ShaderMaterial({
    vertexShader:`
      varying vec2 at;
      varying vec3 radiance;
      varying float shape;
      void main(){
        at=uv;
        radiance=instanceColor;
        shape=instanceMatrix[2].z;
        vec2 point=(instanceMatrix*vec4(position.xy,0.,1.)).xy;
        gl_Position=vec4(point,0.,1.);
      }
    `,
    fragmentShader:`
      varying vec2 at;
      varying vec3 radiance;
      varying float shape;
      void main(){
        vec2 p=at*2.-1.;
        float r2=dot(p,p);
        float weight=exp(-4.7*r2)*(1.-smoothstep(.6,1.,r2));
        if(shape>.5){
          float v=at.y;
          float width=.19+.81*v;
          float u=abs(p.x)/width;
          float core=1.-smoothstep(.12,.96,u);
          float profile=smoothstep(0.,.12,v)*(1.-smoothstep(.14,1.,v));
          weight=profile*core*(1.-v*.6);
        }
        gl_FragColor=vec4(radiance*weight,1.);
      }
    `,transparent:true,blending:T.AdditiveBlending,toneMapped:false,depthTest:false,depthWrite:false
  })
  const patches=new T.InstancedMesh(geometry,material,256)
  patches.frustumCulled=false
  patches.instanceMatrix.setUsage(T.DynamicDrawUsage)
  let target
  function pool(x,z,yaw,width,length,colour,energy,cone=0){
    if(energy<.001||patches.count>=patches.instanceMatrix.count)return
    const scale=2/span
    stamp.position.set((x-field.x)*scale,(z-field.y)*scale,0)
    stamp.rotation.z=-yaw
    stamp.scale.set(width*scale,length*scale,cone)
    stamp.updateMatrix()
    patches.setMatrixAt(patches.count,stamp.matrix)
    patches.setColorAt(patches.count++,tint.set(colour).multiplyScalar(energy))
  }
  return (renderer,game,p,q)=>{
    const dusk=1-T.MathUtils.smoothstep(game.daylight,.14,.57),wet=game.wetness
    const size=q.economy?160:q.mirror?512:320,snap=span/size
    field.set(Math.round(p.x/snap)*snap,Math.round(p.z/snap)*snap,0)
    patches.count=0
    for(const a of game.sim.cars){
      if((!a.occupied&&!a.siren)||!(dusk||a.braking||a.siren))continue
      const {x,z,yaw}=a
      if(abs(x-p.x)>span*.5+8||abs(z-p.z)>span*.5+8)continue
      const s=sin(yaw),c=cos(yaw),owned=a===game.p.vehicle
      if(dusk&&a.occupied){
        const d=owned?5.35:10.35
        pool(x+s*d,z+c*d,yaw,owned?6.4:12.4,d*2-3.86,0xfff1db,(owned?.22:.63)*dusk,1)
      }
      if(a.braking||dusk&&a.occupied){
        const tail=(a.braking?.34+.52*dusk:.28*dusk)*(.69+.31*wet)
        for(const side of [-.62,.62]){
          const d=2.62+wet*.52
          pool(x-s*d+c*side,z-c*d-s*side,yaw,2.5,3.1+wet*3.25,0xff2314,tail)
        }
      }
      if(a.siren){
        const pulse=sin(game.sim.time*19)
        const side=pulse>0?1:-1
        pool(x+c*side*.73,z-s*side*.73,yaw,18.5,17.2,side>0?0x206bff:0xff251a,
          min(1,abs(pulse)*2)*(.33+.55*dusk))
      }
    }
    if(!patches.count)return
    target??=new T.WebGLRenderTarget(size,size,{depthBuffer:false})
    target.setSize(size,size)
    uniforms.mobileMap.value=target.texture
    field.z=1/span
    patches.instanceColor.needsUpdate=patches.instanceMatrix.needsUpdate=true
    const old=renderer.getRenderTarget(),refresh=renderer.shadowMap.needsUpdate
    renderer.shadowMap.needsUpdate=false
    try{
      renderer.setRenderTarget(target)
      renderer.render(patches,camera)
    }finally{
      renderer.setRenderTarget(old)
      renderer.shadowMap.needsUpdate=refresh
    }
  }
}
