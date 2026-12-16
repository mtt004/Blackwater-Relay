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
  if(sources['lo_'+name]){
    if(!atlases.has(name))atlases.set(name,new Set())
    atlases.get(name).add(map)
  }
  map.name=name
  map.anisotropy=anisotropy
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
    t.anisotropy=t.wrapT===T.RepeatWrapping?4:1
    t.needsUpdate=true
    textures[key]=t
  }
  return textures[key]
}

let compact=false,request=0
async function decode(key,small){
  const image=new Image()
  image.src=(small&&sources['lo_'+key])||sources[key]
  try{await image.decode()}catch{throw Error('Unable to decode '+key)}
  return image
}
export async function unpackData(source){
  if(!source||typeof DecompressionStream==='undefined')return
  const data=Uint8Array.fromBase64?Uint8Array.fromBase64(source):
    Uint8Array.from(atob(source),v=>v.charCodeAt(0))
  const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
export async function loadImages(progress,preset=0){
  compact=preset<2
  const keys=Object.keys(sources).filter(k=>!k.startsWith('lo_')&&k!=='coast'&&k!=='models')
  let ready=0
  await Promise.all([unpackData(sources.coast).then(a=>{coastData=a}),...keys.map(async key=>{
    images[key]=await decode(key,compact)
    progress?.(++ready/keys.length)
  })])
}
// Keep the previous image live until all replacements are decoded. Rapid
// preset switches cancel the older request before it can touch the materials.
export async function artQuality(preset){
  const token=++request,small=preset<2
  if(small===compact)return
  const names=Object.keys(sources).filter(k=>k.startsWith('lo_')).map(k=>k.slice(3))
  const maps=await Promise.all(names.map(name=>decode(name,small)))
  if(token!==request)return
  compact=small
  for(const [index,name] of names.entries()){
    images[name]=maps[index]
    for(const tex of atlases.get(name)||[]){
      tex.dispose()
      tex.image=images[name]
      tex.needsUpdate=true
    }
  }
}
