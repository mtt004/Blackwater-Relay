import * as T from 'three'
// Dev loads the local files. The release bundles the same bytes as data URLs.
const names=['stucco','terracotta','palermo','sky','copper','storm',
  'slabs','slabsNR','cobbles','cobblesNR','tar','tarNR','repair','grass','rock','scree','beach']
export const sources=typeof __ART__==='undefined'
  ?Object.fromEntries(names.map(k=>[k,'./assets/'+k+'.jpg']))
  :__ART__
export const images={}
const textures={}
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
export async function loadImages(){
  await Promise.all(Object.entries(sources).map(async ([key,src])=>{
    const image=new Image()
    image.src=src
    await image.decode()
    images[key]=image
  }))
}
