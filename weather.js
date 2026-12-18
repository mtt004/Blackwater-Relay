import {reflectable} from './reflection.js'
import * as T from 'three'
import {random} from './world.js'

// A seamless, prefiltered cloud field. Reuse the same noise at different
// elevations instead of evaluating fractal noise per pixel on the GPU.
function clouds(){
  const n=512,rand=random(78143),field=new Float32Array(n*n)
  const smooth=t=>t*t*(3-2*t)
  for(let cells=4,weight=.41;cells<=256;cells*=2,weight*=.61){
    const grid=Float32Array.from({length:cells*cells},rand)
    for(let y=0;y<n;y++){
      const v=y*cells/n,j=Math.floor(v),jy=(j+1)%cells,f=smooth(v-j)
      for(let x=0;x<n;x++){
        const u=x*cells/n,i=Math.floor(u),ix=(i+1)%cells,k=smooth(u-i)
        const a=grid[j*cells+i]*(1-k)+grid[j*cells+ix]*k
        const b=grid[jy*cells+i]*(1-k)+grid[jy*cells+ix]*k
        field[y*n+x]+=(a+(b-a)*f)*weight
      }
    }
  }
  const pixels=new Uint8Array(n*n*2)
  for(let i=0;i<n*n;i++){
    pixels[i*2]=Math.min(255,field[i]*255)
    pixels[i*2+1]=rand()>.9982?36+rand()**2*219:0
  }
  const map=new T.DataTexture(pixels,n,n,T.RGFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=map.needsUpdate=true
  return map
}

// Project the panoramas around the actual sun. The offsets below are the
// measured brightest-point positions in the two source equirectangular skies.
export const skyLight=`
  uniform sampler2D skyMap,goldMap,stormMap;
  vec3 skyLight(vec3 ray,float blend,float weather,float daylight,vec3 lightDir){
    vec2 a=normalize(lightDir.xz);
    float v=asin(clamp(ray.y,-1.,1.))*.31831;
    float u=atan(ray.x*a.y-ray.z*a.x,dot(ray.xz,a))*.159155;
    float high=.838-v*3.14159;
    float low=.108-v*3.14159;
    // atan jumps by one full revolution opposite the sun. Use the short
    // angular derivative so the GPU won't select a grey one-pixel mip there.
    vec2 dx=dFdx(vec2(u,v)),dy=dFdy(vec2(u,v));
    dx.x-=round(dx.x);dy.x-=round(dy.x);
    vec3 blue=textureGrad(skyMap,vec2(.59473+u,.5+v),dx,dy).rgb;
    vec3 orange=textureGrad(goldMap,vec2(.59961+u,.5+v),dx,dy).rgb;
    vec3 cloud=textureGrad(stormMap,vec2(.582+u,.5+v),dx,dy).rgb;
    // Expand the compressed radiance and suppress a second sun during blends.
    blue=blue/max(vec3(.18),1.-blue)*vec3(1.05,1.42,1.27);
    orange=orange/max(vec3(.15),1.-orange)*vec3(1.75,1.04,.74);
    float gap=length(vec2(u*6.283,high));
    blue=mix(blue,min(blue,vec3(.83)),(1.-blend)*(1.-smoothstep(.02,.19,gap)));
    orange=mix(orange,min(orange,vec3(1.1,.76,.56)),blend*(1.-smoothstep(.03,.38,length(vec2(u*6.283,low)))));
    vec3 clear=mix(orange,blue,blend);
    vec3 sky=mix(clear,cloud*vec3(1.24,1.38,1.52),weather);
    float twilight=1.-smoothstep(.02,.42,daylight);
    vec3 dusk=vec3(.009,.023,.055)*(.16+1.32*sky.b);
    return mix(sky,dusk,twilight);
  }
`
function sky(uniforms){
  const shell=new T.Mesh(new T.BoxGeometry(2,2,2),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{...uniforms,clouds:{value:clouds()}},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }`,
    fragmentShader:`
      uniform vec3 zenith,horizon,sun,tint;
      uniform float time,rain,day,sunset;
      uniform sampler2D clouds;
      varying vec3 ray;
      ${skyLight}
      void main(){
        vec3 n=normalize(ray);
        float up=max(.0,n.y);
        float forwardSun=max(0.,dot(n,sun));
        float flare=pow(forwardSun,7.);
        float facing=pow(max(dot(normalize(n.xz+vec2(.0001)),normalize(sun.xz)),0.),4.);
        vec3 drift=normalize(n+vec3(.092,.0,-.06)*sin(time*.016)*up*(1.-pow(forwardSun,10.)));
        vec3 sky=skyLight(drift,smoothstep(.45,1.,day),rain,day,sun);
        sky=mix(horizon,sky,1.-exp(-up*16.));
        sky+=vec3(.77,.19,.035)*(1.-rain)*sunset*exp(-abs(up-.09)*8.)*(.09+facing);
        vec2 starUv=n.xz/(1.+up);
        float stars=texture2D(clouds,starUv*1.82).g;
        float clear=1.-smoothstep(.11,.46,sky.r*1.76+sky.b*.51);
        sky+=vec3(.84,.9,1.)*stars*stars*clear*(1.-smoothstep(.04,.27,day))*smoothstep(.17,.68,up)*(1.-rain);
        float glare=.09*flare+pow(forwardSun,135.)*.31+pow(forwardSun,1100.)*.95;
        float disc=smoothstep(.99991,.99997,forwardSun);
        sky+=tint*(glare+disc*16.)*(1.-rain);
        float moon=dot(n,normalize(vec3(-.55,.48,.83)));
        sky+=(smoothstep(.99993,.99997,moon)+.03*pow(max(0.,moon),450.))*vec3(.72,.83,1.)*
           (1.-smoothstep(.08,.34,day))*(1.-rain);
        // Hazy coastal silhouettes break up the far horizon.
        vec2 coast=normalize(n.xz+vec2(.0001));
        float ridge=texture2D(clouds,coast*1.3).r;
        float hills=texture2D(clouds,coast*vec2(3.,4.)).r;
        float elevation=.11-.055*coast.y;
        float rim=smoothstep(n.y-.001,n.y+.001,elevation*(ridge+.31*hills-.19));
        float foothill=smoothstep(n.y-.001,n.y+.001,elevation*(.73*hills-.21));
        sky=mix(sky,horizon*vec3(.57,.72,.88),rim*.69);
        sky=mix(sky,horizon*vec3(.36,.53,.71),foothill*.68);
        sky=mix(horizon,sky,smoothstep(-.038,.003,n.y));
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  reflectable(shell)
  shell.frustumCulled=false
  shell.renderOrder=900
  return shell
}

// Rain falls in an eye-centred volume. World-space wrapping preserves
// parallax while walking and driving. Depth testing hides streaks behind walls.
function shower(uniforms){
  const data=[],rand=random(8722)
  for(let i=0;i<3400;i++){
    const x=rand()*30,y=rand()*19,z=rand()*30
    data.push(x,y,z,x,y,z)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(data,3))
  const rain=new T.LineSegments(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms,
    vertexShader:`
      uniform float time,rain;
      varying float strength;
      void main(){
        vec3 vel=vec3(2.4,-15.-position.x*.24,.9);
        vec3 volume=vec3(30.,19.,30.);
        vec3 rel=mod(position+vel*time-cameraPosition,volume)-volume*.5;
        float tail=mod(float(gl_VertexID),2.);
        strength=(1.-smoothstep(7.,15.,length(rel)))*(.075+.23*tail)*rain;
        vec3 p=cameraPosition+rel+vel*(tail-.5)*.017;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying float strength;
      uniform vec3 horizon;
      void main(){
        gl_FragColor=vec4(mix(horizon,vec3(.72,.82,.93),.37),strength);
        #include <colorspace_fragment>
      }`
  }))
  rain.frustumCulled=false
  return rain
}

export function atmosphere(scene,uniforms){
  const drops=shower(uniforms)
  scene.add(sky(uniforms),drops)
  return (quality,sheltered=false)=>{
    const rain=uniforms.rain.value
    drops.visible=rain>.025&&!sheltered
    drops.geometry.setDrawRange(0,2*Math.round((quality.economy?570:quality.shadow<=1024?1700:3400)*(.45+.55*rain)))
  }
}
