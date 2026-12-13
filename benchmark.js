import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {cpus} from 'node:os'
import assert from 'node:assert/strict'
const file='Porto Lucente.html'
const walkOnly=process.argv.includes('--walk')
const digest=createHash('sha256').update(await readFile(file)).digest('hex')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
try{
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto(pathToFileURL(file).href+'#check')
  await page.waitForFunction(()=>window.testCity?.view.frame>15)
  const report=await page.evaluate(()=>{
    const {view}=testCity,gl=view.renderer.getContext()
    return {gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
      viewport:[innerWidth,innerHeight],drawingBuffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],
      preset:view.q.name,density:testCity.game.density}
  })
  report.sha256=digest
  report.chrome=browser.version()
  report.cpu=cpus()[0].model
  report.method='Headless Chrome, adaptive resolution, scripted gameplay inputs. Fresh session per segment. Excludes boot, travel and 2s warm-up.'
  console.log(report)
  report.samples=[]
  await page.click('#start')
  const segments=[
    ['foot',null,40,'Midday','Clear'],['car',1,65,'Sunset','Clear'],
    ['car',3,55,'Twilight','Rain'],['boat',null,45,'Sunset','Rain']]
  for(const [mode,route,seconds,sky,weather] of walkOnly?segments.slice(0,1):segments){
    await page.keyboard.press('Escape')
    await page.selectOption('#sky',sky)
    await page.selectOption('#weather',weather)
    await page.click('#home')
    if(mode==='foot')await page.click('#start')
    else{
      await page.keyboard.press('m')
      if(mode==='boat'){
        await page.getByText('Central pier',{exact:true}).click()
        await page.keyboard.press('e')
      }else await page.locator('#routes button').nth(route).click()
    }
    await page.waitForTimeout(2000)
    const sample=await page.evaluate(({mode,seconds})=>new Promise(resolve=>{
      const {view,game}=testCity
      const {p,keys,tour}=game,route=tour.run?.route,path=route?.path
      const start=performance.now(),frame=view.frame,times=[]
      const from={x:p.x,z:p.z}
      const corso=game.world.roads.find(a=>a.a===11&&a.b===12)
      let heading=1
      let prev=start,x=p.x,z=p.z,travelled=0,maxSpeed=0,minScale=1,stars=0,index=0,moving=0
      function tick(){
        const t=performance.now(),elapsed=(t-start)/1000
        times.push(t-prev)
        if(Math.abs(p.speed)>1)moving+=(t-prev)/1000
        prev=t
        keys.clear()
        if(mode==='foot'){
          if(p.x>79)heading=-1
          if(p.x< -24)heading=1
          // Aim down the same clear strip of sidewalk pedestrians use.
          const x=p.x+heading*2
          const pos=corso.points.findIndex(q=>q.x>=x)
          const a=corso.points[pos-1],b=corso.points[pos]
          const z=a.z+(b.z-a.z)*(x-a.x)/(b.x-a.x)-8.14
          game.camYaw=Math.atan2(x-p.x,z-p.z)
          keys.add('KeyW')
          if(elapsed%10<6)keys.add('ShiftLeft')
        }else if(mode==='car'){
          let best=Infinity
          for(let i=index;i<Math.min(index+15,path.length);i++){
            const d=Math.hypot(path[i].x-p.x,path[i].z-p.z)
            if(d<best){best=d;index=i}
          }
          const next=Math.min(index+4,path.length-2),a=path[next],b=path[next+1]
          const yaw=Math.atan2(b.x-a.x,b.z-a.z)
          const delta=Math.atan2(a.x-1.92*Math.cos(yaw)-p.x,a.z+1.92*Math.sin(yaw)-p.z)-p.yaw
          const angle=Math.atan2(Math.sin(delta),Math.cos(delta))
          const diff=angle-.32*p.spin-.16*p.steer
          if(Math.abs(diff)>.026)keys.add(diff>0?'KeyA':'KeyD')
          const target=Math.max(6,(route.name==='Riviera run'?12:16)-Math.abs(angle)*19)
          if(p.speed<target)keys.add('KeyW')
          else if(p.speed>target+1.5)keys.add('KeyS')
        }else{
          keys.add('KeyW')
          if(elapsed>5&&elapsed<8.3)keys.add('KeyD')
          if(elapsed>15&&elapsed<27)keys.add('KeyC')
        }
        travelled+=Math.hypot(p.x-x,p.z-z);x=p.x;z=p.z
        maxSpeed=Math.max(maxSpeed,p.speed)
        minScale=Math.min(minScale,view.scale)
        stars=Math.max(stars,game.sim.stars)
        if(elapsed<seconds&&testCity.screen==='hud'){requestAnimationFrame(tick);return}
        keys.clear()
        times.sort((a,b)=>a-b)
        const n=times.length
        resolve({mode:p.mode,route:route?.name,seconds:elapsed,frames:view.frame-frame,fps:(view.frame-frame)/elapsed,
          p95ms:times[Math.floor(n*.95)],p99ms:times[Math.floor(n*.99)],worstMs:times[n-1],
          framesOver33ms:times.filter(v=>v>33.34).length,travelled,movingSeconds:moving,maxSpeed,stars,minScale,
          from,to:{x,z},screen:testCity.screen,gates:tour.run?.index-1||0})
      }
      requestAnimationFrame(tick)
    }),{mode,seconds})
    Object.assign(sample,{sky,weather})
    console.log(sample)
    report.samples.push(sample)
    assert.equal(sample.mode,mode)
    assert.ok(sample.seconds>=seconds&&sample.screen==='hud')
  }
  await mkdir('checks',{recursive:true})
  report.errors=errors
  await writeFile(walkOnly?'checks/sidewalk.json':'checks/benchmark.json',JSON.stringify(report,null,2))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
