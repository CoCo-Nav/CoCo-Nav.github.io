'use strict';

// These two small street games have their own points system. Canvas world
// coordinates stay in the same 900 x 450 plane for mouse, touch and keyboard.
window.createChallenge = ({$, $$, t, selectIn, motion, suspend, resume})=>{
  const canvas=$('#road canvas'), bg=document.createElement('canvas');
  const W=900, H=450, start=[65,225], goal=[833,225], tau=Math.PI*2;
  const {min,max,sin,cos,abs,hypot}=Math;
  const clamp=(x,a,b)=>min(b,max(x,a));
  const keys=new Set(), arrows={ArrowUp:'w',ArrowRight:'d',ArrowDown:'s',ArrowLeft:'a'};
  let ctx=canvas.getContext('2d'), level=0, phase='ready', visible=false;
  let state, best, blocks, target, pointerId, last=0, raf=0, preview=0, scale=2;
  const colors=['#eba873','#e68470','#9cbcf1','#84cbba','#ca9cef','#efc262','#6ab6cd'];
  const stalls=[
    [32,0,196,64,'#dc7549'],[283,0,188,66,'#258381'],[570,0,237,74,'#bb555d'],
    [65,392,175,58,'#42878b'],[355,376,211,74,'#d89a49'],[678,389,188,61,'#387786']
  ];
  const groups=[[269,228],[638,197]];
  const timeLimit=()=>level===0?32:36;
  const walk=sec=>sec%10>=4.4;
  const bestKey=()=> 'coco-street-game-'+level;
  const radius=14;
  function reset(){
    keys.clear(); target=null; pointerId=null;
    state={x:start[0],y:start[1],vx:0,vy:0,angle:0,time:0,dist:0,losses:[0,0,0,0],
      flagged:new Set(),events:[],trail:[start],invuln:0,road:false,off:false};
    blocks=level ? [[97,76,26,29],[419,85,48,102],[462,304,46,60],[757,297,40,78],...stalls]
      : [[27,29,92,51],[158,363,105,54],[640,36,90,55],[781,372,100,47]];
    try {best=Number(localStorage.getItem(bestKey()))||0;} catch {best=0;}
    buildGround();
    change('ready');
  }
  function score(){
    return phase==='timeout'?0:max(0,100-state.losses.reduce((x,y)=>x+y,0));
  }
  function change(next){
    const wasPlaying=phase==='driving';
    phase=next;
    if (wasPlaying && phase!=='driving') resume();
    if (phase==='driving') {
      suspend(); canvas.focus({preventScroll:true});
      const rect=canvas.getBoundingClientRect();
      if (rect.top<72 || rect.bottom>innerHeight)
        canvas.scrollIntoView({block:'center',behavior:'instant'});
    } else {keys.clear();target=null;pointerId=null;}
    if (phase==='won' && score()>best) {
      best=score();
      try {localStorage.setItem(bestKey(),String(best));} catch { /* Optional on private origins. */ }
    }
    last=performance.now();locale();schedule();
  }
  const startRound=()=>{
    if (phase==='won' || phase==='timeout') reset();
    change(phase==='driving'?'paused':'driving');
  };
  function retry(){reset();change('driving');}
  function pause(){if(phase==='driving') change('paused');}
  $('#retry').onclick=retry;
  $('#start').onclick=startRound;
  $('#again').onclick=retry;
  $$('#levels button').forEach((b,i)=>b.onclick=()=>{if(i!==level){level=i;reset();}});
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else schedule();});
  canvas.addEventListener('keydown',e=>{
    if(e.altKey || e.ctrlKey || e.metaKey)return;
    const k=arrows[e.key]||e.key.toLowerCase();
    if(['w','a','s','d'].includes(k)){
      e.preventDefault();
      if(phase==='ready')change('driving');
      if(phase==='driving'){keys.add(k);target=null;}
    }else if(['p',' ','enter','escape'].includes(k)){
      e.preventDefault();
      if(!e.repeat){if(k==='escape')pause();else startRound();}
    }
  });
  window.addEventListener('keyup',e=>keys.delete(arrows[e.key]||e.key.toLowerCase()));
  canvas.addEventListener('blur',e=>{
    keys.clear();
    if(!$('#game').contains(e.relatedTarget))pause();
  });
  function point(e){
    const r=canvas.getBoundingClientRect();
    target=[(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height];
    keys.clear();
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0)return;
    if(phase==='ready')change('driving');
    if(phase!=='driving')return;
    canvas.setPointerCapture(e.pointerId);pointerId=e.pointerId;
    point(e);
  };
  canvas.onpointermove=e=>{if(e.pointerId===pointerId)point(e);};
  canvas.onpointerup=()=>{pointerId=null;};
  canvas.onpointercancel=()=>{pointerId=null;target=null;};
  canvas.oncontextmenu=e=>e.preventDefault();

  // Each crosswalk cycle has a vehicle phase, a clearance interval and a
  // protected walk phase. Opposing pedestrians start at different times.
  function actors(sec){
    const people=[],cars=[],f=sec%10;
    function ped(x,y,a,i,stationary=false){people.push({x,y,a,i,stationary});}
    function vertical(x,mid,range,phase,i){
      ped(x,mid+range*sin(phase),cos(phase)>0?Math.PI/2:-Math.PI/2,i);
    }
    if(level===0){
      vertical(185,217,107,sec*1.04-1.45,4);
      vertical(713,231,110,sec*1.11+.7,0);
      ped(157+36*cos(sec*.59),67,Math.PI,6);
      ped(796+45*sin(sec*.7),335,0,2);
      const back=Math.floor(sec/10)%2;
      const cross=(delay,length)=>back?1-clamp((f-delay)/length,0,1):clamp((f-delay)/length,0,1);
      ped(640-380*cross(4.5,5.05),219,back?0:Math.PI,2,!walk(sec));
      ped(241+398*cross(4.78,4.95),278,back?Math.PI:0,5,!walk(sec));
      for(const [x,sign,delay,i] of [[347,1,-1.12,0],[416,1,-.28,2],[483,-1,-.85,1],[552,-1,.19,3],[347,1,.68,1],[416,1,1.34,0],[483,-1,1.05,3],[552,-1,1.95,2]]){
        const pos=(f-delay)*274-74;
        if(pos>=-70 && pos<=H+70)cars.push({x,y:sign>0?pos:H-pos,sign,i});
      }
    }else{
      for(const [j,[x,y]] of groups.entries()){
        for(let k=0;k<3;k++){
          const a=k*tau/3+j;
          ped(x+30*cos(a),y+30*sin(a),a+Math.PI+.1*sin(sec*2+k),k+j*3,true);
        }
      }
      vertical(155,233,112,sec*1.08+.6,4);
      vertical(373,202,105,sec*.89-1.8,3);
      vertical(535,212,118,sec*1.15+.34,0);
      vertical(760,182,82,sec*1.12-1,6);
      ped(268+73*sin(sec*.82),331,cos(sec*.82)>0?0:Math.PI,5);
      ped(626+65*sin(sec*.7),113,cos(sec*.7)>0?0:Math.PI,2);
      ped(645+70*cos(sec*.72),330,sin(sec*.72)<0?0:Math.PI,4);
    }
    return {people,cars};
  }
  function penalty(kind,cost,en,cn){
    state.losses[kind]+=cost;
    state.events.push({en,cn,cost,until:state.time+1.35});
  }
  function step(dt){
    const s=state;
    s.time+=dt;
    s.losses[3]=Math.floor(max(0,s.time-7)/2);
    if(s.time>=timeLimit()){s.time=timeLimit();change('timeout');return;}
    const {people,cars}=actors(s.time);
    let dx=Number(keys.has('d'))-Number(keys.has('a')), dy=Number(keys.has('s'))-Number(keys.has('w'));
    let speed=137;
    if(target){
      dx=target[0]-s.x;dy=target[1]-s.y;
      speed=min(speed,hypot(dx,dy)*8.5);
      if (hypot(dx,dy)<3){target=null;dx=dy=0;}
    }
    const k=speed/(hypot(dx,dy)||1), smooth=1-Math.exp(-dt*16);
    s.vx+=(dx*k-s.vx)*smooth;s.vy+=(dy*k-s.vy)*smooth;
    let x=clamp(s.x+s.vx*dt,18,W-18), y=clamp(s.y+s.vy*dt,18,H-18);
    if(hypot(s.vx,s.vy)>8)s.angle=Math.atan2(s.vy,s.vx);
    // Separating contacts need hysteresis, otherwise a stationary encounter
    // would be counted again on each simulation tick.
    const contacts=new Set();
    function hit(key,dist,limit){
      if(dist<limit+(s.flagged.has(key)?6:0)){
        contacts.add(key); return !s.flagged.has(key);
      }
      return false;
    }
    function push(cx,cy,minDist){
      const dist=hypot(x-cx,y-cy);
      if(dist<minDist && dist>0){
        x=cx+(x-cx)/dist*minDist;y=cy+(y-cy)/dist*minDist;
      }
    }
    for(const [bx,by,bw,bh] of blocks)push(clamp(x,bx,bx+bw),clamp(y,by,by+bh),radius);
    if(level===0){
      const road=x>310 && x<590;
      if(road && !s.road && !walk(s.time))penalty(2,18,'Red light','闯红灯');
      if(road && !s.off && (y<143 || y>307)){
        s.off=true;penalty(2,12,'Off the crossing','偏离斑马线');
      }
      if(!road)s.off=false;
      s.road=road;
      for (const car of cars){
        if(abs(x-car.x)<34 && abs(y-car.y)<55 && s.invuln<s.time){
          penalty(1,20,'Car contact','碰撞车辆');
          x=285;y=226;s.vx=s.vy=0;s.invuln=s.time+.8;
          s.trail.push(null);s.road=false;s.off=false;target=null;break;
        }
      }
    }
    const moving=hypot(s.vx,s.vy)>10;
    if (level) groups.forEach(([a,b],i)=>{
      if(hit('group'+i,hypot(x-a,y-b),73) && moving)penalty(0,6,'Cut through a group','闯入交谈区');
    });
    people.forEach(({x:a,y:b},i)=>{
      const d=hypot(x-a,y-b);
      const group=level===1 && i<6;
      if(!group && hit('ped'+i,d,42) && moving)penalty(0,6,'Too close','距离过近');
      if(hit('body'+i,d,25) && moving)penalty(1,12,'Bumped a walker','碰到行人');
      push(a,b,25);
    });
    s.flagged=contacts;
    s.dist+=hypot(x-s.x,y-s.y);
    s.x=clamp(x,18,W-18);s.y=clamp(y,18,H-18);
    const prev=s.trail.at(-1);
    if(!prev || hypot(s.x-prev[0],s.y-prev[1])>4)s.trail.push([s.x,s.y]);
    if(hypot(s.x-goal[0],s.y-goal[1])<34)change('won');
  }

  // Draw the two streets once at screen resolution. Only moving objects,
  // light phases, personal space and the player's path change every frame.
  function path(pts,color,width=1,dash=[]){
    ctx.beginPath();
    let pen=false;
    for (const p of pts){
      if(!p){pen=false;continue;}
      if(!pen)ctx.moveTo(...p);else ctx.lineTo(...p);
      pen=true;
    }
    ctx.strokeStyle=color;ctx.lineWidth=width;
    ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([]);
  }
  function rect(x,y,w,h,color,r=0){
    ctx.fillStyle=color;
    if(!r)ctx.fillRect(x,y,w,h);
    else {ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
  }
  function orb(x,y,r,color,line,width=1){
    ctx.beginPath();ctx.arc(x,y,r,0,tau);
    if(color){ctx.fillStyle=color;ctx.fill();}
    if(line){ctx.strokeStyle=line;ctx.lineWidth=width;ctx.stroke();}
  }
  function glow(x,y,r,color){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    rect(x-r,y-r,r*2,r*2,g);
  }
  function shade(x,y,w,h,a,b){
    const grad=ctx.createLinearGradient(x,y,x+w,y+h);
    grad.addColorStop(0,a);grad.addColorStop(1,b);return grad;
  }
  function at(x,y,a,fn){
    ctx.save();ctx.translate(x,y);ctx.rotate(a);fn();ctx.restore();
  }
  function label(text,x,y,size,color){
    ctx.fillStyle=color;
    ctx.font='600 '+size+'px Space, sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,x,y);
  }
  function buildGround(){
    scale=clamp((canvas.clientWidth||900)*devicePixelRatio/W,1,2);
    bg.width=canvas.width=W*scale;bg.height=canvas.height=H*scale;
    ctx=bg.getContext('2d');ctx.scale(scale,scale);
    let seed=523;
    function random(){seed=seed*16807%2147483647;return seed/2147483647;}
    rect(0,0,W,H,'#1a262f');
    for(let x=0;x<W;x+=40)for(let y=-20;y<H;y+=20)
      rect(x+(y%40?-20:0),y,39,19,'rgba(153,175,185,'+(.089+random()*.044)+')',1);
    if(level===0){
      rect(299,0,302,H,'#75828b');
      rect(305,0,290,H,'#14202b');
      rect(314,0,272,H,shade(314,0,272,H,'#121b24','#0c131b'));
      for(const x of [380,520])path([[x,-6],[x,H]],'#76808a',2,[25,26]);
      for(const x of [447,453])path([[x,0],[x,H]],'#c69a50',2);
      rect(310,143,280,164,'#17222d');
      rect(313,123,132,5,'#c0c6c6');rect(455,322,132,5,'#c0c6c6');
      for(let x=319;x<590;x+=23)rect(x,149,10,152,shade(x,149,0,151,'#9dabb2','#657684'),1);
      for(const x of [281,604])for(let y=150;y<304;y+=6)for(let i=0;i<3;i++)
        orb(x+6*i,y,1.8,'#eeb46899');
      for(const x of [346,416,484,554]){
        at(x,x<450?372:72,x<450?0:Math.PI,()=>{
          path([[0,-18],[0,15]],'#54616b',4);
          path([[-8,6],[0,15],[8,6]],'#54616b',4);
        });
      }
      for(const x of [306,594])for(let y=0;y<H;y+=18)rect(x-1,y,3,12,'#252e3a');
    }else{
      for(const x of [106,434,600,802])glow(x,56,171,'#ffab4939');
      for(const x of [211,484,788])glow(x,399,166,'#ff8c4529');
      path([[0,100],[900,100]],'#e5c09355',2,[20,10]);
      path([[0,355],[900,355]],'#e5c09355',2,[20,10]);
      for (const [x,y,w,h,col] of stalls){
        rect(x-5,y+6,w+12,h+8,'#111a22a6',8);
        rect(x,y,w,h,shade(x,y,0,h,col,'#2b2226'),4);
        const awning=y>200?y:y+h-24;
        for(let i=0;i<16;i++){
          rect(x+w*i/16,awning,w/16,25,i%2?'#f5d3ac':col,3);
          if(i%2) orb(x+w*(i+.5)/16,awning+(y?0:26),2.5,'#ffffc7');
        }
        rect(x+7,awning+(y>200?25:-4),w-14,3,'#070c1859',1);
        for(const dx of [16,w-16]){orb(x+dx,awning+(y?0:25),5,'#ffe8b2');glow(x+dx,awning+(y?0:25),38,'#ffa1409e');}
      }
    }
    for(let i=0;i<9600;i++)rect(random()*W,random()*H,random()*2,random()+.4,i%2?'#0002':'#ffffff0f');
    for(const [x,y,w,h,col] of blocks){
      if(col)continue;
      rect(x+5,y+8,w,h,'#0911168c',6);
      rect(x,y,w,h,'#54636b',6);rect(x+3,y+3,w-6,h-6,'#142e28',4);
      for(let i=0;i<75;i++)orb(x+6+random()*(w-13),y+6+random()*(h-13),4+random()*3,['#2b6257','#205044','#40755e','#396454'][i%4]);
      const n=w>75||h>75?2:1;
      for(let i=0;i<n;i++){
        const cx=x+w*(w>h?(i+.5)/n:.5),cy=y+h*(h>=w?(i+.5)/n:.5);
        orb(cx+6,cy+7,28,'#05101266');
        for(let j=0;j<33;j++){
          const angle=j*2.3,r=24-j*.64;
          orb(cx+cos(angle)*r,cy+sin(angle)*r,6+random()*6,['#15473f','#215d4c','#2e745c','#489674'][Math.floor(j/9)]);
        }
      }
    }
    for(const [x,y] of level?[[28,74],[257,380],[845,102]]:[[133,42],[266,365],[628,85],[764,403]]){
      glow(x,y,122,'#ffb76a55');orb(x,y,10,'#202226');orb(x,y,6,'#fff1cf');glow(x,y,28,'#ffb54dad');
    }
    for(let i=0;i<3;i++)path([[100+13*i,217],[107+13*i,225],[100+13*i,233]],['#ff763e','#ff763e9c','#ff763e5c'][i],3);
    ctx=canvas.getContext('2d');
    ctx.setTransform(scale,0,0,scale,0,0);ctx.lineCap='round';ctx.lineJoin='round';
  }
  function car({x,y,sign,i}){
    at(x,y,sign>0?Math.PI:0,()=>{
      for(const j of [-15,15]){
        glow(j,-48,43,'#f6e5c765');glow(j,44,25,'#ff39385f');
      }
      rect(-20,-43,45,95,'#0006',12);
      rect(-21,-45,42,89,'#111823',11);
      const body=['#a8b2bc','#a84939','#496580','#dfad53'][i];
      rect(-20,-44,40,86,body,10);
      rect(-18,-24,36,60,'#132333',8);
      rect(-17,-22,34,13,shade(0,-23,0,15,'#456075','#172634'),4);
      rect(-15,-8,30,33,body,4);
      rect(-13,-6,26,29,'#ffffff21',4);
      for(const j of [-1,1]){
        rect(j*22-3,-14,6,6,body,2);
        rect(j*12-5,-43,10,4,'#fff4cb',2);rect(j*12-5,38,10,4,'#ff6855',2);
      }
      path([[-10,-36],[10,-36]],'#fff6',1);
    });
  }
  function person(p,sec,id){
    const {x,y,i,a}=p;
    const stride=p.stationary?0:4*sin(11*sec+id);
    at(x,y,a,()=>{
      orb(2,3,13,'#080d147a');
      const c=colors[i];
      for(const k of [-1,1]){
        rect(-4+stride*k,5*k-3,11,6,'#10151c',3);
        rect(1+stride*k,5*k-2,6,4,'#e0dacf',2);
        rect(-5-stride*k,k*11-3,13,6,c,3);
        orb(7-stride*k,11*k,2.4,'#e8b68d');
      }
      rect(-8,-11,16,22,shade(-6,-11,9,26,c,'#18222a'),7);
      orb(2,0,8,'#1c2128');
      orb(4,0,7,'#dcb090');
      orb(1,0,7.4,['#714534','#302b29','#2e2a28','#64402a','#3f3034','#ac7949','#392c2b'][i]);
      orb(-1,-2,4,'#ffffff15');
      if(i===2 || i===5){orb(1,0,7,c);rect(4,-5,7,10,c,3);}
    });
  }
  function robot(sec){
    const s=state;
    const stride=sin(s.dist*.21);
    at(s.x,s.y,s.angle,()=>{
      glow(0,0,55,'#ff702241');orb(0,0,24,'#ff712321','#ff7026',2);
      if(phase==='ready')orb(0,0,29+3*sin(sec*3),null,'#ffa46080',1.5);
      for (const i of [-1,1]) for(const j of [-1,1]){
        const foot=9*i+i*j*stride*3.9;
        rect(foot-6,j*11-3,12,7,'#080c0f',3);
        rect(foot-4,j*11-3,8,5,'#e3ded9',2);
      }
      rect(-16,-9,32,19,'#0f161d',6);
      rect(-14,-8,26,16,'#f1ede2',4);
      rect(-12,-6,5,12,'#ff6a24',2);
      rect(11,-6,6,12,'#556778',2);rect(15,-4,2,8,'#fffadf');
      orb(5,0,6,'#191e26');orb(5,0,3,'#ff7b30');
    });
  }
  function draw(sec){
    ctx.drawImage(bg,0,0,W,H);
    const {people,cars}=actors(sec);
    const s=state;
    if(!level){
      const go=walk(sec),col=go?'#60ffc0':'#ff604f';
      for(const x of [304,596]){
        path([[x,142],[x,308]],col,4);
        glow(x,140,46,col+'77');glow(x,308,46,col+'77');
      }
      for(const [x,y] of [[258,56],[633,383]]){
        rect(x-39,y-18,78,36,'#0b1017',10);
        orb(x-19,y,8,col);
        const wait=Math.ceil((go?10:4.4)-sec%10);
        label(wait+'s',x+12,y+1,21,col);
      }
      cars.forEach(car);
    }else{
      for(const [x,y] of groups){ctx.setLineDash([5,5]);orb(x,y,73,'#76e5dc13','#9af8ef8a',1.5);ctx.setLineDash([]);}
    }
    path(s.trail,'#ff691a50',7);path(s.trail,'#ff8b43',2.6);
    for(const [i,p] of people.entries()){
      if(level && i<6) continue;
      const close=hypot(s.x-p.x,s.y-p.y)<42;
      orb(p.x,p.y,42,close?'#ff624d33':'#6ce7df16',close?'#ff7861':'#77ece37d',1.3);
    }
    people.forEach((p,i)=>person(p,sec,i));
    if(target){
      path([[s.x,s.y],target],'#ffba81',1.8,[3,7]);
      orb(...target,9,'#ff6d2f22','#ff975d',1.6);
    }
    at(...goal,0,()=>{
      glow(0,0,63,'#ff63209a');orb(0,0,33,'#ff742127','#ff864f',2);
      orb(0,0,39+sin(sec*3)*3,null,'#ff944998',1.4);
      path([[-8,15],[-8,-15]],'white',3);
      path([[-6,-10],[10,-10]],'#ff7738',10);
      path([[-6,-5],[10,-5]],'#ff7738',5);
      for (const x of [-4,1,6])for(const y of [-14,-9,-4])if((x+y)%2===0)rect(x,y,5,5,'#ffebca');
    });
    robot(sec);
  }

  const fields=$$('.costs dd'),game=$('#game'),bar=$('.clock-bar i');
  function update(){
    const remain=timeLimit()-state.time;
    const updateText=(node,v)=>{if(node.textContent!==v)node.textContent=v;};
    updateText($('#score'),String(score()));
    updateText($('#remaining'),remain.toFixed(1)+' s');
    bar.style.transform='scaleX('+remain/timeLimit()+')';
    bar.style.backgroundColor=remain<6?'#ff5448':'#ff7238';
    fields.forEach((f,i)=>{
      const loss=state.losses[i];
      updateText(f,loss?'−'+loss:'0');
      f.classList.toggle('lost',loss>0);
    });
    const e=state.events.at(-1);
    const message=e && e.until>state.time && phase==='driving' ? t(e.en,e.cn)+'  −'+e.cost : '';
    updateText($('#feedback'),message);
  }
  function locale(){
    game.dataset.state=phase;
    selectIn('#levels',level,false);
    $('#task').textContent=level?
      t('Go around conversations and keep out of the blue circles.','从交谈人群外侧通过，避开行人的蓝色区域。'):
      t('Wait for green, then use the zebra crossing. Give walkers room.','绿灯亮起再走斑马线，避开行人的蓝色区域。');
    $('#personal-best').textContent=t('Best ','最佳 ')+(best||'—');
    const running=phase==='driving',paused=phase==='paused',ready=phase==='ready';
    $('#start use').setAttribute('href',running?'#i-pause':'#i-play');
    $('#start span').textContent=running?t('Pause','暂停'):paused?t('Resume','继续'):ready?t('Start run','开始挑战'):t('Play again','再来一次');
    const finish=$('#finish');
    finish.hidden=running || ready;
    $('#finish strong').textContent=paused?t('Paused','已暂停'):phase==='won'?t('Goal reached','到达终点'):t('Time’s up','时间到');
    $('#finish p').textContent=score()+' / 100   ·   '+state.time.toFixed(1)+' s';
    $('#again').onclick=paused?startRound:retry;
    $('#again span').textContent=paused?t('Resume','继续'):t('Play again','再来一次');
    $('#again use').setAttribute('href',paused?'#i-play':'#i-reset');
    $('.costs div:nth-child(3)').hidden=!!level;
    draw(phase==='ready'?preview:state.time);update();
  }
  function schedule(){
    cancelAnimationFrame(raf);
    if (!visible || document.hidden || (phase!=='driving' && (phase!=='ready' || motion.matches)))return;
    raf=requestAnimationFrame(frame);
  }
  function frame(now){
    let dt=clamp((now-last)/1000,0,.1);last=now;
    if(phase==='driving'){
      while(dt>0 && phase==='driving'){
        const stepSize=min(dt,1/90);
        step(stepSize);dt-=stepSize;
      }
      update();draw(state.time);
    }else if (phase==='ready'){
      preview+=dt*.73;draw(preview);
    }
    schedule();
  }
  reset();
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting && entry.intersectionRatio>.18;
    if(!visible)pause();
    last=performance.now();schedule();
  },{threshold:[0,.18,.5]}).observe(canvas);
  new ResizeObserver(()=>{
    buildGround();draw(phase==='ready'?preview:state.time);
  }).observe(canvas);
  motion.addEventListener('change',schedule);
  return {locale};
};

