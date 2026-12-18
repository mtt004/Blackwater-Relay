// Transport uses the same rig, gait, seated pose, fabric and lighting as
// the street crowds. Reuse a bounded number of rigs as chunks stream past.
import {createActor,animateActor} from './actors.js'
import {Kit,group,shadow} from './transitKit.js'

export function travellers(game,seed){
  const pool=[]
  let used=0,budget=0,elapsed=0,time=0,economy
  function begin(dt,q){
    economy=q.economy
    budget=Math.min(economy?4:18,Math.max(1,Math.round(game.density*(economy?6:q.actors>50?16:11))))
    for(let i=0;i<used;i++)pool[i].root.visible=false
    used=0;elapsed=dt;time=game.sim.time
  }
  function place(parent,x,y,z,yaw,speed=0,sit=0,seat=.47){
    if(used>=budget)return
    if(!pool[used]){
      const root=group(),model=createActor('ped',seed+used*43)
      root.userData.waterSolid=false
      root.add(model)
      const k=new Kit(root)
      shadow(k,0,.022,.012,.99,.8)
      k.finish(false)
      // The contact shadow belongs to the pool, not to its current station.
      for(const node of root.children)node.userData.infrastructure=false
      pool.push({root,model,wait:0})
    }
    const guest=pool[used++],{root,model}=guest
    if(root.parent!==parent)parent.add(root)
    root.visible=true
    root.position.set(x,y,z)
    root.rotation.y=yaw
    guest.wait+=elapsed
    if(guest.wait>(speed?.024:economy?.22:.088)||guest.sit!==sit){
      model.seatHeight=seat
      animateActor(model,Math.min(.24,guest.wait),time,speed,0,false,false,true,0,{sit})
      guest.wait=0;guest.sit=sit
    }
    return root
  }
  return {begin,place}
}
