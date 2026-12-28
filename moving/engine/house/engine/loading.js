// Map coordinates in 25 cm cells. The renderer uses 50 cm, physics uses metres.
// The bed stays at its existing AI waypoint. +X points to the nose, -Z is the open side.
// Bed rise and the horizontal run of the lowered gate are in metres.
export const RISE=.16,RUN=.72
export const CAB=3.94, RAIL=.66, END=.32, SIDE=1.46, BACK=1.84, ROOF=3.68
export function parking(t){
 const L=t.x/4,U=t.y/4,B=L+t.w/4,V=U+t.d/4
 return {L,U,B,V}
}
export function installTruck(game,t,fixed){
 const {L,U,B,V}=game.bed=parking(t)
 if(t.dir!==0){
  fixed((L+B)/2,U-.04,B-L,.08,3)
  if(t.dir!==2)fixed((L+B)/2,V+.04,B-L,.08,3)
  if(t.dir!==1)fixed(B+.04,(U+V)/2,.08,V-U,3)
  if(t.dir!==3)fixed(L-.04,(U+V)/2,.08,V-U,3)
  return
 }
 game.truckCab={x:B,z:U,w:CAB/2,d:V-U,height:ROOF/2+RISE}
 fixed(B+CAB/4,(U+V)/2,CAB/2,V-U,ROOF/2+RISE)
 fixed(L-END/4,(U+V)/2,END/2,V-U,BACK/2+RISE)
 fixed((L+B)/2,V+RAIL/4,B-L,RAIL/2,SIDE/2+RISE)
}
export function truckSurface(g,x,z){
 const {L,U,B,V}=g.bed
 if(!g.truckCab||x<L||x>B||z>V||z<U-RUN)return 0
 return RISE*Math.min(1,(z-U+RUN)/RUN)
}
export function truckFloor(g,R){
 if(!g.truckCab)return
 const {L,U,B,V}=g.bed,half=(B-L)/2
 const slab=d=>g.floors.push(g.world.createCollider(d.setFriction(1).setFrictionCombineRule(R.CoefficientCombineRule.Multiply).setCollisionGroups(0x1000e)))
 slab(R.ColliderDesc.cuboid(half,RISE/2,(V-U)/2).setTranslation(L+half,RISE/2,(V+U)/2))
 // Shared top edge with the bed, toe flush with the yard. Underside is buried.
 const points=[]
 for(const x of [-half,half])points.push(x,-.04,-RUN,x,0,-RUN,x,-.04,0,x,RISE,0)
 slab(R.ColliderDesc.convexHull(new Float32Array(points)).setTranslation(L+half,0,U))
}
export function loadingView(t,reverse=false){
 const [x,z]=[(t.x+t.w/2)/2+CAB*.445,(t.y+t.d/2)/2]
 return [x,1.19,z-.36,3.98,reverse?19:26,reverse?47:35,reverse?-53:55]
}
