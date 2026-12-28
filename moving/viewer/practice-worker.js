// Linked with the competition solver, input validation, event adapter and exactly one strategy.
// Browser practice does not use the tournament timing limits or the Node.js runner.
self.onmessage=async({data:{level,seed,seconds,bot}})=>{
 let game
 try{
   const send=self.postMessage.bind(self)
   const entry={exports:{}}
   loadStrategy(entry,entry.exports)
   if(typeof entry.exports!=='function')throw Error('程序须导出 createBot(map) 函数。可先下载示例对照。')
   game=await simulation.exports.open(level,seed)
   const map=game.map(),agent=entry.exports(structuredClone(map))
   if(!agent||typeof agent.next!=='function')throw Error('createBot 必须返回带有 next(state) 方法的对象。')
   let state={...game.state(),gameEvents:[]}
   const rows=[],limit=seconds*60
   for(let tick=1;tick<=limit;tick++){
     const response=agent.next(JSON.parse(JSON.stringify(state)))
     const moves=actions(response,tick)
     rows.push(moves)
     const f=game.advance(moves)
     annotate(f.events,map,f.state)
     state={...f.state,gameEvents:f.events}
     if(tick%30===0||tick===1)send({kind:'update',tick,score:state.score})
     if(f.finished)break
   }
   send({kind:'done',pack:{format:'moving-1',version:'1.5.1',level,seed,bot,score:state.score,ticks:rows.length,csv:csv(rows)}})
 }catch(e){self.postMessage({kind:'error',text:String(e.message||e).slice(0,280)})}
 finally{game?.close()}
}
