import {replaying} from './playback.js'
import {tracked,mixed,autoplay} from './partners.js'

export function setupMatch(host,keys){
 const dock=document.createElement('div')
 dock.id='lensBar'
 dock.setAttribute('role','group')
 dock.setAttribute('aria-label','选择镜头')
 for(const [mode,name,key] of [
   ['map','全景','C'],['track','跟随 P'+(tracked+1),'F1'],['eye1','P1 第一人称','7'],['eye2','P2 第一人称','8']
 ]){
   const b=document.createElement('button')
   b.dataset.camera=mode
   b.innerHTML=name+' <kbd>'+key+'</kbd>'
   dock.append(b)
 }
 const hide=document.getElementById('clean')
 hide.innerHTML='隐藏 <kbd>H</kbd>'
 dock.append(hide)
 host.append(dock)
 host.classList.add('match')
 if(replaying){
   host.classList.add('watching')
   document.getElementById('guideBtn').hidden=true
 }
 // Keep the live team controls relevant to the selected mode.
 const help=document.getElementById('guideBtn')
 help.textContent='按键'
 help.onclick=()=>{
   keys.clear()
   document.getElementById('infoTitle').textContent='操作说明'
   const controls=autoplay?'空格开始，两个席位均由 AI 控制。':
    (mixed?'只操作你勾选的真人席位。搭档由 AI 自行决定何时帮忙。':'双人搬重物时按 F 呼叫同伴，再按一次让同伴松手。')
   const rows=[
    '<b>P1</b>　WASD 移动，空格抓放，K 跳跃，J 蓄力投掷，Q / E 旋转物品，左 Shift 锁向。',
    '<b>P2</b>　方向键移动，回车抓放，M 跳跃，右 Shift 蓄力投掷，逗号 / 句号旋转物品，/ 锁向。'
   ]
   document.getElementById('detail').innerHTML=[
    ...rows.filter((_,i)=>!mixed||!autoplay&&i===tracked),controls,
    '货物完全进车后松手，等它放稳才计分。P 暂停，R 重开，V 货单，H 隐藏或恢复界面。',
    'C 全景，F1 跟随，7 / 8 切换第一人称。拖动鼠标左键转动视线，双击回正。第一人称下，当前真人的移动方向跟随镜头，另一名真人仍按原方向移动。'
   ].map(t=>'<p>'+t+'</p>').join('')
   document.getElementById('info').showModal()
 }
}
