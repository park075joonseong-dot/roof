import {render,burst,setLite,lite} from './scene.js'
const $=s=>document.getElementById(s)
const colors=['#ff4636','#2865f8','#10b888','#f9a510']
const labels=colors.map(c=>{
  const label=document.createElement('span')
  label.style.setProperty('--c',c);label.hidden=true;$('labels').append(label);return label
})
let ws,id=null,state=null,sig='',focus=null,timer,muted=false,ctx,joined=false,started=0
let showNames=false,board=false,link=''
const input={},pressed=new Set()
const teams=['레드','블루']
const marker=colors.map(()=>{
  const m=document.createElement('i');$('radar').append(m);return m
})
const color=p=>colors[state.teamMode?p.team:p.id]
const view={id:null,overview:false,input,received:0}
function updateDaze(m){
  const me=m.players.find(p=>p.id===id)
  const panel=$('daze')
  panel.hidden=!me?.alive||m.phase!=='play'
  panel.classList.toggle('counter',!!me?.canCounter)
  for(const p of m.players){
    const label=labels[p.id]
    label.style.setProperty('--amount',p.daze+'%')
    label.classList.toggle('hurt',p.daze>0)
    label.classList.toggle('down',p.down>0)
    label.classList.toggle('danger',p.daze>=75)
    if(p.down)label.dataset.timer='★ 기절 '+(Math.ceil(p.down*10)/10).toFixed(1)+'초'
  }
  if(panel.hidden)return
  panel.classList.toggle('down',me.down>0)
  panel.classList.toggle('danger',me.daze>=75)
  panel.style.setProperty('--amount',me.daze+'%')
  const value=me.down?'기절 '+(Math.ceil(me.down*10)/10).toFixed(1)+'초':me.daze+' / 100'
  if($('dazeValue').textContent!==value)$('dazeValue').textContent=value
}
let frames=0,lastSample=performance.now(),fps=0
function focusGame(){
  if(state&&state.phase!=='lobby'&&!document.querySelector('dialog[open]'))$('world').focus({preventScroll:true})
}
function focusHint(){
  $('refocus').hidden=document.hasFocus()||!state||!['play','count'].includes(state.phase)
}
function updateRadar(m){
  if(m.phase==='lobby')return
  for(const p of m.players){
    const dot=marker[p.id]
    dot.style.left=(50+Math.max(-50,Math.min(50,50*p.x/m.edge)))+'%'
    dot.style.top=(50+Math.max(-50,Math.min(50,50*p.z/m.edge)))+'%'
  }
}
for(const mode of ['solo','team','swap'])$(mode).onclick=()=>send('mode',{mode})
const map={KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d',Space:'jump',ArrowLeft:'a',ArrowRight:'d',ArrowUp:'w',ArrowDown:'s',Comma:'punch',Period:'grab',KeyM:'kick',ShiftLeft:'lift',ShiftRight:'lift',KeyZ:'duck',ControlLeft:'duck',ControlRight:'duck'}
function send(type,params={}){if(ws?.readyState===1)ws.send(JSON.stringify({type,...params}))}
function notice(msg){
  $('toast').textContent=msg;$('toast').hidden=false;clearTimeout(timer)
  timer=setTimeout(()=>$('toast').hidden=true,2400)
}
function noise(kind){
  if(!ctx||muted)return
  const dur=kind==='out'?.38:kind==='hit'?.14:.07
  const buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*dur),ctx.sampleRate),data=buffer.getChannelData(0)
  let value=0
  for(let i=0;i<data.length;i++){
    value=value*.85+.15*(Math.random()*2-1)
    data[i]=value*Math.pow(1-i/data.length,2)*(kind==='hit'?1:.48)
  }
  const src=ctx.createBufferSource();src.buffer=buffer;src.connect(ctx.destination);src.start()
}
document.addEventListener('pointerdown',()=>{ctx??=new AudioContext();ctx.resume()})
$('audio').onclick=()=>{
  muted=!muted;$('speaker').setAttribute('href',muted?'#mute':'#sound')
  $('audio').setAttribute('aria-label',muted?'효과음 켜기':'효과음 끄기');noise('click')
}
function connect(){
  ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/play')
  ws.onmessage=e=>{
    const m=JSON.parse(e.data)
    if(m.hello){
      link=m.link||'';$('address').textContent=link||'로컬 연습 전용'
      $('status').textContent=link?(location.protocol==='https:'?'온라인 연결됨':'Wi-Fi 연결됨'):'내 컴퓨터'
      $('inviteLabel').textContent=location.protocol==='https:'?'온라인 친구 초대':'같은 Wi-Fi 친구 초대'
      $('join').disabled=false;$('invite').hidden=!link
      if(joined)enter()
    }else if('count' in m){
      $('population').textContent=m.count+' / 4'
      $('join').disabled=m.busy||m.count>=4
      $('join').firstChild.nodeValue=m.busy?'경기 진행 중':m.count>=4?'정원 마감':'대기실 입장'
    }else if(m.error){
      notice(m.error);joined=false
    }else if('id' in m){
      id=m.id;joined=id!==null;sig='';state=null;refresh()
    }else if(m.phase&&id!==null){
      if(m.phase==='play'&&state?.phase!=='play'){started=performance.now();transmit()}
      if(state?.practice&&!m.practice&&m.phase==='lobby'&&m.players.length>1)notice('친구가 입장해서 대기실로 돌아왔어요.')
      const startRound=m.phase==='count'&&state?.phase!=='count'
      state=m;view.id=id;view.received=performance.now()
      if(startRound){focusGame();transmit()}
      updateRadar(m)
      updateDaze(m)
      for(const [kind,who] of m.events){
        const p=m.players.find(p=>p.id===who)
        if(p&&['hit','throw'].includes(kind))burst(p,kind)
        noise(kind)
      }
      refresh()
    }
  }
  ws.onclose=()=>{
    id=null;state=null;sig='';clearInput();$('status').textContent='재연결 중';$('join').disabled=true
    $('invite').hidden=true;setTimeout(connect,1500)
  }
}
function enter(){
  const name=$('nickname').value.trim()
  try{localStorage.setItem('roofName',name)}catch{}
  send('join',{name,version:4});$('nickname').blur()
}
$('entry').onsubmit=e=>{e.preventDefault();enter()}
$('nickname').oninput=()=>$('length').textContent=$('nickname').value.length+'/10'
try{$('nickname').value=localStorage.getItem('roofName')||''}catch{}
$('nickname').oninput()
$('invite').onclick=async()=>{
  try{await navigator.clipboard.writeText(link)}
  catch{
    const field=document.createElement('input');field.value=link;document.body.append(field)
    field.select();const ok=document.execCommand('copy');field.remove()
    if(!ok)return notice(link)
  }
  notice('친구 접속 주소를 복사했어요.')
}
function leave(){
  joined=false;clearInput();send('leave');$('pause').close()
}
$('exit').onclick=$('quit').onclick=leave
$('ready').onclick=()=>{send(state.host===id?'start':'ready');$('ready').blur()}
$('again').onclick=$('back').onclick=()=>{send('back');$('pause').close()}
$('help').onclick=()=>{clearInput();$('manual').showModal()}
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
function row(p,rank=false){
  const div=document.createElement('div');div.className='slot'
  if(!p){div.classList.add('empty');div.textContent='참가자 기다리는 중';return div}
  div.style.setProperty('--c',color(p))
  const tag=document.createElement('b'),name=document.createElement('span'),status=document.createElement('small')
  tag.className='dot';tag.textContent=(state.teamMode?teams[p.team]+' ':'')+(p.id+1)+'P'
  name.textContent=p.name+(p.id===id?' (나)':'')
  status.textContent=rank?p.score+'점':p.id===state.host?'방장':p.ready?'준비 완료':'대기 중'
  if(p.ready&&p.id!==state.host&&!rank)status.style.color='#008764'
  div.append(tag,name,status);return div
}
function refresh(){
  const all=state?.players||[],me=all.find(p=>p.id===id)
  const lobby=!!me&&state.phase==='lobby',match=!!me&&!lobby
  const stamp=JSON.stringify([id,state?.phase,state?.round,state?.seconds,state?.host,state?.teamMode,
    all.map(p=>[p.id,p.name,p.ready,p.score,p.alive,p.team]),showNames,board,focus,performance.now()-started<650])
  if(sig===stamp)return
  sig=stamp
  $('home').hidden=!!me;$('room').hidden=!lobby
  $('network').hidden=match;$('invite').hidden=match||!link
  $('hud').hidden=!match;$('result').hidden=true;$('watch').hidden=true
  $('score').hidden=true;$('banner').hidden=true
  $('radar').hidden=!match||state.phase==='final'
  if(!match)$('daze').hidden=true
  focusHint()
  for(const l of labels)l.hidden=true
  for(const dot of marker)dot.hidden=true
  if(!match&&$('pause').open)$('pause').close()
  if(!me)return
  $('population').textContent=all.filter(p=>!p.bot).length+' / 4'
  const host=id===state.host
  if(lobby){
    focus=null;board=false;pressed.clear()
    $('solo').setAttribute('aria-pressed',!state.teamMode)
    $('team').setAttribute('aria-pressed',state.teamMode)
    $('solo').disabled=$('team').disabled=!host
    $('swap').hidden=!state.teamMode||!host||all.length<3
    for(const k in input)input[k]=false
    const alone=all.length===1,ok=all.every(p=>p.id===id||p.ready)
    $('slots').replaceChildren(...colors.map((_,i)=>row(all.find(p=>p.id===i))))
    $('total').textContent=all.length+' / 4'
    $('hint').textContent=alone?'친구가 입장하면 연습이 끝나요.':host?(ok?'모두 준비됐어요. 3점 먼저 얻으면 승리!':'친구들이 준비되면 시작할 수 있어요.'):me.ready?'방장이 시작할 때까지 기다려 주세요.':'준비가 되면 아래 버튼을 눌러 주세요.'
    if(state.teamMode&&host&&all.length>1)$('hint').textContent=ok?'팀이 준비됐어요. 3점 먼저 얻으면 승리!':'팀을 바꾸면 모두 다시 준비해야 해요.'
    $('ready').disabled=host&&!ok
    $('ready').textContent=host?(alone?'혼자 연습하기':'경기 시작'):me.ready?'준비 취소':'준비 완료'
    return
  }
  $('back').hidden=!state.practice||!host
  $('hud').replaceChildren(...all.map(p=>{
    const b=document.createElement('div');b.className='badge';b.style.setProperty('--c',colors[p.id])
    b.textContent=(p.id===id?'나':p.id+1+'P')+'  ·  '+p.score+(p.alive?'':'  OUT')
    if(!p.alive)b.style.opacity=.65
    const l=labels[p.id];l.hidden=!p.alive;l.textContent=showNames?p.name:p.id===id?'나':p.id+1+'P'
    return b
  }))
  for(const p of all){
    for(const el of [labels[p.id],marker[p.id]]){
      el.style.setProperty('--c',color(p));el.classList.toggle('mine',p.id===id)
      el.hidden=!p.alive
    }
  }
  if(state.teamMode)$('hud').replaceChildren(...teams.map((name,i)=>{
    const b=document.createElement('div');b.className='badge';b.style.setProperty('--c',colors[i])
    b.textContent=(i===me.team?'★ ':'')+name+' '+state.teamScores[i];return b
  }))
  const top=state.teamMode?state.win===null?null:teams[state.win]+' 팀':all.find(p=>p.id===state.win)?.name
  const phase=state.phase
  if(phase==='final'){
    $('result').hidden=false;$('winner').textContent=top||'무승부'
    $('ranks').replaceChildren(...all.map(p=>row(p,true)))
    $('again').disabled=!host;$('again').textContent=host?'대기실로':'방장 기다리는 중'
  }else if(board){
    const stats=document.createElement('small');stats.className='stats';stats.textContent=fps+' FPS · '+(lite?'가벼운 화면':'기본 화면')+' (G)'
    $('score').hidden=false;$('score').replaceChildren('라운드 '+state.round+' · 3점 선승',...all.map(p=>row(p,true)),stats)
  }else if(phase==='count'||phase==='end'||performance.now()-started<650){
    const b=$('banner');b.hidden=false
    const subtitle=document.createElement('small')
    subtitle.textContent=state.practice?'PRACTICE':'ROUND '+state.round
    b.replaceChildren(subtitle,phase==='count'?String(state.seconds):phase==='play'?'GO!':top?top+' 승리!':'무승부')
  }
  if(!me.alive&&phase==='play'){
    const who=all.find(p=>p.alive&&p.id===focus)
    if(!who)focus=null
    $('watch').hidden=false;$('watch').textContent='탈락  ·  ←  '+(who?.name||'전체')+' 관전  →'
  }else focus=null
}
function transmit(){send('input',input)}
function clearInput(){pressed.clear();for(const k in input)input[k]=false;board=false;transmit();refresh()}
window.addEventListener('blur',()=>{clearInput();focusHint()})
window.addEventListener('focus',focusHint)
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput()})
document.querySelectorAll('dialog').forEach(el=>el.addEventListener('close',focusGame))
setInterval(()=>{
  if(state?.phase==='play'&&Object.values(input).some(Boolean))transmit()
},180)
function control(e){
  if(!state||state.phase==='lobby'||document.querySelector('dialog[open]'))return
  const down=e.type==='keydown'
  if(e.code==='Escape'&&down&&!e.repeat){e.preventDefault();clearInput();$('pause').showModal();return}
  if(e.code==='Tab'){e.preventDefault();board=down;refresh();return}
  if(e.code==='KeyQ'&&down&&!e.repeat){showNames=!showNames;refresh();return}
  if(e.code==='KeyV'&&down&&!e.repeat){view.overview=!view.overview;notice(view.overview?'전체 시점':'근접 시점');return}
  if(e.code==='KeyG'&&down&&!e.repeat){setLite(!lite);notice(lite?'가벼운 화면 모드':'기본 화면 모드');return}
  if(e.code.startsWith('Arrow')&&!state.players.find(p=>p.id===id)?.alive&&down){
    e.preventDefault()
    const ids=[null,...state.players.filter(p=>p.alive).map(p=>p.id)]
    focus=ids[(ids.indexOf(focus)+(e.code==='ArrowLeft'?-1:1)+ids.length)%ids.length];refresh();return
  }
  const k=map[e.code]
  if(!k)return
  e.preventDefault()
  if(down)pressed.add(e.code)
  else pressed.delete(e.code)
  const value=down||[...pressed].some(code=>map[code]===k)
  if(input[k]===value)return
  input[k]=value;transmit()
}
addEventListener('keydown',control,true);addEventListener('keyup',control,true)
connect()
let lastFrame=-Infinity
function frame(time){
  requestAnimationFrame(frame)
  if(document.hidden)return
  // Don't compete for graphics time with the active window or an ongoing game.
  const menu=!state||state.phase==='lobby'
  const limit=!document.hasFocus()?8:menu?(lite?18:30):60
  if(time-lastFrame<1000/limit-1)return
  lastFrame=time
  frames++
  if(time-lastSample>1000){
    fps=Math.round(1000*frames/(time-lastSample));frames=0;lastSample=time
  }
  render(time/1000,state,labels,focus,view)
}
requestAnimationFrame(frame)
