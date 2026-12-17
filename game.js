export const EDGE=9, DT=1/60, KILL=-5, TARGET=3
export const DAZE={max:100,punch:12,kick:19,air:26,delay:3,decay:12,duration:2.5}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const inside=(x,z)=>Math.max(Math.abs(x),Math.abs(z))<=EDGE
const buttons=['w','s','a','d','jump','punch','grab','kick','lift','duck']
const spawn=[[-4.2,3],[4.2,-3],[-4.2,-3],[4.2,3]]
const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
function reset(p,slot){
  const [x,z]=spawn[slot]
  Object.assign(p,{x,z,y:0,vx:0,vz:0,vy:0,angle:Math.atan2(-x,-z),alive:true,
    stun:0,daze:0,down:0,decayDelay:0,hit:0,pose:'',action:0,cd:0,hold:null,hands:0,raised:false,ledge:false,
    duck:false,ground:true,tap:{},key:{},since:{},grace:0,run:false,fist:0,lastInput:0})
}
function drop(p){
  p.hold=null;p.hands=0;p.raised=false
}
const canCounter=p=>!p.down&&!p.stun&&!p.cd
// A short hit reaction blocks an immediate re-grab. A full knockdown is carryable.
function recover(p){
  if(p.down>0){
    p.down=Math.max(0,p.down-DT)
    if(p.down<1e-8){p.down=0;p.daze=0;p.decayDelay=0;p.tap={}}
  }else if(p.decayDelay>0){
    p.decayDelay=p.decayDelay<=DT+1e-8?0:p.decayDelay-DT
  }else if(p.daze>0)p.daze=Math.max(0,Math.round((p.daze-DAZE.decay*DT)*10)/10)
}
function keys(p,data,t){
  for(const b of buttons){
    const v=data[b]===true
    if(v&&!p.key[b]){
      p.since[b]=t
      if(b==='jump'||b==='kick'||b==='punch')p.tap[b]=true
    }
    p.key[b]=v
  }
}
function steer(p,x,z,k=1){
  const h=Math.max(1,Math.hypot(x,z))
  const scale=p.stun?0:p.duck?2.4:p.raised?3.6:p.hold!==null?4.3:p.run?8.6:6
  const f=p.ground?.34:.085
  p.vx+=(x/h*scale*k-p.vx)*(p.stun?.024:f)
  p.vz+=(z/h*scale*k-p.vz)*(p.stun?.024:f)
  if((x||z)&&!p.stun)p.angle=Math.atan2(x,z)
}
export class Match{
  constructor(){
    this.players=[];this.host=null;this.t=0;this.phase='lobby';this.round=0
    this.until=0;this.win=null;this.practice=false;this.events=[]
    this.teamMode=false;this.layout=0;this.teamScores=[0,0]
  }
  get humans(){return this.players.filter(p=>!p.bot)}
  assignTeams(){
    const n=this.players.length
    const pairs=[[0,2],[0,1],[0,3]]
    this.players.forEach((p,i)=>{
      p.team=!this.teamMode?null:n<3?i:n===3?+(i===(this.layout+1)%3):+!pairs[this.layout].includes(i)
    })
  }
  configure(p,mode){
    if(p.id!==this.host||this.phase!=='lobby')return
    if(mode==='swap'&&this.teamMode&&this.players.length>=3)this.layout=(this.layout+1)%3
    else if(mode==='team'||mode==='solo'){
      if(this.teamMode===(mode==='team'))return
      this.teamMode=mode==='team';this.layout=0
    }else return
    this.assignTeams()
    for(const q of this.players)q.ready=false
  }
  join(name,bot=false){
    if(this.practice&&!bot)this.lobby()
    if(this.phase!=='lobby'||this.players.length>=4)return null
    const id=[0,1,2,3].find(i=>!this.players.some(p=>p.id===i))
    const p={id,name:name||'플레이어 '+(id+1),score:0,ready:bot,bot}
    reset(p,id);this.players.push(p)
    this.assignTeams()
    if(this.host===null)this.host=id
    return p
  }
  leave(p){
    this.players=this.players.filter(q=>q!==p)
    if(this.host===p.id)this.host=this.humans[0]?.id??null
    for(const q of this.players)if(q.hold===p.id)drop(q)
    if(!this.humans.length){this.teamMode=false;this.layout=0}
    if(this.humans.length<2||(!this.teamMode&&this.phase==='final'&&p.id===this.win)||
      (this.teamMode&&this.phase!=='lobby'&&new Set(this.players.map(q=>q.team)).size<2))this.lobby()
    else if(this.phase==='lobby')this.assignTeams()
  }
  lobby(){
    this.practice=false;this.phase='lobby';this.round=0;this.win=null;this.players=this.humans
    this.teamScores=[0,0];this.assignTeams()
    for(const p of this.players){reset(p,p.id);p.ready=false;p.score=0}
  }
  start(p){
    if(p.id!==this.host||this.phase!=='lobby'||this.players.some(q=>q!==p&&!q.ready))return
    if(this.players.length===1){this.join('연습봇',true);this.practice=true}
    this.next()
  }
  next(){
    this.round++;this.win=null;this.phase='count';this.until=this.t+3
    const offsets=[0,0]
    this.players.forEach((p,i)=>reset(p,this.teamMode?p.team+2*offsets[p.team]++:i))
  }
  input(p,data){
    if(this.players.includes(p)&&p.alive&&['count','play'].includes(this.phase)){
      keys(p,data,this.t)
      p.lastInput=this.t
    }
  }
  botMove(p){
    const q=this.humans[0]
    const far=dist(p,q)>1.9, unsafe=Math.max(Math.abs(p.x),Math.abs(p.z))>EDGE-1
    const x=(unsafe?0:q.x)-p.x,z=(unsafe?0:q.z)-p.z
    const go=far||unsafe
    keys(p,{d:go&&x>.45,a:go&&x<-.45,s:go&&z>.45,w:go&&z<-.45,jump:p.ledge,
      kick:!go&&this.t%1.6<.1,punch:!go&&this.t%1.6>.85&&this.t%1.6<.97},this.t)
    if(!go&&!p.stun&&!p.down)p.angle=Math.atan2(x,z)
  }
  event(kind,p){this.events.push([kind,p.id]);if(this.events.length>16)this.events.shift()}
  hit(p,q,kind){
    if(q.down)return
    const kick=kind==='kick'||kind==='counter',air=kind==='kick'&&!p.ground
    const power=air?12:kick?9:6.5
    const amount=air?DAZE.air:kick?DAZE.kick:DAZE.punch
    q.daze=Math.min(DAZE.max,q.daze+amount)
    q.decayDelay=DAZE.delay
    let x=q.x-p.x,z=q.z-p.z,h=Math.hypot(x,z)||1
    q.vx=x/h*power;q.vz=z/h*power;q.vy=kick?3.4:2.2;q.ground=false
    q.stun=kick?.3:.2;q.hit=.16;q.ledge=false;q.grace=.35;drop(q)
    q.action=0;q.duck=false
    this.event('hit',q)
    if(q.daze===DAZE.max){
      q.down=DAZE.duration;q.tap={};q.run=false
      this.event('down',q)
    }
  }
  dropkick(p){
    if(p.ground){
      p.action=0;p.vx*=.42;p.vz*=.42
      return
    }
    if(p.action<.17)return
    const x=Math.sin(p.angle),z=Math.cos(p.angle)
    // Check the path to both boots every physics step, not just the first frame.
    let nearest=2.7, victim
    for(const q of this.players){
      if(!q.alive||q===p||q.down||(this.teamMode&&p.team===q.team)||Math.abs(q.y-p.y)>1.85)continue
      const dx=q.x-p.x,dz=q.z-p.z,forward=dx*x+dz*z
      if(forward>0&&forward<nearest&&Math.abs(dx*z-dz*x)<1.02){
        victim=q;nearest=forward
      }
    }
    if(victim){
      this.hit(p,victim,'kick')
      p.action=.16;p.vx=-2*x;p.vz=-2*z;p.vy=1.7
    }
  }
  act(p){
    const key=p.key, tap=p.tap;p.tap={}
    const hands=key.grab?3:0
    const dx=+!!key.d-!!key.a,dz=+!!key.s-!!key.w
    if(p.down){
      const damping=p.ground&&!p.stun?.79:.976
      p.vx*=damping;p.vz*=damping
      return
    }
    p.duck=key.duck&&!p.stun&&p.ground
    p.run=key.jump&&this.t-p.since.jump>.27
    if(p.ledge){
      if(tap.jump){
        p.x=clamp(p.x,.6-EDGE,EDGE-.6);p.z=clamp(p.z,.6-EDGE,EDGE-.6);p.y=.08;p.vy=4.6
        p.ledge=false;this.event('jump',p)
      }else if(!hands||p.stun){p.ledge=false;p.grace=.45}
      else return
    }
    if(p.stun){steer(p,0,0);return}
    if(p.pose==='dropkick'&&p.action>0){this.dropkick(p);return}
    if(tap.jump&&p.ground&&!p.duck){p.vy=7.8;p.ground=false;this.event('jump',p)}
    steer(p,dx,dz)
    if(tap.kick&&!p.ground&&p.y>=0&&!p.cd&&!p.raised){
      drop(p)
      p.pose='dropkick';p.action=.54;p.cd=.87
      p.vx=10.6*Math.sin(p.angle);p.vz=10.6*Math.cos(p.angle)
      p.vy=clamp(p.vy,-2.5,4.6)
      this.event('dropkick',p)
      this.dropkick(p)
      return
    }
    let target=this.players.find(q=>q.id===p.hold&&q.alive)
    if(target&&(!hands||target.stun>0||dist(p,target)>3.6)){
      if(p.raised&&!hands){
        target.vx=15*Math.sin(p.angle);target.vz=15*Math.cos(p.angle);target.vy=4.5
        target.stun=.62;target.grace=.42;drop(target);this.event('throw',target)
      }
      drop(p);target=null
    }
    const candidates=this.players.filter(q=>q!==p&&q.alive&&(!this.teamMode||q.team!==p.team)&&Math.abs(q.y-p.y)<2)
      .sort((a,b)=>dist(a,p)-dist(b,p))
    const front=(q,limit)=>dist(q,p)<limit&&
      ((q.x-p.x)*Math.sin(p.angle)+(q.z-p.z)*Math.cos(p.angle)>-.15||dist(q,p)<1.02)
    if(hands&&!target&&!p.cd){
      target=candidates.find(q=>front(q,2.38)&&!q.stun&&!q.ledge&&!this.players.some(b=>b.hold===q.id&&b.raised))
      if(target){p.hold=target.id;this.event('grab',p)}
    }
    p.hands=hands
    if(target){
      // Keep carrying until the grab key is released.
      p.raised=p.raised||!!(key.lift&&hands===3&&target.hold!==p.id)
      if(p.raised){drop(target);target.action=0}
    }
    const move=tap.kick?'kick':tap.punch?'punch':''
    if(move&&!p.cd&&!p.raised){
      if(move==='punch')p.fist=1-(p.fist??0)
      p.pose=move;p.action=move==='kick'?.46:.34;p.cd=move==='kick'?.62:.36
      const q=candidates.find(q=>!q.down&&front(q,move==='kick'?2.65:2.42))
      if(q){this.hit(p,q,move);if(p.hold===q.id)drop(p)}
    }
  }
  carriedAction(p,carrier){
    const kick=p.tap.kick
    p.tap={}
    if(!kick||!canCounter(p))return
    // Aim at the carrier even when the lifted player is above normal kick range.
    p.angle=Math.atan2(carrier.x-p.x,carrier.z-p.z)
    p.pose='counter';p.action=.46;p.cd=.62;p.duck=false
    // Discard the lift spring's velocity so breaking free doesn't launch the player.
    p.vx=carrier.vx;p.vz=carrier.vz;p.vy=Math.min(p.vy,0)
    this.hit(p,carrier,'counter')
  }
  physics(live){
    for(const p of live){
      const q=live.find(q=>q.id===p.hold)
      if(!q)continue
      const r=p.raised?1.08:1.7
      const ax=p.x+Math.sin(p.angle)*r-q.x,az=p.z+Math.cos(p.angle)*r-q.z
      if(p.raised){
        q.vx=p.vx+ax*14;q.vz=p.vz+az*14;q.vy=(p.y+2.32-q.y)*14;q.ground=false
      }else{
        q.vx+=clamp(ax*3,-2,2);q.vz+=clamp(az*3,-2,2)
        p.vx-=ax*.45;p.vz-=az*.45
      }
    }
    for(const p of live){
      if(p.ledge)continue
      p.x+=p.vx*DT;p.z+=p.vz*DT
      const prev=p.y
      p.vy-=22*DT;p.y+=p.vy*DT
      p.ground=prev>=0&&p.y<=0&&inside(p.x,p.z)
      if(p.ground){p.y=0;p.vy=0}
      const reach=Math.max(Math.abs(p.x),Math.abs(p.z))
      if(p.y<-.18&&p.y>-2.1&&reach>EDGE&&reach<EDGE+1.4&&p.hands&&!p.grace&&!p.stun){
        p.ledge=true;drop(p);p.y=-2.2;p.vx=p.vy=p.vz=0
        p.angle=Math.atan2(-Math.sign(p.x)*+(Math.abs(p.x)===reach),-Math.sign(p.z)*+(Math.abs(p.z)===reach))
      }
      if(p.y<KILL){p.alive=false;drop(p);this.event('out',p)}
    }
    for(let i=0;i<live.length;i++)for(const b of live.slice(i+1)){
      const a=live[i], h=dist(a,b)
      if((a.raised&&a.hold===b.id)||(b.raised&&b.hold===a.id))continue
      if(h>=1.55||Math.abs(a.y-b.y)>1.7||a.ledge||b.ledge)continue
      const x=h?(b.x-a.x)/h:1,z=h?(b.z-a.z)/h:0
      const f=(1.55-h)*.5
      a.x-=x*f;a.z-=z*f;b.x+=x*f;b.z+=z*f
      const speed=((a.vx-b.vx)*x+(a.vz-b.vz)*z)*.52
      if(speed>0){a.vx-=x*speed;a.vz-=z*speed;b.vx+=x*speed;b.vz+=z*speed}
    }
  }
  tick(){
    this.t+=DT
    if(this.phase==='count'&&this.t>=this.until){
      this.phase='play'
      for(const p of this.players)p.tap={}
    }
    if(this.phase==='end'&&this.t>=this.until)this.next()
    if(this.phase!=='play')return
    const live=this.players.filter(p=>p.alive)
    for(const p of live){
      for(const f of ['stun','action','hit','cd','grace'])p[f]=Math.max(0,p[f]-DT)
      recover(p)
    }
    for(const p of live){
      if(p.bot)this.botMove(p)
      else if(this.t-p.lastInput>1.2)p.key={}
      if(!live.some(q=>q.hold===p.id&&q.raised))this.act(p)
    }
    // Resolve after all grab/release inputs so player order doesn't decide an escape.
    for(const carrier of live){
      if(!carrier.raised)continue
      const carried=live.find(q=>q.id===carrier.hold)
      if(carried)this.carriedAction(carried,carrier)
    }
    this.physics(live)
    const rest=live.filter(p=>p.alive)
    const sides=new Set(rest.map(p=>this.teamMode?p.team:p.id))
    if(sides.size<=1){
      this.win=sides.values().next().value??null
      let points=0
      if(this.win!==null){
        if(this.teamMode){
          points=++this.teamScores[this.win]
          for(const p of this.players)p.score=this.teamScores[p.team]
        }else points=++rest[0].score
      }
      this.phase=points>=TARGET?'final':'end'
      this.until=this.t+3
    }
  }
  state(){
    return {phase:this.phase,host:this.host,round:this.round,practice:this.practice,win:this.win,edge:EDGE,
      teamMode:this.teamMode,teamScores:[...this.teamScores],
      seconds:Math.max(0,Math.ceil(this.until-this.t)),events:this.events.splice(0),
      players:this.players.map(player=>{
        const {key,tap,since,cd,grace,lastInput,decayDelay,...p}=player
        const escape=this.phase==='play'&&p.alive&&canCounter(player)&&
          this.players.some(q=>q.alive&&q.raised&&q.hold===p.id)
        return {...p,canCounter:escape,daze:Math.ceil(p.daze),
          down:Math.ceil(p.down*100)/100,taunt:!!key.lift&&!p.down}
      })}
  }
}
