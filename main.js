import {boardingAction,deckHint,embarkFerry} from './boarding.js'
import {cargoStart,terminals,dockStart} from './marine.js'
import {liftSite,onBridge} from './harbour.js'
import {prepareActors} from './actorModel.js'
import {stream} from './geometryStream.js'
import {Game} from './play.js'
import {makeWorld,clamp,district} from './world.js'
import {View,presets} from './render.js'
import {cartography} from './map.js'
import {Sound} from './sound.js'
import {Roam,clockTime,meters} from './roam.js'
import {loadImages,artQuality} from './assets.js'
import {dist} from './play.js'

const $=id=>document.getElementById(id)
let context,contextError
try{context=$('city').getContext('webgl2',{antialias:true,powerPreference:'high-performance'})}catch(e){contextError=e.message}
if(context)boot()
else window.showIssue('3D graphics unavailable','This game needs WebGL 2. Turn on graphics acceleration in Chrome or Edge and restart the browser. If the problem continues, check your graphics driver or try another device.',contextError||'The browser declined a WebGL 2 context.')

// Yield between setup stages so a cold shader cache never looks like a
// white or frozen tab. The bar advances on completed work, not a timer.
const stage=(title,amount)=>{
  if(!window.launchStopped){
    $('progress').textContent=title
    $('loadMeter').value=amount
  }
  return new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
}
async function boot(){
stream.start()
const config={preset:0,density:75,volume:45,adaptive:true,counter:false,weather:'Changing',sky:'Cycle'}
try{Object.assign(config,JSON.parse(localStorage.getItem('porto-lucente-v1')))}catch{}
await Promise.all([prepareActors(),loadImages(f=>{$('loadMeter').value=f*.18},config.preset)])
await stage('Laying out the city…',.18)
const game=new Game(makeWorld()),{sim,p,world}=game
let storage
try{storage=localStorage}catch{}
const tour=game.tour=new Roam(game,storage)
game.daylight=1
await stage('Building the waterfront…',.31)
const view=new View(game,$('city'),context),sound=new Sound()
await stage('Drawing the road map…',.58)
const drawMap=cartography(game,$('mini'),$('atlas'))
await stage('Preparing light and reflections…',.72)
let playing=false,screen='intro',prev=performance.now(),frames=0,elapsed=0,acc=0,fps=0,lastMap=0
function save(){
  try{localStorage.setItem('porto-lucente-v1',JSON.stringify(config))}catch{}
}
function show(next){
  screen=next
  for(let id of ['intro','hud','menu','map','arrest'])$(id).hidden=next!==id
  game.keys.clear()
  if(next==='map'){
    updateAtlas()
    view.prepareMap()
    if(!sim.stars)view.prime(tour.routes[5].path[8],1800)
  }
  if(next!=='map')stream.trim()
  if(next==='menu'){
    $('close').firstChild.textContent=playing?'Resume ':'Back '
    $('menuTitle').textContent=playing?'Paused':'Settings'
    $('home').hidden=!playing
  }
  if(next!=='hud')sound.update(game,0,0)
  prev=performance.now();acc=elapsed=frames=0
  view.budget.resume()
}
function play(){
  sound.start()
  playing=true
  show('hud')
}
function close(){show(playing?'hud':'intro')}
function apply(){
  const q=presets[config.preset]||presets[0]
  if(q!==view.q){
    const i=presets.indexOf(q)
    view.setQuality(i)
    artQuality(i).catch(e=>console.error('Unable to switch material resolution',e))
  }
  ;[...$('choices').children].forEach((button,i)=>button.setAttribute('aria-pressed',q===presets[i]))
  $('chosen').textContent=q.name+' graphics  /  '+(config.adaptive?'Adaptive':'Fixed')+' resolution'
  for(const id of ['adaptive','counter'])$(id).checked=config[id]
  for(const id of ['density','volume'])$(id).value=config[id]
  for(const id of ['sky','weather'])$(id).value=config[id]
  $('percent').textContent=config.density+'%'
  $('volumeLabel').textContent=config.volume+'%'
  game.density=config.density/100
  $('perf').hidden=!config.counter
  if(!config.adaptive&&(view.scale!==1||view.renderQ!==view.q))view.resetScale()
  save()
}
presets.forEach((q,i)=>{
  const b=document.createElement('button')
  b.className='preset';b.textContent=q.name
  b.onclick=()=>{config.preset=i;config.density=Math.round(q.density*20)*5;apply()}
  $('choices').append(b)
})
for(const id of ['adaptive','density','volume','counter']){
  $(id).oninput=e=>{config[id]=e.target.type==='checkbox'?e.target.checked:Number(e.target.value);apply()}
}
apply()
for(const id of ['sky','weather'])$(id).onchange=()=>{config[id]=$(id).value;save()}
function conditions(dt){
  const clock=sim.time
  const cycle=.5+.5*Math.cos(clock*Math.PI/300)
  game.daylight=({Midday:1,Sunset:.45,Twilight:.05})[config.sky]??cycle
  const rain=config.weather==='Changing'?clamp((Math.sin(clock*.029-2.7)-.48)*2.5,0,1):Number(config.weather==='Rain')
  game.wetness+=(rain-game.wetness)*(1-Math.exp(-dt*(config.weather==='Changing'?.48:2)))
}
function updateAtlas(){
  drawMap(true)
  $('mapText').textContent=sim.stars?'Travel locked during a pursuit':'Fast travel'
  $('travel').hidden=$('routes').hidden=!!sim.stars
  $('clearPin').hidden=!tour.target
  $('clearPin').textContent=tour.run?'Leave drive':'Clear route'
  const stats=tour.record
  $('records').textContent='Places '+stats.places.length+' / '+world.places.length+'   ·   Best slide '+meters(stats.drift)+'   ·   Pass streak '+stats.close
  $('guide').textContent=sim.searching?'Orange shows the search area. The mint ring tracks escape. ':tour.run?'Follow the cyan line. Press T to leave the drive. ':'Click to set a route. P marks your car. '
  for(const [i,a] of world.places.entries()){
    const b=document.createElement('button')
    b.textContent=(stats.places.includes(a.name)?'✓ ':'')+(i+1)+'  '+a.name
    b.onclick=()=>{tour.waypoint(world.nearest(a.x,a.z).point);updateAtlas()}
    $('guide').append(b)
  }
  for(const [i,button] of [...$('routes').children].entries()){
    const route=tour.routes[i],best=stats.best[route.name]
    button.querySelector('span').textContent=meters(route.length)+'  ·  '+(best?'Personal best '+clockTime(best.time):route.info)
  }
}
$('atlas').addEventListener('click',updateAtlas)
$('clearPin').onclick=()=>{tour.cancel();updateAtlas()}
for(const route of tour.routes){
  const b=document.createElement('button')
  b.className='spot';b.textContent=route.name
  b.append(document.createElement('span'))
  b.onpointerenter=b.onfocus=()=>{if(!sim.stars)view.prime(route.path[8])}
  b.onclick=()=>{
    if(tour.start(route))play()
    else $('mapText').textContent='Start occupied. Try a different drive.'
  }
  $('routes').append(b)
}
const spots=[world.spawn,...world.docks.map(d=>({x:d.x+2,z:d.z+19,yaw:.29})),
  ...[5,6,7].map(index=>({drive:tour.routes[index]}))]
spots.forEach((point,i)=>{
  const b=document.createElement('button')
  b.textContent=['High street','Cala pier','Central pier','Old port','Riva pier','Saline pier','Southwark pier','Meridian pier','Port pier','Kingshaven','Alder Vale','Port Sterling'][i]
  b.className='spot'+(point.drive?' destination':'')
  b.onpointerenter=b.onfocus=()=>{if(!sim.stars)view.prime(point.drive?.path[8]||point)}
  b.onclick=()=>{
    if(sim.stars)return
    if(point.drive){
      if(!tour.start(point.drive,true)){
        $('mapText').textContent='Road occupied. Try another location.'
        return
      }
    }else{
      tour.cancel()
      game.reset(point)
    }
    play()
  }
  $('travel').append(b)
})
$('settings').onclick=()=>show('menu')
$('start').onclick=play;$('close').onclick=$('closeMap').onclick=close
$('openMap').onclick=()=>show('map')
$('home').onclick=()=>{tour.cancel();game.newSession();playing=false;show('intro')}
$('restart').onclick=()=>{tour.cancel();game.newSession();play()}
$('fullscreen').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()}catch{$('fullscreen').textContent='Use F11 for full screen'}
}
window.addEventListener('resize',()=>view.resize())
$('city').addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  game.keys.clear()
  sound.update(game,0,0)
  window.showIssue('Graphics connection lost','Your session is paused. Close other graphics-heavy tabs. The game will resume if the browser restores graphics. Retry launch to start a fresh session.','WebGL context lost')
})
$('city').addEventListener('webglcontextrestored',()=>{
  window.launchStopped=false
  $('loading').hidden=true
  view.prepared=false
  view.renderer.shadowMap.needsUpdate=true
  view.resize()
  show(screen==='hud'?'menu':screen)
})
window.addEventListener('blur',()=>{if(screen==='hud')show('menu')})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&screen==='hud')show('menu')})
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return
  const key=e.code
  if(e.repeat)return
  if(key==='Enter'&&e.target.tagName!=='BUTTON'){
    if(screen==='intro')play()
    else if(screen==='arrest')$('restart').click()
    else close()
  }
  if(screen==='arrest')return
  if(key==='Escape'||key==='KeyP'){
    if(screen==='hud')show('menu')
    else close()
    return
  }
  if(key==='KeyM'){screen==='map'?close():show('map');return}
  if(screen!=='hud')return
  if(key==='KeyT'&&tour.target){tour.cancel();game.toast('Free roam')}
  if(key==='KeyG'&&p.vehicle!==sim.starter){
    if(sim.stars)return game.toast('Lose the patrols before returning to your car')
    const car=sim.starter
    for(const offset of [1.9,-1.9,2.6,-2.6]){
      const x=car.x+Math.cos(car.yaw)*offset,z=car.z-Math.sin(car.yaw)*offset
      if(!world.blocked(x,z,.35)&&!world.obstacle(x,z,.35)&&!sim.cars.some(c=>c!==car&&dist(c,{x,z})<2)){
        tour.cancel();game.reset({x,z,yaw:car.yaw});return
      }
    }
    game.toast('No room beside your car')
  }
  if(key==='KeyE'||key==='KeyF')game.use()
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(key))e.preventDefault()
  game.keys.add(key)
})
window.addEventListener('keyup',e=>game.keys.delete(e.code))
$('city').onpointerdown=e=>$('city').setPointerCapture(e.pointerId)
$('city').onpointermove=e=>{
  if(screen==='hud'&&e.buttons)game.look(e.movementX*.005,e.movementY*.004)
}
$('city').oncontextmenu=e=>e.preventDefault()
$('city').onwheel=e=>view.zoom=clamp(view.zoom+e.deltaY*.001,.64,1.73)

function hud(){
  if(sim.time-lastMap>.063||sim.time<lastMap){
    lastMap=sim.time
    drawMap(false)
    $('name').textContent=p.deck?p.deck.name+(p.upper?'  ·  Upper deck':'  ·  Main deck'):district(p.x,p.z)
    $('conditions').textContent=(game.daylight>.65?'Daylight':game.daylight>.24?'Golden hour':'Twilight')+'   /   '+(game.wetness>.32?'Rain':'Clear')
    const r=tour.run
    $('nav').textContent=r?r.route.name+'   ·   '+clockTime(r.elapsed)+'   ·   '+r.index+' / '+(r.route.gates.length-1)
      :tour.pin?'Waypoint   ·   '+meters(tour.distance)+'   ·   T to clear':''
    $('chain').textContent=tour.drift>3?'Slide  ·  '+meters(tour.drift):tour.combo?'Clean pass  × '+tour.combo:''
  }
  $('speed').hidden=!p.vehicle
  if(p.vehicle){
    const speed=Math.round(Math.abs(p.speed)*3.6)
    $('kmh').textContent=speed
    $('kmh').style.color=p.mode==='car'&&speed>p.limit+4?'#ff8961':''
    $('limit').hidden=p.mode==='boat';$('limit').textContent=p.limit
    $('units').textContent=p.speed<-.1?'R  /  KM/H':'KM/H'
  }
  $('status').hidden=!sim.stars
  if(sim.stars){
    $('stars').textContent='★'.repeat(sim.stars)+'☆'.repeat(5-sim.stars)
    $('reason').textContent=sim.arrestProgress?'Being detained':sim.searching?'Searching  ·  '+Math.floor(sim.escapeProgress*100)+'% escaped':sim.reason
    $('bar').style.width=(sim.searching?sim.escapeProgress:sim.arrestProgress)*100+'%'
    $('bar').style.background=sim.searching?'#41ffd5':'#ff735e'
  }
  const target=game.candidate()
  const nearLand=world.shore(p.x,p.z)>-5||world.pier(p.x,p.z,5)
  const boarding=boardingAction(game)
  const action=boarding?boarding.title:p.deck?'':p.vehicle?(Math.abs(p.speed)<2.3?(p.mode==='boat'?(nearLand?'Step ashore':''):p.vehicle.kind==='tractor'?'Dismount tractor':onBridge(p,3.04)?'Clear span to park':'Exit vehicle'):''):
    target?(target.kind==='boat'?'Board motorboat':target.kind==='tractor'?'Drive tractor':target===sim.starter?'Enter your car':target.owned?'Enter car':'Steal vehicle'):''
  const hint=action?'<kbd>E</kbd> '+action:''
  if($('hint').dataset.current!==hint){$('hint').innerHTML=hint;$('hint').dataset.current=hint}
  $('msg').textContent=sim.warning||game.message||sim.harbour.info(p)||(!action&&deckHint(game)||'')
}
function measure(dt){
  if(config.adaptive&&view.frame>10)view.adapt(dt)
  elapsed+=dt;frames++
  if(elapsed<1.25)return
  fps=frames/elapsed
  frames=elapsed=0
  const info=view.renderer.info.render,c=$('city')
  $('perf').textContent=Math.round(fps)+' FPS · '+c.width+' × '+c.height+' · '+info.calls+' draws · '+Math.round(info.triangles/1000)+'k tris'
}
function loop(now){
  if(window.launchStopped){requestAnimationFrame(loop);return}
  const raw=(now-prev)*.001
  const dt=clamp(raw,0,.16)
  prev=now
  if((screen==='hud'||screen==='intro')&&!document.hidden){
    conditions(dt)
    acc+=dt
    while(acc>=1/60){
      if(screen==='intro')sim.step(1/60,p,game.density)
      else {game.step(1/60);tour.advance(1/60)}
      acc-=1/60
    }
    view.draw(dt,screen==='intro')
    if(screen==='hud'){
      hud()
      sound.update(game,dt,config.volume*.01)
      if(sim.arrested)show('arrest')
    }
    if(view.frame===1&&!window.launchStopped){
      $('loadMeter').value=1
      $('loading').hidden=true
      prev=performance.now()
    }else if(raw>0)measure(raw)
  }
  requestAnimationFrame(loop)
}
if(location.hash==='#check')window.testCity={game,view,stream,show,play,get fps(){return fps},get screen(){return screen}}
requestAnimationFrame(loop)
}
