import {T,group} from './art.js'
// A thin slice through the luminous volume. Face it toward the camera so its
// thickness stays stable at any orbit angle; fade for end-on views.
export function beacon(cap){
 const holder=group(cap,27,11.98,27)
 const cone=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
  vertexShader:`
   varying vec2 xy;
   varying float vis;
   void main(){
    xy=uv;
    vec4 centre=modelViewMatrix*vec4(0.,0.,0.,1.);
    vec3 axis=(modelViewMatrix*vec4(1.,-.09,0.,0.)).xyz;
    vec2 n=vec2(-axis.y,axis.x)/max(.001,length(axis.xy));
    vis=smoothstep(.03,.48,length(axis.xy));
    vec4 p=centre+vec4(axis*(2.6+uv.x*36.),0.);
    p.xy+=n*(uv.y-.5)*(3.75+uv.x*9.);
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   varying vec2 xy;
   varying float vis;
   void main(){
    float profile=1.-smoothstep(.59,1.,abs(xy.y*2.-1.));
    float d=pow(1.-xy.x,1.66);
    gl_FragColor=vec4(1.,.815,.425,.355*d*profile*vis);
   }`
 }))
 cone.frustumCulled=false;cone.material.forceSinglePass=true;cone.renderOrder=6;holder.add(cone)
 const halo=new T.Mesh(new T.PlaneGeometry(18,18),new T.ShaderMaterial({
  depthWrite:false,transparent:true,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 st;
   void main(){
    st=uv-.5;
    vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
    p.xy+=position.xy;p.z+=6.1;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying vec2 st;
   void main(){
    float f=max(0.,1.-2.*length(st*vec2(.86,1.12)));
    gl_FragColor=vec4(1.,.71,.23,.82*f*f*f);
   }`
 }))
 halo.renderOrder=7;holder.add(halo)
 return t=>{holder.rotation.y=-.245-t*.349}
}
