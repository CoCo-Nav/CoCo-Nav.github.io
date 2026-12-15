'use strict';

// Positions are packed as four 16-bit values (X, Y, Z, material). The mesh
// and shaders are local so opening the project over file:// needs no fetch.
window.createInspector = function createInspector(mesh, t) {
  const $ = selector => document.querySelector(selector);
  const canvas = $('#robot');
  const auto = $('#autoplay');
  const hint = $('#drag-hint');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const raw = value => Uint8Array.from(atob(value), c => c.charCodeAt(0)).buffer;
  const vertices = new Int16Array(raw(mesh.positions));
  const indices = new Uint16Array(raw(mesh.indices));
  const palette = mesh.materials.map(s => {
    const n = parseInt(s.replace('!',''),16);
    return [n>>16,(n>>8)&255,n&255,s[0] === '!' ? 255 : 0];
  });
  const colors = new Uint8Array(vertices.length);
  for (let i=0; i<vertices.length; i+=4) colors.set(palette[vertices[i+3]],i);
  const gl = canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});
  let renderer;
  function setup() {
    if (!gl) return pointCloud();
    const flat = !!gl.getExtension('OES_standard_derivatives');
    const program = gl.createProgram();
    function shader(kind,source) {
      const item = gl.createShader(kind);
      gl.shaderSource(item,source);
      gl.compileShader(item);
      if (!gl.getShaderParameter(item,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(item));
      gl.attachShader(program,item);
    }
    shader(gl.VERTEX_SHADER,`
      attribute vec4 aPosition;
      attribute vec4 aColor;
      uniform vec3 uRight, uUp, uDepth, uTarget;
      uniform vec2 uScale;
      varying vec4 color;
      varying vec3 view;
      void main(){
        vec3 p = aPosition.xyz / 24576.0 - uTarget;
        view = vec3(dot(uRight,p), dot(uUp,p),dot(uDepth,p));
        color = aColor;
        gl_Position = vec4(view.xy * uScale, -0.54 * view.z, 1.0);
      }`);
    shader(gl.FRAGMENT_SHADER,(flat ? '#extension GL_OES_standard_derivatives : enable\n' : '') + `
      precision highp float;
      varying vec4 color;
      varying vec3 view;
      void main(){
        vec3 n = ` + (flat ? 'normalize(cross(dFdx(view),dFdy(view)))' : 'vec3(0.,.5,.866)') + `;
        vec3 key=normalize(vec3(-0.5,0.83,0.47));
        vec3 fill=normalize(vec3(0.6,0.35,0.35));
        vec3 warm=normalize(vec3(0.45,0.5,-0.41));
        float diffuse=0.55+max(0.,dot(key,n))*.48 + max(0.,dot(fill,n))*.22;
        float edge=pow(clamp(1.-abs(n.z),0.,1.),3.);
        vec3 h=normalize(key+vec3(0.,0.,1.));
        vec3 lum=color.rgb*vec3(0.96,1.,1.04)*diffuse;
        lum+=vec3(.8,.90,1.)*(pow(max(0.,dot(n,h)),40.)*.45+edge*.24);
        lum+=vec3(1.,.32,.07)*pow(max(0.,dot(warm,n)),3.)*.65;
        lum+=vec3(.032,.036,.038)*smoothstep(-.1,.4,view.z);
        if(color.a>.9) lum=vec3(1.,.275,.055)+.17;
        gl_FragColor=vec4(lum,1.);
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    function attribute(name,data,type,normalized) {
      const loc = gl.getAttribLocation(program,name);
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,4,type,normalized,0,0);
    }
    attribute('aPosition',vertices,gl.SHORT,false);
    attribute('aColor',colors,gl.UNSIGNED_BYTE,true);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    const [uR,uU,uD,uT,uS] = ['Right','Up','Depth','Target','Scale'].map(name=>gl.getUniformLocation(program,'u'+name));
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    return (r,u,d,target,scale) => {
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform3fv(uR,r);
      gl.uniform3fv(uU,u);
      gl.uniform3fv(uD,d);
      gl.uniform3fv(uT,target);
      gl.uniform2f(uS,scale*2/canvas.width,scale*2/canvas.height);
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    };
  }

  // On machines with hardware acceleration disabled, keep the same orbit
  // controls and draw the vertices as a depth-tested point cloud.
  function pointCloud() {
    const ctx = canvas.getContext('2d');
    let img, depths;
    return (r,u,d,target,scale) => {
      const w=canvas.width, h=canvas.height;
      if (!img || img.width!==w || img.height!==h) {
        img=ctx.createImageData(w,h);
        depths=new Float32Array(w*h);
      }
      img.data.fill(0);
      depths.fill(-10);
      const dot = Math.min(4,Math.max(2,Math.ceil(scale/250)));
      for(let k=0;k<vertices.length;k+=4) {
        const x=vertices[k]/24576-target[0],y=vertices[k+1]/24576-target[1],z=vertices[k+2]/24576-target[2];
        const a=Math.floor(w/2+scale*(r[0]*x+r[1]*y));
        const b=Math.floor(h/2-scale*(u[0]*x+u[1]*y+u[2]*z));
        if (a<0 || a>=w-dot || b<0 || b>=h-dot) continue;
        const depth=d[0]*x+d[1]*y+d[2]*z;
        const orange = colors[k]>225 && colors[k+2]<50;
        const intensity = 125+depth*100+colors[k]*.46;
        for(let i=0;i<dot;i++) for(let j=0;j<dot;j++) {
          const p=(b+i)*w+a+j;
          if (depths[p]>=depth) continue;
          depths[p]=depth;
          img.data[p*4]=orange ? 255 : intensity*.79;
          img.data[p*4+1]=orange ? 83 : intensity;
          img.data[p*4+2]=orange ? 24 : intensity*1.11;
          img.data[p*4+3]=200;
        }
      }
      ctx.putImageData(img,0,0);
    };
  }

  renderer=setup();
  const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
  const presets=[
    [.79,.17,1,0,0,.39],
    [1.23,.13,2.7,.451,0,.536],
    [.44,.35,3.05,.225,0,.723]
  ];
  const focusButtons=[...document.querySelectorAll('#parts button')];
  let current, target, playing, running=false, frame=0, previous=0, changed=true, initialView=0;
  const held=new Map();
  const refresh=()=>{
    changed=true;
    if (running && !frame) frame=requestAnimationFrame(draw);
  };
  function toggle(active) {
    playing=active;
    auto.setAttribute('aria-pressed',String(active));
    auto.querySelector('use').setAttribute('href',active?'#i-pause':'#i-orbit');
    auto.setAttribute('aria-label',active ? t('Pause rotation','暂停旋转') : t('Rotate automatically','自动旋转'));
    refresh();
  }
  function focus(i) {
    target=presets[i].slice();
    if (i===0 && initialView===1) {target[0]=1.29;target[1]=.23;}
    if (i===0 && initialView===2) {target[0]=.72;target[1]=1.05;target[2]=.88;}
    if (current) target[0]+=Math.round((current[0]-target[0])/(Math.PI*2))*Math.PI*2;
    focusButtons.forEach((btn,j)=>btn.setAttribute('aria-pressed',String(i===j)));
    $('#part-info').textContent=[
      t('CoCo uses body clearance and motion limits to decide which gaps a quadruped can cross. The model illustrates the sensor layout.',
        'CoCo 根据机身尺寸与运动限制判断哪些空隙可通行。模型用于示意四足机器人的传感器布局。'),
      t('In CityNav, the forward camera pairs RGB images with 256 × 144 metric depth. CoCo uses them to identify walkable ground and obstacles.',
        'CityNav 提供前向 RGB 图像与对齐的 256 × 144 真实尺度深度图。CoCo 据此识别可通行地面与障碍物。'),
      t('A planar scan samples 361 rays over 240°. The planner corrects for the sensor offset and retains nearby obstacles in a rolling map.',
        '平面扫描覆盖 240°，包含 361 条射线。规划器会补偿传感器偏移，并在滚动地图中保留附近障碍。')
    ][i];
    toggle(false);
    refresh();
  }
  function draw(now) {
    frame=0;
    if (!running) return;
    const dt=Math.min(60,now-previous || 16);
    previous=now;
    if (playing) target[0]+=dt*.00022;
    const f=(reduce.matches||held.size) ? 1 : 1-Math.exp(-dt*.012);
    let active=playing;
    current=current.map((v,i)=>{
      if (Math.abs(v-target[i])<.00012) return target[i];
      active=true;
      return v+f*(target[i]-v);
    });
    if (active || changed) {
      const [az,elev,zoom,x,y,z]=current;
      const a=Math.sin(az),b=Math.cos(az),c=Math.sin(elev),d=Math.cos(elev);
      const scale=Math.min(canvas.width/1.36,canvas.height/1.03)*zoom;
      renderer([-b,a,0],[-a*c,-b*c,d],[a*d,b*d,c],[x,y,z],scale);
      changed=false;
    }
    if (active) frame=requestAnimationFrame(draw);
  }
  function resize() {
    if (!running || !canvas.clientWidth) return;
    const ratio=Math.min(devicePixelRatio || 1, gl ? 2 : 1.5);
    canvas.width=Math.round(canvas.clientWidth*ratio);
    canvas.height=Math.round(canvas.clientHeight*ratio);
    refresh();
  }
  new ResizeObserver(resize).observe(canvas);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(frame);frame=0;});
  canvas.addEventListener('webglcontextrestored',()=>{renderer=setup();refresh();});
  function zoom(factor) {
    target[2]=clamp(target[2]*factor,.58,5.2);refresh();
  }
  function rotate(dx,dy) {
    toggle(false);
    target[0]+=dx;
    target[1]=clamp(target[1]+dy,-1.22,1.49);
    refresh();
  }
  auto.onclick=()=>toggle(!playing);
  $('#zoom-in').onclick=()=>zoom(1.2);
  $('#zoom-out').onclick=()=>zoom(1/1.2);
  focusButtons.forEach((b,i)=>b.onclick=()=>focus(i));
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(-e.deltaY*.0016,-.28,.28)));},{passive:false});
  canvas.onkeydown=e=>{
    const map={ArrowLeft:()=>rotate(-.13,0),ArrowRight:()=>rotate(.13,0),ArrowUp:()=>rotate(0,.10),
      ArrowDown:()=>rotate(0,-.10),'+':()=>zoom(1.15),'=':()=>zoom(1.15),'-':()=>zoom(1/1.15),' ':()=>toggle(!playing),'Home':()=>focus(0)};
    if (Object.hasOwn(map,e.key)) {e.preventDefault();map[e.key]();}
  };
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    held.set(e.pointerId,[e.clientX,e.clientY]);
    toggle(false);hint.style.opacity=0;
  };
  const span=()=>{
    const [a,b]=[...held.values()];
    return Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]));
  };
  canvas.onpointermove=e=>{
    if (!held.has(e.pointerId)) return;
    const [x,y]=held.get(e.pointerId);
    const length=held.size===2 ? span() : 0;
    held.set(e.pointerId,[e.clientX,e.clientY]);
    if (length) zoom(span()/length);
    else rotate((e.clientX-x)*.008,(e.clientY-y)*.007);
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>held.delete(e.pointerId);
  return {
    start(view) {
      running=true;initialView=view;current=null;previous=0;
      hint.textContent=t('Drag to rotate · Scroll or pinch to zoom','拖拽旋转 · 滚轮或双指缩放');
      hint.style.opacity=1;
      focus(0); current=target.slice();resize();toggle(!reduce.matches);
    },
    stop() {running=false;cancelAnimationFrame(frame);frame=0;held.clear();}
  };
};

