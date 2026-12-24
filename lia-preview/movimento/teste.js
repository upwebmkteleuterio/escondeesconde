import {movimento} from './movimento.js'
const B=BABYLON
const canvas=document.querySelector('canvas')
const status=document.querySelector('#status')
const engine=new B.Engine(canvas,true)
const scene=new B.Scene(engine)
scene.useRightHandedSystem=true
scene.clearColor=B.Color4.FromHexString('#dcefeaff')
scene.fogMode=B.Scene.FOGMODE_LINEAR
scene.fogStart=6
scene.fogEnd=24
scene.fogColor=B.Color3.FromHexString('#dcefea')
const camera=new B.ArcRotateCamera('Câmera',-Math.PI/2,1.26,4.3,new B.Vector3(0,.84,0),scene)
camera.fov=.68
camera.minZ=.05
camera.lowerBetaLimit=.45
camera.upperBetaLimit=1.52
camera.lowerRadiusLimit=2.8
camera.upperRadiusLimit=7
camera.panningSensibility=0
camera.wheelPrecision=45
camera.attachControl(canvas,true)
camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput')
const sky=new B.HemisphericLight('Céu',new B.Vector3(0,1,.1),scene)
sky.intensity=1.04
sky.groundColor=new B.Color3(.61,.57,.52)
const sun=new B.DirectionalLight('Sol',new B.Vector3(.5,-1,.45),scene)
sun.intensity=1.55
function matte(hex){
  const material=new B.StandardMaterial(hex,scene)
  material.diffuseColor=B.Color3.FromHexString(hex)
  material.specularColor=B.Color3.Black()
  material.diffuseColor.scaleInPlace(.51)
  return material
}
const floor=B.MeshBuilder.CreateGround('Praça',{width:60,height:60},scene)
floor.material=matte('#bcb6a5')
const lines=[]
for(let i=-9;i<=9;i++){
  const end=Math.sqrt(90-i*i)
  lines.push([new B.Vector3(i,.002,-end),new B.Vector3(i,.002,end)])
  lines.push([new B.Vector3(-end,.002,i),new B.Vector3(end,.002,i)])
}
const grid=B.MeshBuilder.CreateLineSystem('Piso',{lines},scene)
grid.color=new B.Color3(.44,.42,.36)
grid.alpha=.32
const grass=matte('#86ad80')
const wood=matte('#84634b')
const leaves=['#538a75','#83a35f','#538477','#e7a755'].map(matte)
for(let i=0;i<32;i++){
  const angle=i*Math.PI/16
  const x=10*Math.sin(angle),z=10*Math.cos(angle)
  const bed=B.MeshBuilder.CreateCylinder('Jardim',{height:.25,diameter:4.3,tessellation:12},scene)
  bed.position.set(x,0,z)
  bed.material=grass
  const trunk=B.MeshBuilder.CreateCylinder('Tronco',{height:1.7,diameter:.23,tessellation:7},scene)
  trunk.material=wood
  trunk.position.set(x,.8,z)
  const tree=B.MeshBuilder.CreateIcoSphere('Copa',{radius:1,subdivisions:2,flat:true},scene)
  tree.position.set(x,2.1+.4*Math.cos(i*7),z)
  tree.scaling.y=1.2+.5*Math.cos(i*7)
  tree.material=leaves[i%4]
}
const shadow=B.MeshBuilder.CreateGround('Sombra',{width:1.25,height:1},scene)
const texture=new B.DynamicTexture('Penumbra',128,scene,false)
const pen=texture.getContext()
const gradient=pen.createRadialGradient(64,64,0,64,64,64)
gradient.addColorStop(0,'#342732aa')
gradient.addColorStop(1,'#34273200')
pen.fillStyle=gradient
pen.fillRect(0,0,128,128)
texture.hasAlpha=true
texture.update()
shadow.material=matte('#ffffff')
shadow.material.diffuseTexture=texture
shadow.material.useAlphaFromDiffuseTexture=true

const keys=new Set()
let jump=false,x=0,y=0
addEventListener('keydown',e=>{
  keys.add(e.code)
  if(e.code==='Space'){
    e.preventDefault()
    if(!e.repeat) jump=true
  }
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>{keys.clear();x=y=0;jump=false})
for(const [id,key] of [['left','KeyQ'],['right','KeyE'],['jump','Space']]){
  const button=document.getElementById(id)
  button.onpointerdown=e=>{
    button.setPointerCapture(e.pointerId)
    if(key==='Space') jump=true
    else keys.add(id)
  }
  button.onlostpointercapture=()=>keys.delete(id)
}
const stick=document.querySelector('#stick')
const thumb=document.querySelector('#thumb')
stick.onpointerdown=e=>{
  stick.setPointerCapture(e.pointerId)
  drag(e)
}
function drag(e){
  const rect=stick.getBoundingClientRect()
  const dx=e.clientX-rect.left-rect.width/2
  const dy=e.clientY-rect.top-rect.height/2
  const radius=.29*rect.width
  const length=Math.max(radius,Math.hypot(dx,dy))
  x=dx/length
  y=dy/length
  thumb.style.transform='translate('+x*radius+'px,'+y*radius+'px)'
}
stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))drag(e)}
stick.onlostpointercapture=()=>{x=y=0;thumb.style.transform=''}
const pressed=(...codes)=>Number(codes.some(code=>keys.has(code)))
async function run(){
  const {meshes}=await B.SceneLoader.ImportMeshAsync('','personagens/','Lia.glb',scene)
  const root=new B.TransformNode('Jogador',scene)
  meshes[0].parent=root
  const animate=movimento(scene,root)
  let heading=0
  engine.runRenderLoop(()=>{
    const input={
      left:pressed('KeyA','ArrowLeft')-pressed('KeyD','ArrowRight')-x,
      forward:pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown')-y,
      turn:pressed('KeyQ','left')-pressed('KeyE','right'),jump
    }
    jump=false
    let remaining=Math.min(.1,Math.max(.001,engine.getDeltaTime()/1000))
    let pose
    while(remaining>0){
      const dt=Math.min(remaining,1/90)
      pose=animate(dt,input)
      input.jump=false
      remaining-=dt
    }
    camera.alpha-=pose.yaw-heading
    heading=pose.yaw
    camera.target.set(root.position.x,.84+.35*pose.height,root.position.z)
    shadow.position.set(root.position.x,.008,root.position.z)
    shadow.material.alpha=.67-.58*pose.height
    status.textContent=pose.height>0?'Pulando':pose.speed>.08?'Andando':input.turn?'Girando':'Em pé'
    scene.render()
  })
}
addEventListener('resize',()=>engine.resize())
run().catch(error=>{status.textContent='Erro ao carregar';console.error(error)})
