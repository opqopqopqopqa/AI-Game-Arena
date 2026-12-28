import {T,group} from './art.js'
export function locateButton(){
 const button=document.createElement('button')
 button.id='locateCargo'
 button.style.cssText='margin-top:6px;width:100%;padding:6px 4px;font-size:12px'
 const parent=document.getElementById('showPool')
 parent.after(button)
 const toggle=active=>{
  button.classList.toggle('on',active)
  button.setAttribute('aria-pressed',String(active))
  button.textContent=(active?'✓ 搬运高亮':'开启搬运高亮')+'　G'
 }
 button.onclick=()=>{toggle(!button.classList.contains('on'));button.blur()}
 toggle(true);return button
}
// Follow the real mask, including the inside edges of U, T, Z and I-shaped exhibits.
export function cargoTrace(parent,o){
 const set=new Set(o.mask.map(String)),lines=[]
 for(const [x,z] of o.mask)for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]){
  if(set.has([x+dx,z+dz].join()))continue
  lines.push([(x+.5+dx*.5-o.w/2)*.5,(z+.5+dz*.5-o.d/2)*.5,dx,dz])
 }
 const g=group(parent)
 const positions=[],colors=[]
 for(const [x,z,dx,dz] of lines){
  const add=(along,dist,color)=>{
   positions.push(x+dx*dist-dz*along,0,z+dz*dist+dx*along)
   colors.push(...color)
  }
  for(const [lo,hi,tone] of [[.018,.165,[.17,.064,.01,.74]],[.035,.143,[1,.56,.009,1]],[.043,.094,[1,.925,.32,1]],[.165,.229,[1,.38,.008,.23]]]){
   for(const [dir,r] of [[-1,lo],[1,lo],[1,hi],[-1,lo],[1,hi],[-1,hi]])add(dir*(.25+r),r,tone)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,4))
 const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false,toneMapped:false})
 const mesh=new T.Mesh(geo,mat);mesh.raycast=()=>{};mesh.renderOrder=4
 g.add(mesh);return g
}
