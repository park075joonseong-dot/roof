import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright-core'
import {WebSocket} from 'ws'

const port=Number(process.env.TEST_PORT||3298)
const url='http://127.0.0.1:'+port
const server=spawn(process.execPath,['server.js','--local'],{windowsHide:true,env:{...process.env,PORT:String(port)}})
let browser,guest
try{
  await new Promise((resolve,reject)=>{
    server.stdout.on('data',data=>{if(data.toString().includes(url))resolve()})
    server.once('exit',()=>reject(Error('Test server failed to start')))
  })
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11-warp-webgl']})
  const page=await browser.newPage({viewport:{width:1000,height:650}})
  await page.goto(url)
  await page.click('#join')
  await page.waitForSelector('#room')
  guest=new WebSocket(url.replace('http','ws')+'/play',{origin:url})
  const send=m=>guest.send(JSON.stringify(m))
  let counter=false
  guest.on('message',data=>{
    const m=JSON.parse(data)
    if(m.hello)send({type:'join',name:'연습 상대',version:4})
    if('id' in m)send({type:'ready'})
    if(m.phase!=='play')return
    const [player,other]=m.players
    if(other.raised)send({type:'input',grab:true,lift:true})
    else if(other.daze===0)send(other.z<2.7?{type:'input',s:true}:{type:'input',a:true,grab:true,lift:true})
    if(player.pose==='counter'&&other.daze===19&&other.hold===null)counter=true
  })
  await page.getByRole('button',{name:'경기 시작'}).click({timeout:8000})
  await page.waitForSelector('#daze.counter',{timeout:12000})
  await page.waitForTimeout(450)
  await page.keyboard.press('m')
  await page.waitForSelector('#daze.counter',{state:'hidden',timeout:3000})
  await page.waitForSelector('#labels span.hurt',{timeout:3000})
  assert.ok(counter)
  console.log('Carrier released, kicked by the browser player for 19 daze')
}finally{
  guest?.terminate()
  await browser?.close()
  server.kill()
}
