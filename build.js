import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
import {artwork} from './bake.js'
const images=await artwork()
const result=await build({entryPoints:['main.js'],bundle:true,write:false,minify:true,legalComments:'inline',
  target:'es2022',define:{__ART__:JSON.stringify(images)}})
const html=await readFile('index.html','utf8')
const code=result.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script')
const license=await readFile('node_modules/three/LICENSE','utf8')
const bundled=html.replace(/<!-- source -->[\s\S]*?<!-- end source -->/,()=>'<!--\n'+license+'-->\n<script>'+code+'</script>')
await writeFile('Porto Lucente.html',bundled)
console.log('Built Porto Lucente.html',bundled.length,'characters')
