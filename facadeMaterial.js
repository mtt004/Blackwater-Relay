import * as T from 'three'
import {images,texture,baked} from './assets.js'
import {displayAtlas} from './shopDisplays.js'
import {trafficLighting} from './roadLight.js'

// Keep one material per merged block. The response atlas marks panes in red
// and holds roughness and metallic response in its other channels.
export const daylight={value:new T.Vector2(1,0)}
export const shopReflection={
  displayMap:{value:null},displayPlane:{value:new T.Vector4()},
  displayBounds:{value:new T.Vector4()},displayEye:{value:new T.Vector3()},
  displayMatrix:{value:new T.Matrix4()}
}

export function finishFacade(material) {
  if(!images.stucco||!images.terracotta||!images.palermo)return
  const plaster=texture('stucco'),tiles=texture('terracotta'),skyline=texture('palermo')
  const displays=baked('displays',true,2)||displayAtlas()
  material.onBeforeCompile=shader=>{
    trafficLighting(shader)
    Object.assign(shader.uniforms,shopReflection,{
      lucentePlaster:{value:plaster},lucenteTiles:{value:tiles},lucenteSkyline:{value:skyline},
      facadeDay:daylight,lucenteDisplays:{value:displays}
    })
    const varyings='varying vec3 facadePosition; varying vec3 facadeNormal; varying vec2 facadeInfo;\n'
    shader.vertexShader=varyings+'attribute vec2 facade;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      facadePosition=(modelMatrix*vec4(transformed,1.)).xyz;
      facadeNormal=mat3(modelMatrix)*normal;
      facadeInfo=facade;`)
    shader.fragmentShader=varyings+`
      uniform sampler2D lucentePlaster,lucenteTiles,lucenteSkyline,lucenteDisplays;
      uniform sampler2D displayMap;
      uniform vec4 displayPlane,displayBounds;
      uniform mat4 displayMatrix;
      uniform vec3 displayEye;
      uniform vec2 facadeDay;
      // Trace through an individual glass shop bay, bounded by the floor,
      // ceiling and side returns. The ray stops at the far wall.
      vec3 shopRoom(sampler2D atlas,vec2 px,vec2 slope) {
        vec2 size=vec2(400.,384.);
        vec2 first=vec2(floor(px.x/400.)*400.,1408.);
        if(px.y<1408.){size.x=512.;first=vec2(3584.,1024.);}
        vec2 at=(px-first)/size;
        vec2 toEdge=step(vec2(0.),slope)-at;
        vec2 travel=abs(toEdge)/max(abs(slope),vec2(.0001));
        float depth=min(.46,min(travel.x,travel.y));
        vec2 hit=at+slope*depth;
        float shade=1.;
        if(depth<.46){
          if(travel.x<travel.y){
            hit.x=mix(.25-.52*depth,.75+.52*depth,step(0.,slope.x));
            shade=.47+.26*depth;
          }else {
            hit.y=mix(.21-.45*depth,.77+.47*depth,step(0.,slope.y));
            shade=hit.y<.5?.44:.64;
          }
        }
        vec2 uv=(first+clamp(hit,.015,.985)*size)/vec2(4096.,2048.);
        vec3 back=texture2D(atlas,vec2(uv.x,1.-uv.y)).rgb*shade;
        if(facadeInfo.y<.5)return back;
        float id=floor(facadeInfo.y-.5);
        vec2 pos=clamp(at+slope*.147,.006,.994);
        vec2 shelf=(vec2(mod(id,4.),floor(id*.25))+pos)*.25;
        vec4 merch=texture2D(lucenteDisplays,vec2(shelf.x,1.-shelf.y));
        return mix(back*.79,merch.rgb,merch.a);
      }
    `+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec2 atlasPx=vec2(vMapUv.x,1.-vMapUv.y)*vec2(4096.,2048.);
        vec3 n=normalize(facadeNormal);
        vec3 viewDir=normalize(cameraPosition-facadePosition);
        vec3 right=abs(n.y)>.92?vec3(1.,0.,0.):normalize(vec3(n.z,0.,-n.x));
        vec2 wall=vec2(dot(facadePosition,right),facadePosition.y);
        if(abs(n.y)>.92)wall.y=facadePosition.z;
        vec3 lime=texture2D(lucentePlaster,wall*.24).rgb;
        float patina=clamp(lime.g*5.75,.42,1.53);
        float glass=texelRoughness.r;
        float damp=facadeDay.y;
        float foot=(1.-smoothstep(.03,.92,facadeInfo.x+patina*.29-.28));
        float wear=1.-smoothstep(.45,.92,glass);
        float finish=mix(1.,mix(1.,patina,.69)*(.99-.46*foot-.12*damp),wear);
        if(atlasPx.y>1792. && atlasPx.x>1024. && atlasPx.x<1280.){
          diffuseColor.rgb=texture2D(lucenteTiles,facadePosition.xz*.31).rgb*vec3(1.4,.86,.74)*vColor.rgb;
        }
        diffuseColor.rgb*=finish;
        roughnessFactor*=1.-.18*damp*wear;
        // Fine scuffs catch oblique highlights on plaster. Use screened
        // derivatives to let the relief fade naturally in distant blocks.
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
        vec3 du=cross(dy,normal),dv=cross(normal,dx);
        float det=dot(dx,du);
        vec3 relief=du*dFdx(lime.g)+dv*dFdy(lime.g);
        normal=normalize(normal-sign(det)*.016*wear*relief/max(.000001,abs(det)));
      `)
      .replace('#include <opaque_fragment>',`
        if(glass>.02){
          float day=facadeDay.x;
          vec3 reflected=reflect(-viewDir,n);
          // Reflection of the opposite square, compressed near the
          // horizon so blocks have the scale of the narrow high street.
          vec2 polar=vec2(atan(reflected.z,reflected.x)*.15915494+.5,
            .50+asin(clamp(reflected.y,-1.,1.))*.234);
          polar+=vec2(lime.g-.17,lime.r-.24)*(.012+.045*damp);
          vec3 sky=texture2D(lucenteSkyline,polar).rgb*vec3(.93,1.06,1.17);
          float incidence=clamp(dot(n,viewDir),.0,1.);
          float fresnel=pow(1.-incidence,4.);
          vec3 glow=sky*(.09+day*1.32)*(1.-.29*damp);
          vec3 room=outgoingLight;
          if(atlasPx.y>1024.&&atlasPx.y<1792.){
            vec2 slope=vec2(-dot(viewDir,right),viewDir.y)/max(.085,incidence);
            vec3 rear=shopRoom(map,atlasPx,slope*.76);
            room=rear*mix(vec3(1.55,1.09,.65),vec3(.99,.96,.89),day)+totalSpecular*.42;
            if(displayBounds.w>0. && distance(cameraPosition,displayEye)<.003){
              vec2 offset=facadePosition.xz-displayPlane.zw;
              float planeDistance=abs(dot(offset,displayPlane.xy));
              float sideOffset=abs(dot(offset,vec2(displayPlane.y,-displayPlane.x)));
              if(planeDistance<.415&&sideOffset<displayBounds.x+.045&&dot(n.xz,displayPlane.xy)>.99){
                vec4 pos=displayMatrix*vec4(facadePosition,1.);
                vec2 uv=pos.xy/max(.01,pos.w)*.5+.5;
                vec2 falloff=abs(uv-.5);
                float edge=1.-smoothstep(.462,.5,max(falloff.x,falloff.y));
                float blend=displayBounds.w*edge*(1.-smoothstep(13.,22.,length(cameraPosition-facadePosition)));
                vec3 local=textureLod(displayMap,uv+(lime.rg-.17)*(.002+damp*.009),0.).rgb;
                glow=mix(glow,local*(.39+.22*fresnel),blend);
              }
            }
          }else if(atlasPx.y<1024.){
            // Keep reflected sky and interior furnishings neutral on
            // houses with brightly coloured plaster.
            room=totalDiffuse*.74/max(vColor.rgb,vec3(.33))+totalSpecular*.65+totalEmissiveRadiance;
          }
          vec3 pane=room*(.82-.49*fresnel)+glow*(.48+.88*fresnel);
          outgoingLight=mix(outgoingLight,pane,glass);
        }
        vec3 mobile=trafficAt(facadePosition.xz);
        outgoingLight+=mobile*(1.-smoothstep(.31,3.7,facadeInfo.x))*(diffuseColor.rgb*.88+vec3(.045));
        #include <opaque_fragment>`)
  }
}
