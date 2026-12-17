import {chromium} from 'playwright-core'
import {WebSocket} from 'ws'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const port=Number(process.env.TEST_PORT||3297),url='http://127.0.0.1:'+port
const server=spawn(process.execPath,['server.js','--local'],{windowsHide:true,env:{...process.env,PORT:String(port)}})
const bots=[]
let browser
try{
  await new Promise((resolve,reject)=>{
    server.stdout.on('data',s=>{if(s.toString().includes(url))resolve()})
    server.once('exit',()=>reject(Error('test server did not start')))
  })
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11-warp-webgl']})
  const p=await browser.newPage({viewport:{width:1536,height:960}})
  p.on('pageerror',e=>console.error(e))
  p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,250))})
  await p.goto(url)
  const sample=()=>p.evaluate(async()=>{
    const canvas=document.getElementById('world')
    const gl=canvas.getContext('webgl2'),ext=gl?.getExtension('WEBGL_debug_renderer_info')
    const times=[]
    const start=performance.now()
    let last=start
    while(last-start<2800){
      await new Promise(requestAnimationFrame)
      const now=performance.now()
      times.push(now-last);last=now
    }
    times.sort((a,b)=>a-b)
    return {renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'canvas',size:[canvas.width,canvas.height],
      fps:Math.round(times.length*1000/(last-start)),p95:Math.round(times[Math.floor(times.length*.95)])}
  })
  await p.click('#join')
  await p.waitForSelector('#room')
  let latest
  for(let i=1;i<=3;i++){
    const s=new WebSocket(url.replace('http','ws')+'/play',{origin:url});bots.push(s)
    s.on('message',r=>{
      const m=JSON.parse(r)
      if(m.hello)s.send(JSON.stringify({type:'join',name:'P'+(i+1),version:4}))
      if('id' in m)s.send(JSON.stringify({type:'ready'}))
      if(m.phase)latest=m
    })
    await once(s,'open')
  }
  await p.waitForFunction(()=>document.getElementById('total').textContent==='4 / 4')
  await p.click('#ready')
  await p.waitForTimeout(3600)
  console.log('4 players',await sample())
  await p.keyboard.down('Tab')
  console.log('Game counter:',await p.locator('#score .stats').innerText())
  await p.keyboard.up('Tab')
  await p.screenshot({path:'perf.test.png'})
  if(process.argv.includes('--daze')){
    await p.keyboard.down('d')
    const start=Date.now()
    let tap=false
    while(Date.now()-start<18000&&latest.players[0].alive&&!latest.players[0].down){
      const target=latest.players[0],attacker=latest.players[3]
      tap=!tap
      bots[2].send(JSON.stringify({type:'input',a:attacker.x-target.x>1.7,punch:tap}))
      await new Promise(r=>setTimeout(r,65))
    }
    await p.keyboard.up('d')
    assert.ok(latest.players[0].down>0,JSON.stringify(latest.players[0]))
    bots[2].send(JSON.stringify({type:'input'}))
    await p.waitForSelector('#daze.down',{timeout:1800})
    await p.screenshot({path:'down.test.png'})
    await p.waitForSelector('#daze:not(.down)',{timeout:9000})
    assert.equal(await p.locator('#dazeValue').innerText(),'0 / 100')
    console.log('Knockdown and recovery confirmed')
  }
}finally{
  bots.forEach(s=>s.terminate())
  if(browser)await browser.close()
  server.kill()
}
