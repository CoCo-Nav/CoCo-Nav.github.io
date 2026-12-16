'use strict';

window.initShowcase = ({$, $$, t, pressed, selectIn, el, motion, swipe, code}) => {
  const story = $('#story'), flight = $('#flight'), journey = $('#journey');
  const collections=[window.COCO_RUNS,window.COCO_ABOTN];
  const selection=[0,0], speeds=[6,1];
  let collection=0, data=collections[0];
  // CityNav encodes 10 control steps per second at 30 fps. ABotN tasks
  // are discrete, so the transport there uses presentation time.
  const frameRate=()=>data[index].fps || 30;
  const timeScale=()=>collection===0?3:1;
  const frameAt=time=>Math.round(time*frameRate());
  const file = name => window.siteAsset ? window.siteAsset(name) : name;
  const movie = id => file('assets/motion/'+id+'.mp4');
  const pad = n => String(n).padStart(2,'0');
  const clock = sec => pad(Math.floor(sec/60))+':'+pad(Math.floor(sec%60));
  const seek = $('#seek');
  const clips = [
    ['GroupDetour','Conversation','交谈人群',72],
    ['EvadeCyclist','Crossing cyclist','横穿的骑行者',76],
    ['Crosswalk','Traffic signal','路口信号灯',90],
    ['WorkZone','Roadworks','施工围挡',82]
  ];
  // The three native maps each have an establishing pass and a street-level shot.
  const stops = [
    {at:0, id:'downtown', map:'Town10HD_Opt', name:['Downtown','市中心'], sky:['Daylight','日间'],
     rule:['Watch turning traffic.','留意路口转弯车辆'], cut:5, close:['Go around the group.','绕开咖啡馆外的交谈人群']},
    {at:10, id:'jiading', map:'Town_C', name:['Jiading','嘉定'], sky:['After rain','雨后'],
     rule:['Watch for people behind the bus.','留意公交车后方的行人'], cut:16, close:['Make room for oncoming walkers.','给迎面而来的行人让路']},
    {at:20, id:'campus', map:'Town15', name:['Barcelona campus','巴塞罗那校园'], sky:['Daylight','日间'],
     rule:['Use the crosswalk.','沿斑马线过街'], cut:26, close:['Let the cyclist pass.','为骑行者留出通道']},
    {at:30, name:['Waterfront','海滨步道'], sky:['Golden hour','日落'], rule:['Share the promenade.','与行人共享步道']},
    {at:35, name:['Boulevard','城市主干道'], sky:['Daylight','日间'], rule:['Wait for the walk signal.','看灯过街']},
    {at:40, name:['Cycle lane','自行车道'], sky:['After rain','雨后'], rule:['Yield to crossing cyclists.','礼让横穿的骑行者']},
    {at:45, name:['Market','街市'], sky:['Blue hour','暮色'], rule:['Leave groups room.','绕开交谈人群']},
    {at:50, name:['Old town','老城巷道'], sky:['Light snow','小雪'], rule:['Stop before the crossing.','在停止线前停车']},
    {at:55, name:['Night market','夜市'], sky:['Rainy night','雨夜'], rule:['Check for cross traffic.','留意横向来车']}
  ];
  const tourLength=60;
  const cityPoster=stop=>file('assets/citynav/'+stop.id+'.webp');
  const runs = [
    ['Plaza','广场','Daylight','晴天',[[58,'Wait for traffic','等待车流'],[108,'Oncoming walker','迎面行人'],[157,'Pass a pair','绕过同行者']]],
    ['Clinic','诊所街区','Fog','浓雾',[[39,'Pedestrians ahead','前方行人'],[123,'Cyclist at the crossing','路口的骑行者'],[204,'Cross traffic in fog','雾中车流']]],
    ['Boulevard','林荫大道','Night','夜间',[[22,'Pass a pedestrian','交会行人'],[53,'Street works','路边施工'],[189,'Signal change','信号变化']]]
  ];
  const transferRuns=[
    ['Outdoor','室外','Street crossing','路口通行',[[2,'Along the sidewalk','沿人行道前进'],[14,'Turn at the curb','路缘转向'],[19,'Cross the street','通过斑马线']]],
    ['Indoor','室内','Apartment','穿过公寓',[[1,'Clear the doorway','穿过门洞'],[5,'Between the furniture','绕过家具'],[14,'Turn into the bedroom','转入卧室']]],
    ['POIBench','POIBench','Hao Feng salon','浩峰美容美发',[[1,'Approach the shops','接近店面'],[4,'Pass the barrier','绕开路障'],[7,'Stop at the entrance','停在入口前']]]
  ];
  const descriptions=()=>collection===0?runs:transferRuns;
  const modes = {
    ANTI_FREEZE_RECOVERY:['Resume motion','恢复通行'],
    ANTI_OSCILLATION_BREAKOUT:['Steady the turn','稳定转向'],
    BOTTLENECK_YIELD:['Yield in a narrow gap','窄道让行'],
    COARSE_CORRIDOR_FLEX:['Follow the corridor','沿通道前进'],
    COARSE_GOAL_APPROACH:['Approach the goal','接近终点'],
    COARSE_SIDEWALK_HUG:['Stay on the sidewalk','沿人行道前进'],
    CROSSWALK_BRISK_CLEAR:['Clear the crossing','通过斑马线'],
    CROSSWALK_RED_STOP:['Wait at red','红灯停车'],
    FRONT_SOCIAL_COURTESY:['Give way','礼让行人'],
    OCCLUSION_CREEP:['Check the blind spot','盲区缓行'],
    PREDICTIVE_PASS:['Anticipate passing','预判交会'],
    ROADWAY_VEHICLE_BARRIER:['Avoid traffic','避让车辆'],
    ROUTE_GUIDED_CRUISE:['Follow the route','沿路线巡航'],
    STOP_SIGN_HOLD:['Check the stop sign','停车标志约束'],
    TURN_ANTICIPATION:['Prepare to turn','准备转弯'],
    UNSIGNALIZED_TRAFFIC_YIELD:['Yield to traffic','路口避让车流'],
    URBAN_SPEED_COMPLIANCE:['Limit speed','限制速度'],
    WORK_ZONE_BYPASS:['Bypass roadworks','绕行施工区'],
    ONCOMING_KEEP_RIGHT:['Keep right','靠右交会'],
    FRONT_CLUSTER_DETOUR:['Go around the group','绕开人群'],
    CROSSWALK_CAUTIOUS_PASS:['Cross with care','谨慎过街'],
    GROUP_OUTER_EDGE:['Pass on the outside','沿人群外侧通过'],
    FLANK_SHOULDER_GUARD:['Leave shoulder room','保持侧方间距'],
    BOUNDARY_SAFE_MARGIN:['Keep clear of the curb','与路缘保持距离'],
    CROSSING_FLOW_YIELD:['Let people cross','礼让横穿行人'],
    FAST_CYCLIST_EVADE:['Cyclist alert','骑行者预警'],
    WEATHER_CAUTIOUS_CRUISE:['Slow for visibility','低能见度缓行']
  };
  let suspended=false, index=0, sample=0, currentShot=-1, currentCity=-1, currentFrame=-1, points=[], detections=true;
  const videos = new Map();
  const urls = new Map();
  // SimpleHTTPServer returns status 200 for a byte-range request. Keep that
  // response as a seekable blob. Servers with range support stream directly.
  async function source(name) {
    const url=movie(name);
    if (!/^https?:/.test(location.protocol) || url.startsWith('blob:')) return url;
    if (!urls.has(url)) urls.set(url,(async()=>{
      try {
        const r=await fetch(url,{headers:{Range:'bytes=0-0'}});
        if (r.status===200) return URL.createObjectURL(await r.blob());
        await r.body?.cancel();
      } catch { /* The native media loader handles network and cache fallback. */ }
      return url;
    })());
    return urls.get(url);
  }
  function icon(btn,playing) {
    btn.querySelector('use').setAttribute('href',playing?'#i-pause':'#i-play');
    btn.setAttribute('aria-label',playing?t('Pause','暂停'):t('Play','播放'));
    btn.classList.toggle('playing',playing);
  }
  function paint(v,time=v.currentTime) {
    const ctrl=videos.get(v);
    if(v===story) syncStory(time);
    if(v===flight) syncFlight(ctrl.at ?? time);
    if(v===journey && !ctrl.loading && ctrl.at==null && ctrl.name===v.dataset.loaded) renderFrame(frameAt(time));
  }
  function tick(v) {
    const ctl=videos.get(v);
    icon(ctl.button,!v.paused);
    if(v===journey) $('#tap-run').classList.toggle('playing',!v.paused);
    if(v.cancelVideoFrameCallback) v.cancelVideoFrameCallback(ctl.raf);
    else cancelAnimationFrame(ctl.raf);
    paint(v);
    function present(_,metadata) {
      if(v.paused || v.ended)return;
      paint(v,metadata?.mediaTime ?? v.currentTime);
      nextFrame();
    }
    function nextFrame(){
      ctl.raf=v.requestVideoFrameCallback?v.requestVideoFrameCallback(present):requestAnimationFrame(present);
    }
    if(!v.paused && !v.ended)nextFrame();
  }
  function wanted(v) {
    const c=videos.get(v);
    return !suspended && !document.hidden && c.enabled && c.visible && c.intent;
  }
  async function sync(v,force=false) {
    const ctl=videos.get(v);
    if (!wanted(v)) {v.pause(); if (!force) return;}
    if (v.ended && ctl.at==null && !force) return;
    if (ctl.loading) return;
    if (!v.src || v.dataset.loaded!==ctl.name) {
      const name=ctl.name;
      ctl.loading=true;
      v.classList.add('loading');
      const src=await source(name);
      if (name!==ctl.name) {ctl.loading=false;return sync(v,true);}
      v.dataset.loaded=name;
      v.src=src;
      v.preload='auto';
      v.load();
      return;
    }
    if (v.readyState<1) return;
    if (ctl.at!=null) {
      v.currentTime=ctl.at;
      ctl.at=null;
      if(v===journey)renderFrame(frameAt(v.currentTime),true);
    }
    if (v===journey) v.playbackRate=Number($('#rate').value)/timeScale();
    if (wanted(v) && v.paused) v.play().catch(()=>paint(v));
  }
  function setTime(v,at,activate) {
    const c=videos.get(v);
    if(v===journey)clearTimeout(c.next);
    if (activate!=null)c.intent=activate;
    c.at=at;
    sync(v,true);
  }
  function toggle(v) {
    const c=videos.get(v);
    c.intent=v.paused;
    if (v.ended) c.at=0;
    sync(v,true);
  }
  function register(v,button,name) {
    const ctl={name,button,enabled:true,visible:false,loading:false,intent:!motion.matches,at:null,raf:0};
    videos.set(v,ctl);
    button.onclick=()=>toggle(v);
    v.muted=true;
    v.addEventListener('loadedmetadata',()=>{
      ctl.loading=false;v.classList.remove('loading');
      sync(v,true);
      paint(v);
    });
    v.addEventListener('error',()=>{ctl.loading=false;v.classList.remove('loading');paint(v);});
    ['playing','pause','seeked','ended'].forEach(event=>v.addEventListener(event,()=>tick(v)));
    const observer=new IntersectionObserver(([entry])=>{
      ctl.visible=entry.isIntersecting && entry.intersectionRatio>=.20;
      sync(v);
    },{threshold:[0,.2,.4]});
    observer.observe(v.parentElement);
  }
  const suspend=()=>{suspended=true; videos.forEach((_,v)=>v.pause());};
  const resume=()=>{suspended=!!document.querySelector('dialog[open]');videos.forEach((_,v)=>sync(v));};
  document.addEventListener('visibilitychange',()=>videos.forEach((_,v)=>sync(v)));
  motion.addEventListener('change',()=>videos.forEach((c,v)=>{c.intent=!motion.matches;sync(v);}));

  const loadout=$$('#loadout button');
  function syncStory(seconds) {
    const i=Math.min(3,Math.floor(seconds/5));
    if(i!==currentShot) {
      currentShot=i;
      const [fn,en,cn]=clips[i];
      $('#hero-encounter').textContent=t(en,cn);
      $('#hero-function').textContent=fn;
      $('#hero-inspect').title=t('Open skill source','查看技能源码');
      selectIn('#loadout',i,false);
      if (!motion.matches) $('#hero-inspect').animate([{opacity:.2,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:260});
    }
    loadout[i].style.setProperty('--fill',seconds%5*20+'%');
  }
  function shot(i) {
    i=(i+4)%4;
    const time=i*5+(motion.matches?2.6:0);
    setTime(story,time,!motion.matches);
    syncStory(time);
  }
  loadout.forEach((button,i)=>button.onclick=()=>shot(i));
  $('#hero-inspect').onclick=()=>{
    const priority=clips[currentShot][3];
    const probe=window.COCO_REPORT.probes.find(p=>p.focus===priority);
    code(probe.active,priority);
  };
  swipe($('#stage'),d=>shot(currentShot+d));

  function chooseCity(i) {
    const stop=stops[(i+stops.length)%stops.length];
    const time=stop.at+(motion.matches ? 1 : 0);
    setTime(flight,time,!motion.matches);
    syncFlight(time);
  }
  function syncFlight(seconds) {
    const i=stops.findLastIndex(stop=>stop.at<=seconds);
    if (i<0) return;
    const stop=stops[i];
    if (i!==currentCity) {
      currentCity=i;
      $('#flight-source').textContent=stop.map ? 'UE5 / '+stop.map : 'CityNav / Streets';
      $('#sky').textContent=pad(i+1)+' / '+t(...stop.name)+' · '+t(...stop.sky);
      selectIn('#flight-stops',i);
    }
    const rule=t(...(stop.close && seconds>=stop.cut ? stop.close : stop.rule));
    if ($('#rule').textContent!==rule) $('#rule').textContent=rule;
    const next=stops[i+1]?.at ?? tourLength;
    const progress=(seconds-stop.at)/(next-stop.at);
    $('#flight-stops').children[i]?.style.setProperty('--fill',Math.min(1,progress)*100+'%');
  }
  $('#prev-air').onclick=()=>chooseCity(currentCity-1);
  $('#next-air').onclick=()=>chooseCity(currentCity+1);
  swipe($('.fpv-screen'),d=>chooseCity(currentCity+d));
  flight.onclick=()=>toggle(flight);
  $$('#city-tabs button').forEach((button,i)=>button.onclick=()=>{
    selectIn('#city-tabs',i);
    $('#air').hidden=!!i;
    $('#stills').hidden=!i;
    videos.get(flight).enabled=!i;
    sync(flight);
  });
  async function maximize(node) {
    if (document.fullscreenElement) {await document.exitFullscreen();return;}
    if (node.requestFullscreen) {
      try {await node.requestFullscreen();return;} catch { /* Some mobile browsers only allow native video fullscreen. */ }
    }
    const v=node.querySelector('video');
    if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
    else node.classList.toggle('expanded');
  }
  $('#full-run').onclick=()=>maximize($('#viewer'));
  $('#full-air').onclick=()=>maximize($('.fpv-screen'));
  document.addEventListener('keydown',e=>{if(e.key==='Escape')$$('.expanded').forEach(n=>n.classList.remove('expanded'));});

  function makeMap(run) {
    const xs=run.frames.map(f=>f[0]), ys=run.frames.map(f=>f[1]);
    if (run.goal) {xs.push(run.goal[0]);ys.push(run.goal[1]);}
    const xmin=Math.min(...xs), xmax=Math.max(...xs), ymin=Math.min(...ys), ymax=Math.max(...ys);
    const scale=Math.min(168/(xmax-xmin),93/(ymax-ymin));
    const project=(x,y)=>[97+scale*(x-(xmin+xmax)/2),59.5-scale*(y-(ymin+ymax)/2)];
    if(run.goal){
      const [x,y]=project(...run.goal);
      $('#goal-dot').setAttribute('cx',x);
      $('#goal-dot').setAttribute('cy',y);
    }
    let length=0;
    points=run.frames.map(([x,y],i)=>{
      if (i) length+=scale*Math.hypot(x-xs[i-1],y-ys[i-1]);
      return [...project(x,y),length];
    });
    const line=points.map(([x,y])=>x+','+y).join(' ');
    for (const path of $$('#map polyline')) path.setAttribute('points',line);
    $('#traveled').style.strokeDasharray=length;
  }
  const boxes=$('#boxes');
  function drawBoxes(run,hits) {
    if(!detections) return;
    while(boxes.childElementCount>hits.length) boxes.lastElementChild.remove();
    hits.forEach(([label,x,y,r,b],i)=>{
      let node=boxes.children[i];
      if (!node) {
        node=el('div','box-hit');
        node.append(el('span')); boxes.append(node);
      }
      node.style.cssText='left:'+x/10+'%;top:'+y/10+'%;width:'+(r-x)/10+'%;height:'+(b-y)/10+'%';
      const key=run.labels[label];
      node.firstChild.textContent=({TRAFFIC_LIGHT:'LIGHT',STOP_SIGN:'STOP',WORK_ZONE:'WORKS'})[key]||key;
    });
  }
  const activeSkills=()=>{
    const run=data[index];
    if(run.split) return run.actions[Math.min(run.steps-1,run.frames[sample][4])];
    return run.actions[run.frames[sample][5]] || run.actions[run.frames.at(-2)[5]];
  };
  function renderFrame(i,force=false) {
    const run=data[index], end=run.frames.length-1;
    sample=Math.max(0,Math.min(i,end));
    if (sample===currentFrame && !force) return;
    currentFrame=sample;
    const frame=run.frames[sample];
    const [x,y,len]=points[sample];
    $('#position').setAttribute('cx',x);
    $('#position').setAttribute('cy',y);
    $('#traveled').style.strokeDashoffset=points.at(-1)[2]-len;
    const arrived=run.split?frame[4]===run.steps:sample===end;
    if (run.split) {
      // [x, y, target bearing, target distance in cm, decision index]
      const [,,bearing,distance,step]=frame;
      $('#point-goal svg').style.transform='rotate('+bearing+'deg)';
      $('#velocity').textContent=Math.min(step+1,run.steps)+'/'+run.steps;
      $('#distance').textContent=(distance/100).toFixed(2);
    } else {
      // [x, y, speed in cm/s, route remaining in dm, mode, skills, boxes]
      const [,,v,d,m,,hits]=frame;
      $('#velocity').textContent=(v/100).toFixed(2);
      $('#distance').textContent=(d/10).toFixed(1);
      $('#mode-label').textContent=m<0?t('Goal reached','抵达终点'):t(...modes[run.modes[m]]);
      drawBoxes(run,hits);
    }
    $('#arrival').hidden=!arrived;
    seek.value=sample;
    seek.style.setProperty('--progress',sample/end*100+'%');
    const tm=clock(sample===end?run.time:sample/frameRate()*timeScale());
    $('#present').textContent=tm;
    seek.setAttribute('aria-valuetext',tm);
    const n=activeSkills().length;
    $('#frame-code span').textContent=arrived?t('Inspect final decision','查看最后一步决策'):t('Inspect '+n+' active skills','查看当前生效的 '+n+' 个技能');
  }
  function populateMoments() {
    const node=$('#moments');
    node.replaceChildren(...descriptions()[index][4].map(([s,en,cn])=>{
      const b=el('button');
      b.append(el('span','',clock(s)),el('span','',t(en,cn)),$('#frame-code .next').cloneNode(true));
      b.onclick=()=>{
        const time=s/timeScale();
        setTime(journey,time,true);
        renderFrame(frameAt(time),true);
      };
      return b;
    }));
  }
  function populateRoutes(){
    const abot=collection===1;
    $('#runs').classList.toggle('abotn',abot);
    selectIn('#replay-tabs',collection,false);
    $('#route-metric').textContent=abot?'SPL':t('Safety','安全分');
    $('#detections').hidden=abot;
    $('#point-goal').hidden=!abot;
    boxes.hidden=abot || !detections;
    $('#arrival span').textContent=abot?t('Goal reached','抵达目标'):t('Safe arrival','安全到达');
    $('#step-label').textContent=abot?t('Step ','第 '):'';
    $('#speed-unit').textContent=abot?t('',' 步'):' m/s';
    $('#goal-prefix').textContent=abot?t('','距目标 '):'';
    $('#distance-unit').textContent=abot?t('m to goal','米'):t('m left','米剩余');
    const rates=abot?[.5,1,1.5,2]:[1,3,6,9];
    $('#rate').replaceChildren(...rates.map(n=>new Option(n+'×',n)));
    $('#rate').value=speeds[collection];
    $('#routes').replaceChildren(...data.map((run,i)=>{
      const [en,cn,weather,weatherCN]=descriptions()[i];
      const btn=el('button'), image=el('img'), label=el('span');
      image.alt='';
      image.loading='lazy';
      image.src=file('assets/motion/'+run.id+'.webp');
      const detail=abot ? run.length.toFixed(1)+' m · '+run.steps+t(' steps',' 步') :
        t(weather,weatherCN)+' · '+Math.round(run.length)+' m · '+run.track;
      const value=abot?run.spl.toFixed(1).replace(/\.0$/,'')+'%':run.score;
      label.append(el('b','',t(en,cn)),el('small','',detail));
      btn.append(image,label,el('strong','',value));
      btn.setAttribute('aria-label',t(en,cn)+' · '+detail+' · '+$('#route-metric').textContent+' '+value);
      btn.onclick=()=>chooseRun(i);
      return btn;
    }));
  }
  function describeRun(){
    const run=data[index], split=run.split || 'city';
    selectIn('#routes',index,false);
    const score=$('#split-score');
    const sr=window.COCO_REPORT.results[split].find(row=>row[0]==='CoCo')[2];
    const name={city:t('Safe success','安全成功率'),outdoor:t('Outdoor SR','室外成功率'),
      indoor:t('Indoor SR','室内成功率'),poi:t('POIBench SR','POIBench 成功率')}[split];
    score.dataset.bench=split;
    $('#split-score span').textContent=name+' · '+sr.toFixed(2)+'%';
    $('#run-id').textContent=run.split?run.scene+' / '+run.task.slice(5):run.id;
    $('.replay-meta').textContent=run.split?
      t('3DGS · CoCo rerun · 0 collisions','3DGS · CoCo 复跑 · 零碰撞'):
      t('CityNav · 168 / 500 safe arrivals · 10 Hz','CityNav · 168 / 500 安全到达 · 10 Hz');
    if(run.split){
      $('#point-goal span').textContent=split==='poi'?t('Entrance point','入口坐标'):t('Point goal','目标坐标');
      $('#mode-label').textContent=t(transferRuns[index][2],transferRuns[index][3]);
    }
    populateMoments();
  }
  function selectRun(i) {
    index=i;
    selection[collection]=i;
    const run=data[i], ctl=videos.get(journey);
    ctl.name=run.id;
    journey.poster=file('assets/motion/'+run.id+'-first.webp');
    seek.max=run.frames.length-1;
    $('#duration').textContent=clock(run.time);
    describeRun();
    makeMap(run);
    renderFrame(0,true);
  }
  function chooseRun(i,group=collection) {
    journey.pause();
    if (collection!==group) {
      collection=group;
      data=collections[collection];
      populateRoutes();
    }
    selectRun(i);
    setTime(journey,0,true);
  }
  function playSplit(split) {
    const i=collections[1].findIndex(r=>r.split===split);
    if(i>=0) chooseRun(i,1);
  }
  $$('#replay-tabs button').forEach((b,i)=>b.onclick=()=>{
    if(i!==collection) chooseRun(selection[i],i);
  });
  let resumeAfterScrub=false;
  seek.onpointerdown=()=>{resumeAfterScrub=!journey.paused;};
  seek.onchange=()=>{
    if(resumeAfterScrub && Number(seek.value)<Number(seek.max)) {
      videos.get(journey).intent=true;
      sync(journey);
    }
    resumeAfterScrub=false;
  };
  seek.onpointercancel=()=>{resumeAfterScrub=false;};
  seek.oninput=()=>{
    const i=Number(seek.value);
    setTime(journey,i/frameRate(),false);
    renderFrame(i,true);
  };
  $('#rate').onchange=e=>{
    speeds[collection]=Number(e.target.value);
    journey.playbackRate=speeds[collection]/timeScale();
  };
  $('#detections').onclick=e=>{
    detections=!detections;
    pressed(e.currentTarget,detections);
    boxes.hidden=!detections;
    renderFrame(sample,true);
  };
  $('#frame-code').onclick=()=>{
    videos.get(journey).intent=false;
    journey.pause();
    const ids=activeSkills();
    code(ids,ids.at(-1));
  };
  $('#tap-run').onclick=()=>toggle(journey);
  $('#jump-run').onclick=()=>{if(journey.ended)chooseRun(0,0);else {videos.get(journey).intent=true;sync(journey,true);}};
  register(story,$('#story-toggle'),'skills');
  register(journey,$('#play-run'),data[0].id);
  register(flight,$('#flight-toggle'),'flight');
  const tour=new URLSearchParams(location.search).get('tour');
  const first=stops.find(stop=>stop.id===tour);
  if (first) {
    flight.poster=cityPoster(first);
    videos.get(flight).at=first.at;
  }
  selectRun(0);
  journey.addEventListener('ended',()=>{
    const c=videos.get(journey);
    clearTimeout(c.next);
    if (!motion.matches && wanted(journey)){
      c.next=setTimeout(()=>{
        if(!wanted(journey) || !journey.ended)return;
        if (index<data.length-1) chooseRun(index+1);
        else if (collection===0) chooseRun(0,1);
      },2400);
    }
  });

  function locale() {
    $('#flight-stops').replaceChildren(...stops.map((stop,i)=>{
      const btn=el('button',stop.map?'native-stop':'');
      const title=t(...stop.name);
      if (stop.map) {
        const image=el('img');
        image.alt='';
        image.loading='lazy';
        image.src=cityPoster(stop);
        btn.append(image,el('span','mono',stop.map));
      } else btn.append(el('span','mono',pad(i+1)));
      btn.append(el('span','stop-title',title));
      btn.setAttribute('aria-controls','flight');
      btn.title=[clock(stop.at),title,stop.map].filter(Boolean).join(' · ');
      btn.onclick=()=>chooseCity(i);
      return btn;
    }));
    loadout.forEach((b,i)=>{
      const [fn,en,cn]=clips[i];
      b.title=t(en,cn)+' · '+fn+'()';
      b.setAttribute('aria-label',b.title);
    });
    populateRoutes();
    describeRun();
    renderFrame(sample,true);
    currentShot=currentCity=-1;
    videos.forEach((c,v)=>{icon(c.button,!v.paused);paint(v);});
  }
  return {locale,suspend,resume,playSplit};
};
