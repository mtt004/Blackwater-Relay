import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {build} from 'esbuild'

test('The Python launcher refreshes every local ES module with the same revision',async()=>{
  const {metafile}=await build({entryPoints:['main.js'],bundle:true,metafile:true,write:false,packages:'external'})
  const html=await readFile('index.html','utf8')
  const modules=html.match(/const modules=`([^`]+)`/)[1].trim().split(/\s+/).map(s=>s+'.js')
  assert.deepEqual(modules.sort(),Object.keys(metafile.inputs).sort(),
    'Update the development import map in index.html to match main.js')
})
