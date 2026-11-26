import * as THREE from 'three'
import gsap from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'

export function mountCart(container: HTMLDivElement) {
  let renderer: THREE.WebGLRenderer
  try {renderer=new THREE.WebGLRenderer({antialias:true, alpha:false})} catch {return}
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
  renderer.toneMapping=THREE.ACESFilmicToneMapping
  const scene=new THREE.Scene()
  scene.background=new THREE.Color(0x201b18)
  scene.fog=new THREE.Fog(0x201b18,7,18)
  const camera=new THREE.PerspectiveCamera(36,1,.1,25)
  const cart=new THREE.Group()
  scene.add(cart)
  const dark=new THREE.MeshStandardMaterial({color:0x202020,metalness:.55,roughness:.42})
  const steel=new THREE.MeshStandardMaterial({color:0xbab6ad,metalness:.72,roughness:.25})
  const rubber=new THREE.MeshStandardMaterial({color:0x101010,roughness:.85})
  const amber=new THREE.MeshStandardMaterial({color:0xff6b24,emissive:0xf24409,emissiveIntensity:2})
  const geometries:THREE.BufferGeometry[]=[]
  function part(geo:THREE.BufferGeometry, mat:THREE.Material, x:number,y:number,z:number){
    geometries.push(geo)
    const mesh=new THREE.Mesh(geo,mat)
    mesh.position.set(x,y,z);cart.add(mesh);return mesh
  }
  const box=(w:number,h:number,d:number,mat:THREE.Material,x:number,y:number,z:number)=>part(new THREE.BoxGeometry(w,h,d),mat,x,y,z)
  const tube=(r:number,h:number,mat:THREE.Material,x:number,y:number,z:number)=>part(new THREE.CylinderGeometry(r,r,h,24),mat,x,y,z)
  box(2.5,1.37,1.08,dark,0,.94,0)
  box(2.66,.11,1.22,steel,0,1.68,0)
  box(2.46,.023,.02,amber,0,1.6,.551)
  box(2.46,.023,.02,amber,0,.29,.551)
  box(2.24,.99,.042,rubber,0,.95,-.55)
  box(2.05,.07,.12,steel,0,.5,-.62)
  box(.08,1.09,.035,steel,-1.19,.95,-.55)
  box(.08,1.09,.035,steel,1.19,.95,-.55)
  box(.02,.022,1.05,amber,-1.257,1.60,0)
  box(.02,.022,1.05,amber,1.257,1.60,0)
  box(2.46,.022,.02,amber,0,1.60,-.551)
  for(const x of [-.94,.94]){
    const handle=tube(.035,.36,steel,x,1.21,-.585)
    handle.rotation.z=Math.PI/2
  }
  for(const x of [-1.12,1.12])for(const y of [.38,1.49]){
    tube(.025,.013,steel,x,y,.55).rotation.x=Math.PI/2
  }
  for(const x of [-1.06,1.06])for(const z of [-.41,.41]){
    tube(.16,.11,rubber,x,.17,z).rotation.x=Math.PI/2
    tube(.08,.12,steel,x,.17,z).rotation.x=Math.PI/2
  }
  for(const x of [-.32,.32]){
    tube(.16,.055,steel,x,1.76,.01)
    tube(.075,.61,steel,x,2.03,.01)
    tube(.078,.26,steel,x,2.31,.13).rotation.x=Math.PI/2
    tube(.041,.19,steel,x,2.29,.28)
    tube(.045,.25,dark,x,2.47,.13).rotation.x=-.19
  }
  tube(.31,.78,steel,1.63,.43,0)
  for(const y of [.12,.26,.65,.79])tube(.328,.045,steel,1.63,y,0)
  const logo=new THREE.MeshBasicMaterial({transparent:true})
  const badge=part(new THREE.CircleGeometry(.425,64),logo,-.16,.94,.546)
  badge.visible=false
  let alive=true
  const texture=new THREE.TextureLoader().load(import.meta.env.BASE_URL+'assets/branding/round.png',map=>{
    if(!alive)return
    map.colorSpace=THREE.SRGBColorSpace
    logo.map=map
    logo.alphaTest=.5
    logo.needsUpdate=true
    badge.visible=true
    render()
  })
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.MeshStandardMaterial({color:0x25201c,roughness:1}))
  floor.rotation.x=-Math.PI/2;scene.add(floor)
  scene.add(new THREE.HemisphereLight(0xffedda,0x7c4e3a,2))
  const key=new THREE.DirectionalLight(0xffe5c8,3); key.position.set(1,5,4);scene.add(key)
  const rim=new THREE.DirectionalLight(0xff781f,4);rim.position.set(-3,3,-3);scene.add(rim)
  const shot={angle:.34,distance:5.55,height:2.8,offset:0}
  let lost=false
  function render(){
    if(lost||document.hidden)return
    camera.position.set(Math.sin(shot.angle)*shot.distance,shot.height,Math.cos(shot.angle)*shot.distance)
    camera.lookAt(.18,1.21,0)
    cart.position.x=shot.offset
    renderer.render(scene,camera)
    renderer.domElement.dataset.orbit = shot.angle.toFixed(4)
  }
  function resize(){
    const w=container.clientWidth,h=container.clientHeight
    if(!w||!h)return
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);render()
  }
  const canvas=renderer.domElement
  canvas.setAttribute('aria-hidden','true')
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;container.classList.remove('has-model')})
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;render();container.classList.add('has-model')})
  container.append(canvas)
  resize();container.classList.add('has-model')
  const observer=new ResizeObserver(resize);observer.observe(container)
  document.addEventListener('visibilitychange',render)
  const timeline=gsap.timeline({onUpdate:render,scrollTrigger:{trigger:container,start:'top 98%',end:'bottom 12%',scrub:.45}})
    .to(shot,{angle:1.75,height:3.2,distance:5.9,ease:'none'})
    .to(shot,{angle:4.8,height:2.75,distance:6.7,ease:'none'})
    .to(shot,{angle:6.45,height:2.55,distance:5.85,offset:-.24,ease:'none'})
  ScrollTrigger.refresh()
  return ()=>{
    alive=false;timeline.scrollTrigger?.kill();timeline.kill();observer.disconnect();document.removeEventListener('visibilitychange',render)
    container.classList.remove('has-model');canvas.remove()
    geometries.forEach(geo=>geo.dispose())
    for(const material of [dark,steel,rubber,amber,logo,floor.material])material.dispose()
    floor.geometry.dispose();texture.dispose();renderer.dispose()
  }
}
