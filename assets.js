import * as T from 'three'
// Dev loads the local files. The release bundles the same bytes as data URLs.
const names=['stucco','terracotta','palermo','sky','copper','storm',
  'slabs','slabsNR','cobbles','cobblesNR','tar','tarNR','repair','grass','rock','scree','beach']
export const sources=typeof __ART__==='undefined'
  ?Object.fromEntries(names.map(k=>[k,'./assets/'+k+'.jpg']))
  :__ART__
export const images={}
const textures={}
// Technical artwork generated once by the standalone build. Loading a
// prepainted atlas is optional in development. No canvas is needed at runtime.
export function baked(name,srgb=true,anisotropy=1){
  const image=images[name]
  if(!image)return null
  const map=new T.Texture(image)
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
export async function loadImages(progress){
  const entries=Object.entries(sources)
  let ready=0
  await Promise.all(entries.map(async ([key,src])=>{
    const image=new Image()
    image.src=src
    try{await image.decode()}catch{throw Error('Unable to decode '+key+'.jpg')}
    images[key]=image
    progress?.(++ready/entries.length)
  }))
}
