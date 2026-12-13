// Deterministic camera survey. Runs against a standalone build, offline.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'

const [, ,name='visual',quality='0',list='',file='Porto Lucente.html',width='1366']=process.argv
if(!/^[\w-]+$/.test(name)||!/^[0-4]$/.test(quality))throw Error('Expected a folder name and preset 0..4')
const out='checks/'+name
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
try{
  const page=await browser.newPage({viewport:{width:+width,height:Math.round(width*9/16)},offline:true})
  const errors=[],warnings=[],requests=[]
  page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  page.on('console',m=>{
    if(!['error','warning'].includes(m.type()))return
    const msg=m.text().slice(0,2000)
    console.log(msg)
    ;(m.type()==='error'?errors:warnings).push(msg)
  })
  await page.addInitScript(preset=>localStorage.setItem('porto-lucente-v1',JSON.stringify({preset,adaptive:false})),+quality)
  const start=Date.now()
  await page.goto(pathToFileURL(file).href+'#check')
  await page.waitForFunction(()=>window.testCity?.view.frame>3||window.launchStopped)
  assert.equal(await page.evaluate(()=>window.launchStopped||false),false)
  const info=await page.evaluate(()=>{
    const {view,show}=testCity
    show('menu')
    const gl=view.renderer.getContext()
    return {gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
      screen:[innerWidth,innerHeight],buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],preset:view.q.name}
  })
  info.launch=Date.now()-start
  console.log(info)
  const shots=list?list.split(','):['intro','street','car','wet','night','portrait','junction','marina','beach','pass','vines','market','boat','gold','rain']
  const frames=[]
  for(const shot of shots){
    const frame=await page.evaluate(async shot=>{
      const {game:g,view}=testCity,{sim,p,world:w,tour}=g
      g.newSession()
      g.density=view.q.density
      tour.cancel()
      view.zoom=1
      view.slope=0
      g.daylight=1
      g.wetness=0
      const stand=(x,z,yaw,pitch=.16)=>{g.reset({x,z,yaw});g.pitch=pitch}
      const enter=()=>{g.use();if(!p.vehicle)throw Error('Vehicle missing')}
      const sail=()=>{
        const d=w.docks[1]
        stand(d.x+2,d.z+19,0)
        enter()
        Object.assign(p,{z:d.z+76,yaw:-1.89,speed:13})
        g.camYaw=p.yaw-.63
        g.pitch=.25
        Object.assign(p.vehicle,{x:p.x,z:p.z,yaw:p.yaw,speed:13})
        p.y=g.ground(p)
      }
      switch(shot){
        case 'intro':break
        case 'street':break
        case 'portrait':g.camYaw+=2.79;g.pitch=.035;view.zoom=.66;break
        case 'car':enter();break
        case 'threequarter':enter();g.camYaw+=2.38;view.zoom=.8;g.pitch=.11;break
        case 'wet':enter();g.daylight=.62;g.wetness=.83;break
        case 'night':enter();g.daylight=.04;g.wetness=1;break
        case 'dusk':enter();g.daylight=.08;break
        case 'sunset':enter();g.daylight=.45;break
        case 'shop':stand(8,148,2.73,.065);break
        case 'junction':stand(-42,136,1.38,.24);break
        case 'marina':stand(35,320,Math.PI,.12);break
        case 'beach':stand(66,269,-1.38,.17);break
        case 'pass':tour.start(tour.routes[1]);break
        case 'vines':tour.start(tour.routes[2]);break
        case 'resort':tour.start(tour.routes[3]);break
        case 'alps':tour.start(tour.routes[4]);break
        case 'market':stand(876,-530,-1.96,.08);break
        case 'wheel':stand(-1228,97,-1.71,-.06);break
        case 'boat':sail();break
        case 'stern':case 'bow':
          sail();g.camYaw=p.yaw+(shot==='stern'?.53:2.57);g.pitch=.26;view.zoom=.65;break
        case 'wake':sail();g.daylight=.45;g.pitch=.33;break
        case 'gold':sail();g.camYaw=2.67;g.daylight=.45;break
        case 'rain':sail();g.wetness=1;g.daylight=.34;break
        default:throw Error('Unknown view '+shot)
      }
      for(let i=0;i<90;i++)sim.step(1/60,p,g.density)
      const intro=shot==='intro'
      view.frame=0
      if(shot==='wake'){
        g.keys.add('KeyW')
        for(let i=0;i<192;i++){
          if(i===120)g.keys.add('KeyD')
          g.step(1/60)
          if(i%4===3)view.draw(1/15)
        }
        g.keys.clear()
        g.camYaw=p.yaw-.76
        if(p.speed<8)throw Error('Boat stalled')
      }
      for(let i=0;i<10;i++){
        await new Promise(requestAnimationFrame)
        view.draw(1/60,intro)
      }
      const {renderer}=view,gl=renderer.getContext()
      const data=renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1]
      return {shot,bytes:data,draws:renderer.info.render.calls,tris:renderer.info.render.triangles,err:gl.getError(),mem:renderer.info.memory}
    },shot)
    const {bytes,...sample}=frame
    const data=Buffer.from(bytes,'base64')
    assert.ok(data.length>10000)
    await writeFile(out+'/'+shot+'.jpg',data)
    frames.push(sample)
    console.log(shot,sample.draws,Math.round(sample.tris/1000)+'k')
    assert.equal(frame.err,0)
    assert.deepEqual(errors,[])
  }
  await writeFile(out+'/results.json',JSON.stringify({info,frames,errors,warnings,requests},null,2))
  assert.deepEqual(errors,[])
  assert.deepEqual(requests,[])
}finally{await browser.close()}
