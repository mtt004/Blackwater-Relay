import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
try{
  const page=await b.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'){console.log(m.text().slice(0,350));if(m.type()==='error')errors.push(m.text())}})
  const url=pathToFileURL('Porto Lucente.html').href+'#check'
  const ready=()=>page.waitForFunction(()=>window.testCity?.view.frame>3)
  const key=k=>page.keyboard.press(k)
  const snap=async name=>{
    await page.waitForTimeout(620)
    await page.screenshot({path:'checks/'+name+'.jpg',quality:88})
  }
  await page.goto(url)
  await ready()
  await key('m')
  await page.click('#guide button:nth-child(2)')
  assert.ok(await page.evaluate(()=>testCity.game.tour.line.length>150))
  await page.click('#atlas',{position:{x:330,y:200}})
  assert.ok(await page.evaluate(()=>testCity.game.tour.pin))
  await key('m')
  await key('Enter')
  await key('t')
  assert.ok(await page.evaluate(()=>!testCity.game.tour.target))
  assert.equal(await page.evaluate(()=>testCity.game.tour.routes.length),9)
  for(let i=0;i<9;i++){
    await key('m')
    await page.locator('#routes button').nth(i).click()
    await snap('route'+i)
    console.log(await page.evaluate(()=>[testCity.game.tour.run?.route.name,testCity.game.p.speed,testCity.screen]))
    assert.ok(await page.evaluate(()=>testCity.game.tour.run&&testCity.game.p.vehicle===testCity.game.sim.starter))
    await page.keyboard.down('w')
    await page.waitForTimeout(900)
    await page.keyboard.up('w')
    assert.ok(await page.evaluate(()=>testCity.game.tour.run?.elapsed>0))
    await key('t')
  }
  // Synthetic gate pass to verify the complete browser storage and replay path.
  await page.evaluate(()=>{
    const {game:g}=testCity,t=g.tour,route=t.routes[1]
    if(!t.start(route))throw Error('Climb start blocked')
    for(const a of route.path.slice(8)){
      Object.assign(g.p,{x:a.x,z:a.z,yaw:a.yaw,speed:13})
      g.sim.time+=.2
      t.advance(.2)
      if(!t.run)break
    }
  })
  await page.reload()
  await ready()
  await key('m')
  const climb=page.locator('#routes button').nth(1)
  assert.match(await climb.textContent(),/Personal best/)
  await climb.click()
  await page.keyboard.down('w')
  await page.waitForFunction(()=>testCity.game.tour.ghost)
  await snap('replay')
  await page.keyboard.up('w')
  await key('t')
  for(let i=1;i<=8;i++){
    await key('m')
    await page.locator('#travel button').nth(i).click()
    await key('e')
    assert.equal(await page.evaluate(()=>testCity.game.p.mode),'boat')
    await key('e')
    assert.equal(await page.evaluate(()=>testCity.game.p.mode),'foot')
  }
  await key('g')
  assert.ok(await page.evaluate(()=>testCity.game.candidate()===testCity.game.sim.starter))
  await key('Escape')
  await page.selectOption('#sky','Sunset')
  await page.click('#home')
  await page.click('#start')
  await key('e')
  await snap('golden')
  await key('Escape')
  await page.selectOption('#sky','Twilight')
  await page.selectOption('#weather','Rain')
  await key('Escape')
  await page.waitForTimeout(1200)
  await snap('rain')
  assert.ok(await page.evaluate(()=>testCity.game.wetness>.85))
  // Isolate a last-known-position search at sea with no sight line to an officer.
  await key('m')
  await page.locator('#travel button').nth(2).click()
  await key('e')
  await page.evaluate(()=>{
    const {p,sim}=testCity.game
    p.z+=195
    sim.offence('Vehicle theft',2,p)
    p.x+=50
  })
  await page.waitForFunction(()=>testCity.game.sim.escapeProgress>.13)
  await snap('search')
  await key('m')
  assert.ok(await page.isHidden('#travel'))
  await snap('atlasSearch')
  await key('m')
  await page.waitForFunction(()=>testCity.game.sim.stars===0)
  console.log('escaped')
  await page.evaluate(()=>{
    window.loss=testCity.view.renderer.getContext().getExtension('WEBGL_lose_context')
    loss.loseContext()
  })
  await page.waitForSelector('#retry')
  await snap('lost')
  await page.evaluate(()=>loss.restoreContext())
  await page.waitForSelector('#menu')
  await key('Escape')
  await page.waitForFunction(()=>testCity.screen==='hud'&&!window.launchStopped)
  await snap('restored')
  assert.deepEqual(errors,[])
  await page.addInitScript(()=>{
    if(sessionStorage.failed)return
    sessionStorage.failed='1'
    const get=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(k,...args){
      return k==='webgl2'?null:get.call(this,k,...args)
    }
  })
  await page.reload()
  await page.waitForSelector('#retry')
  await snap('noWebGL')
  await page.click('#retry')
  await ready()
  assert.deepEqual(errors,[])
  console.log('launch and context recovery passed')
}finally{await b.close()}
