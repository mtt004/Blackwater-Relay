import {build} from 'esbuild'
import {readFile,writeFile,rename,rm} from 'node:fs/promises'
import {runtimeAssets} from './bake.js'
const define=await runtimeAssets()
const result=await build({entryPoints:['main.js'],bundle:true,write:false,minify:true,legalComments:'inline',
  target:'es2022',define})
const html=await readFile('index.html','utf8')
const code=result.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script')
const license=await readFile('node_modules/three/LICENSE','utf8')
const bundled=html.replace(/<!-- source -->[\s\S]*?<!-- end source -->/,()=>'<!--\n'+license+'-->\n<script>'+code+'</script>')
// Opening the file during a rebuild must still load a complete release.
const partial='Porto Lucente.'+process.pid+'.tmp'
try{
  await writeFile(partial,bundled)
  await rename(partial,'Porto Lucente.html')
}finally{await rm(partial,{force:true})}
console.log('Built Porto Lucente.html',bundled.length,'characters')
