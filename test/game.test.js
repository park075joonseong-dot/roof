import test from 'node:test'
import assert from 'node:assert/strict'
import {Match,KILL,EDGE} from '../game.js'
function advance(game,n){for(let i=0;i<n;i++)game.tick()}
function setup(){
  const g=new Match(),p=g.join('a'),q=g.join('b')
  q.ready=true;g.start(p);advance(g,181)
  Object.assign(p,{x:0,z:0,angle:Math.PI/2})
  Object.assign(q,{x:1.4,z:0})
  return [g,p,q]
}
test('host only, four seats, readiness, handover',()=>{
  const g=new Match(),a=g.join('a'),b=g.join('b')
  g.join('c');g.join('d');assert.equal(g.join('e'),null)
  g.start(a);assert.equal(g.phase,'lobby')
  for(const q of g.players)q.ready=true
  g.start(b);assert.equal(g.phase,'lobby')
  g.start(a);assert.equal(g.phase,'count')
  g.leave(a);assert.equal(g.host,b.id)
})
test('practice gives way to a real player',()=>{
  const g=new Match(),p=g.join('p')
  g.start(p);assert.equal(g.practice,true)
  g.join('friend');assert.equal(g.phase,'lobby');assert.equal(g.humans.length,2)
})
test('tap to punch, kick, and jump',()=>{
  for(const action of ['punch','kick','jump']){
    const [g,p,q]=setup()
    g.input(p,{[action]:true});advance(g,3);g.input(p,{});advance(g,2)
    if(action==='jump')assert.ok(p.y>0)
    else {assert.ok(q.stun>0);assert.ok(q.vx>0)}
  }
})
test('two handed grab, lift and throw',()=>{
  const [g,p,q]=setup()
  p.x=3;q.x=4.8;g.input(p,{grab:true,lift:true});advance(g,30)
  assert.equal(p.hold,q.id);assert.ok(q.y>1.3)
  g.input(p,{});advance(g,2)
  assert.equal(p.hold,null);assert.ok(q.vx>9)
  advance(g,90);assert.equal(q.alive,false);assert.equal(p.score,1)
})
test('walk off, hang on, climb back up',()=>{
  const [g,p]=setup()
  p.x=.6-EDGE;g.input(p,{grab:true,a:true});advance(g,28)
  assert.equal(p.ledge,true)
  g.input(p,{jump:true});advance(g,40)
  assert.equal(p.ledge,false);assert.equal(p.ground,true)
})
test('double elimination is a draw, three wins finish the match',()=>{
  const [g,p,q]=setup()
  p.y=q.y=KILL-1;g.tick();assert.equal(g.win,null)
  for(let i=0;i<3;i++){advance(g,365);g.input(q,{d:true});advance(g,100)}
  assert.equal(g.phase,'final');assert.equal(p.score,3);assert.equal(g.win,p.id)
})
test('punch is immediate and never changes into a grab',()=>{
  const [g,p,q]=setup()
  g.input(p,{punch:true});g.tick()
  assert.ok(q.stun>0);assert.equal(p.pose,'punch')
  advance(g,20);assert.equal(p.hold,null);assert.equal(p.hands,0)
})
test('grab locks with one key and releases without punching',()=>{
  const [g,p,q]=setup()
  g.input(p,{grab:true});g.tick()
  assert.equal(p.hold,q.id);assert.equal(p.hands,3)
  g.input(p,{});g.tick()
  assert.equal(q.stun,0);assert.equal(p.hold,null)
})
test('more floor space, updated boundary and input timeout',()=>{
  const [g,p]=setup()
  p.x=-6.3;g.input(p,{d:true});advance(g,5)
  assert.ok(p.ground);assert.ok(p.vx>0)
  advance(g,95);assert.ok(Math.abs(p.vx)<.01)
})
function teamMatch(){
  const g=new Match(),[a,b,c,d]=['a','b','c','d'].map(n=>g.join(n))
  g.configure(b,'team');assert.ok(!g.teamMode)
  g.configure(a,'team');b.ready=c.ready=d.ready=true;g.start(a);advance(g,181)
  return [g,a,b,c,d]
}
test('host can cycle balanced teams and return to free for all',()=>{
  const g=new Match(),a=g.join('a'),b=g.join('b'),c=g.join('c')
  g.configure(a,'team')
  assert.deepEqual(g.players.map(p=>p.team),[0,1,0])
  g.join('d');b.ready=true;g.configure(a,'swap')
  assert.deepEqual(g.players.map(p=>p.team),[0,0,1,1]);assert.ok(!b.ready)
  g.configure(a,'solo');assert.equal(c.team,null)
})
test('teammates cannot be grabbed or hit',()=>{
  const [g,a,b,c]=teamMatch()
  c.x=a.x+1.8;c.z=a.z;a.angle=Math.PI/2
  g.input(a,{grab:true,punch:true});g.tick()
  assert.equal(a.hold,null);assert.equal(c.stun,0)
  g.input(a,{kick:true});advance(g,30);assert.equal(c.stun,0)
  g.leave(b);assert.equal(g.phase,'play')
})
test('eliminated teammate shares the three round team victory',()=>{
  const [g,a,b,c,d]=teamMatch()
  for(let i=1;i<=3;i++){
    a.y=KILL-1;g.tick();assert.equal(g.phase,'play')
    b.y=d.y=KILL-1;g.tick()
    assert.deepEqual(g.teamScores,[i,0])
    assert.equal(a.score,i);assert.equal(c.score,i)
    if(i<3)advance(g,365)
  }
  assert.equal(g.phase,'final');assert.equal(g.win,0)
  g.lobby();assert.deepEqual(g.teamScores,[0,0])
})
test('punches build up to a fixed knockdown, not elimination',()=>{
  const [g,p,q]=setup()
  for(let i=1;i<=9;i++){
    q.x=1.9;g.input(p,{punch:true});g.tick();g.input(p,{})
    assert.equal(q.daze,Math.min(100,12*i))
    if(i<9){assert.equal(q.down,0);advance(g,30)}
  }
  assert.equal(q.down,2.5);assert.equal(q.alive,true)
  assert.equal(g.state().players[1].daze,100)
  g.input(q,{kick:true,grab:true,jump:true})
  advance(g,60);assert.equal(q.action,0);assert.equal(q.hands,0)
  const time=q.down;g.hit(p,q,'kick');assert.equal(q.down,time)
  advance(g,90);assert.equal(q.down,0);assert.equal(q.daze,0)
  g.input(q,{w:true});g.tick();assert.ok(q.vz<0)
})
test('kicks, delayed decay and next round reset',()=>{
  const [g,p,q]=setup()
  g.hit(p,q,'kick');assert.equal(q.daze,19)
  advance(g,180);assert.equal(q.daze,19)
  advance(g,60);assert.equal(q.daze,7)
  p.ground=false;g.hit(p,q,'kick');assert.equal(q.daze,33)
  g.hit(p,q,'kick');g.hit(p,q,'kick');g.hit(p,q,'punch')
  assert.equal(q.daze,97);assert.equal(q.down,0)
  g.hit(p,q,'punch');assert.ok(q.down)
  g.next();assert.equal(q.down,0);assert.equal(q.daze,0)
})
test('six ground kicks or four aerial kicks cause a knockdown',()=>{
  for(const [ground,hits] of [[true,6],[false,4]]){
    const [g,p,q]=setup()
    p.ground=ground
    for(let i=1;i<hits;i++)g.hit(p,q,'kick')
    assert.equal(q.down,0)
    g.hit(p,q,'kick')
    assert.equal(q.down,2.5)
  }
})
test('a downed player can be picked up and thrown, without extending knockdown',()=>{
  const [g,p,q]=setup()
  q.daze=96;q.decayDelay=3;g.input(p,{punch:true});advance(g,24)
  p.x=q.x-1.8;g.input(p,{grab:true,lift:true});advance(g,27)
  assert.ok(q.down>0);assert.equal(p.hold,q.id);assert.ok(q.y>1.8)
  const remaining=q.down
  g.input(p,{});g.tick();assert.ok(q.vx>10);assert.ok(q.down<remaining)
})
test('team attacks never add daze',()=>{
  const [g,a,b,c]=teamMatch()
  c.x=a.x+1.9;c.z=a.z;a.angle=Math.PI/2
  g.input(a,{punch:true});g.tick();assert.equal(c.daze,0)
})
test('a carried player can kick their carrier in either player order',()=>{
  for(const reverse of [false,true]){
    const [g,a,b]=setup(),[carrier,p]=reverse?[b,a]:[a,b]
    carrier.angle=reverse?-Math.PI/2:Math.PI/2
    p.angle=carrier.angle
    g.input(carrier,{grab:true,lift:true});advance(g,30)
    assert.ok(p.y-carrier.y>2)
    assert.ok(g.state().players[p.id].canCounter)
    g.input(p,{kick:true});g.tick()
    assert.equal(p.pose,'counter');assert.equal(carrier.daze,19)
    assert.equal(carrier.hold,null);assert.equal(carrier.raised,false)
    assert.ok(carrier.stun>0);assert.ok(p.cd>0)
    assert.equal(g.state().players[p.id].canCounter,false)
    assert.ok((carrier.x-p.x)*carrier.vx>0)
    advance(g,40);assert.ok(p.ground);assert.equal(carrier.daze,19)
  }
})
test('no queued escape while knocked down or on cooldown, then a fresh kick escapes',()=>{
  for(const timer of ['down','cd']){
    const [g,carrier,p]=setup()
    p[timer]=.7
    g.input(carrier,{grab:true,lift:true});advance(g,20)
    assert.equal(g.state().players[p.id].canCounter,false)
    g.input(p,{kick:true});advance(g,26)
    assert.equal(carrier.hold,p.id);assert.equal(carrier.daze,0)
    assert.equal(g.state().players[p.id].canCounter,true)
    g.input(p,{});g.input(p,{kick:true});g.tick()
    assert.equal(carrier.hold,null);assert.equal(carrier.daze,19)
  }
})
test('punch and jump do not escape and a released throw cannot be countered',()=>{
  const [g,carrier,p]=setup()
  g.input(carrier,{grab:true,lift:true});advance(g,20)
  g.input(p,{punch:true,jump:true});g.tick()
  assert.equal(carrier.hold,p.id)
  g.input(carrier,{});g.input(p,{kick:true});g.tick()
  assert.equal(carrier.daze,0);assert.ok(p.stun>0);assert.ok(p.vx>10)
})
test('jump kick travels before contact and hits only once',()=>{
  const [g,p,q]=setup()
  q.x=5
  g.input(p,{jump:true});advance(g,9)
  g.input(p,{kick:true});g.tick()
  assert.equal(p.pose,'dropkick');assert.ok(p.vx>10);assert.equal(q.daze,0)
  advance(g,19);assert.equal(q.daze,26);assert.ok(q.vx>0)
  advance(g,20);assert.equal(q.daze,26)
})
test('dropkick misses behind, a ground kick stays normal',()=>{
  const [g,p,q]=setup()
  q.x=-2
  g.input(p,{jump:true,kick:true});advance(g,52)
  assert.ok(p.ground);assert.equal(q.daze,0)
  g.input(p,{});advance(g,8);g.input(p,{kick:true});g.tick()
  assert.equal(p.pose,'kick')
})
