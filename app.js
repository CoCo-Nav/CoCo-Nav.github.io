'use strict';

(() => {
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const report = window.COCO_REPORT;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const padded = n => String(n).padStart(2, '0');
let zh = new URLSearchParams(location.search).get('lang') === 'zh';
const t = (en, cn) => zh ? cn : en;
const el = (tag, className = '', text = '') => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== '') node.textContent = text;
  return node;
};
function pressed(btn, selected) {
  btn.setAttribute('aria-pressed', String(selected));
}
function reveal(btn) {
  const row = btn.parentNode;
  if (row.scrollWidth <= row.clientWidth) return;
  const left = btn.getBoundingClientRect().left - row.getBoundingClientRect().left;
  if (left < 0 || left + btn.offsetWidth > row.clientWidth - 8)
    row.scrollBy({left:left + (btn.offsetWidth - row.clientWidth) / 2,behavior:motion.matches ? 'auto' : 'smooth'});
}
function selectIn(selector, i, scroll = true) {
  const buttons = $$(selector + ' button');
  buttons.forEach((btn, idx) => pressed(btn, idx === i));
  if (scroll && buttons[i]) reveal(buttons[i]);
}
function group(selector, names, change, numbered = false) {
  const root = $(selector);
  root.replaceChildren();
  names.forEach((name, i) => {
    const btn = el('button');
    if (numbered) btn.append(el('span','', padded(i+1)));
    btn.append(name);
    btn.onclick = () => change(i);
    root.append(btn);
  });
}
const asset = path => window.siteAsset ? window.siteAsset(path) : path;
function swapImage(node, src, alt) {
  src = asset(src);
  node.alt = alt;
  if (src === node.getAttribute('src')) return;
  node.src = src;
  node.decode().then(() => {
    if (!motion.matches && node.getAttribute('src') === src)
      node.animate([{opacity:.45,transform:'scale(1.016)'},{opacity:1,transform:'scale(1)'}],{duration:390,easing:'ease-out'});
  }).catch(() => {});
}
function swipe(node, step) {
  let start;
  node.addEventListener('touchstart', e => {
    start = e.touches.length === 1 && !e.target.closest('button') ? e.touches[0] : null;
  },{passive:true});
  node.addEventListener('touchend', e => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
    start = null;
  },{passive:true});
}

// Section navigation.
const nav = $('#topbar');
$('#stage').setAttribute('role','group');
const anchors = $$('#nav a');
const sections = anchors.map(a => $(a.hash));
function scrollState() {
  nav.classList.toggle('scrolled',scrollY > 20);
  let i = sections.findLastIndex(s => s.getBoundingClientRect().top <= innerHeight * .34);
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) i = sections.length - 1;
  if (i < 0 || anchors[i].hasAttribute('aria-current')) return;
  anchors.forEach(a => a.removeAttribute('aria-current'));
  anchors[i].setAttribute('aria-current','location');
}
window.addEventListener('scroll',scrollState,{passive:true});
window.addEventListener('resize',scrollState);
window.addEventListener('load',scrollState);
function menu(open) {
  nav.classList.toggle('open',open);
  $('#menu').setAttribute('aria-expanded', String(open));
}
$('#menu').onclick = () => menu(!nav.classList.contains('open'));
document.addEventListener('click',e => {
  if (!e.target.closest('#menu') && nav.classList.contains('open')) menu(false);
});
window.addEventListener('keydown',e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {menu(false);$('#menu').focus();}
});
// Each entry is a recorded input to the same policy. The focal skill can be
// refined or overridden by other active skills, so the readouts use final values.
const encounters = [
 ['overtake','Slow walker','慢行路人','Pass with room.','留出超越空间。',
  'CoCo moves left to overtake a slower walker and eases off as the gap narrows.',
  'CoCo 从左侧超越慢行者，靠近时减速。'],
 ['group','Group','交谈人群','Go around the group.','绕开交谈的人群。',
  'CoCo takes the outside edge of the group, leaving room for the conversation.',
  'CoCo 沿外侧绕行，给交谈者留出空间。'],
 ['cyclist','Cyclist','横穿骑行者','Let the cyclist pass.','让骑行者先行。',
  'A cyclist cuts across the route. Two skills bring CoCo to a stop.',
  '骑行者横穿前方，两项技能同时生效，机器人停车让行。'],
 ['crossing','Red light','红灯路口','Wait behind the line.','停在停止线后。',
  'The line is 1.87 m ahead. The red light sets the speed limit to zero.',
  '红灯亮起，CoCo 在距停止线 1.87 米处将限速降为零。'],
 ['clutter','Obstacles','占道障碍','Pass on the right.','沿空隙绕行。',
  'Boxes block the sidewalk. CoCo slows and takes the gap on the right.',
  '纸箱挡住人行道，CoCo 减速，从右侧空隙通过。']
];
let caseId = 0;
function chooseCase(i) {
  caseId = (i + encounters.length) % encounters.length;
  const [file, en, cn, action, actionCN, why, whyCN] = encounters[caseId];
  const sample = report.probes[caseId];
  selectIn('#cases',caseId);
  swapImage($('#case-img'),'assets/skills/skill_' + file + '.webp',t(en,cn));
  $('#case-action').textContent = t(action,actionCN);
  $('#case-why').textContent = t(why,whyCN);
  $('#case-count').textContent = t(sample.active.length + ' active skills',sample.active.length + ' 项技能生效');
  $('#speed').textContent = sample.speed.toFixed(2);
  $('#radius').textContent = sample.radius.toFixed(2);
  $('#bias').textContent = (sample.bias > 0 ? '+' : '') + sample.bias.toFixed(2);
}
swipe($('.lab-visual'),delta => chooseCase(caseId+delta));

const skillChinese = {
  10:'沿路线巡航，根据前方净空逐渐降低速度，在终点平稳停靠。',
  15:'根据道路几何形状和行人密度，在集市、学校、广场和拥挤通道内限制速度。',
  18:'在 A、B 类引导下，确认远离机动车道且通道足够宽时，允许在安全可行域内小幅调整路线。',
  20:'以建筑外立面为参照，沿人行道行进，抑制向开阔机动车道的偏移。',
  22:'根据前向相机中沥青和铺装路面的差异，将路径调整到人行道一侧。',
  24:'前方出现机动车时扩大安全余量，逐步减速并保持在人行道上。',
  25:'用实时观测构建二维占据图，结合五级语义代价进行 A* 规划，保留狭窄门洞并抑制回退。',
  26:'为近墙和可通行区域边缘留出安全余量，同时避免为绕开行人而进入机动车道。',
  28:'从相机图像中定位斑马线条纹，引导机器人向条纹中心靠拢。',
  29:'结合五级语义分割和深度测量评估地面通行性，优先沿人行道和斑马线移动，避开草地和花坛。',
  30:'结合道路语义、近处白色条纹和路缘信息，区分人行道、斑马线与路口机动车道。',
  31:'检测近处大于 24° 的路径折角，降低速度并缩短前视距离，避免切入相邻车道。',
  32:'抓地力下降、激光雷达严重丢点或定位丢失时，降低巡航速度并扩大安全余量。',
  33:'检测重复绕行和过大的绕路比例，增加重访代价，使机器人更坚定地沿脱困路径行进。',
  36:'在急转弯前逐渐减速，缩短前视距离。',
  38:'用激光雷达搜索前方 6 至 14 米的可行通道，提前绕开死路、花坛和建筑。',
  40:'结合近处与远处的激光雷达扫描，提前识别占道物，在不越过路缘的前提下绕行。',
  44:'接近视线受阻的拐角或停放的厢式货车时谨慎减速。',
  46:'在狭窄门洞和家具间保持居中，抑制随机横向偏移。',
  47:'在接近室内目标时进入精细控制，结合近距离激光测量避免碰墙。',
  56:'发现横穿前方的行人时逐步减速或暂停，让对方先通过。',
  60:'遇到迎面而来的行人时提前靠右，必要时从更宽且安全的一侧通过。',
  64:'超越前方较慢的同行者时拉开横向距离，避免贴身尾随。',
  68:'在机器人局部坐标系中预测行人路径，在进入冲突区域前让行。',
  70:'当身侧行人向内靠近时留出肩部空间，并保持已有的让行约束。',
  72:'绕开交谈人群，遇到并排行走的行人时保持从同一侧通过。',
  76:'在 9.5 米范围内关注快速骑行者。遇到迎面骑行者时侧移，遇到横穿骑行者时让行。',
  82:'根据视觉检测到的路锥与围挡、前方净空和可用的语义提示选择安全绕行的一侧。',
  83:'根据预测间距、地面风险和绕行侧的连续性选择通道。',
  84:'行人移动导致所有通道都过窄时暂停，获得新观测后重新评估。',
  90:'综合信号灯、停车标志与横向车流，保留因行人或路缘触发的停车约束。',
  95:'检测持续摆动和重复绕路，在远离行人与机动车道的安全区域内选择新的脱困方向。',
  96:'沿传感器地图上的 A* 绕行路径移动，必要时原地转向，脱离墙角和多房间死路。',
  100:'制动时转离侧方的静止障碍，确认行人已位于肩部后方后才允许短距离拉开间隔。'
};

let priority, activeIds;
function showSource(n) {
  priority = n;
  const skill = report.skills.find(s => s.priority === n);
  $('#skill-select').value = n;
  $('#priority').textContent = t('Priority ','优先级 ') + n;
  $('#desc').textContent = zh ? (skillChinese[n] || skill.description) : skill.description;
  const code = $('#source');
  code.replaceChildren();
  const tokens = /("[^"\n]*"|'[^'\n]*'|\b(?:if|elif|return|def|not|in|and|for|else|or|is|import|from|break|continue)\b|\b(?:\d+\.?\d*|True|False|None)\b|\b\w+(?=\())/g;
  skill.source_code.split(tokens).forEach((part,i) => {
    if (i%2 === 0) { code.append(part);return; }
    const cls = /^['"]/.test(part) ? 'string' : /^(?:\d|True|False|None)/.test(part) ? 'literal'
      : /^(?:if|elif|return|def|not|in|and|for|else|or|is|import|from|break|continue)$/.test(part) ? 'keyword' : 'func';
    code.append(el('span',cls,part));
  });
  code.parentNode.scrollTo(0,0);
}
function showLibrary(activeOnly, n, ids=report.probes[caseId].active) {
  activeIds = ids;
  const sample = {active:ids,focus:ids.at(-1)};
  const list = report.skills.filter(s => !activeOnly || sample.active.includes(s.priority));
  selectIn('#scope',activeOnly ? 0 : 1);
  $('#scope button').textContent = t('Active ','当前生效 ') + '(' + sample.active.length + ')';
  $('#skill-select').replaceChildren(...list.map(s => new Option(s.name,s.priority)));
  showSource(list.some(s => s.priority === n) ? n : sample.focus);
}
$('#skill-select').onchange = e => showSource(Number(e.target.value));
$$('#scope button').forEach((btn,i) => btn.onclick = () => showLibrary(i === 0,priority,activeIds));
$('#inspect').onclick = () => {showLibrary(true,report.probes[caseId].focus);openDialog('library');};

// CityNav style studies are illustrative renders separate from the simulator film.
const styles = [
 ['rainy_night','Rainy night','雨夜'],['golden_hour','Golden hour','金色黄昏'],
 ['morning_mist','Morning mist','晨雾'],['daylight','Daylight','晴天'],
 ['after_rain','After rain','雨后'],['midday','Midday','正午'],
 ['overcast','Overcast','阴天'],['blue_hour','Blue hour','暮蓝时刻'],
 ['light_snow','Light snow','小雪'],['dry_night','Clear night','晴夜']
];
let weather = 0;
const styleSrc = i => 'assets/citynav/style_' + styles[i][0] + '.webp';
function makeWeather() {
  const thumbs = styles.map((s,i) => {
    const btn = el('button');
    const name = t(s[1],s[2]);
    btn.title = name;
    btn.setAttribute('aria-label',name);
    const image = new Image();
    image.loading = 'lazy';
    image.alt = '';
    image.src = asset(styleSrc(i).replace('citynav/', 'citynav/thumbs/'));
    btn.append(image);
    btn.onclick = () => setWeather(i);
    return btn;
  });
  $('#styles').replaceChildren(...thumbs);
  setWeather(weather);
}
function setWeather(i) {
  weather = (i + styles.length) % styles.length;
  const value = t(styles[weather][1],styles[weather][2]);
  swapImage($('#weather-image'),styleSrc(weather),value);
  $('#weather-title').textContent = value;
  $('#weather-num').textContent = padded(weather+1) + ' / ' + styles.length;
  selectIn('#styles',weather);
}
$('#prev-style').onclick = () => setWeather(weather-1);
$('#next-style').onclick = () => setWeather(weather+1);
swipe($('.panorama'),delta => setWeather(weather+delta));


// Compare the same cohort across metrics. The matched Track A runs have their own rows.
const benches = ['city','sparse','outdoor','indoor','poi'];
const definitions = {
  city: ['CityNav','CityNav','CityNav',500,
    '32 held-out districts. Goal policies receive sparse goals throughout. Other policies use the assigned route guidance.',
    '测试涵盖 32 个留出街区。Goal 类方法全程使用稀疏目标，其余方法使用各路线指定的引导。'],
  sparse: ['Track A','稀疏引导 A','CityNav · Track A',235,
    'With identical sparse goals, CoCo finishes 82 routes safely and FlowPilot finishes 22.',
    '在相同的稀疏目标引导下，CoCo 安全到达 82 次，FlowPilot 为 22 次。'],
  outdoor: ['PointBench outdoor','PointBench 室外','ABotN-Bench · Outdoor',225,
    'Reconstructed streets. Stop within 0.5 m of the goal, with at most two collision steps. Baselines from the ABot-N1 study.',
    '在重建街道中，机器人需停在目标 0.5 米内，最多允许两个碰撞步。对比方法数据引自 ABot-N1 论文。'],
  indoor: ['PointBench indoor','PointBench 室内','ABotN-Bench · Indoor',240,
    'Reconstructed interiors. Stop within 0.5 m of the goal without a collision. Baselines from the ABot-N1 study.',
    '在重建室内场景中，机器人需停在目标 0.5 米内，且无碰撞。对比方法数据引自 ABot-N1 论文。'],
  poi: ['POIBench','POIBench','ABotN-Bench · POIBench',163,
    'CoCo receives the entrance coordinates. ABot-N1 uses the storefront name and three camera views. Success requires stopping within 2 m of the entrance.',
    'CoCo 接收入口坐标，ABot-N1 使用店名和三视角图像。停在入口 2 米内记为成功。']
};
let bench = 'city', metric = 0, expanded = false;
const sampleSet = new Set(['CoCo','ORCA','DWA','FlowPilot']);
function selectBench(index) {
  bench = benches[index];
  expanded = false;
  metric = 0;
  drawChart();
}
function drawChart() {
  const city = bench === 'city' || bench === 'sparse';
  const labels = [city ? t('Safe success rate','安全成功率') : t('Success rate','成功率'),
    t('Success weighted by path length','路径长度加权成功率'),t('Collision rate','碰撞率'),t('Time per decision','单步计算时间')];
  const details = [
    city ? t('A safe arrival requires all checkpoints in order, an on-time finish, no critical event and a safety score of at least 70/100.',
      '安全到达要求按序经过所有检查点、按时到达终点、无严重事件，且安全分不低于 70 分。')
      : t('CoCo uses the same 34 CityNav skills for transfer.',
       '迁移评测沿用 CityNav 的 34 项技能。'),
    t('SPL discounts successful journeys by the ratio of reference length to distance traveled, capped at one. Failed journeys contribute zero.',
      'SPL 按参考路径长度与实走距离之比对成功行程加权，权重上限为 1，失败行程贡献为零。'),
    t('Share of routes with at least one collision.',
      '碰撞率为至少发生一次碰撞的行程占比。'),
    t('Mean computation time per control step, averaged across routes.',
      '先计算每条路线的单步平均计算耗时，再对路线取平均。')
  ];
  const def = definitions[bench];
  const metrics = bench === 'city' ? [0,1,2,3] : bench === 'sparse' ? [0,1,3] : [0,1];
  const key = metrics.join();
  if ($('#metrics').dataset.indices !== key || $('#metrics').dataset.lang !== document.documentElement.lang) {
    group('#metrics',metrics.map(i => ['SR','SPL',t('Collisions','碰撞'),'ms'][i]),i => {
      metric = metrics[i];
      drawChart();
    });
    $('#metrics').dataset.indices = key;
    $('#metrics').dataset.lang = document.documentElement.lang;
  }
  selectIn('#metrics',metrics.indexOf(metric));
  selectIn('#datasets',benches.indexOf(bench));
  $('#bench-name').textContent = def[2] + '  /  ' + def[3] + t(' tasks',' 项任务');
  $('#metric-name').textContent = labels[metric] + (metric > 1 ? ' ↓' : ' ↑');
  $('#bench-note').textContent = t(def[4], def[5]);
  $('#metric-note').textContent = details[metric];
  let rows = [...report.results[bench]];
  const total = rows.length;
  if (bench === 'city' && !expanded) {
    rows = rows.filter(([name,mode]) => sampleSet.has(name) || name === 'Qwen3.8-27B' ||
      (name === 'Qwen3.5-4B' && mode === 'Plan'));
  }
  const poi = bench === 'poi';
  $('#poi-next').hidden = !poi;
  $('#city-links').hidden = !city;
  $('#transfer-links').hidden = city;
  if (!city) {
    $('#watch-split span').textContent = t('Watch the ' + ({outdoor:'street crossing',indoor:'apartment run',poi:'storefront approach'})[bench], '回看' + ({outdoor:'路口通行',indoor:'室内穿行',poi:'店铺入口'})[bench] + '案例');
  }
  if (poi) {
    const citation = el('a', '', t('ABot-N1, Table 5','ABot-N1 表 5'));
    citation.href = 'https://arxiv.org/abs/2607.10383';
    citation.target = '_blank';
    citation.rel = 'noopener';
    $('#metric-note').replaceChildren(t('Baseline results from ', '对照结果引自 '),citation,
      t('. † denotes the single-task model.', '。† 为单任务模型。'));
  }
  const direction = metric > 1 ? 1 : -1;
  const index = metric+2;
  rows.sort((a,b) => direction * (a[index]-b[index]));
  const peak = Math.max(...rows.map(r => r[index]));
  const bound = city ? Math.ceil(peak / 10)*10 : 100;
  const chart = $('#chart');
  const elements = rows.map(row => {
    const [name,mode] = row;
    const item = el('div','chart-row' + (name === 'CoCo' ? ' ours' : ''));
    const label = el('div','',name);
    if (mode) label.append(el('small','',mode));
    if (poi && name === 'CoCo') label.append(el('small','input-tag',t('Point goal','入口坐标')));
    if (poi && name === 'ABot-N1') label.append(el('small','input-tag',t('Store name','店名')));
    const bar = el('div','bar');
    const fill = el('div');
    fill.style.width = row[index] / bound * 100 + '%';
    bar.append(fill);
    item.append(label,bar,el('strong','',row[index].toFixed(2) + (metric === 3 ? ' ms' : '%')));
    return item;
  });
  chart.replaceChildren(...elements);
  const expand = $('#expand-rows');
  expand.hidden = bench !== 'city';
  expand.setAttribute('aria-expanded',String(expanded));
  expand.querySelector('span').textContent = expanded ? t('Show selected policies','收起对比')
    : t('Show all ' + total + ' runs','展开全部 ' + total + ' 组实验');
}
$('#expand-rows').onclick = () => {
  expanded = !expanded;drawChart();
  if (!expanded && $('#datasets').getBoundingClientRect().top < 0) $('#datasets').scrollIntoView();
};
$$('[data-bench]').forEach(a => a.onclick = () => selectBench(benches.indexOf(a.dataset.bench)));

function script(path) {
  return new Promise((resolve,reject) => {
    const node = document.createElement('script');
    node.src = path;
    node.onload = resolve;
    node.onerror = reject;
    document.head.append(node);
  });
}
let inspector;
let modelReady;
const model = $('#model');
async function openDialog(id) {
  const dialog = $('#'+id);
  dialog.showModal();
  showcase.suspend();
  if (id === 'model') {
    $('#drag-hint').textContent = t('Loading geometry…','正在载入三维模型…');
    try {
      if (!modelReady) modelReady = window.COCO_MESH && window.createInspector ? Promise.resolve() : Promise.all([script('assets/hero/quadruped.js'),script('inspector.js')]);
      await modelReady;
      if (!inspector) inspector = window.createInspector(window.COCO_MESH,t);
      if (model.open) inspector.start(0);
    } catch (e) {
      modelReady = null;
      $('#drag-hint').textContent = t('Model unavailable. Close and try again.','未能载入模型，请关闭后重试。');
      console.error(e);
    }
  }
}
const showcase = window.initShowcase({$, $$, t, pressed, selectIn, el, motion, swipe,
  code(ids,n) { showLibrary(true,n,ids);openDialog('library'); }
});
$('#watch-split').onclick = () => showcase.playSplit(bench);
const game = window.createChallenge({$, $$, t, pressed, selectIn, el, motion, suspend:showcase.suspend, resume:showcase.resume});
$$('dialog').forEach(dialog => dialog.addEventListener('close',showcase.resume));
model.addEventListener('close',() => inspector?.stop());
$$('[data-open]').forEach(btn => btn.onclick = () => {
  if (btn.id === 'all-skills') showLibrary(false,10);
  openDialog(btn.dataset.open);
});
$$('[data-close]').forEach(btn => btn.onclick = () => btn.closest('dialog').close());
$$('dialog').forEach(dialog => dialog.addEventListener('click',e => {
  if (e.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
}));
$$('[data-copy]').forEach(btn => btn.onclick = async () => {
  const source = $('#'+btn.dataset.copy);
  let success = false;
  try {await navigator.clipboard.writeText(source.textContent); success = true;}
  catch {
    const selection = getSelection();
    selection.selectAllChildren(source);
    success = document.execCommand('copy');
    if (success) selection.removeAllRanges();
  }
  $('#status').textContent = success ? t('Copied','已复制') : t('Selected for copying','已选中，请复制');
  const icon = btn.querySelector('use');
  icon.setAttribute('href', success ? '#i-check' : '#i-copy');
  btn.classList.toggle('copied',success);
  clearTimeout(btn.timer);
  btn.timer = setTimeout(() => {
    btn.classList.remove('copied'); icon.setAttribute('href','#i-copy');$('#status').textContent='';
  },1700);
});

const translations = $$('[data-zh]').map(node => [node,node.textContent]);
const arias = $$('[data-aria-zh]').map(node => [node,node.getAttribute('aria-label')]);
function localize() {
  document.documentElement.lang = t('en','zh-CN');
  document.title = t('CoCo — Code of Conduct','CoCo — 面向具身城市导航的纯代码策略');
  translations.forEach(([node,en]) => node.textContent = t(en,node.dataset.zh));
  arias.forEach(([node,en]) => node.setAttribute('aria-label',t(en,node.dataset.ariaZh)));
  $('#language span').textContent = t('中文','EN');
  $('#language').setAttribute('aria-label',t('切换为中文','Switch to English'));
  showcase.locale();
  game.locale();
  group('#cases',encounters.map(c => t(c[1],c[2])),chooseCase,true);
  chooseCase(caseId);
  makeWeather();
  group('#datasets',benches.map(key => t(...definitions[key])),selectBench);
  drawChart();

  scrollState();
}
$('#language').onclick = () => {
  zh = !zh;
  localize();
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    if (zh) url.searchParams.set('lang','zh');
    else url.searchParams.delete('lang');
    history.replaceState(null,'',url);
  }
};
localize();
})();

