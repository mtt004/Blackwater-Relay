// Bake generated material atlases outside gameplay. The cache is local to
// this project. A normal build only opens a headless browser when inputs change.
import {build} from 'esbuild'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright-core'
import {sources} from './assets.js'

const folder='assets/prepared'
const formats={
  foliage:'webp',garments:'webp',facades:'webp',displays:'webp',
  facadeProperties:'png',illuminated:'png',relief:'png'
}
const painters=`
  import {bounds} from './world.js'
  import {surfaceResponse} from './architecture.js'
  import {plantAtlas} from './plantAtlas.js'
  import {actorAtlas} from './actorModel.js'
  import {displayAtlas} from './shopDisplays.js'
  import {relief} from './map.js'
  const {diffuse,glow}=surfaceResponse(true)
  const layers={
    foliage:plantAtlas().image,garments:actorAtlas().image,
    facades:diffuse.image,displays:displayAtlas().image,facadeProperties:surfaceResponse().image,
    illuminated:glow.image,relief:relief(bounds.right-bounds.left,bounds.bottom-bounds.top)
  }
  window.paint=(key,format)=>layers[key].toDataURL('image/'+format,.967)
`

async function prepare(){
  const {outputFiles}=await build({
    stdin:{contents:painters,resolveDir:process.cwd()},target:'es2022',bundle:true,write:false,
    minify:true,legalComments:'none'
  })
  const script=outputFiles[0].text
  const hash=createHash('sha256').update(script).update(JSON.stringify(formats)).digest('hex')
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
      const encoded=await page.evaluate(args=>window.paint(...args),[key,format])
      const prefix='data:image/'+format+';base64,'
      if(!encoded.startsWith(prefix))throw Error('Could not prepare '+key)
      const bytes=Buffer.from(encoded.slice(prefix.length),'base64')
      await writeFile(folder+'/'+key+'.'+format,bytes)
      files[key]=createHash('sha256').update(bytes).digest('hex')
      console.log('Prepared',key,Math.round(bytes.length/1024)+' KiB')
    }
    await writeFile(folder+'/index.json',JSON.stringify({hash,files},null,2)+'\n')
  }finally{await browser.close()}
}
export async function artwork(){
  const images={}
  for(const [key,file] of Object.entries(sources))
    images[key]='data:image/jpeg;base64,'+(await readFile(file)).toString('base64')
  await prepare()
  for(const [key,format] of Object.entries(formats))
    images[key]='data:image/'+format+';base64,'+(await readFile(folder+'/'+key+'.'+format)).toString('base64')
  return images
}
