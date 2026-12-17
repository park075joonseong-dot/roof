import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[],states=[]
function observed(check){
  return new Promise((resolve,reject)=>{
    const until=Date.now()+4000
    const poll=setInterval(()=>{
      if(states.some(check)){clearInterval(poll);resolve()}
      else if(Date.now()>until){clearInterval(poll);reject(new Error('Missing state '+check))}
    },20)
  })
}
const teams=process.argv.includes('--teams')
try{
  const pages=[]
  let url='http://127.0.0.1:'+(process.env.PORT||3211)
  for(let i=0;i<4;i++){
    const p=await b.newPage({viewport:{width:i===1?320:1100,height:i===1?780:680}})
    p.on('pageerror',e=>errors.push(e.message))
    if(!i)p.on('websocket',socket=>socket.on('framereceived',e=>{
      const packet=JSON.parse(e.payload)
      if(packet.phase==='play')states.push(packet.players[0])
    }))
    await p.goto(url);await p.fill('#nickname','참가자'+(i+1))
    await p.click('#join',{timeout:8000});await p.waitForSelector('#room',{timeout:5000})
    if(!i){url=await p.locator('#address').innerText();if(teams)await p.click('#team')}
    else await p.click('#ready')
    pages.push(p)
  }
  const host=pages[0]
  await host.waitForFunction(()=>document.getElementById('total').innerText==='4 / 4'&&!document.getElementById('ready').disabled)
  console.log('4 sessions ready at',url)
  const prefix=teams?'team-':''
  await host.screenshot({path:prefix+'four.test.png'})
  await host.click('#ready')
  await Promise.all(pages.map(p=>p.waitForSelector(teams?'#hud .badge:nth-child(2)':'#hud .badge:nth-child(4)',{timeout:9000})))
  await host.waitForTimeout(4100)
  await host.screenshot({path:prefix+'round.test.png'})
  if(teams){
    await pages[1].screenshot({path:'compact.test.png'})
    await host.keyboard.down('ArrowRight')
    await observed(p=>p.vx>1&&p.x>-4)
    await host.keyboard.up('ArrowRight')
    await host.keyboard.down('Period')
    await observed(p=>p.hands===3)
    await host.waitForTimeout(240)
    await host.screenshot({path:'reach.test.png'})
    await host.keyboard.up('Period')
    await host.keyboard.press('Comma')
    await observed(p=>p.pose==='punch'&&p.action>0&&p.hands===0)
    await host.keyboard.press('w')
    console.log('Host movement, grab and punch confirmed')
    await host.keyboard.press('v')
    await host.waitForTimeout(600)
    await host.screenshot({path:'far.test.png'})
    await host.keyboard.press('g')
  }
  for(const [i,key] of [[0,'a'],[1,'d'],[2,'a']])await pages[i].keyboard.down(key)
  await Promise.all(pages.map(p=>p.waitForFunction(n=>document.querySelector('#hud .badge:nth-child('+n+')').textContent.endsWith('1'),teams?2:4,{timeout:12000})))
  console.log('All 4 clients agree on the winner')
  assert.deepEqual(errors,[])
}finally{await b.close()}
