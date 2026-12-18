import {shareSurface} from './wetGeometry.js'
import * as T from 'three'
import {decodeActors,encodeActors} from './actorCache.js'
import {baked,sources,unpackData} from './assets.js'
import {finishShader} from './vehicleLight.js'
import {trafficLighting} from './roadLight.js'

export const TAU=Math.PI*2, sides=[-1,1]
export const material=(color,rough=.7,metal=0,light=0,role)=>({color:new T.Color(color),rough,metal,light,role})
export const black=material(0x11151a,.58), rubber=material(0x1b1d20,.88)
export const chrome=material(0xc6cdd5,.19,.93), steel=material(0x8c959f,.35,.77)
export const glass=material(0x172c3a,.11,.35), red=material(0x9e0913,.2,.25)
export const ivory=0xf5eddf, navy=0x17273c, gold=material(0xe2b654,.28,.61)
export const paint=material(0xffffff,.157,.24,0,'paint')
export const skin=material(0xffffff,.62,0,0,'skin'), hair=material(0xffffff,.55,0,0,'hair')
export const cloth=material(0xffffff,.84,0,0,'cloth'), denim=material(0xffffff,.9,0,0,'denim')
export const signal=material(0xff1e0d,.19,.22,2.6)
const palette=new Map()

// Two tintable face maps share a small strip above the jacket weave.
// Parameterise them by lateral distance and chin height in metres so the
// brow, sockets and stubble wrap each head's individual profile.
function complexion(ctx,rand){
  const w=136,h=80
  for(const stubble of [false,true]){
    const img=ctx.createImageData(w,h)
    for(let v=0,i=0;v<h;v++)for(let u=0;u<w;u++){
      const x=Math.abs((u-68)/638),y=1.756-v*.0032
      const smudge=(dx,dy,a,b)=>Math.exp(-(((x-dx)/a)**2+((y-dy)/b)**2))
      const hollow=smudge(.035,1.641,.023,.014)
      const cheek=smudge(.049,1.612,.029,.019)
      const temple=smudge(.088,1.657,.024,.061)
      const jaw=smudge(.062,1.564,.038,.024)
      const chin=smudge(0,1.547,.023,.011)
      const lip=smudge(.021,1.565,.027,.011)
      const nose=smudge(.009,1.589,.018,.007)
      const warmth=cheek*.8+lip+nose*.53
      const shade=243-46*hollow-22*jaw-21*temple-39*nose-26*lip+8*chin+rand()*12
      let beard=0
      if(stubble){
        const cut=1.555+Math.max(0,x-.019)**1.36*2.12
        const hair=Math.min(1,Math.max(0,(cut-y+.008)/.016))
        const upper=smudge(.016,1.578,.017,.005)*.9+smudge(.026,1.569,.005,.013)*.52
        beard=Math.min(1,hair+upper)*(.28+rand()*.38)
      }
      img.data[i++]=shade*(1-beard)
      img.data[i++]=(shade-20*warmth)*(1-beard*.91)
      img.data[i++]=(shade-15*warmth)*(1-beard*.79)
      img.data[i++]=255
    }
    ctx.putImageData(img,stubble?214:70,4)
  }
  const lock=ctx.createImageData(136,80)
  for(let v=0,i=0;v<80;v++)for(let u=0;u<136;u++){
    const strand=u+.0018*(v-30)**2+Math.sin(v*.064+u*.111)*1.15
    const n=188+30*Math.sin(strand*.46)+33*Math.sin(strand*1.91)+rand()*26
    lock.data[i++]=lock.data[i++]=lock.data[i++]=n
    lock.data[i++]=255
  }
  ctx.putImageData(lock,358,4)
}

// A single local atlas covers small graphics and fabric. Colours remain tintable
// per person/car. Keep a plain white margin for untextured geometry.
export function actorAtlas(){
  if (typeof document==='undefined') return null
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='white';ctx.fillRect(0,0,1024,1024)
  ctx.textAlign='center';ctx.textBaseline='middle'
  let seed=824
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  // Fictitious local registrations. Print them in the diffuse map rather
  // than building several hundred tiny triangles for every vehicle.
  for (let i=0;i<16;i++){
    const x=514+256*(i%2),y=16+Math.floor(i/2)*64
    ctx.fillStyle='#e6e9e6';ctx.fillRect(x,y,244,55)
    ctx.fillStyle='#194285'
    for(const strip of [x,x+222]){
      ctx.fillRect(strip,y,22,55)
      ctx.fillStyle='#f8f4e7'
      ctx.font='bold 21px Arial';ctx.fillText(strip===x?'I':'L',strip+11,y+37)
      ctx.fillStyle='#194285'
    }
    ctx.fillStyle='#fac64d'
    ctx.beginPath();ctx.arc(x+11,y+13,5,0,TAU);ctx.fill()
    ctx.fillStyle='#141b2a';ctx.font='bold 44px Arial'
    const a=String.fromCharCode(66+Math.floor(rand()*21)),b=String.fromCharCode(65+Math.floor(rand()*23))
    ctx.fillText(i===1?'PL  273  GT':'L'+a+'  '+(100+Math.floor(rand()*900))+'  '+b+'C',x+122,y+30,190)
  }
  ctx.fillStyle='#122a44';ctx.fillRect(514,536,500,103)
  ctx.fillStyle='#fbf6df';ctx.font='italic bold 89px Arial'
  ctx.fillText('POLIZIA',764,593,466)
  ctx.fillStyle='#1f2831';ctx.fillRect(514,664,496,126)
  ctx.fillStyle='#c2d2d8';ctx.font='italic bold 86px Georgia'
  ctx.fillText('L U C E',762,728,470)
  // Overlapping seams and fabric grain are prefiltered once, also at lower LODs.
  const canvasGrain=(x,y,w,h,jeans)=>{
    const p=ctx.createImageData(w,h)
    for(let v=0,q=0;v<h;v++)for(let u=0;u<w;u++){
      const weave=jeans?((u+v)%5<2?17:-6):0
      const f=rand()*29+218+weave+6*Math.sin(v*.15+Math.sin(u*.018)*2)+5*Math.cos(u*.22+Math.sin(v*.06))
      p.data[q++]=p.data[q++]=p.data[q++]=f;p.data[q++]=255
    }
    ctx.putImageData(p,x,y)
  }
  canvasGrain(8,92,488,448,false)
  canvasGrain(8,556,488,460,true)
  complexion(ctx,rand)
  ctx.lineWidth=2
  for(const x of [60,244,428]){
    ctx.strokeStyle='#a9a9a9';ctx.beginPath();ctx.moveTo(x,92);ctx.lineTo(x,534);ctx.stroke()
    ctx.strokeStyle='#f9f9f9';ctx.setLineDash([5,3])
    ctx.beginPath();ctx.moveTo(x+4,92);ctx.lineTo(x+4,534);ctx.stroke()
    ctx.setLineDash([])
  }
  // Original embroidered shoulder crest.
  ctx.fillStyle='#182b39';ctx.beginPath();ctx.arc(624,909,102,0,TAU);ctx.fill()
  ctx.strokeStyle='#e5d8bb';ctx.lineWidth=6
  ctx.beginPath();ctx.arc(624,909,94,0,TAU);ctx.stroke()
  ctx.fillStyle='#e9dfcb';ctx.font='italic bold 95px Georgia';ctx.fillText('73',621,922)
  ctx.font='bold 27px Arial';ctx.fillText('R I V A',624,858)
  ctx.fillStyle='#f67643';ctx.fillRect(572,963,104,7)
  ctx.fillStyle='#1b2839';ctx.fillRect(748,822,264,159)
  ctx.fillStyle='#f5e8d5';ctx.font='bold 50px Georgia';ctx.fillText('R I V A',879,883)
  ctx.font='italic bold 26px Arial';ctx.fillText('MOTOR CLUB',879,940)
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.flipY=false
  texture.anisotropy=4
  return texture
}

let body
const matte=new T.MeshLambertMaterial({vertexColors:true})
const tint=new T.MeshStandardMaterial({color:0x182c3b,roughness:.069,metalness:.28,transparent:true,opacity:.49,depthWrite:false})
// Retain skylight glints on tinted glass at grazing angles.
tint.onBeforeCompile=shader=>{
  finishShader(shader)
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float glassFace=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    float edge=pow(1.-glassFace,3.);
    diffuseColor.a += (1.-diffuseColor.a)*edge;
    outgoingLight+=totalSpecular*(1.33/diffuseColor.a-1.);
    outgoingLight+=carReflection(vViewPosition,normal)*(.13+.67*edge);
    #include <opaque_fragment>
  `)
}
function opaque(){
  if(body)return body
  const map=baked('garments',true,4)||actorAtlas()
  if(map)map.flipY=false
  body=new T.MeshStandardMaterial({vertexColors:true,map})
  body.onBeforeCompile=shader=>{
    finishShader(shader)
    trafficLighting(shader)
    shader.vertexShader='attribute vec4 surface; varying vec4 vSurface;\n'+shader.vertexShader
      .replace('#include <color_vertex>','#include <color_vertex>\n vSurface=surface;')
    shader.fragmentShader='varying vec4 vSurface;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=vSurface.x;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=vSurface.y;')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*vSurface.z*4.;')
      .replace('#include <opaque_fragment>',`
        float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        if(vSurface.w>.87){
          vec3 coat=carReflection(vViewPosition,normal);
          float clear=.056+.56*pow(rim,3.2);
          outgoingLight=outgoingLight*(.91-.39*rim)+coat*clear;
          outgoingLight+=coat*diffuseColor.rgb*.25;
        }else if(vSurface.w>.51){
          // Soft, warm bounce on skin in the shade and at the silhouette.
          outgoingLight+=diffuseColor.rgb*vec3(.11,.061,.045)*(1.+rim*rim);
        }else if(vSurface.w>.2){
          outgoingLight+=vec3(.044,.047,.05)*rim*rim*(.19+surroundings.x);
        }
        vec3 worldPt=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        outgoingLight+=trafficAt(worldPt.xz)*(diffuseColor.rgb*.54+vec3(.022+.047*rim));
        #include <opaque_fragment>`)
  }
  return body
}

// Positions, normals, seams and a single rigid joint per moving part are
// baked once per silhouette. New instances need only tinting and their own rig.
export class Model {
  constructor(far){
    this.far=far
    this.positions=[];this.indices=[];this.colors=[]
    this.uv=[];this.props=[];this.joints=[];this.bones=[];this.rig={}
    this.slots=new Map()
    this.joint('base')
  }

  joint(name,x=0,y=0,z=0,parent='base'){
    if (this.far) return
    if (!(name in this.rig)){
      this.rig[name]=this.bones.length
      this.bones.push({name,x,y,z,parent})
    }
    this.current=this.rig[name]
  }

  vertex(c,[x,y,z,u=24,v=24,shade=1]){
    if (typeof c==='number'){
      if(!palette.has(c))palette.set(c,material(c))
      c=palette.get(c)
    }
    const i=this.positions.length/3
    if (c.role){
      if(!this.slots.has(c.role))this.slots.set(c.role,[])
      this.slots.get(c.role).push(i)
    }
    this.positions.push(x,y,z)
    const col=c.color
    this.colors.push(col.r*shade,col.g*shade,col.b*shade)
    if (!this.far){
      this.uv.push(u/1024,v/1024)
      const finish=c===paint||c.rough<.24&&c.metal>.29?255:
        c===skin?170:c===denim||c===cloth?85:0
      this.props.push(Math.round(c.rough*255),Math.round(c.metal*255),Math.round(c.light*63.75),finish)
      this.joints.push(this.current,0,0,0)
    }
    return i
  }

  face(c,points){
    const i=this.vertex(c,points[0])
    for(let j=1;j<points.length;j++){
      this.vertex(c,points[j])
      if(j>1)this.indices.push(i,i+j-1,i+j)
    }
  }

  // A surface formed by sampling rows of points. Winding follows dRow × dColumn.
  patch(c,rows,flip=false,wrap=false){
    const n=rows[0].length,start=this.positions.length/3
    for(const row of rows)for(const p of row)this.vertex(c,p)
    for(let j=1;j<rows.length;j++)for(let i=0;i<(wrap?n:n-1);i++){
      const a=start+(j-1)*n+i,b=start+(j-1)*n+(i+1)%n
      if(flip)this.indices.push(a,b+n,a+n,a,b,b+n)
      else this.indices.push(a,a+n,b+n,a,b+n,b)
    }
  }

  loft(c,rows,smooth=true,caps=true){
    if(smooth)this.patch(c,rows,false,true)
    else for(let j=1;j<rows.length;j++)for(let k=0;k<rows[j].length;k++){
      const n=(k+1)%rows[j].length
      this.face(c,[rows[j-1][k],rows[j][k],rows[j][n],rows[j-1][n]])
    }
    if(caps){
      this.face(c,rows[0])
      this.face(c,rows[rows.length-1].slice().reverse())
    }
  }

  oval(c,sections,n=10){
    this.loft(c,sections.map(([y,w,d,z=0,x=0,shade=1])=>Array.from({length:n},(_,i)=>{
      const a=i*TAU/n
      return [x+w*Math.cos(a),y,z+d*Math.sin(a),24,24,shade]
    })))
  }

  box(c,x,y,z,w,h,d){
    this.loft(c,[y-h/2,y+h/2].map(v=>[
      [x+w/2,v,z+d/2],[x-w/2,v,z+d/2],[x-w/2,v,z-d/2],[x+w/2,v,z-d/2]
    ]),false)
  }

  bar(c,a,b,r,n=5){
    const dir=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize()
    const u=Math.abs(dir.x)<.9?new T.Vector3(1,0,0):new T.Vector3(0,0,1)
    const v=u.clone().cross(dir).normalize()
    u.crossVectors(dir,v)
    this.loft(c,[a,b].map(p=>Array.from({length:n},(_,i)=>new T.Vector3().fromArray(p)
      .addScaledVector(u,r*Math.cos(i*TAU/n)).addScaledVector(v,r*Math.sin(i*TAU/n)).toArray())))
  }

  // Vertices in visual order from top left. Front faces have counter-clockwise winding.
  decal(c,[a,b,d,e],x,y,w,h){
    this.face(c,[[...a,x,y],[...e,x,y+h],[...d,x+w,y+h],[...b,x+w,y]])
  }

  bake(){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    if(!this.far){
      geometry.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
      geometry.setAttribute('surface',new T.Uint8BufferAttribute(this.props,4,true))
      geometry.setAttribute('skinIndex',new T.Uint8BufferAttribute(this.joints,4))
      const weights=new Uint8Array(this.joints.length)
      for(let i=0;i<weights.length;i+=4)weights[i]=255
      geometry.setAttribute('skinWeight',new T.Uint8BufferAttribute(weights,4,true))
    }
    geometry.computeBoundingSphere()
    return {geometry,bones:this.bones,slots:this.slots,windows:this.windows?.bake().geometry}
  }
}

const templates=new Map()
export function actorLibrary(){return encodeActors(templates)}
export async function prepareActors(){
  const bytes=await unpackData(sources.models)
  if(bytes)try{
    for(const [key,item] of decodeActors(bytes))templates.set(key,item)
  }catch(e){console.warn('Building the character library locally.',e.message)}
  return templates.size
}

export function instantiate(key,far,build,colors,plate=0){
  key+=(far?'_far':'_near')
  let template=templates.get(key)
  if(!template){
    const model=new Model(far)
    build(model)
    template=model.bake()
    templates.set(key,template)
  }
  // Each instance owns its buffers. Disposing a streamed-out actor never
  // invalidates another actor using the same template.
  const {bones,slots,windows}=template,geometry=template.geometry.clone()
  shareSurface(geometry,template.geometry)
  const {color,uv}=geometry.attributes
  const col=new T.Color()
  for(const [name,indices] of slots){
    if(name==='plate'){
      for(const i of indices)uv.setXY(i,uv.getX(i)+(plate%2)*.25,uv.getY(i)+Math.floor(plate/2)/16)
    }else{
      col.set(colors[name])
      for(const i of indices){
        const shade=color.getX(i)
        color.setXYZ(i,col.r*shade,col.g*shade,col.b*shade)
      }
    }
  }
  const group=new T.Group()
  if(far)group.add(new T.Mesh(geometry,matte))
  else {
    const rig=group.rig={},skeleton=[]
    for(const {name,x,y,z,parent} of bones){
      const bone=new T.Bone()
      bone.name=name
      bone.rest=new T.Vector3(x,y,z)
      bone.position.copy(bone.rest)
      if(rig[parent]){
        rig[parent].add(bone)
        bone.position.sub(rig[parent].rest)
      }
      bone.index=skeleton.length
      skeleton.push(bone);rig[name]=bone
    }
    const mesh=new T.SkinnedMesh(geometry,opaque())
    mesh.add(skeleton[0])
    mesh.bind(new T.Skeleton(skeleton))
    mesh.boundingSphere=geometry.boundingSphere.clone()
    mesh.boundingSphere.radius+=.51
    mesh.castShadow=mesh.receiveShadow=true
    group.add(mesh)
    if(windows)group.add(new T.Mesh(windows.clone(),tint))
    for(const part of group.children)part.layers.set(2)
  }
  return group
}
