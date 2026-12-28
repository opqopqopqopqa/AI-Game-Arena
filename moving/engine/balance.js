// Shared by the two arenas and the standalone manifest generator.
export const normalKg=55,gloveKg=80
export const capacityKg=Object.freeze({normal:normalKg,glove:gloveKg,team:2*normalKg,teamOneGlove:normalKg+gloveKg})

// Only raw, deliverable catalogue entries pass through this function.
// Multiply integer prices by an integer percentage before rounding to tens.
const tiers=[[10,50,1200],[20,60,1700],[33,70,2200],[48,85,Infinity]]
export function priceCargo(item){
 const baseValue=item.baseValue??item.value
 const tier=tiers.find(([limit])=>item.kg<=limit)
 if(!tier||!baseValue)return {...item,baseValue,value:baseValue}
 const [,percent,cap]=tier
 const value=Math.min(cap,Math.round(baseValue*percent/1000)*10)
 return {...item,baseValue,value}
}
export const points=Object.freeze({ram:2700,cow:6000,cat:1700,dog:1500,crab:800,turtle:2100,gull:1800,penguin:1300,seal:2300,fox:2200})
export const gloveHint='承重 '+normalKg+' → '+gloveKg+' kg'
export const gloveGuide='个人承重从 '+normalKg+' kg 提到 '+gloveKg+' kg。双人合抬的总承重从 '+capacityKg.team+' kg 提到 '+capacityKg.teamOneGlove+' kg。'
export const priceGuide='普通货物按原价和重量定价，10 kg 及以下按 50% 计，最高 1,200 分。超过 10 至 20 kg 按 60% 计，最高 1,700 分。超过 20 至 33 kg 按 70% 计，最高 2,200 分。超过 33 至 48 kg 按 85% 计。折后四舍五入到十位，超过 48 kg 保留原价。博物馆的八件大型异形展品在重量折算后再加价 50%，保留到个位。冰雪大世界的普通货物再按上述结果的 70% 逐件四舍五入到个位。货单已按比赛价显示，装车按剩余价值计分。动物独立计价。'
export function scoreSummary(g){
 const fmt=n=>n.toLocaleString('zh-CN')
 const cargo='货物 '+g.done+'/'+g.cargo.length+' 件　'+fmt(g.score-g.animalScore)+' 分'
 const animals=g.animals.length?'　·　动物 '+g.caught+'/'+g.animals.length+' 只　'+fmt(g.animalScore)+' 分':''
 return '总分 '+fmt(g.score)+' / '+fmt(g.map.total)+'　·　损失 '+fmt(g.loss)+'\n'+cargo+animals
}
