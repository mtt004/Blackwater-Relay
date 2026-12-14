import * as T from 'three'

// The main image stays in linear light until the last pass. Reconstruct the
// visible surfaces from its depth buffer instead of drawing a normals pass.
const vertexShader=`
  varying vec2 coord;
  void main(){
    coord=position.xy*.5+.5;
    gl_Position=vec4(position.xy,0.,1.);
  }
`

const depth=`
  varying vec2 coord;
  uniform sampler2D imageMap,depthMap;
  uniform vec2 clipRange,pixel;
  uniform float night;
  float depthAt(vec2 uv){
    float z=textureLod(depthMap,uv,0.).r;
    return clipRange.x/(1.-z*(1.-clipRange.x/clipRange.y));
  }
`

const ambient=`
  ${depth}
  uniform vec2 tangent;
  vec3 surface(vec2 uv){
    return vec3((uv*2.-1.)*tangent,-1.)*depthAt(uv);
  }
  vec3 slope(vec3 centre,vec2 stepSize){
    vec3 a=surface(coord+stepSize)-centre;
    vec3 b=centre-surface(coord-stepSize);
    return abs(a.z)<abs(b.z)?a:b;
  }
  float contact(vec3 centre){
    float d=-centre.z;
    if(d>87.)return 1.;
    vec3 dx=slope(centre,vec2(pixel.x,0.)),dy=slope(centre,vec2(0.,pixel.y));
    vec3 normal=normalize(cross(dx,dy));
    float size=min(.54+d*.018,1.65);
    vec2 radius=min(vec2(.105),.5*size/(d*tangent));
    // A stable interleaved gradient rotates the spiral in pixel space.
    float a=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    vec2 dir=vec2(cos(a),sin(a));
    float sum=0.;
    for(int j=0;j<TAPS;j++){
      float r=(float(j)+.75)/float(TAPS);
      vec2 sampleUV=coord+radius*dir*r;
      vec3 v=surface(sampleUV)-centre;
      float d2=dot(v,v)+.00001;
      float angular=max(0.,(dot(normal,v)-.008)*inversesqrt(d2)-.072);
      sum+=angular*max(0.,1.-d2/(size*size));
      dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
    }
    return 1.-min(.59,sum*(2.84/float(TAPS)))*(1.-smoothstep(43.,87.,d));
  }
  void main(){
    float occlusion=contact(surface(coord));
    vec3 light=texture2D(imageMap,coord).rgb;
    float peak=max(light.r,max(light.g,light.b));
    float limit=mix(1.36,.48,night);
    vec3 bright=light*clamp((peak-limit)/max(peak,.001),0.,1.);
    gl_FragColor=vec4(min(bright,vec3(4.)),occlusion);
  }
`

// Broaden just the highlights, keeping fine road and masonry detail sharp.
const spread=`
  varying vec2 coord;
  uniform sampler2D source;
  uniform vec2 axis;
  void main(){
    vec3 total=.227027*texture2D(source,coord).rgb;
    total+=.316216*(texture2D(source,coord+axis*1.384615).rgb+
                    texture2D(source,coord-axis*1.384615).rgb);
    total+=.070270*(texture2D(source,coord+axis*3.230769).rgb+
                    texture2D(source,coord-axis*3.230769).rgb);
    gl_FragColor=vec4(total,1.);
  }
`

const develop=`
  ${depth}
  uniform sampler2D shading,glow;
  void main(){
    vec3 colour=texture2D(imageMap,coord).rgb;
    float z=depthAt(coord);
    vec4 middle=texture2D(shading,coord);
    float ao=middle.a*2.;
    float weight=2.;
    // Depth weighting keeps the sky and the bright side of silhouettes clean.
    if(z<88.){
      for(int i=0;i<4;i++){
        vec2 corner=vec2(i<2?-1.:1.,i==0||i==2?-1.:1.);
        vec2 uv=coord+pixel*corner*1.69;
        float w=1.-smoothstep(.012,.069,abs(z-depthAt(uv))/z);
        ao+=textureLod(shading,uv,0.).a*w;
        weight+=w;
      }
    }
    float key=smoothstep(.36,1.45,dot(colour,vec3(.213,.715,.072)));
    colour*=mix(ao/weight,1.,key*.71);
    vec2 edge=coord-.5;
    colour*=1.-.18*dot(edge,edge);
    colour+=texture2D(glow,coord).rgb*(.081+night*.21)+middle.rgb*.021;
    gl_FragColor=vec4(colour,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function lens(renderer,taps){
  const gl=renderer.getContext()
  const sampleCounts=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES)||[]
  const samples=sampleCounts.includes(4)?4:sampleCounts.includes(2)?2:0
  const frame=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples,depthTexture:new T.DepthTexture(1,1)})
  const layer=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  const light=layer(),across=layer(),glow=layer()
  const uniforms={
    imageMap:{value:frame.texture},depthMap:{value:frame.depthTexture},shading:{value:light.texture},
    glow:{value:glow.texture},source:{value:null},axis:{value:new T.Vector2()},pixel:{value:new T.Vector2()},
    clipRange:{value:new T.Vector2()},tangent:{value:new T.Vector2()},night:{value:0}
  }
  const material=fragmentShader=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,
    depthWrite:false,depthTest:false,toneMapped:fragmentShader===develop,defines:{TAPS:taps}})
  const shade=material(ambient),blur=material(spread),finish=material(develop)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const screen=new T.Mesh(geometry,shade)
  const camera=new T.OrthographicCamera()
  screen.frustumCulled=false
  function pass(target,mat){
    renderer.setRenderTarget(target)
    screen.material=mat
    renderer.render(screen,camera)
  }
  return {
    taps,
    dispose(){
      for(const v of [frame,light,across,glow,geometry,shade,blur,finish])v.dispose()
    },
    render(scene,view,day){
      const {width:w,height:h}=renderer.domElement
      frame.setSize(w,h)
      light.setSize(Math.ceil(w/2),Math.ceil(h/2))
      across.setSize(Math.ceil(w/4),Math.ceil(h/4))
      glow.setSize(across.width,across.height)
      uniforms.pixel.value.set(1/w,1/h)
      uniforms.tangent.value.set(1/view.projectionMatrix.elements[0],1/view.projectionMatrix.elements[5])
      uniforms.clipRange.value.set(view.near,view.far)
      uniforms.night.value=1-T.MathUtils.smoothstep(day,.14,.57)
      const old=renderer.getRenderTarget()
      try{
        renderer.setRenderTarget(frame)
        renderer.render(scene,view)
        pass(light,shade)
        uniforms.source.value=light.texture
        uniforms.axis.value.set(3.1/across.width,0)
        pass(across,blur)
        uniforms.source.value=across.texture
        uniforms.axis.value.set(0,2.3/across.height)
        pass(glow,blur)
        pass(old,finish)
      }finally{renderer.setRenderTarget(old)}
    }
  }
}

export function optics(renderer){
  let active
  return (scene,camera,q,day)=>{
    const taps=q.mirror&&renderer.extensions.has('EXT_color_buffer_float')?(q.shadow>=3072?18:12):0
    if(active&&active.taps!==taps){active.dispose();active=null}
    if(!taps){renderer.render(scene,camera);return}
    active??=lens(renderer,taps)
    active.render(scene,camera,day)
  }
}
