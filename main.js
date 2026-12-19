import {profile} from './vehicleSpecs.js'
import {travelHUD} from './transitHud.js'
import {transportMap} from './transitMap.js'
import {FramePacer} from './frameBudget.js'
import {journal} from './journal.js'
import {discoveryAtSea,diveHint} from './diveSites.js'
import {goOverboard,swimmingAction} from './swim.js'
import {dockPilot} from './shipping.js'
import {board,boardingAction,deckHint,embarkFerry} from './boarding.js'
import {cargoStart,terminals,dockStart,stationStart,worldPoint,wheelPosition} from './marine.js'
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
function settings(){
  const cfg={preset:0,density:35,volume:45,adaptive:true,counter:false,weather:'Changing',sky:'Cycle',version:2}
  try{
    const saved=JSON.parse(localStorage.getItem('porto-lucente-v1')||'{}')
    if(!saved||typeof saved!=='object')return cfg
    if(Number.isInteger(saved.preset)&&presets[saved.preset])cfg.preset=saved.preset
    cfg.density=Math.round(presets[cfg.preset].density*100)
    if(Number.isFinite(saved.density)&&(cfg.preset!==0||saved.version===2||saved.density!==75))
      cfg.density=clamp(saved.density,25,150)
    if(Number.isFinite(saved.volume))cfg.volume=clamp(saved.volume,0,100)
    for(const key of ['adaptive','counter'])if(typeof saved[key]==='boolean')cfg[key]=saved[key]
    if(['Changing','Clear','Rain'].includes(saved.weather))cfg.weather=saved.weather
    if(['Cycle','Midday','Sunset','Twilight'].includes(saved.sky))cfg.sky=saved.sky
  }catch{}
  return cfg
}
const config=settings()
let context,contextError
for(const options of [{antialias:config.preset!==0,powerPreference:config.preset===0?'low-power':'high-performance'},{}]){
  try{
    context=$('city').getContext('webgl2',options)
    if(context)break
  }catch(e){contextError=e.message}
}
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
stream.budget(config.preset===0)
// A second copy of the city graph in a worker is expensive on small devices.
// The light preset builds small visible tiles on the existing thread.
if(config.preset!==0)stream.start()
await Promise.all([prepareActors(),loadImages(f=>{$('loadMeter').value=f*.18},config.preset)])
await stage('Laying out the city…',.18)
const game=new Game(makeWorld(),config.preset,config.density/100),{sim,p,world}=game
let storage
try{storage=localStorage}catch{}
const tour=game.tour=new Roam(game,storage)
game.daylight=1
await stage('Building the waterfront…',.31)
const view=new View(game,$('city'),context),sound=new Sound()
await stage('Drawing the road map…',.58)
const drawMap=cartography(game,$('mini'),$('atlas'))
await stage('Preparing light and reflections…',.72)
const pacer=new FramePacer()
let requested=false,preview=0,lastHUD=-1
function schedule(){
  if(!requested&&!window.launchStopped&&!document.hidden&&(screen==='hud'||screen==='intro')){
    requested=true
    requestAnimationFrame(loop)
  }
}
let playing=false,screen='intro',prev=performance.now(),frames=0,elapsed=0,acc=0,fps=0,lastMap=0
function save(){
  try{localStorage.setItem('porto-lucente-v1',JSON.stringify(config))}catch{}
}
function show(next){
  screen=next
  for(let id of ['intro','hud','menu','map','journal','arrest'])$(id).hidden=next!==id
  game.keys.clear()
  if(next==='map'){
    if(game.transport.railState)game.railMap=true
    $('network').parentNode.scrollTop=0
    updateAtlas()
    if(!sim.economy)view.prepareMap()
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
  lastHUD=-1;lastMap=-1;preview=0;pacer.reset();schedule()
}
function play(){
  if(config.volume>0)sound.start()
  playing=true
  show('hud')
}
function close(){show(playing?'hud':'intro')}
const journalKeys=journal(game,drawMap,show,play,close)
$('openJournal').onclick=$('mapJournal').onclick=()=>game.openJournal()
function apply(){
  const q=presets[config.preset]||presets[0]
  if(q!==view.q){
    const i=presets.indexOf(q)
    stream.budget(q.economy)
    if(q.economy)stream.stop()
    else stream.start()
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
  game.preset=config.preset
  game.density=config.density/100
  if(sim.economy!==(config.preset===0)){
    sim.economy=config.preset===0
    sim.nearby(p)
  }
  $('perf').hidden=!config.counter
  if(playing&&config.volume>0&&!sound.ctx&&screen==='menu')sound.start()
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
game.turnClock=()=>{
  const order=['Cycle','Midday','Sunset','Twilight']
  config.sky=order[(order.indexOf(config.sky)+1)%order.length]
  $('sky').value=config.sky
  save()
  return config.sky
}
let shutter=false
game.capture=()=>{shutter=true}
function snapshot(){
  shutter=false
  const c=document.createElement('canvas')
  c.width=480;c.height=270
  const src=$('city'),size=Math.min(src.width/16,src.height/9)
  c.getContext('2d').drawImage(src,(src.width-size*16)/2,(src.height-size*9)/2,size*16,size*9,0,0,480,270)
  game.life.savePhoto(c.toDataURL('image/jpeg',.87))
}
function conditions(dt){
  const clock=sim.time
  const cycle=.5+.5*Math.cos(clock*Math.PI/300)
  game.daylight=({Midday:1,Sunset:.45,Twilight:.05})[config.sky]??cycle
  const rain=config.weather==='Changing'?clamp((Math.sin(clock*.029-2.7)-.48)*2.5,0,1):Number(config.weather==='Rain')
  game.wetness+=(rain-game.wetness)*(1-Math.exp(-dt*(config.weather==='Changing'?.48:2)))
}
const updateTransport=transportMap(game,drawMap,play,updateAtlas)
function updateAtlas(){
  updateTransport()
  drawMap(true)
  $('guide').hidden=!!game.railMap
  $('mapText').textContent=sim.stars?'Travel locked during a pursuit':'Fast travel'
  $('travel').hidden=$('routes').hidden=!!sim.stars
  const h=sim.harbour
  $('sailing').textContent=h.dockedCount+(h.dockedCount===1?' freighter':' freighters')+' docked   ·   '+(h.nextCall<=sim.time?'Departure held':
    'Next departure in '+Math.ceil(h.nextCall-sim.time)+' s')+'   ·   Lion Bridge '+(h.closed?'closed to traffic':'open to traffic')
  $('clearPin').hidden=!tour.target
  $('clearPin').textContent=tour.run?'Leave drive':'Clear route'
  const stats=tour.record
  $('records').textContent='Places '+stats.places.length+' / '+world.places.length+'   ·   Best slide '+meters(stats.drift)+'   ·   Pass streak '+stats.close
  $('guide').textContent=sim.searching?'Orange shows the search area. The mint ring tracks escape. ':tour.run?'Follow the cyan line. Press T to leave the drive. ':p.deck?.home?'H marks your berth. Select a road for a driving route. ':'Select a route. P car  ·  T tractor  ·  Red flag dive site  ·  Orange cutter  ·  Blue ferry. '
  for(const [i,a] of world.places.entries()){
    const b=document.createElement('button')
    b.textContent=(stats.places.includes(a.name)?'✓ ':'')+(i+1)+'  '+a.name
    b.onclick=()=>{game.life.route(i);updateAtlas()}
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
const availableShip=()=>sim.harbour.ships.find(s=>s.docked&&s.side>0)||sim.harbour.ships.find(s=>s.docked)
const atSea=()=>sim.harbour.ships.find(s=>s.manual&&!s.docked)||
  sim.harbour.ships.find(s=>!s.docked&&s.progress>180&&s.progress<1490)||availableShip()
function aboard(q,point,cabin=false){
  game.reset(point)
  board(game,q,point,false,cabin)
  if(cabin)game.toast('E to take the helm  ·  Move to a side door for deck access')
}
const spots=[world.spawn,...world.docks.map(d=>({x:d.x+2,z:d.z+19,yaw:.29})),
  ...[5,6,7].map(index=>({drive:tour.routes[index]})),
  {name:'Tractor yard',where:()=>game.tractorYard()},
  {name:'Cargo quay',where:()=>cargoStart(availableShip())},
  {name:'Ride ferry',where:()=>sim.harbour.ferry,go:()=>embarkFerry(game)},
  {name:'Lion Bridge',where:()=>({x:liftSite.x-81,z:liftSite.z-9.39,yaw:1.64})},
  {name:'Ferry jetty',where:()=>dockStart(terminals[0])},
  {name:'Rescue port',where:stationStart},
  {name:'Freighter helm',where:availableShip,go:q=>aboard(q,wheelPosition(q),true)},
  {name:'Ride cutter',where:()=>sim.harbour.cutter,go:q=>aboard(q,worldPoint(q,4.072,4.48))},
  {name:'At sea',where:atSea,go:q=>aboard(q,worldPoint(q,-10.41,q.depth*.283))}]
spots.forEach((point,i)=>{
  const b=document.createElement('button')
  b.textContent=point.name||['High street','Cala pier','Central pier','Old port','Riva pier','Saline pier','Southwark pier','Meridian pier','Port pier','Kingshaven','Alder Vale','Port Sterling'][i]
  b.className='spot'+(point.drive?' destination':point.where?' activity':'')
  b.onpointerenter=b.onfocus=()=>{if(!sim.stars)view.prime(point.drive?.path[8]||point.where?.()||point)}
  b.onclick=()=>{
    if(sim.stars)return
    if(point.drive){
      if(!tour.start(point.drive,true)){
        $('mapText').textContent='Road occupied. Try another location.'
        return
      }
    }else{
      const dest=point.where?point.where():point
      if(!dest){$('mapText').textContent='No clear boarding point. Try again shortly.';return}
      tour.cancel()
      if(point.go)point.go(dest)
      else game.reset(dest)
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
window.addEventListener('resize',()=>{view.resize();preview=0;schedule()})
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
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&screen==='hud')show('menu')
  if(!document.hidden){prev=performance.now();pacer.reset();schedule()}
})
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return
  const key=e.code
  if(e.repeat)return
  if(screen==='journal'&&journalKeys(key)){e.preventDefault();return}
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
  if(key==='KeyJ'){screen==='journal'?close():game.openJournal();return}
  if(key==='KeyM'){screen==='map'?close():show('map');return}
  if(screen!=='hud')return
  if(game.transport.key(key)){e.preventDefault();return}
  if(key==='KeyX'&&(p.scope||p.ride)){game.life.endView();return}
  if(key==='KeyX'&&p.deck&&p.mode==='foot'&&!p.cabin){
    if(!goOverboard(game))game.toast('Use a clear side rail on the main deck at low speed')
    return
  }
  if(key==='KeyV'&&p.mode!=='ship'){
    game.firstPerson=!game.firstPerson
    if(p.vehicle)game.camYaw=p.yaw
    game.pitch=game.firstPerson?.106:p.vehicle?.222:.18
    return
  }
  if(p.mode==='ship'&&key==='KeyV'){
    game.shipView=1-game.shipView
    game.camYaw=p.deck.yaw+(game.shipView?0:.54)
    game.pitch=game.shipView?.091:.411
    return
  }
  if(p.mode==='ship'&&key==='KeyB'){
    if(p.deck.pilot){p.deck.pilot=null;p.deck.manual=true;p.deck.blocked='';game.toast('Docking cancelled');return}
    game.toast(dockPilot(world,sim.harbour,p.deck)||'Already alongside')
    return
  }
  if(key==='KeyT'&&tour.target){tour.cancel();game.toast('Free roam')}
  if(key==='KeyG'&&p.vehicle!==sim.starter){
    if(sim.stars)return game.toast('Lose the patrols before returning to your car')
    const car=sim.starter
    if(car?.hydro?.stalled){
      const home=car.home
      if(home&&!sim.cars.some(a=>a!==car&&dist(home,a)<4.6)){
        game.adrift.delete(car)
        Object.assign(car,home,{hydro:null,impact:null,speed:0,spin:0,slip:0,parked:true})
      }
    }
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
$('city').onpointerdown=e=>{
  // Some touchpads cancel the active pointer before this event is delivered.
  try{$('city').setPointerCapture?.(e.pointerId)}catch(e){if(e.name!=='NotFoundError')throw e}
}
$('city').onpointermove=e=>{
  if(screen==='hud'&&e.buttons)game.look(e.movementX*.005,e.movementY*.004)
}
$('city').oncontextmenu=e=>e.preventDefault()
$('city').onwheel=e=>view.zoom=clamp(view.zoom+e.deltaY*.001,.64,1.73)

function hud(){
  if(sim.time-lastMap>(sim.economy?.192:.063)||sim.time<lastMap){
    lastMap=sim.time
    drawMap(false)
    $('name').textContent=p.inside?p.lobby?p.inside.place.name+'  ·  Lobby':p.inside.name:p.swim?(p.swim.submerged?'Diving':'Swimming')+'  ·  '+district(p.x,p.z):p.deck?p.deck.name+(p.cabin?'  ·  Wheelhouse':p.upper?'  ·  Upper deck':'  ·  Main deck'):district(p.x,p.z)
    $('wallet').textContent=p.inside&&!p.scope&&!p.ride?game.life.record.credits+' cr   ·   J to open journal':''
    $('conditions').textContent=(game.daylight>.65?'Daylight':game.daylight>.24?'Golden hour':'Twilight')+'   /   '+(game.wetness>.32?'Rain':'Clear')
    const r=tour.run
    $('nav').textContent=r?r.route.name+'   ·   '+clockTime(r.elapsed)+'   ·   '+r.index+' / '+(r.route.gates.length-1)
      :tour.pin?tour.pinLabel+'   ·   '+meters(tour.distance)+'   ·   T to clear':''
    $('chain').textContent=tour.drift>3?'Slide  ·  '+meters(tour.drift):tour.combo?'Clean pass  × '+tour.combo:''
  }
  const helm=p.mode==='ship'
  $('speed').hidden=!p.vehicle&&!helm&&!p.swim
  if(p.swim){
    $('kmh').textContent=p.swim.depth.toFixed(1)
    $('kmh').style.color=p.swim.breath<.25?'#ff8961':''
    $('limit').hidden=true;$('units').textContent='DEPTH  /  M'
    $('conditions').textContent='Air   '+Math.round(p.swim.breath*100)+'%    ·    Stamina   '+Math.round(p.swim.effort*100)+'%'
    $('chain').textContent='X   Dive     ·     Space   Rise     ·     E   Climb'
  }else if(helm){
    const q=p.deck
    $('kmh').textContent=(Math.abs(q.speed)*1.94384).toFixed(1)
    $('kmh').style.color=''
    $('limit').hidden=true
    $('units').textContent=q.speed<-.05?'ASTERN  /  KN':'KNOTS'
    const heading=(360-Math.round(q.yaw*180/Math.PI)+180)%360
    $('conditions').textContent=String((heading+360)%360).padStart(3,'0')+'°   ·   '+(q.docked?'Moored':q.pilot?'Docking':q.cast>0?'Casting off':q.brake?'Stopping':'Rudder '+Math.round(-q.rudder*35)+'°')
    $('chain').textContent='Z / X   Thrusters     ·     Space   Stop     ·     H   Horn'
  }else if(p.vehicle){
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
  const boarding=p.metro||p.mode==='plane'?null:p.swim?discoveryAtSea(game)||swimmingAction(game):game.life.action()||boardingAction(game)
  const action=boarding?boarding.title:p.deck?'':p.vehicle?(Math.abs(p.speed)<2.3?(p.mode==='boat'?(nearLand?'Step ashore':'Swim'):p.vehicle.kind==='tractor'?'Dismount tractor':p.vehicle.hydro?.depth>.69?'Escape vehicle':onBridge(p,3.04)?'Clear span to park':'Exit vehicle'):''):
    target?(target.kind==='boat'?'Board motorboat':target.kind==='tractor'?'Drive tractor':(target.owned?'Enter ':'Steal ')+profile(target).name):''
  const hint=p.swim&&!action?(p.swim.submerged?'<kbd>Space</kbd> Surface':'<kbd>X</kbd> Dive   &nbsp; <kbd>Shift</kbd> Swim faster'):helm?'<kbd>E</kbd> Leave helm   &nbsp; <kbd>V</kbd> View   &nbsp; <kbd>B</kbd> Dock':action?'<kbd>E</kbd> '+action:''
  if($('hint').dataset.current!==hint){$('hint').innerHTML=hint;$('hint').dataset.current=hint}
  $('msg').textContent=sim.warning||game.message||(p.metro||p.mode==='plane'?'':(p.vehicle?.hydro?.stalled?'Engine flooded   ·   E to escape':'')||(helm&&p.deck.blocked)||sim.harbour.info(p)||diveHint(game)||game.life.hint()||(helm&&p.deck.docked?(p.deck.side<0?'Hold S to reverse out':'Hold W to leave the berth'):'')||(!action&&deckHint(game)||''))
  travelHUD(game)
}
function measure(dt){
  if(config.adaptive&&view.frame>10&&screen==='hud')view.adapt(dt)
  if(!config.counter)return
  elapsed+=dt;frames++
  if(elapsed<1.25)return
  fps=frames/elapsed
  frames=elapsed=0
  const info=view.renderer.info.render,c=$('city')
  $('perf').textContent=Math.round(fps)+' FPS · '+c.width+' × '+c.height+' · '+info.calls+' draws · '+Math.round(info.triangles/1000)+'k tris'
}
function loop(now){
  requested=false
  if(window.launchStopped||document.hidden||screen!=='intro'&&screen!=='hud')return
  if(sim.economy&&screen==='intro'){
    // Populate the opening shot, then leave the finished canvas in place.
    if(preview>=8)return
    if(preview&&now-prev<118){schedule();return}
    preview++
  }else if(!pacer.due(now,sim.economy)){schedule();return}
  const raw=(now-prev)*.001
  const dt=clamp(raw,0,.16)
  prev=now
  if((screen==='hud'||screen==='intro')&&!document.hidden){
    conditions(dt)
    acc+=dt
    const step=sim.economy?1/30:1/60
    while(acc>=step){
      if(screen==='intro')sim.step(step,p,game.density)
      else {game.step(step);tour.advance(step)}
      acc-=step
    }
    view.draw(dt,screen==='intro')
    if(shutter)snapshot()
    if(screen==='hud'){
      if(!sim.economy||sim.time-lastHUD>=.065||lastHUD>sim.time){
        lastHUD=sim.time
        hud()
      }
      sound.update(game,dt,config.volume*.01)
      if(sim.arrested)show('arrest')
    }
    if(view.frame===1&&!window.launchStopped){
      $('loadMeter').value=1
      $('loading').hidden=true
      prev=performance.now()
    }else if(raw>0)measure(raw)
  }
  schedule()
}
if(location.hash==='#check')window.testCity={game,view,stream,show,play,get fps(){return fps},get screen(){return screen}}
schedule()
}
