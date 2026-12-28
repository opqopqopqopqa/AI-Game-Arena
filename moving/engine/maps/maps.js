import {roundMap} from './round.js'
import museum from './02-wide.json'
import originalHall from './02.json'
import tower from './03.json'
import snow from './04-wide.json'
import originalIce from './04.json'
// 地图原格为 50 cm。内部使用第一关的 25 cm 单位，一个源格对应四个子格。
const split=list=>list.flatMap(([x,y])=>[[x*2,y*2],[x*2+1,y*2],[x*2,y*2+1],[x*2+1,y*2+1]])
function convert(raw,number){
 const m=structuredClone(raw)
 m.number=number
 m.width*=2;m.depth*=2;m.storyHeight*=2;m.metresPerCell=.25
 for(const k of ['x','y','w','d'])m.bounds[k]*=2
 m.yard=split(m.yard)
 m.floors=m.floors.filter(f=>f.tiles.length||f.objects.length)
 for(const f of m.floors){
 f.tiles=split(f.tiles)
 for(const o of f.objects){
 if(o.mask){o.cells=o.mask;o.mask=split(o.mask)}
 for(const k of ['x','y','w','d','sill','height','len','lift'])if(typeof o[k]==='number')o[k]*=2
 if(number===3&&o.name?.includes('充气垫'))o.airbag=true
 }
 }
 m.total=m.floors.flatMap(f=>f.objects).reduce((s,o)=>s+(o.deliver?o.value:0),0)
 return m
}
export const maps=[museum,tower,snow].map((m,i)=>convert(m,i+2))
maps[0].wide=true
maps[2].expandedIce=true
export const smallIce=convert(originalIce,4)
export const small=convert(originalHall,2)
export const circle=roundMap(maps[1])
export const levelAt=(g,y)=>Math.max(0,Math.min(g.map.floors.length-1,Math.round(y/g.level)))
