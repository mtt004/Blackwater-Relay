import * as T from 'three'

// The vertex shader, water lighting, submerged camera and hull contact
// shadows all read the very same height field as the buoyancy integrator.
export const localWater=`
  uniform sampler2D localLevel,channelLevel,impactMap;
  uniform vec4 impactArea;
  vec3 fineWater(vec2 world){
    vec2 uv=(world-impactArea.xy)*impactArea.z;
    float edge=max(abs(uv.x-.5),abs(uv.y-.5));
    if(impactArea.z==0.||edge>=.5)return vec3(0.);
    vec4 value=textureLod(impactMap,uv,0.);
    return (value.rgb-value.aaa)*vec3(.125,1.,1.)*(1.-smoothstep(.41,.5,edge));
  }
  uniform vec4 localBounds,channelBounds;
  uniform sampler2D localFlow,channelFlow;
  vec4 flowLayer(sampler2D data,vec2 world,vec4 area){
    vec2 uv=(world-area.xy)*area.z;
    if(area.z==0.||any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return vec4(0.);
    vec4 a=textureLod(data,uv,0.);
    return vec4(a.r,(a.gb*255.-128.)/42.,a.a);
  }
  vec4 surfaceFlow(vec2 world){
    return flowLayer(localFlow,world,localBounds)+flowLayer(channelFlow,world,channelBounds);
  }
  vec4 readLevel(sampler2D fieldMap,vec4 area,vec2 world){
    vec2 uv=(world-area.xy)*area.z;
    if(area.z==0.||any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return vec4(0.);
    vec4 sampleAt=textureLod(fieldMap,uv,0.);
    vec3 value=(sampleAt.rgb*255.-128.)/127.;
    return vec4(value.x*area.w,value.yz,sampleAt.a);
  }
  vec4 disturbanceAt(vec2 world){
    return vec4(fineWater(world),0.)+readLevel(localLevel,localBounds,world)+readLevel(channelLevel,channelBounds,world);
  }
`

export function surfaceView(){
  const uniforms={impactMap:{value:null},impactArea:{value:new T.Vector4(0,0,0,0)}}
  function layer(mapName,areaName,amplitude,flowName){
    const flow=uniforms[flowName]={value:null}
    const map=uniforms[mapName]={value:null}
    const area=uniforms[areaName]={value:new T.Vector4(0,0,0,0)}
    let last,revision
    return grid=>{
      if(grid===last&&(!grid||grid.revision===revision))return
      if(!grid){
        if(map.value){map.value.dispose();map.value=null}
        if(flow.value){flow.value.dispose();flow.value=null}
        area.value.z=0
        last=null
        return
      }
      const data=grid.encode(amplitude)
      if(grid!==last){
        map.value?.dispose()
        const texture=map.value=new T.DataTexture(data,grid.n,grid.n,T.RGBAFormat)
        texture.magFilter=texture.minFilter=T.LinearFilter
        texture.name=mapName
        flow.value?.dispose()
        const movement=flow.value=new T.DataTexture(grid.flowPacket,grid.n,grid.n,T.RGBAFormat)
        movement.magFilter=movement.minFilter=T.LinearFilter;movement.name=flowName
        last=grid
      }
      revision=grid.revision
      map.value.needsUpdate=flow.value.needsUpdate=true
      area.value.set(grid.x-grid.dx*.5,grid.z-grid.dx*.5,1/(grid.n*grid.dx),amplitude)
    }
  }
  const detail=layer('localLevel','localBounds',.93,'localFlow'),channel=layer('channelLevel','channelBounds',2.92,'channelFlow')
  return {uniforms,update(water){detail(water?.detail);channel(water?.broad)}}
}

// Selective transmission. Draw only the nearby swimmer, immersed vehicles
// and marine life. Keep the rest of the world and the water out of this pass.
export function transmissionPass(uniforms){
  const matrix=new T.Matrix4(),clip=new T.Vector3(),colour=new T.Color()
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
  target.texture.name='Submerged colour'
  target.depthTexture.name='Submerged depth'
  Object.assign(uniforms,{wetMatrix:{value:matrix},wetClip:{value:clip},
    wetColour:{value:target.texture},wetDepth:{value:target.depthTexture}})
  return (renderer,camera,scene,q,game)=>{
    clip.z=0
    if(game.p.swim?.submerged||camera.position.y>18)return
    if(!game.sim.water?.bodies.detail.length&&!game.sim.water?.bodies.broad.length)return
    const width=Math.min(renderer.domElement.width,q.economy?320:q.mirror?960:610)
    target.setSize(width,Math.max(1,Math.round(width/camera.aspect)))
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    clip.set(camera.near,camera.far,1)
    const previous=renderer.getRenderTarget(),mask=camera.layers.mask,bg=scene.background
    const alpha=renderer.getClearAlpha(),shadow=renderer.shadowMap.needsUpdate
    renderer.getClearColor(colour)
    for(const a of scene.children)if(a.isLight)a.layers.enable(7)
    camera.layers.set(7);scene.background=null
    renderer.shadowMap.needsUpdate=false
    try{
      renderer.setRenderTarget(target)
      renderer.setClearColor(0,0)
      renderer.render(scene,camera)
    }finally{
      renderer.setRenderTarget(previous)
      renderer.setClearColor(colour,alpha)
      renderer.shadowMap.needsUpdate=shadow
      scene.background=bg;camera.layers.mask=mask
    }
  }
}
