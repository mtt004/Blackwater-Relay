import {installResponses} from './capillary.js'
import {gunzipSync} from 'three/addons/libs/fflate.module.js'
import * as T from 'three'
// Dev loads the local files. The release bundles the same bytes as data URLs.
const names=['stucco','terracotta','palermo','sky','copper','storm',
  'slabs','slabsNR','cobbles','cobblesNR','tar','tarNR','repair','grass','rock','scree','beach']
export const sources=typeof __ART__==='undefined'
  ?Object.fromEntries(names.map(k=>[k,'./assets/'+k+'.jpg']))
  :__ART__
export const images={}
const textures={},atlases=new Map()
export let coastData
// Technical artwork generated once by the standalone build. Loading a
// prepainted atlas is optional in development. No canvas is needed at runtime.
export function baked(name,srgb=true,anisotropy=1){
  const image=images[name]
  if(!image)return null
  const map=new T.Texture(image)
  if(sources['lo_'+name]||sources['eco_'+name]){
    if(!atlases.has(name))atlases.set(name,new Set())
    atlases.get(name).add(map)
  }
  map.name=name
  map.userData.filtering=anisotropy
  map.anisotropy=textureTier===0?1:anisotropy
  map.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace
  map.needsUpdate=true
  return map
}
// Share each GPU image between shader programs. Normal and roughness are
// packed together as linear data, all photographic colour maps are sRGB.
export function texture(key){
  if(!textures[key]){
    const t=new T.Texture(images[key])
    t.name=key
    t.wrapS=T.RepeatWrapping
    t.wrapT=['sky','copper','storm','palermo'].includes(key)?T.ClampToEdgeWrapping:T.RepeatWrapping
    t.colorSpace=key.endsWith('NR')?T.NoColorSpace:T.SRGBColorSpace
    t.userData.filtering=t.wrapT===T.RepeatWrapping?4:1
    t.anisotropy=textureTier===0?1:t.userData.filtering
    t.needsUpdate=true
    textures[key]=t
  }
  return textures[key]
}

let textureTier=2,request=0
const sourceKey=(key,tier)=>tier===0&&sources['eco_'+key]?'eco_'+key:tier<2&&sources['lo_'+key]?'lo_'+key:key
const tierFor=preset=>Math.min(2,preset)
const active=key=>!key.startsWith('lo_')&&!key.startsWith('eco_')&&key!=='coast'&&key!=='models'&&key!=='impulses'
async function decode(key,tier){
  const image=new Image()
  const url=sources[sourceKey(key,tier)]
  if(typeof image.decode==='function'){
    image.src=url
    try{await image.decode();return image}catch{}
  }
  // Some older decoders reject decode() even for a valid loaded JPEG.
  await new Promise((resolve,reject)=>{
    image.onload=resolve
    image.onerror=()=>reject(Error('Unable to load the '+key+' texture. Check the game file or the local assets folder.'))
    image.src=url
  })
  return image
}
export async function unpackData(source){
  if(!source)return
  try{
    let data
    if(typeof Uint8Array.fromBase64==='function')data=Uint8Array.fromBase64(source)
    else{
      const chars=atob(source)
      data=new Uint8Array(chars.length)
      for(let i=0;i<chars.length;i++)data[i]=chars.charCodeAt(i)
    }
    if(typeof DecompressionStream==='function'&&Blob.prototype.stream){
      try{
        const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
        return new Uint8Array(await new Response(stream).arrayBuffer())
      }catch(e){console.warn('Using the bundled gzip reader.',e.message)}
    }
    return gunzipSync(data)
  }catch(e){
    // Mesh and coastline caches are optional. Their source generators
    // run locally if the cached bytes are missing or damaged.
    console.warn('Generating game data locally.',e.message)
  }
}
export async function loadImages(progress,preset=0){
  textureTier=tierFor(preset)
  if(typeof __ART__==='undefined'){
    // The Python development server can reuse the build's cached artwork.
    // Unprepared source checkouts still have the original local painters.
    try{
      const response=await fetch('./assets/prepared/index.json',{cache:'no-cache'})
      if(response.ok){
        const manifest=await response.json()
        for(const [key,ext] of Object.entries(manifest.formats||{})){
          if(/^[a-zA-Z0-9_]+$/.test(key)&&['webp','png','jpeg'].includes(ext))
            sources[key]='./assets/prepared/'+key+'.'+ext+'?v='+manifest.files[key].slice(0,10)
        }
      }
    }catch(e){console.warn('Using local texture generators.',e.message)}
  }
  const keys=Object.keys(sources).filter(active)
  let ready=0
  async function nextImage(){
    while(keys.length){
      const key=keys.shift()
      images[key]=await decode(key,textureTier)
      ready++
      progress?.(ready/total)
    }
  }
  const total=keys.length
  await Promise.all([unpackData(sources.impulses).then(installResponses),unpackData(sources.coast).then(a=>{coastData=a}),
    ...Array.from({length:preset===0?3:6},()=>nextImage())])
}
// Keep the previous image live until all replacements are decoded. Rapid
// preset switches cancel the older request before it can touch the materials.
export async function artQuality(preset){
  const token=++request,tier=tierFor(preset)
  if(tier===textureTier)return
  const keys=Object.keys(sources).filter(k=>active(k)&&sourceKey(k,textureTier)!==sourceKey(k,tier))
  const maps={}
  async function next(){
    while(token===request&&keys.length){
      const key=keys.shift()
      maps[key]=await decode(key,tier)
    }
  }
  await Promise.all([next(),next(),next()])
  if(token!==request)return
  textureTier=tier
  for(const [name,image] of Object.entries(maps)){
    images[name]=image
    const live=[...(atlases.get(name)||[])]
    if(textures[name])live.push(textures[name])
    for(const tex of live){
      tex.dispose()
      tex.image=image
      tex.anisotropy=tier===0?1:tex.userData.filtering
      tex.needsUpdate=true
    }
  }
}
