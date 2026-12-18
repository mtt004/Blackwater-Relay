import {goods,compounds,tyreNames,costs} from './islandLife.js'
import {diveSites} from './diveSites.js'
import {roomStation} from './venues.js'
import {dist} from './play.js'
import {meters,clockTime} from './roam.js'
import {district} from './world.js'

const $=id=>document.getElementById(id)
const tabs={places:'Places',trade:'Trading',sea:'Diving',garage:'Garage',photos:'Photos'}
const viewpoints=[0,1,9,10]
const treads={
  standard:'Even grip on town roads. The original set is always available.',
  rain:'Sheds standing water. Reduces the loss of grip as speed rises in rain.',
  trail:'Deeper tread for sand, grass and soil. Gives up some grip on tarmac.',
  touring:'Higher peak grip on dry tarmac. Less bite on loose ground.'
}
const leads=[1,0,1,7,13]
function add(parent,tag,text,cls){
  const e=document.createElement(tag)
  if(cls)e.className=cls
  if(text!=null)e.textContent=text
  parent.append(e)
  return e
}
function button(parent,label,onClick,cls='jbtn'){
  const b=add(parent,'button',label,cls)
  b.onclick=onClick
  return b
}
function kicker(parent,text){return add(parent,'small',text,'kicker')}
function para(parent,text){return add(parent,'p',text)}
function row(parent,title,content){
  const line=add(parent,'div',null,'jline')
  const detail=add(line,'div')
  add(detail,'strong',title)
  if(content)para(detail,content)
  return line
}

export function journal(game,chart,show,play,close){
  const {life,tour,p,sim}=game,{doors,record:d}=life
  const page=$('pages'),bar=$('chapters')
  const order=Object.keys(tabs)
  let tab='places',selected=null,selectedSite=0,openedPhoto=-1,sorted=[]
  const follow=fn=>()=>{fn();play()}
  const route=(container,id,copy=doors[id].place.name,style='jbtn')=>
    button(container,copy,follow(()=>life.route(id)),style)
  const banner=(parent,small,title,description)=>{
    kicker(parent,small);add(parent,'h3',title)
    if(description)para(parent,description)
  }
  const pair=()=>[add(page,'section',null,'jlist'),add(page,'section',null,'jsheet')]
  const card=(parent,point,label,range)=>{
    const panel=add(parent,'div',null,'jcard')
    const c=add(panel,'canvas')
    c.width=720;c.height=242
    chart.postcard(c,point,range)
    add(panel,'div',label,'jcaption')
  }
  const station=()=>p.inside&&!p.ride&&!p.scope&&roomStation(p.inside,p)?.id
  function places(){
    const [list,info]=pair()
    sorted=[...doors].sort((a,b)=>dist(a.entry,p)-dist(b.entry,p))
    if(selected==null)selected=p.inside?.id??doors.find(a=>a.entry===tour.pin)?.id??sorted[0].id
    kicker(list,'Nearest first  /  '+d.visited.length+' of '+doors.length+' visited')
    for(const a of sorted){
      const seen=d.visited.includes(a.id)
      const b=button(list,'',()=>{selected=a.id;detail()},'jplace')
      b.dataset.venue=String(a.id)
      add(b,'span',String(a.id+1).padStart(2,'0'),'jnum'+(seen?' visited':''))
      const t=add(b,'span')
      add(t,'strong',a.place.name)
      add(t,'span',a.name)
      add(b,'span',p.inside===a?'Here':meters(dist(p,a.entry)),'jdist')
      b.setAttribute('aria-label',a.place.name+(seen?', visited':''))
    }
    function detail(){
      for(const b of list.querySelectorAll('button'))b.setAttribute('aria-pressed',+b.dataset.venue===selected)
      const a=doors[selected],visited=d.visited.includes(selected)
      info.replaceChildren()
      card(info,a.entry,district(a.entry.x,a.entry.z),441)
      banner(info,(visited?'Visited':'Public entrance')+'   /   '+String(selected+1).padStart(2,'0'),a.place.name,a.info)
      const stations=add(info,'div',null,'jkeys')
      for(const [i,title] of [a.left,a.right].entries()){
        const s=add(stations,'span')
        add(s,'b',i+1);s.append(title)
      }
      const actions=add(info,'div',null,'jactions')
      if(p.inside===a)button(actions,'Back to room',close,'jbtn primary')
      else{
        route(actions,a.id,'Set route','jbtn primary')
        if(visited&&!sim.stars)button(actions,'Return to entrance',follow(()=>life.returnTo(a.id)))
      }
      if(sim.stars)para(info,'Finish the pursuit to visit a building or travel.')
      else if(!visited)para(info,'Walk through the entrance marked in gold on your map. The lift in tall buildings runs automatically. Your first visit unlocks return travel.')
    }
    detail()
    list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
  }
  function trade(){
    const [market,chain]=pair(),at=station()
    const port=p.inside?.id===13&&at==='right',local=p.inside?.id===6&&at==='left'
    const n=sim.harbour.dockedCount
    banner(market,'New prices in '+Math.ceil(128-d.elapsed%128)+' s',goods[life.special]+' in demand',
      'Port Sterling has '+n+(n===1?' ship':' ships')+' alongside. Each ship raises the export price. Repeated sales lower prices until the next market.')
    const table=add(market,'table',null,'jprices')
    const head=add(table,'tr')
    const prices=port?'Export':local?'Sell':''
    for(const text of ['Goods','Held','Market','Port',...(prices?[prices]:[])])add(head,'th',text)
    for(const [k,name] of Object.entries(goods)){
      const line=add(table,'tr',null,k===life.special?'premium':'')
      for(const txt of [name,d[k],...([false,true].map(t=>k==='olives'?'—':life.price(k,t)))])add(line,'td',txt)
      if(prices){
        const cell=add(line,'td')
        if(k!=='olives'&&d[k]>0){
          const count=Math.min(port?6:3,d[k])
          button(cell,count+' × '+life.price(k,port),()=>{life.sell(k,port);paint()})
        }
      }
    }
    const box=add(market,'div',null,'jactions')
    route(box,6,'Market hall');route(box,13,'Sterling Customs')
    para(market,prices?'Sell from your store by selecting a quantity.':'Prices are credits per unit. Press E at the market buyer or the export desk to trade.')
    banner(chain,'Supplies  /  '+d.deals+' trades','From field to table')
    const farm=row(chain,'Harvest wheat or barley','Drive a tractor through fresh stalks below 37 km/h. Every eight strips add a sack of grain. '+d.harvest%8+' / 8 cut.')
    if(p.vehicle?.kind==='tractor')button(farm,'Find field',follow(()=>life.findField()))
    else button(farm,'Find tractor',follow(()=>life.findTractor()))
    for(const [id,key,desc] of [
      [12,'grain','Pick up two free sacks of grain.'],
      [11,'flour','Mill up to four sacks of grain into flour.'],
      [5,'bread','Bake flour into loaves at the abbey.'],
      [2,'oil','Collect free olives or press oil from market stock.'],
      [10,'meal','The kitchen pays 78 cr for each loaf paired with a bottle of oil.']
    ]){
      const batch=d.production[key]
      const left=batch?Math.ceil(batch.finish-d.elapsed):0
      const hint=batch?(left>0?'In production   ·   '+left+' s left':'Ready to collect')+'   ·   '+batch.count+' × '+goods[key]:desc
      const q=row(chain,doors[id].place.name,hint)
      route(q,id,'Route',batch?'jbtn primary':'jbtn')
    }
    para(chain,'Production continues as you travel and pauses while a menu is open.')
  }
  function sea(){
    const [list,detail]=pair()
    banner(list,'Coastal survey  /  '+d.finds.length+' of 5 recovered','Dive log',
      'Follow the red and white buoys. Find new bearings at a chart table or sail close to a marker.')
    sorted=diveSites
    for(const a of diveSites){
      const id=a.id,known=d.charts.includes(id),found=d.finds.includes(id)
      const label=d.unveiled.includes(id)?'Exhibited':d.restored.includes(id)?'Restored':found?'Recovered':known?'Charted':'Uncharted'
      const b=button(list,'',()=>{selectedSite=id;inspect()},'jplace')
      b.dataset.site=id
      add(b,'span',String(id+1).padStart(2,'0'),'jnum'+(found?' visited':''))
      const t=add(b,'span')
      add(t,'strong',known?a.name:'Survey sector '+(id+1))
      add(t,'span',known?a.pier:'Chart at '+doors[leads[id]].place.name)
      add(b,'span',label,'jdist')
    }
    const dive=row(list,'Dive equipment',(d.gear.includes('fins')?'Swim fins':'Bare feet')+'   ·   '+(d.gear.includes('air')?'78 s tank':'38 s breath'))
    route(dive,7,'Outfitter')
    function inspect(){
      for(const b of list.querySelectorAll('[data-site]'))b.setAttribute('aria-pressed',+b.dataset.site===selectedSite)
      const site=diveSites[selectedSite],id=site.id
      detail.replaceChildren()
      if(!d.charts.includes(id)){
        const q=doors[leads[id]]
        card(detail,q.entry,district(q.x,q.z),512)
        banner(detail,'Uncharted coast','Ask at '+q.place.name,'The '+q.name.toLowerCase()+' has bearings for this sector. Walk to the chart counter and press E to mark new finds.')
        route(detail,q.id,'Set route','jbtn primary')
        return
      }
      card(detail,site,site.pier,369)
      const found=d.finds.includes(id),restored=d.restored.includes(id),exhibited=d.unveiled.includes(id)
      banner(detail,site.name+'   /   '+Math.round(-site.y)+' m',site.wreck,
        exhibited?site.relic+' is on display at Forte Stella. Revisit the wreck to collect sea glass for market.':
        restored?site.relic+' is ready. Open the exhibition at the fort’s register.':
        found?'Take the '+site.relic.toLowerCase()+' to Sterling Customs for restoration.':'Enter the water from '+site.pier+'. Follow the buoy line down to the wreck and press E when you reach the find.')
      const group=add(detail,'div',null,'jactions')
      button(group,'Mark buoy',follow(()=>life.pinDive(site)),'jbtn primary')
      if(found)route(group,restored?3:13)
      para(detail,'Hold X to descend, Space to surface and Shift to swim faster. E lets you climb aboard from the water.')
    }
    inspect()
  }
  function garage(){
    const [wear,track]=pair()
    const bench=p.inside?.id===4&&station()==='left'
    banner(wear,'Personal car  /  '+tyreNames[d.fitted]+' fitted','Tyre workshop',bench?
      'Choose a set for your car. You can refit owned tyres here at any time.':'Visit the tyre bench inside Autodromo Saline to fit tyres. Press G to return to your car.')
    for(const key of compounds){
      const own=d.tyres.includes(key),fitted=d.fitted===key,afford=own||d.credits>=costs[key]
      const l=row(wear,tyreNames[key],treads[key])
      if(bench&&afford&&!fitted)button(l,own?'Refit':'Fit · '+costs[key]+' cr',()=>{life.fit(key);paint()},'jbtn primary')
      else add(l,'span',fitted?'Fitted':own?'Owned':costs[key]+' cr',fitted?'premium jdist':'jdist')
    }
    if(!bench)route(wear,4,'Route to garage','jbtn primary')
    banner(track,'Personal records','Open roads','Set a best time to earn 33 cr on a new route and 14 cr for improvements. Beat your own ghost on the next run.')
    const times=add(track,'div',null,'jtimes')
    for(const r of tour.routes){
      const best=tour.record.best[r.name]
      const a=add(times,'div')
      add(a,'span',r.name);add(a,'b',best?clockTime(best.time):meters(r.length))
    }
    button(track,'Choose a drive',()=>show('map'))
  }
  function photos(){
    const album=add(page,'section',null,'jalbum')
    banner(album,'Atlas Tower  /  '+Object.keys(d.photos).length+' of 4 framed','Island light',
      'Press E at a viewpoint to catch the moment. Your first print at each location earns 19 cr. A new shot replaces the previous one in the gallery.')
    const grid=add(album,'div',null,'jprints')
    for(const id of viewpoints){
      const a=doors[id],photo=d.photos[id]
      const frame=add(grid,'div')
      if(photo?.url?.startsWith('data:image/jpeg;base64,')){
        const view=button(frame,'',()=>{openedPhoto=id;paint()},'jphoto')
        const img=add(view,'img')
        img.alt='View from '+a.place.name;img.src=photo.url
      }else card(frame,a.entry,'No print yet',469)
      const meta=row(frame,a.place.name,photo?(photo.hour>.65?'Daylight':photo.hour>.24?'Golden hour':'Twilight')+'  /  '+(photo.wet>.32?'Rain':'Clear'):id===10?a.right:a.left)
      route(meta,id,'Route')
    }
    const url=d.photos[openedPhoto]?.url
    if(url?.startsWith('data:image/jpeg;base64,')){
      const overlay=button(album,'',()=>{openedPhoto=-1;paint()},'jzoom')
      const img=add(overlay,'img');img.src=url;img.alt=doors[openedPhoto].place.name
      add(overlay,'strong',img.alt+'   ·   Close print')
      overlay.focus()
    }
  }
  function paint(){
    $('purse').textContent=d.credits.toLocaleString('en-GB')+' cr'
    $('saved').textContent=tour.unsaved?'Changes held for this session only':''
    for(const b of bar.children)b.setAttribute('aria-pressed',b.dataset.tab===tab)
    page.replaceChildren();page.className=tab
    ;({places,trade,sea,garage,photos})[tab]()
  }
  function open(next='places'){
    tab=next
    selected=null
    selectedSite=tour.pinKind==='dive'?tour.pin.id:d.charts.find(i=>!d.finds.includes(i))??0
    openedPhoto=-1
    show('journal')
    paint()
  }
  for(const [k,title] of Object.entries(tabs)){
    const b=button(bar,title,()=>open(k),'chapter')
    b.dataset.tab=k
  }
  $('closeJournal').onclick=close
  $('journalMap').onclick=()=>show('map')
  game.openJournal=open
  return key=>{
    if(key==='Escape'&&openedPhoto!==-1){openedPhoto=-1;paint();return true}
    if(key==='ArrowRight'||key==='ArrowLeft'){
      open(order[(order.indexOf(tab)+order.length+(key==='ArrowRight'?1:-1))%order.length]);return true
    }
    if((key==='ArrowUp'||key==='ArrowDown')&&(tab==='places'||tab==='sea')){
      const list=page.querySelectorAll('.jplace'),i=Array.from(list).findIndex(b=>b.getAttribute('aria-pressed')==='true')
      const b=list[(i+list.length+(key==='ArrowUp'?-1:1))%list.length]
      b.click();b.focus();return true
    }
    return false
  }
}
