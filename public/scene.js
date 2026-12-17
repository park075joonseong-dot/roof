import * as T from './three.module.min.js'
const scene=new T.Scene(), camera=new T.PerspectiveCamera(35,1,.1,190)
// Some Windows browsers run WebGL on CPU even with a discrete or integrated GPU.
// Check locally once, before allocating a multisampled drawing buffer.
function softwareGraphics(){
  const probe=document.createElement('canvas')
  const gl=probe.getContext('webgl2',{powerPreference:'high-performance'})
  if(!gl)return true
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  const name=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):''
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return /basic render|swiftshader|llvmpipe|software|warp\b/i.test(name)
}
const software=softwareGraphics()
const renderer=new T.WebGLRenderer({powerPreference:'high-performance',antialias:!software,canvas:document.querySelector('#world'),alpha:true})
renderer.outputColorSpace=T.SRGBColorSpace
scene.fog=new T.Fog(0xa5dfff,11,62)
scene.add(new T.HemisphereLight(0xfffaff,0xaac8ed,1.78))
const sun=new T.DirectionalLight(0xfff2df,2.05)
sun.position.set(-6,10,6);scene.add(sun)
const rim=new T.DirectionalLight(0xb4eaff,1.15);rim.position.set(5,4,-6);scene.add(rim)
const mats=new Map(), cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,20,14),face=new T.SphereGeometry(1,36,24)
const ink=0x15243d,white=0xfffefa,yellow=0xffbf16
const colors=[0xff3c32,0x1963ff,0x1fc88a,0xffae09]
const dark=[0xa11827,0x1633b4,0x008377,0xca5807]
function group(parent=scene,x=0,y=0,z=0){
  const o=new T.Group();o.position.set(x,y,z);parent.add(o);return o
}
function mat(c){
  if(typeof c==='object')return c
  if(!mats.has(c))mats.set(c,new T.MeshLambertMaterial({color:c}))
  return mats.get(c)
}
function mesh(o,geo,c,x,y,z,w=1,h=1,d=1){
  const m=new T.Mesh(geo,mat(c));m.position.set(x,y,z);m.scale.set(w,h,d);o.add(m);return m
}
const box=(o,c,x,y,z,w,h,d)=>mesh(o,cube,c,x,y,z,w,h,d)
const orb=(o,c,x,y,z,w,h,d)=>mesh(o,ball,c,x,y,z,w,h,d)
function canvasTexture(size,paint){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d');paint(ctx,size)
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
function floorPaint(c,n){
  c.fillStyle='#526486';c.fillRect(0,0,n,n)
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    const x=192*i,y=192*j
    c.fillStyle=(i+j)%3===1?'#748bab':'#7c92b1';c.fillRect(x+1,y+1,190,190)
    c.fillStyle='#abbfce';c.fillRect(x+2,y+2,188,2)
    for(const a of [12,180])for(const b of [12,180]){
      c.fillStyle='#526686';c.beginPath();c.arc(x+a,y+b,3,0,7);c.fill()
    }
  }
  c.save();c.translate(n/2,n/2)
  for(let i=0;i<4;i++){
    c.fillStyle='#23314d';c.fillRect(-768,-768,1536,72)
    c.fillStyle='#ffbd18'
    for(let x=-768;x<710;x+=128){
      c.beginPath();c.moveTo(x,-768);c.lineTo(x+65,-768);c.lineTo(x+125,-696);c.lineTo(x+60,-696);c.fill()
    }
    c.fillStyle='#ddefff';c.fillRect(-680,-678,1360,8)
    for(let x=-630;x<=630;x+=90)c.fillRect(x-2,-659,5,18)
    c.fillRect(-638,-638,108,15);c.fillRect(-638,-632,15,102)
    for(let k=0;k<3;k++){
      const y=-595+27*k
      c.beginPath();c.moveTo(-70,y);c.lineTo(0,y+22);c.lineTo(70,y);c.lineTo(70,y+12);c.lineTo(0,y+34);c.lineTo(-70,y+12);c.fill()
    }
    c.rotate(Math.PI/2)
  }
  c.strokeStyle='#d1e4f3';c.lineWidth=12;c.beginPath();c.arc(0,0,330,0,7);c.stroke()
  c.setLineDash([22,16]);c.lineWidth=4;c.beginPath();c.arc(0,0,350,0,7);c.stroke()
  c.fillStyle='#b0c6df';c.beginPath()
  for(const [x,y] of [[-12,-208],[-147,35],[-12,35],[-90,217],[155,-50],[25,-50],[109,-208]])c.lineTo(x,y)
  c.fill();c.restore()
}
const roof=group()
box(roof,ink,0,-.52,0,12.03,1,12.03)
const plane=new T.PlaneGeometry(1,1)
const floorTexture=canvasTexture(1536,floorPaint)
if(software)floorTexture.anisotropy=1
mesh(roof,plane,new T.MeshBasicMaterial({map:floorTexture}),0,0,0,12,12).rotation.x=-Math.PI/2
for(let i=0;i<4;i++){
  const side=group(roof);side.rotation.y=i*Math.PI/2
  box(side,0xf59514,0,-.15,6.02,12.06,.22,.05)
  box(side,0x384662,0,-.65,6.01,11.95,.56,.06)
  for(let j=-5;j<=5;j+=2){
    box(side,ink,j,-.62,6.07,.16,.78,.15)
    box(side,0xffeba5,j,-.19,6.07,.48,.095,.1)
  }
}
box(roof,0x364360,0,-10,0,10.6,18,10.6)
for(let i=-4;i<=4;i+=2)box(roof,0x506685,i,-10,5.3,.55,18,.25)
let seed=3321
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
// Batched skyline keeps the backdrop inexpensive on laptop GPUs.
const blocks=[]
function block(c,x,y,z,w,h,d){blocks.push([c,x,y,z,w,h,d])}
for(let i=-6;i<=6;i++)for(let j=-7;j<=4;j++){
  if(Math.abs(i)<2&&Math.abs(j)<2)continue
  const x=i*8+rand()*3,z=j*8+rand()*3,y=Math.min(7,-12+rand()*18)-(z>-13?12:3),w=4+rand()*3
  const color=[0x487ead,0x638eb7,0x3e73a8,0x86a7c6][Math.floor(rand()*4)]
  block(color,x,y-22,z,w,44,5)
  block(0xa6c4d8,x,y,z,w+.15,.45,5.2)
  block(color,x,y+.64,z,w*.54,1.2,3.6)
  if(rand()<.28)block(0x476081,x,y+1.6,z,.14,4,.14)
  for(let k=1;k<=9;k++){
    block(0x284d78,x,y-1.65*k,z+2.51,w*.9,.72,.04)
    block(0x40638d,x-Math.sign(x)*w*.5,y-1.65*k,z,.04,.72,4.5)
  }
}
function crane(x,y,z){
  const c=0xff8311
  for(const a of [-.6,.6])block(c,x+a,y-13,z,.24,28,.35)
  for(let j=1;j<16;j++)block(c,x,y-j*1.6,z,1.28,.18,.28)
  for(const a of [-.38,.38])block(c,x-3,y+a,z,14,.18,1)
  for(let j=-10;j<=4;j++)block(c,x+j,y,z,.15,.75,.6)
  block(0x334460,x-1.3,y-.88,z,1.8,1.4,1.6)
  block(0xffa019,x-1.3,y-1.53,z,2,.28,1.7)
  block(c,x,y+1.25,z,.42,2.6,.48)
  block(0x27385a,x-8,y-2.6,z,.08,5,.1)
  block(c,x-8,y-5.2,z,.7,.8,.7)
}
crane(11,4.1,-17);crane(-14,2.5,-18)
const city=new T.InstancedMesh(cube,new T.MeshLambertMaterial(),blocks.length)
blocks.forEach(([c,x,y,z,w,h,d],i)=>{
  city.setMatrixAt(i,new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));city.setColorAt(i,new T.Color(c))
})
scene.add(city)
const clouds=group()
const cloudMat=new T.MeshBasicMaterial({color:0xf9fcff,fog:false})
for(let i=0;i<15;i++){
  const cloud=group(clouds,rand()*90-45,rand()*6+1.2,-26-rand()*27)
  for(let j=0;j<5;j++)orb(cloud,cloudMat,(j-2)*1.75,0,0,2.6,.6+rand()*1.4,1.5)
}
const shade=new T.MeshBasicMaterial({map:canvasTexture(128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'#101734b8');g.addColorStop(.67,'#1017347a');g.addColorStop(1,'#10173400')
  c.fillStyle=g;c.fillRect(0,0,128,128)
}),transparent:true,depthWrite:false})
const eye=new T.MeshBasicMaterial({color:white})
function doll(id){
  const c=colors[id],trim=dark[id],o=group(),body=group(o,0,.88,0),head=group(body,0,.88,0)
  const shadow=mesh(scene,plane,shade,0,.018,0,2.48,1.54);shadow.rotation.x=-Math.PI/2
  orb(body,c,0,.02,0,.58,.72,.48)
  orb(body,trim,0,.48,0,.6,.21,.53)
  orb(body,white,0,.52,.03,.59,.17,.52)
  orb(body,trim,0,-.23,0,.584,.18,.482)
  box(body,ink,0,-.22,.47,.3,.17,.085)
  box(body,yellow,0,-.22,.52,.17,.09,.04)
  mesh(head,face,c,0,.08,0,.82,.77,.75)
  mesh(head,face,trim,0,.035,.38,.77,.61,.44)
  mesh(head,face,ink,0,.035,.484,.732,.553,.391)
  const arms=[],legs=[],elbows=[],knees=[],eyes=[]
  const ring=mesh(scene,new T.RingGeometry(.96,1.06,36),new T.MeshBasicMaterial({color:c}),0,.034,0)
  ring.rotation.x=-Math.PI/2
  const arrow=mesh(o,new T.ConeGeometry(.16,.38,3),eye,0,.07,1.22);arrow.rotation.x=Math.PI/2
  for(const sign of [-1,1]){
    const e=orb(head,eye,.25*sign,.07,.85,.083,.172,.038);e.rotation.y=sign*.22;eyes.push(e)
    const ear=group(head,sign*.51,.64,-.08);ear.rotation.z=-sign*.48
    if(id===1||id===3){
      mesh(ear,new T.ConeGeometry(.26,.56,5),c,0,.08,0)
    }else{
      orb(ear,c,0,.05,0,.235,.255,.16);orb(ear,trim,0,.07,.08,.15,.16,.1)
    }
    orb(head,trim,sign*.76,.055,0,.14,.26,.24)
    orb(head,c,sign*.815,.055,0,.102,.204,.202)
    const arm=group(body,sign*.52,.28,0);arms.push(arm)
    orb(arm,c,0,-.29,0,.204,.48,.206)
    const elbow=group(arm,0,-.62,0);elbows.push(elbow)
    orb(elbow,c,0,-.17,0,.19,.36,.196)
    orb(elbow,white,0,-.36,0,.246,.133,.25)
    orb(elbow,trim,0,-.47,0,.26,.12,.264)
    orb(elbow,c,0,-.72,.03,.345,.36,.355)
    orb(elbow,c,-sign*.225,-.665,.195,.16,.20,.155)
    const leg=group(body,.302*sign,-.32,0);legs.push(leg)
    orb(leg,c,0,-.21,0,.243,.372,.246)
    const knee=group(leg,0,-.45,0);knees.push(knee)
    orb(knee,trim,0,-.14,0,.221,.31,.22)
    orb(knee,white,0,-.295,0,.241,.102,.233)
    orb(knee,ink,0,-.495,.09,.29,.19,.395)
    orb(knee,c,0,-.418,.09,.285,.21,.386)
  }
  return {o,body,head,arms,legs,elbows,knees,eyes,shadow,ring,arrow}
}
const dolls=colors.map((_,i)=>doll(i))
// Batch the animated body parts by geometry. Only transforms change each frame.
function makeBatch(original,detail,low){
  const parts=[]
  for(const {o} of dolls)o.traverse(m=>{
    if(m.geometry!==original||m.material===eye)return
    parts.push({m,o})
    m.layers.set(1)
  })
  const batch=new T.InstancedMesh(detail,new T.MeshLambertMaterial(),parts.length)
  batch.frustumCulled=false
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(batch)
  return ()=>{
    batch.geometry=lite?low:detail
    let count=0
    for(const {m,o} of parts){
      if(!o.visible)continue
      batch.setMatrixAt(count,m.matrixWorld)
      batch.setColorAt(count++,m.material.color)
    }
    batch.count=count
    batch.instanceMatrix.needsUpdate=true
    if(batch.instanceColor)batch.instanceColor.needsUpdate=true
  }
}
const limbs=makeBatch(ball,ball,new T.SphereGeometry(1,9,6))
const heads=makeBatch(face,face,new T.SphereGeometry(1,20,12))
let ratio=1,quality=1,measure=0,slow=0,manual=false
export let lite=software
export function setLite(on){
  manual=true;lite=on;quality=1;resize()
}
function resize(){
  ratio=innerWidth/innerHeight;camera.aspect=ratio;camera.updateProjectionMatrix()
  const pixels=lite?430000:1800000
  const scale=Math.min(devicePixelRatio,lite?1:1.25,Math.sqrt(pixels/(innerWidth*innerHeight)))
  renderer.setPixelRatio(scale*quality);renderer.setSize(innerWidth,innerHeight,false)
}
resize();addEventListener('resize',resize)
const bits=Array.from({length:54},()=>{const m=mesh(scene,cube,yellow,0,0,0,.095,.095,.095);m.visible=false;return m})
let bit=0,shake=0
export function burst(p,kind){
  if(kind==='hit')shake=.12
  for(let i=0;i<10;i++){
    const b=bits[bit++%bits.length];b.visible=true
    b.position.set(p.x,p.y+1,p.z);b.material=mat(i%2?yellow:white)
    b.userData.v=new T.Vector3(Math.random()*8-4,Math.random()*5,Math.random()*8-4);b.userData.age=0
  }
}
const point=new T.Vector3()
let previous='',last=0
const mix=T.MathUtils.lerp
const aim=new T.Vector3()
let distanceNow=16
export function render(t,state,labels,focus,view){
  const gap=t-last,dt=Math.min(.1,gap);last=t
  if(gap>0&&gap<.45&&quality>.68&&!document.hidden&&document.hasFocus()){
    measure++;if(gap>.036)slow++
    if(measure>=32){
      if(slow>17){
        if(!lite&&!manual){lite=true;quality=1}
        else quality=Math.max(.67,quality-.17)
        resize()
      }
      measure=0;slow=0
    }
  }
  const home=!state,lobby=state?.phase==='lobby',menu=home||lobby
  const mobile=ratio<.94
  const edge=menu?6:state.edge
  roof.scale.set(edge/6,1,edge/6)
  clouds.visible=menu&&!lite;city.visible=!lite
  const mode=menu?'menu':'match'+state.round
  const a=mode!==previous?1:1-Math.exp(-17*dt)
  const snap=mode!==previous;previous=mode
  clouds.position.x=Math.sin(t*.06)*2
  const list=state?.players||[]
  const alive=list.filter(p=>p.alive)
  let x=0,z=0
  const distance=mobile?8/Math.max(.58,ratio):Math.max(9,14.5/ratio)
  const span=distance*ratio*.63
  const me=alive.find(p=>p.id===view.id)
  const age=Math.min(.05,Math.max(0,t-view.received*.001))
  const dx=Number(!!view.input.d)-Number(!!view.input.a),dz=Number(!!view.input.s)-Number(!!view.input.w)
  const predict=!menu&&state.phase==='play'&&me&&!me.stun&&!me.down&&!me.ledge&&!alive.some(p=>p.raised&&p.hold===me.id)
  if(menu){
    scene.fog.near=11;scene.fog.far=62
    camera.fov=35
    x=mobile?0:-span*.205
    camera.position.set(x,3.25,3.35+distance);camera.lookAt(x,mobile?1.15:1.48,3.35)
  }else{
    camera.fov=44
    const tracked=me||alive.find(p=>p.id===focus)
    const full=view.overview||!tracked
    const minX=Math.min(...alive.map(p=>p.x)),maxX=Math.max(...alive.map(p=>p.x))
    const minZ=Math.min(...alive.map(p=>p.z)),maxZ=Math.max(...alive.map(p=>p.z))
    let distanceGoal
    if(full){
      distanceGoal=Math.max(29,26/ratio+6)
    }else{
      const width=maxX-minX,depth=maxZ-minZ
      distanceGoal=Math.max(14.4,Math.min(19.8,(width+5)/(.73*ratio)+depth*.35,20),
        Math.min(20,depth*1.24+8),6.6/ratio)
      const pullX=Math.min(.85,Math.max(0,(distanceGoal*.62*ratio-3)/Math.max(1,width)))
      const pullZ=Math.min(.75,Math.max(0,(distanceGoal*.63-5)/Math.max(1,depth)))
      x=mix(tracked.x,(maxX+minX)/2,pullX)
      z=mix(tracked.z,(maxZ+minZ)/2,pullZ)
    }
    const damping=snap?1:1-Math.exp(-8*dt)
    distanceNow=mix(distanceNow,distanceGoal,damping)
    aim.lerp(point.set(x,1.13,z),damping)
    camera.position.copy(aim);camera.position.y+=distanceNow*.71;camera.position.z+=distanceNow*.704
    scene.fog.near=distanceNow+6;scene.fog.far=distanceNow+45
    shake=Math.max(0,shake-dt)
    camera.lookAt(aim.x+shake*(Math.random()-.5),aim.y,aim.z)
  }
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  for(let i=0;i<4;i++){
    const p=list.find(p=>p.id===i)
    const d=dolls[i],{o,body,head,arms,legs,elbows,knees,eyes,shadow,ring,arrow}=d
    o.visible=home?i<2:!!p?.alive
    ring.visible=arrow.visible=false;shadow.visible=o.visible
    if(!o.visible){labels[i].hidden=true;continue}
    const idx=list.indexOf(p)
    const hx=x+span*(mobile?(i?.17:-.17):home?(i?.344:.043):.199+(idx-(list.length-1)/2)*(.49/list.length))
    const hz=home?(i?3.07:3.71):3.25+(idx%2)*.35
    const scale=menu?Math.min(1.45,distance*.11,span*(home?.112:.225/list.length)):1
    o.scale.setScalar(scale)
    const pos=menu?point.set(hx,mobile?.9:0,hz):point.set(p.x,p.y,p.z)
    const local=!menu&&p===me
    if(!menu&&state.phase==='play'){
      // Predict just a small part of one stride. The server owns hits and falls.
      const lead=local&&predict?.022:0
      const speed=lead*(p.duck?2.4:p.run?8.6:6)/Math.max(1,Math.hypot(dx,dz))
      pos.x+=p.vx*age+dx*speed
      pos.z+=p.vz*age+dz*speed
      pos.y+=p.vy*age
    }
    o.position.lerp(pos,local&&!snap?1-Math.exp(-52*dt):a)
    if(menu&&mobile)o.position.y=0
    const flying=p?.pose==='dropkick'&&p.action>0
    const heading=home?(i?-.89:.55):lobby?-.34:local&&predict&&!flying&&(dx||dz)?Math.atan2(dx,dz):p.angle
    o.rotation.y+=Math.atan2(Math.sin(heading-o.rotation.y),Math.cos(heading-o.rotation.y))*(local&&!snap?1-Math.exp(-36*dt):a)
    const down=!menu&&p.down>0
    const fall=!menu&&(down||p.stun>0||p.hit>0),ledge=p?.ledge
    const speed=menu?0:Math.min(1,Math.hypot(p.vx,p.vz)/4)
    const swing=Math.sin(t*(p?.run?16:12))*speed
    const hit=!menu&&p.action>0&&!fall
    const counter=hit&&p.pose==='counter'
    const kicking=counter||hit&&p.pose==='kick'
    const phase=hit?1-p.action/(flying?.54:kicking?.46:.34):0
    const extend=hit?Math.min(1,phase*6,(1-phase)*3.5):0
    const bounce=Math.sin(t*3.8+i*2)
    body.position.y=mix(body.position.y,fall?.67:p?.duck?.94:1.45+.031*bounce+Math.abs(swing)*.064,a)
    body.rotation.x=mix(body.rotation.x,down?-1.56:fall?-.66:flying?-1.33*extend:p?.duck?.79:menu?.06:kicking?-.37*extend:.12*speed+.12*extend,a)
    body.rotation.y=mix(body.rotation.y,hit&&!flying?(kicking?-.4:p.fist?-.48:.48)*extend:0,a)
    body.rotation.z=mix(body.rotation.z,home?(i?.14:-.14)+bounce*.032:fall?.46:swing*.082,a)
    head.rotation.y=menu?Math.sin(t*1.7+i)*.095:0
    head.rotation.x=menu?-.12+.035*bounce:flying?.64*extend:0
    shadow.position.set(o.position.x,.02,o.position.z);shadow.scale.set(2.6*scale,1.65*scale,1)
    if(Math.max(Math.abs(o.position.x),Math.abs(o.position.z))>edge+.02)shadow.visible=false
    if(!menu&&shadow.visible){
      ring.visible=true;ring.position.set(o.position.x,.034,o.position.z)
      ring.material.color.setHex(colors[state.teamMode?p.team:i])
      arrow.visible=local
    }
    for(let j=0;j<2;j++){
      const side=j?1:-1, punch=hit&&!kicking&&p.fist===j
      const stride=swing*side
      let arm=menu?(home?-.6+side*.2+bounce*.1:-.08+bounce*.14):stride*.95
      let elbow=home?-1.6:menu?-.45:-.44-Math.abs(swing)*.4
      let leg=menu?side*.18:!p.ground?side*.77-.35:-stride*.86-.15
      let knee=menu?.14:!p.ground?.72:.21+Math.max(0,stride)*.88
      if(down){arm=.12;elbow=-.22;leg=0;knee=.13}
      else if(fall){arm=1.2;elbow=-.47}
      else if(p?.raised||ledge||p?.taunt){arm=-2.64;elbow=-.35}
      else if(punch){arm=-1.71*extend;elbow=-1.22*(1-extend)}
      else if(p?.hands){arm=-1.38;elbow=-.28}
      else if(kicking){arm=.7*extend;elbow=-.72}
      if(p?.duck){leg=-1.6; knee=1.35}
      if(kicking&&j){leg=(counter?-1.27:-2.06)*extend;knee=1.38*(1-extend)}
      if(flying){leg=-.32*extend;knee=.94*(1-extend);arm=1.32*extend;elbow=-.44}
      const ease=hit?1-Math.exp(-38*dt):a
      arms[j].rotation.x=mix(arms[j].rotation.x,arm,ease)
      arms[j].rotation.z=side*(home?.39:fall?.94:punch?.04:kicking?.9:.32)
      arms[j].scale.y=1+(punch?.22*extend:0)
      elbows[j].rotation.x=mix(elbows[j].rotation.x,elbow,ease)
      legs[j].rotation.x=mix(legs[j].rotation.x,leg,ease)
      knees[j].rotation.x=mix(knees[j].rotation.x,knee,ease)
      legs[j].scale.y=1+(flying?.36*extend:kicking&&j?.38*extend:0)
      eyes[j].scale.y=fall||((t+.5*i)%4.7<.11)?.025:.172
    }
    const label=labels[i]
    if(!menu&&!label.hidden){
      point.copy(o.position);point.y+=down?2.45:3.59;point.project(camera)
      label.style.left=(point.x+1)*50+'%';label.style.top=(1-point.y)*50+'%'
    }
  }
  for(const b of bits)if(b.visible){
    const v=b.userData.v;b.position.addScaledVector(v,dt);v.y-=14*dt
    b.rotation.x+=dt*8;b.rotation.z+=dt*10;b.userData.age+=dt
    if(b.userData.age>.35)b.visible=false
  }
  for(const {o} of dolls)if(o.visible)o.updateMatrixWorld()
  limbs();heads()
  renderer.render(scene,camera)
}
