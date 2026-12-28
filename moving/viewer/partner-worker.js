// One independent decision maker per selected program. A repeated selection shares one instance.
const minds=new Map()
let team,map
self.onmessage=({data})=>{
 try{
   if(data.init){
     team=data.team;map=data.map
     for(const id of new Set(team.filter(Boolean))){
       const entry={exports:{}}
       programs[id](entry,entry.exports)
       minds.set(id,entry.exports(structuredClone(map)))
     }
     postMessage({ready:true})
     return
   }
   const state=data.state
   annotate(state.gameEvents,map,state)
   const pairs=new Map()
   for(const [id,agent] of minds){
     const moves=agent.next(structuredClone(state))
     pairs.set(id,actions(moves,state.tick+1))
   }
   postMessage({tick:state.tick,moves:team.map((id,i)=>id?pairs.get(id)[i]:null)})
 }catch(e){postMessage({error:String(e?.message||e).slice(0,160)})}
}
