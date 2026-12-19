import {responses} from './capillary.js'
// Bake generated material atlases outside gameplay. The cache is local to
// this project. A normal build only opens a headless browser when inputs change.
import {build} from 'esbuild'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright-core'
import {sources} from './assets.js'
import {gzipSync} from 'node:zlib'
import {coastline} from './water.js'
import {makeWorld} from './world.js'
import {vehicleTypes} from './vehicleSpecs.js'
import {createActor,createDistantActor} from './actors.js'
import {actorLibrary} from './actorModel.js'

const folder='assets/prepared'
const formats={
  foliage:'webp',garments:'webp',facades:'webp',displays:'webp',district:'webp',
  lo_facades:'webp',lo_district:'webp',lo_foliage:'webp',lo_displays:'webp',
  waveTile:'png',insideTiles:'webp',facadeProperties:'png',illuminated:'png',relief:'png',landUse:'png'
}
// Keep the smallest preset's source textures near the number of visible
// texels. The full size artwork is still available when switching quality.
for(const key of Object.keys(sources))formats['eco_'+key]='webp'
for(const key of ['foliage','facades','displays','district','garments'])formats['eco_'+key]='webp'
const painters=`
  import {bounds,makeWorld} from './world.js'
  import {ripples} from './water.js'
  import {textureBook} from './interiorKit.js'
  import {landAtlas} from './landuse.js'
  import {surfaceResponse} from './architecture.js'
  import {plantAtlas} from './plantAtlas.js'
  import {actorAtlas} from './actorModel.js'
  import {displayAtlas} from './shopDisplays.js'
  import {districtArt} from './districtArt.js'
  import {relief} from './relief.js'
  const {diffuse,glow}=surfaceResponse(true)
  const layers={
    waveTile:ripples().image,insideTiles:textureBook().image,
    foliage:plantAtlas().image,garments:actorAtlas().image,district:districtArt(),
    facades:diffuse.image,displays:displayAtlas().image,facadeProperties:surfaceResponse().image,
    illuminated:glow.image,relief:relief(bounds.right-bounds.left,bounds.bottom-bounds.top),landUse:landAtlas(makeWorld())
  }
  // Downsample in the build. The entry-level presets decode a single
  // smaller map instead of allocating the full master and scaling at runtime.
  window.paint=async(key,format,encoded)=>{
    if(!key.startsWith('lo_')&&!key.startsWith('eco_'))return layers[key].toDataURL('image/'+format,.967)
    const light=key.startsWith('eco_'),name=key.slice(light?4:3),canvas=document.createElement('canvas')
    let src=layers[name]
    if(!src){
      src=new Image();src.src=encoded
      await src.decode()
    }
    const cap=layers[name]?name==='facades'?1536:1024:['sky','storm','copper','palermo'].includes(name)?768:512
    const f=light?Math.min(1,cap/Math.max(src.width,src.height)):key==='lo_facades'?.625:.75
    canvas.width=Math.round(src.width*f);canvas.height=Math.round(src.height*f)
    const ctx=canvas.getContext('2d')
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(src,0,0,canvas.width,canvas.height)
    return canvas.toDataURL('image/'+format,light?.89:.932)
  }
`

async function prepare(images){
  const {outputFiles}=await build({
    stdin:{contents:painters,resolveDir:process.cwd()},target:'es2022',bundle:true,write:false,
    minify:true,legalComments:'none'
  })
  const script=outputFiles[0].text
  const input=createHash('sha256').update(script).update(JSON.stringify(formats))
  for(const name of Object.keys(sources))input.update(images[name])
  const hash=input.digest('hex')
  const cached=await readFile(folder+'/index.json','utf8').then(JSON.parse,()=>null)
  if(cached?.hash===hash){
    const files=await Promise.all(Object.entries(formats).map(async ([key,ext])=>{
      const bytes=await readFile(folder+'/'+key+'.'+ext).catch(()=>null)
      return bytes&&createHash('sha256').update(bytes).digest('hex')===cached.files[key]
    }))
    if(files.every(Boolean))return
  }
  await mkdir(folder,{recursive:true})
  const browser=await chromium.launch({headless:true,channel:'chrome',args:['--disable-gpu']})
  try{
    const page=await browser.newPage({offline:true})
    page.on('pageerror',err=>console.error(err))
    await page.addScriptTag({content:script})
    const files={}
    for(const [key,format] of Object.entries(formats)){
      const encoded=await page.evaluate(args=>window.paint(...args),[key,format,images[key.slice(4)]])
      const prefix='data:image/'+format+';base64,'
      if(!encoded.startsWith(prefix))throw Error('Could not prepare '+key)
      const bytes=Buffer.from(encoded.slice(prefix.length),'base64')
      await writeFile(folder+'/'+key+'.'+format,bytes)
      files[key]=createHash('sha256').update(bytes).digest('hex')
      console.log('Prepared',key,Math.round(bytes.length/1024)+' KiB')
    }
    await writeFile(folder+'/index.json',JSON.stringify({hash,files,formats},null,2)+'\n')
  }finally{await browser.close()}
}
export async function artwork(){
  for(let seed=0;seed<14;seed++)createActor('ped',seed)
  for(const kind of ['player','officer'])createActor(kind)
  for(const kind of ['car','police','boat','tractor'])for(const seed of kind==='car'?[...vehicleTypes.keys(),vehicleTypes.length+1]:[1]){
    createActor(kind,seed);createDistantActor(kind,seed)
  }
  const images={impulses:gzipSync(responses()).toString('base64'),models:gzipSync(actorLibrary()).toString('base64'),coast:gzipSync(coastline(makeWorld()).map.image.data).toString('base64')}
  for(const [key,file] of Object.entries(sources))
    images[key]='data:image/jpeg;base64,'+(await readFile(file)).toString('base64')
  await prepare(images)
  for(const [key,format] of Object.entries(formats))
    images[key]='data:image/'+format+';base64,'+(await readFile(folder+'/'+key+'.'+format)).toString('base64')
  return images
}
export async function runtimeAssets(){
  const images=await artwork()
  const result=await build({entryPoints:['sceneryWorker.js'],bundle:true,write:false,
    minify:true,legalComments:'inline',target:'es2019'})
  return {__ART__:JSON.stringify(images),__WORKER__:JSON.stringify(result.outputFiles[0].text)}
}
