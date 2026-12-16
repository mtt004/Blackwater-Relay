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
        case 'tractor':case 'yard':case 'cab':case 'tractorRear':{
          g.reset(g.tractorYard())
          if(shot!=='yard'){
            enter()
            g.camYaw+=shot==='tractor'?2.32:shot==='cab'?1.71:.28
            view.zoom=shot==='cab'?.467:.883
            g.pitch=shot==='cab'?.02:shot==='tractor'?.093:.232
          }
          break
        }
        case 'intro':break
        case 'street':break
        case 'westend':stand(2205,-516,1.695,-.089);break
        case 'mill':case 'barn':case 'granary':case 'farmhouse':case 'millgold':{
          const a=w.farms.find(q=>q.form===({mill:'mill',barn:'dairy',granary:'granary',farmhouse:'cottage',millgold:'mill'})[shot])
          const d=shot==='mill'||shot==='millgold'?27:22
          stand(a.x+a.s*d+a.c*8,a.z+a.c*d-a.s*8,a.yaw+Math.PI+.307,shot.startsWith('mill')?-.363:-.191)
          if(shot==='millgold')g.daylight=.443
          break
        }
        case 'valley':stand(2013,-1312,-1.78,.117);break
        case 'harvest':stand(2427,-1753,-.294,.15);break
        case 'farms':tour.start(tour.routes[6]);break
        case 'pierhead':stand(3690,88,1.31,-.07);break
        case 'port':tour.start(tour.routes[7]);break
        case 'dock':case 'dockNight':stand(3415,61,2.64,-.176)
          if(shot==='dockNight')g.daylight=.054
          break
        case 'dock2':stand(3607,-48,-.39,-.115);break
        case 'customs':{
          const a=w.depots.find(q=>q.name)
          stand(a.x+a.s*(a.depth/2+17)-a.c*7,a.z+a.c*(a.depth/2+17)+a.s*7,a.yaw+Math.PI-.28,-.139)
          break
        }
        case 'harbour':case 'shipping':case 'freighter':case 'shippingGold':{
          const d=w.docks[7]
          stand(d.x+2,d.z+19,0);enter()
          const [x,z,yaw,pitch]=shot==='harbour'?[3710,411,-3.03,-.06]:
            shot==='freighter'?[3522,91,-2.456,-.179]:[3519,236,-3.119,-.157]
          Object.assign(p,{x,z,yaw,speed:2});Object.assign(p.vehicle,{x,z,yaw,speed:2})
          g.pitch=pitch;g.camYaw=yaw;p.y=g.ground(p)
          if(shot==='shippingGold')g.daylight=.439
          break
        }
        case 'parliament':stand(2293,-99,1.92,-.225);break
        case 'clock':stand(2361,-105,2.808,-.532);break
        case 'westside':stand(2213,-367,-.034,-.052);break
        case 'streetshop':{
          const a=w.city.find(b=>b.form==='brick'&&b.x>2180&&b.z< -460)
          const d=a.depth/2+2.1
          stand(a.x+a.s*d,a.z+a.c*d,a.yaw+Math.PI-.53,.037)
          break
        }
        case 'bridge':case 'bridgegold':case 'bridgenight':stand(2520,-147,1.59,-.166)
          if(shot==='bridgegold')g.daylight=.45
          if(shot==='bridgenight')g.daylight=.062
          break
        case 'exchange':stand(2416,-548,1.61,-.138);break
        case 'midtown':case 'midnight':case 'storm':
          stand(2842,-598,1.55,-.211)
          if(shot==='midnight')g.daylight=.061
          if(shot==='storm'){g.daylight=.35;g.wetness=.86}
          break
        case 'flatiron':stand(2992,-591,-2.23,-.58);break
        case 'needle':stand(2975,-181,2.382,-.499);break
        case 'spire':stand(2947,-602,2.54,-.82);break
        case 'highrise':stand(3014,-407,-.386,-.238);break
        case 'heath':stand(2484,-999,.662,-.06);break
        case 'skylineday':case 'skylinegold':case 'skylinenight':
        case 'alder':case 'lions':case 'upstream':{
          const d=w.docks[6]
          stand(d.x+2,d.z+19,0)
          enter()
          const [x,z,yaw,pitch]=shot==='alder'?[2602,-311,1.41,-.221]:
            shot==='upstream'?[2598,-289,-2.98,-.138]:
            shot==='lions'?[2653,19,3.024,-.187]:[2653,377,2.941,-.114]
          g.daylight=shot==='skylinenight'?.055:shot==='skylinegold'?.453:1
          Object.assign(p,{x,z,yaw,speed:2})
          Object.assign(p.vehicle,{x,z,yaw,speed:2})
          g.pitch=pitch;g.camYaw=yaw;p.y=g.ground(p)
          break
        }
        case 'portrait':g.camYaw+=2.79;g.pitch=.035;view.zoom=.66;break
        case 'profile':g.camYaw+=2.55;g.pitch=.287;view.zoom=.218;break
        case 'head':g.camYaw+=Math.PI;g.pitch=.305;view.zoom=.226;break
        case 'jacket':g.camYaw+=.64;g.pitch=.08;view.zoom=.348;break
        case 'bench':case 'seated':break
        case 'crowd':g.camYaw=1.48;g.pitch=.03;view.zoom=.59;break
        case 'car':enter();break
        case 'skid':case 'spray':case 'dust':case 'mist':
          enter();g.wetness=shot==='spray'||shot==='mist'?1:0
          g.daylight=shot==='mist'?.095:.89
          break
        case 'threequarter':enter();g.camYaw+=2.38;view.zoom=.8;g.pitch=.11;break
        case 'wet':enter();g.daylight=.62;g.wetness=.83;break
        case 'night':enter();g.daylight=.04;g.wetness=1;break
        case 'signals':case 'strobe':case 'brake':case 'beams':
          enter();g.daylight=.04;g.wetness=shot==='beams'?0:.91
          if(shot==='beams'){g.camYaw+=2.4;g.pitch=.14;view.zoom=1.09}
          if(shot==='brake'){view.zoom=.87;g.camYaw-=.48;g.pitch=.145}
          break
        case 'dusk':enter();g.daylight=.08;break
        case 'sunset':enter();g.daylight=.45;break
        case 'shop':stand(8,148,2.73,.065);break
        case 'glass':case 'glassNight':{
          const b=w.lots.filter(a=>a.style==='shop').sort((a,b)=>Math.hypot(a.x+11,a.z-140)-Math.hypot(b.x+11,b.z-140))[0]
          const d=b.depth*.5+2.58
          stand(b.x+b.s*d,b.z+b.c*d,b.yaw+Math.PI-.41,.061)
          if(shot==='glassNight')g.daylight=.053
          break
        }
        case 'junction':stand(-42,136,1.38,.24);break
        case 'node27':case 'node30':case 'node37':case 'node53':{
          const node=w.nodes[Number(shot.slice(4))]
          stand(node.x,node.z,0,1.13);view.zoom=5;break
        }
        case 'tail':enter();view.zoom=.67;g.camYaw-=.64;g.pitch=.075;break
        case 'front':enter();view.zoom=.66;g.camYaw+=2.81;g.pitch=.051;break
        case 'side':enter();view.zoom=.78;g.camYaw+=1.42;g.pitch=.032;break
        case 'moored':{
          const d=w.docks[1]
          stand(d.x+2,d.z+19,0);enter();g.camYaw-=.6;view.zoom=.74;break
        }
        case 'marina':stand(35,320,Math.PI,.12);break
        case 'beach':stand(66,269,-1.38,.17);break
        case 'sand':stand(48,287,-1.33,.115);break
        case 'linen':stand(49,287,2.95,.26);break
        case 'landing':stand(35,269,.17,.18);break
        case 'lido':stand(70,287,1.98,.24);break
        case 'strand':stand(15,282,1.62,.163);break
        case 'surf':stand(16,288,.59,.34);break
        case 'prints':stand(5,277,1.12,.43);break
        case 'breaker':stand(55,303,-1.31,.24);break
        case 'shore':stand(21,268,2.52,.11);break
        case 'copper':stand(11,239,Math.PI,-.42);break
        case 'cornice':stand(-36,232,-2.22,-.27);break
        case 'lobby':stand(11,217,-2.66,-.055);break
        case 'boulevard':stand(63,221,-1.886,-.16);break
        case 'liner':stand(-62,238,-2.85,-.45);break
        case 'twilight':stand(35,320,Math.PI,.01);g.daylight=.089;break
        case 'counter':stand(861,-536,-1.81,.052);break
        case 'fruit':stand(862,-547,-1.42,.082);break
        case 'evening':stand(862,-547,-1.42,.082);g.daylight=.19;break
        case 'kiosk':case 'club':case 'cabins':case 'lidoNight':{
          const k=w.pavilions[shot==='club'?6:shot==='cabins'?7:5]
          stand(k.x+k.s*8.94+k.c*3.85,k.z+k.c*8.94-k.s*3.85,k.yaw+Math.PI+.376,.071)
          if(shot==='lidoNight')g.daylight=.09
          break
        }
        case 'jetty':stand(34.9,315.2,0,.18);break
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
      if(shot==='bench'||shot==='seated'){
        for(let i=0;i<280;i++)sim.step(1/60,p,g.density)
        const occupied=sim.people.filter(a=>a.bench&&a.sit>.96)
          .sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))
        if(!occupied.length)throw Error('No pedestrians seated')
        const a=occupied[0],yaw=a.bench.yaw+(shot==='seated'?.86:.19)
        stand(a.x+Math.sin(yaw)*1.74+1.71*Math.cos(yaw),
          a.z+Math.cos(yaw)*1.74-1.71*Math.sin(yaw),yaw+Math.PI+.21,.17)
        view.zoom=.774
      }
      if(shot==='brake')p.vehicle.braking=true
      // A repeatable look at the two halves of a light bar cycle.
      if(shot==='signals'||shot==='strobe'){
        const unit=sim.cars.find(c=>c.kind==='police')
        const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
        Object.assign(unit,{occupied:true,siren:true,x:p.x+10*s+4.96*c,z:p.z+10*c-4.96*s,yaw:p.yaw+Math.PI})
        sim.time=(shot==='strobe'?9.5:8.5)*Math.PI/19
      }
      const intro=shot==='intro'
      view.frame=0
      if(shot==='prints'){
        g.keys.add('KeyW')
        for(let i=0;i<168;i++){
          g.step(1/60)
          if(i%3===2)view.draw(1/20)
        }
        g.keys.clear()
        const marks=view.scene.getObjectByName('Footprints in sand')
        if(!marks||marks.count<6)throw Error('Shoe contact failed '+marks?.count+' stamps')
        g.pitch=.73;g.camYaw+=.34;view.zoom=1.21
      }
      if(['skid','spray','mist','dust'].includes(shot)){
        const s=Math.sin(p.yaw),c=Math.cos(p.yaw),start={x:p.x,z:p.z}
        const offroad=shot==='dust',skid=shot==='skid'?1:0
        g.pitch=.14;g.camYaw-=.52
        for(let i=0;i<=28;i++){
          const dx=offroad?-12:3.5
          const pose={x:start.x+s*i*.63+c*dx,z:start.z+c*i*.63-s*dx,speed:19,skid,offroad}
          Object.assign(p,pose)
          Object.assign(p.vehicle,pose)
          p.y=g.ground(p)
          sim.time+=1/30
          view.draw(1/30)
        }
      }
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
