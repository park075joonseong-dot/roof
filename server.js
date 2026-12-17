import http from 'node:http'
import os from 'node:os'
import {readFileSync} from 'node:fs'
import {execFile} from 'node:child_process'
import {WebSocketServer} from 'ws'
import {Match} from './game.js'
const port=Number(process.env.PORT||3211)
// Render (or PUBLIC_SERVER=1) runs one publicly reachable, long-lived game server.
const cloud=process.env.RENDER==='true'||process.env.PUBLIC_SERVER==='1'
const wifi=!cloud&&!process.argv.includes('--local')&&Object.entries(os.networkInterfaces()).flatMap(([name,list])=>
  list.filter(x=>x.family==='IPv4'&&!x.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address))
  .map(x=>({name,ip:x.address,rank:/wi-?fi|wlan|무선/i.test(name)?0:/virtual|vpn|vethernet|docker|vmware/i.test(name)?2:1})))
  .sort((a,b)=>a.rank-b.rank).find(x=>x.rank<2)
const local='http://127.0.0.1:'+port
const link=wifi?'http://'+wifi.ip+':'+port:null
function openGame(){
  return new Promise(resolve=>{
    execFile('rundll32.exe',['url.dll,FileProtocolHandler',local],{windowsHide:true},err=>{
      if(err)console.warn('브라우저에서 게임 주소를 열어 주세요. '+local)
      resolve()
    })
  })
}
const autoOpen=process.argv.includes('--open')&&process.platform==='win32'
if(autoOpen){
  const running=await fetch(local,{signal:AbortSignal.timeout(1500)}).then(r=>r.text()).catch(()=>'')
  if(running.includes('<title>ROOF BUMP!')){
    console.log('이미 실행 중입니다. '+local)
    await openGame()
    process.exit(0)
  }
}
const assets=new Map()
for(const file of ['index.html','style.css','client.js','scene.js','three.module.min.js','three.core.min.js']){
  const path=file.startsWith('three.')?'node_modules/three/build/'+file:'public/'+file
  assets.set(file==='index.html'?'/':'/'+file,readFileSync(new URL(path,import.meta.url)))
}
const game=new Match(), sockets=new WebSocketServer({noServer:true,maxPayload:1024})
const send=(s,data)=>{if(s.readyState===1&&s.bufferedAmount<64000)s.send(JSON.stringify(data))}
function error(s,msg){send(s,{error:msg})}
sockets.on('connection',(s,req)=>{
  s.live=true
  s.on('pong',()=>s.live=true)
  s.on('error',()=>{})
  send(s,{link:cloud?req.headers.origin:link,hello:true})
  s.on('message',raw=>{
    let m
    try{m=JSON.parse(raw.toString())}catch{return}
    if(!m||typeof m!=='object')return
    const p=s.player
    if(!p&&m.type==='join'){
      if(m.version!==4)return error(s,'게임이 업데이트됐어요. F5로 새로고침해 주세요.')
      const name=String(m.name||'').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,10)
      s.player=game.join(name)
      if(!s.player)return error(s,game.players.length===4?'방이 가득 찼어요.':'경기가 끝나면 입장할 수 있어요.')
      send(s,{id:s.player.id})
    }
    if(!p)return
    if(m.type==='input')game.input(p,m)
    if(m.type==='mode')game.configure(p,m.mode)
    if(m.type==='ready'&&game.phase==='lobby'&&p.id!==game.host)p.ready=!p.ready
    if(m.type==='start')game.start(p)
    if(m.type==='back'&&p.id===game.host&&(game.phase==='final'||game.practice))game.lobby()
    if(m.type==='leave'){game.leave(p);s.player=null;send(s,{id:null})}
  })
  s.on('close',()=>{if(s.player)game.leave(s.player)})
})
setInterval(()=>{
  for(const s of sockets.clients){if(!s.live)s.terminate();else{s.live=false;s.ping()}}
},5000)
let last=performance.now(),debt=0,frames=0
setInterval(()=>{
  const now=performance.now();debt+=Math.min(150,now-last);last=now
  while(debt>=1000/60){
    game.tick();debt-=1000/60
    if(++frames%2||!sockets.clients.size)continue
    const state=game.state()
    for(const s of sockets.clients){
      if(s.player)send(s,state)
      else if(frames%30===0)send(s,{count:game.humans.length,busy:!game.practice&&game.phase!=='lobby'})
    }
  }
},8)
function serve(ip,listenPort=port){
  const server=http.createServer((req,res)=>{
    const file=assets.get(req.url)
    if(!file||req.method!=='GET'){res.writeHead(404);res.end();return}
    const type=req.url==='/'?'text/html':req.url.endsWith('css')?'text/css':'text/javascript'
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
    res.end(file)
  })
  server.on('upgrade',(req,s,h)=>{
    const host=req.headers.host,origin=req.headers.origin
    const sameOrigin=cloud
      ?origin==='https://'+host||origin==='http://'+host
      :origin==='http://'+host&&[ip+':'+listenPort,...(ip==='127.0.0.1'?['localhost:'+listenPort]:[])].includes(host)
    if(req.url!=='/play'||!host||!sameOrigin)return s.destroy()
    sockets.handleUpgrade(req,s,h,ws=>sockets.emit('connection',ws,req))
  })
  server.on('error',e=>{
    console.error(ip+' '+e.message)
    if(listenPort===port)process.exit(1)
  })
  server.listen(listenPort,ip,()=>{
    if(listenPort!==port)return
    console.log(cloud?'온라인 서버 포트  '+listenPort:ip==='127.0.0.1'?'내 접속 주소  '+local:'친구 접속 주소  '+link)
    if(ip==='127.0.0.1'&&autoOpen)openGame()
  })
}
if(cloud){
  serve('0.0.0.0')
}else{
  if(wifi)serve(wifi.ip)
  else console.warn('Wi-Fi 주소를 찾지 못했습니다. 혼자 연습할 수 있습니다.')
  serve('127.0.0.1')
  // Older bookmarks share the main match. Test servers only use their own port.
  if(port===3211){
    serve('127.0.0.1',3210)
    if(wifi)serve(wifi.ip,3210)
  }
}
console.log('ROOF BUMP!  |  종료하려면 Ctrl+C')
