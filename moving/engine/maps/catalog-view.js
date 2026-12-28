import {T} from './art.js'
import {dress} from './pool-art.js'
import {previewAnimal} from './critters.js'

// One reusable camera for all slots. Only visible cards request a frame.
export function catalogView(dlg,furnish){
 const style=document.createElement('style')
 style.textContent=`
 #pool{width:min(1080px,96vw)}
 #poolList article{position:relative;padding:5px 6px 6px;text-align:center;cursor:zoom-in;background:#f7f3e8}
 #poolList article:hover,#poolList article:focus-visible{outline:2px solid #24877b}
 #poolList article:focus-visible{outline-offset:-1px}
 #poolList article img{display:block;object-fit:contain;height:78px;width:100%;margin:0 auto 3px;pointer-events:none}
 #poolList article img:not([src]){background:radial-gradient(circle at 50% 50%,#cca75d44 3px,transparent 4px)}
 #poolList article.hit:before{position:absolute;left:6px;top:6px;content:'本局';border-radius:6px;background:#22594f;color:#fff7d6;font:bold 11px/1.8 sans-serif;padding:0 6px}
 #inspectProp{display:flex;position:absolute;inset:0;z-index:4;align-items:center;justify-content:center;flex-direction:column;background:#fcf6e8;gap:10px;text-align:center}
 #inspectProp[hidden]{display:none}
 #inspectProp canvas{width:min(80%,535px);max-height:51vh;object-fit:contain;cursor:grab;touch-action:none}
 #inspectProp canvas:active{cursor:grabbing}
 #inspectProp button{position:absolute;top:18px;right:22px}
 #inspectProp strong{font-size:22px}
 #inspectProp small{font-size:13px;color:#467068}
 @media(max-width:970px){#poolList section{grid-template-columns:repeat(3,minmax(0,1fr))}}
 @media(max-width:640px){#poolList section{grid-template-columns:repeat(2,minmax(0,1fr))}}
 `
 document.head.append(style)
 const list=dlg.querySelector('#poolList'),view=document.createElement('div')
 view.id='inspectProp';view.hidden=true
 view.innerHTML='<button>返回物品池　×</button><strong></strong><div></div><small>左右拖动旋转　·　上下拖动调整俯视角度</small>'
 dlg.append(view)
 let renderer,scene,camera,group,observer,job,selected,detail,drag,large=false
 const cache=new Map(),queue=new Set()
 const init=()=>{
  if(renderer)return
  renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
  camera=new T.OrthographicCamera(-1.44,1.44,1,-1,.01,100)
  scene=new T.Scene()
  const sun=new T.DirectionalLight(0xffefd6,2.12),fill=new T.DirectionalLight(0xedf8ff,1.45)
  sun.position.set(-3,6,4);fill.position.set(3,2,-4)
  scene.add(sun,fill,new T.HemisphereLight(0xe9f6ff,0xffdfcb,1.81))
  const canvas=renderer.domElement
  view.insertBefore(canvas,view.querySelector('div'))
  canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}
  canvas.onpointerup=canvas.onpointercancel=()=>drag=null
  canvas.onpointermove=e=>{
   if(!drag||!detail)return
   detail.yaw-=(e.clientX-drag[0])*.013
   detail.pitch=Math.max(-.15,Math.min(1.56,detail.pitch+(e.clientY-drag[1])*.011))
   drag=[e.clientX,e.clientY];render(detail)
  }
 }
 function render({yaw,pitch}){
  const h=8*Math.cos(pitch)
  camera.position.set(h*Math.sin(yaw),8*Math.sin(pitch),h*Math.cos(yaw))
  camera.lookAt(0,0,0);renderer.render(scene,camera)
 }
 function clear(){
  if(!group)return
  group.traverse(m=>{
   if(m.isInstancedMesh)m.dispose()
   if(m.material?.map?.isCanvasTexture&&m.geometry?.type==='PlaneGeometry'){
    m.material.map.dispose();m.material.dispose();m.geometry.dispose()
   }
  })
  scene.remove(group);group=null
 }
 function draw(card,big){
  init();clear()
  const meta=selected.get(card)
  const {item,stage}=meta
  group=new T.Group()
  const obj=new T.Group()
  group.add(obj);scene.add(group)
  if(item.animal)previewAnimal(obj,item)
  else dress(obj,item,node=>furnish(node,item,stage))
  const bb=new T.Box3().setFromObject(obj),size=bb.getSize(new T.Vector3())
  if(bb.isEmpty())throw Error('无法预览 '+item.name)
  obj.position.sub(bb.getCenter(new T.Vector3()))
  group.scale.setScalar((big?1.89:2.07)/Math.max(.1,size.length()))
  if(large!==big||!renderer.domElement.dataset.size){
   renderer.setSize(big?864:252,big?600:175,false);large=big
   renderer.domElement.dataset.size='ok'
  }
  const angle={pitch:stage===2&&+item.id.slice(-3)>=43&&+item.id.slice(-3)<=50?.851:.49,yaw:.48}
  if(stage===1&&item.id==='blk_064')angle.yaw=-1.02
  render(angle)
  if(big){detail=angle;return}
  cache.set(meta.key,renderer.domElement.toDataURL())
  card.querySelector('img').src=cache.get(meta.key)
  clear()
 }
 function drain(){
  job=0
  if(!dlg.open||!view.hidden)return
  const card=queue.values().next().value
  if(!card)return
  queue.delete(card)
  draw(card,false)
  if(queue.size)job=requestAnimationFrame(drain)
 }
 function inspect(card){
  if(!view.hidden)return
  view.hidden=false
  const {item,room}=selected.get(card)
  view.querySelector('strong').textContent=item.name
  const description=item.animal?item.hint:[item.w,item.d,item.height].map(x=>+(x/4).toFixed(3)).join(' × ')+' m'+(item.fragile?'　·　易碎':'')
  view.querySelector('div').textContent=room+'　·　'+item.kg+' kg　·　¥'+item.value+'　·　'+description
  view.querySelector('button').focus()
  draw(card,true)
 }
 function back(){
  view.hidden=true;drag=detail=null;clear()
  if(!job)job=requestAnimationFrame(drain)
 }
 view.querySelector('button').onclick=back
 dlg.addEventListener('cancel',e=>{if(!view.hidden){e.preventDefault();back()}})
 dlg.addEventListener('close',()=>{
  view.hidden=true;drag=detail=null
  cancelAnimationFrame(job);job=0;observer?.disconnect();queue.clear();clear()
 })
 return map=>{
  const {stage,rows}=map.pool
  selected=new Map()
  let fixed=null
  observer?.disconnect()
  observer=new IntersectionObserver(entries=>{
   for(const e of entries){
    const card=e.target
    if(!e.isIntersecting)queue.delete(card)
    else if(!card.querySelector('img').hasAttribute('src'))queue.add(card)
   }
   if(!job&&queue.size)job=requestAnimationFrame(drain)
  },{root:list,rootMargin:'55px'})
  const slots=new Map(rows.map(row=>[row.id,row]))
  for(const section of list.querySelectorAll('section')){
   const animals=section.hasAttribute('data-animals')
   const row=animals?{options:map.wildlife,room:'室外动物'}:slots.get(section.dataset.slot)
   const raw=animals?null:map.floors[row.floor-1].objects.find(o=>o.id===row.id)
   if(row.options.length>1||section.previousElementSibling?.tagName==='H4')fixed=null
   for(const [j,card] of [...section.querySelectorAll('article')].entries()){
    const v=row.options[j],item=animals?{...v,animal:true}:{...raw,...v,art:v.art}
    const key=[row.id,item.name,v.art,item.w,item.height,!!item.winterDisplay].join('/')
    const img=document.createElement('img');img.alt='';card.prepend(img)
    card.tabIndex=0;card.role='button';card.title='放大查看 '+item.name
    card.onclick=()=>inspect(card)
    card.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();inspect(card)}}
    selected.set(card,{item,key,stage,room:row.room})
    if(cache.has(key))img.src=cache.get(key)
    else observer.observe(card)
   }
   if(row.options.length===1){
    if(fixed&&fixed.childElementCount<4){fixed.append(section.firstElementChild);section.remove()}
    else fixed=section
   }
  }
 }
}
