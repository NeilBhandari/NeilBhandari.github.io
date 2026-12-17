const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x,lo,hi) => Math.max(lo,Math.min(hi,x));

function reveal(element, delay) {
  element.animate([
    {opacity:0,translate:'0 15px'}, {opacity:1,translate:'0 0'}
  ], {duration:520,delay,fill:'backwards',easing:'cubic-bezier(.18,.78,.28,1)'});
}

const headings = new IntersectionObserver(entries=>{
  for (const {target,isIntersecting} of entries) {
    if (!isIntersecting) continue;
    headings.unobserve(target);
    if (!reduced.matches) {
      const timing = [0,90,460,595,665];
      target.querySelectorAll('.eyebrow, h2, .project-copy, .project-actions a')
        .forEach((part,i)=>reveal(part,timing[i]));
      target.closest('.project').dataset.headlineAt = performance.now();
    }
  }
});
document.querySelectorAll('.project-heading').forEach(header=>headings.observe(header));

function setupSkyline() {
  const view = document.querySelector('.city-view');
  const demo = view.closest('.river-demo');
  const canvas = view.querySelector('canvas');
  const hint = document.querySelector('.sky-help');
  const presets = [...view.querySelectorAll('[data-phase]')];
  const cycle = view.querySelector('.cycle');
  const hours = [12,18,22,27,30];
  const initialAngle = .047;
  let rendering, started = false, visible = false, request = 0, last = 0, runningTime = 0;
  let paused = reduced.matches, phase = 0, seek = null, highlight = 0;
  let angle = initialAngle, lift = 0, targetAngle = angle, targetLift = 0, drag;

  function updateCycle() {
    cycle.setAttribute('aria-label', paused ? 'Play lighting loop' : 'Pause lighting loop');
    cycle.toggleAttribute('data-paused',paused);
  }
  function queue() {
    if (rendering && visible && !document.hidden && !request) request = requestAnimationFrame(frame);
  }
  function resize() {
    if (!rendering) return;
    rendering.resize(view.clientWidth,view.clientHeight);
    queue();
  }
  function frame(now) {
    request = 0;
    if (!visible || document.hidden) { last = 0; return; }
    const dt = last ? Math.min(now-last,120) : 0;
    const moving = Math.abs(targetAngle-angle) > .0001 || Math.abs(targetLift-lift) > .04;
    if (!moving && !seek && dt && dt < 1000/25) { queue(); return; }
    last = now;
    runningTime += dt;
    const ease = reduced.matches ? 1 : 1-Math.exp(-dt/72);
    angle = moving ? angle + (targetAngle-angle)*ease : targetAngle;
    lift = moving ? lift + (targetLift-lift)*ease : targetLift;
    if (seek) {
      seek.elapsed += dt;
      const t = reduced.matches ? 1 : Math.min(1,seek.elapsed/1100);
      phase = seek.start + seek.delta*t*t*(3-2*t);
      if (t===1) seek = null;
    } else if (!paused) phase += dt / 12000;
    phase = (phase+4)%4;
    const index = Math.floor(phase);
    const f = (phase-index);
    const hour = hours[index] + (hours[index+1]-hours[index])*f*f*(3-2*f);
    const active = seek ? seek.index : Math.round(phase)%4;
    if (highlight !== active) {
      highlight = active;
      presets.forEach((button,i)=>button.setAttribute('aria-pressed',String(i === active)));
    }
    const backdrop = rendering.draw(angle,lift,hour,runningTime);
    if (backdrop) {
      demo.style.setProperty('--river-rim',backdrop.rim);
      demo.style.setProperty('--river-sky',backdrop.sky);
    }
    if (!view.hasAttribute('data-ready')) view.dataset.ready = '';
    if (moving || seek || !paused) queue();
    else last = 0;
  }

  cycle.addEventListener('click',()=>{
    paused = !paused;
    updateCycle();
    queue();
  });
  reduced.addEventListener('change',()=>{
    paused = reduced.matches;
    updateCycle();
    queue();
  });
  presets.forEach((button,index)=>button.addEventListener('click',()=>{
    let delta = index-phase;
    if (delta>2) delta-=4;
    if (delta< -2) delta+=4;
    seek = {start:phase,delta,index,elapsed:0};
    queue();
  }));
  function reset() {
    targetAngle = initialAngle+Math.round((angle-initialAngle)/(Math.PI*2))*Math.PI*2;
    targetLift = 0;
    queue();
  }
  view.querySelector('.city-reset').addEventListener('click',reset);
  canvas.addEventListener('keydown', e=>{
    if (e.key==='Home') reset();
    else if (e.key==='ArrowLeft') targetAngle -= .15;
    else if (e.key==='ArrowRight') targetAngle += .15;
    else if (e.key==='ArrowUp') targetLift = Math.min(300,targetLift+40);
    else if (e.key==='ArrowDown') targetLift = Math.max(0,targetLift-40);
    else return;
    e.preventDefault();
    queue();
  });
  canvas.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId,x:e.clientX,y:e.clientY,angle,lift};
  });
  canvas.addEventListener('pointermove',e=>{
    if (e.pointerId !== drag?.id) return;
    targetAngle = drag.angle + (e.clientX-drag.x)*3.7/view.clientWidth;
    if (e.pointerType!=='touch') targetLift = clamp(drag.lift+(e.clientY-drag.y)*1.15,0,300);
    queue();
  });
  canvas.addEventListener('lostpointercapture',()=>{drag = null;});
  updateCycle();
  new ResizeObserver(resize).observe(view);
  document.addEventListener('visibilitychange',()=>{ last=0; queue(); });
  new IntersectionObserver(async ([entry])=>{
    visible = entry.isIntersecting;
    if (!visible) return;
    if (!started) {
      started = true;
      try {
        const {createSkyline} = await import('./assets/projects/skyline.js');
        rendering = await createSkyline(canvas);
        resize();
      } catch (error) {
        console.warn('RiverGlass preview:', error);
        hint.textContent = 'Chicago River · Looking west';
        canvas.removeAttribute('tabindex');
      }
    }
    last = 0;
    queue();
  },{rootMargin:'160px 0px'}).observe(view);
}
setupSkyline();

// The two diagrams illustrate the sample runs in CyberShell's orbit-api documentation.
// Positions are grid coordinates. Checkpoints are percentages of the condensed replay.
const workflow = [
  ['Inventory','Snapshot','Collects the source files from orbit-api and records a hash for each one.', '4 files in the sample repository',0,0,0,5],
  ['Local checks','4 findings','Checks the snapshot with local rules before asking the model to review it.', '4 findings sent for review',0,2,5,10],
  ['Orchestrator','5.0 s','Assigns the review to three specialists. They can work in parallel on the same snapshot.', 'QA · Security · Dependency',1,1,10,27],
  ['QA','8.6 s','Checks edge cases and generates tests. An order of exactly $100 misses its 10% discount.', 'basket.py · Discount threshold',2,0,27,57],
  ['Security','4.0 s','Reviews the source for security concerns and sends supporting excerpts to the verifier.', 'Runs alongside QA',2,1,27,41],
  ['Dependency','4.4 s','Reviews the project’s package list and checks the dependencies used by the app.', 'requirements.txt',2,2,27,43],
  ['Verification','10.3 s','Checks each claim against the source. Confirms the discount bug and dismisses a false alarm about test coverage.', 'Independent evidence review',3,1,57,84],
  ['Follow-up','4.5 s','The security agent takes a second look at the evidence requested during verification.', 'Security · Second pass',4,0,84,98],
  ['Report','6 findings','Brings the evidence together for the developer to review before applying any suggested changes.', '9 tasks · 6 findings',4,2,98,100],
];
const files = [
  ['test_basket.py','Python','Imports basket.py to test how the sample shopping cart handles discounts.', 'Imports basket.py · Line 1',0,0],
  ['basket.py','Python','The local checks flagged a mutable default argument and a duplicate dictionary key.', '2 findings · Imported by test_basket.py',1,0],
  ['requirements.txt','Manifest','Lists the Python packages used by the sample app.', '1 local finding',0,1],
  ['settings.py','Python','Holds application settings. This file has no local imports in the sample graph.', '1 local finding',1,1],
];
const links = [[0,1],[1,2],[2,3],[2,4],[2,5],[3,6],[4,6],[5,6],[6,7],[6,8],[7,8]];
const compactSlots = [[0,0],[2,0],[1,1],[0,2],[1,2],[2,2],[1,3],[0,4],[2,4]];
const glyphs = [
  'M3 7h7l2 2h9v11H3zM4 7V4h6l2 3',
  'M9 5h12M9 12h12M9 19h12M2 5l1 1 2-2m-3 8 1 1 2-2m-3 8 1 1 2-2',
  'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
  'M9 3h6m-5 0v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8',
  'M4 5l8-3 8 3v6q0 6-8 11-8-5-8-11zM8 12l3 3 5-6',
  'M12 2 2 7v10l10 5 10-5V7zM2 7l10 5 10-5M12 12v10M7 5l10 5',
  'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12l3 3 7-7',
  'M17 17l5 5M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0M7 11l2 2 5-5',
  'M5 2h10l4 4v16H5zM14 2v6h5M9 12h6M9 16h6'
];

// Track the stationary stage, not the transformed panel. The cursor can move
// across the title and margins without losing the perspective effect.
function setupPerspective(stage,panel) {
  const section=stage.closest('.project');
  let visible=false, frame=0, last=0, pointer=null, held=false;
  let pitch=0, yaw=0, depth=0, x=0, y=0;
  const schedule=()=>{
    if(visible && !frame && !held && !reduced.matches) frame=requestAnimationFrame(draw);
  };
  function draw(now) {
    frame=0;
    if (!visible || held || reduced.matches) return;
    const r=stage.getBoundingClientRect();
    const height=window.innerHeight;
    const width=window.innerWidth;
    // The front edge projects outward at first. As the reader scrolls down,
    // bring the graph up to eye level and give it more space for inspection.
    const progress=clamp((r.top+r.height/2-height/2)/(height*.47),0,1);
    const distance=progress*progress*(3-2*progress);
    const landscape=clamp((r.width-480)/430,0,1);
    const cursor=pointer && section.getBoundingClientRect();
    const over=cursor && pointer.y>=cursor.top && pointer.y<=cursor.bottom;
    const px=over ? clamp(2*pointer.x/width-1,-1,1) : 0;
    const py=over ? clamp(2*pointer.y/height-1,-1,1) : 0;
    const lean=(7+8*landscape)*distance;
    const targetPitch=2+8*landscape+lean-py*(1+5*landscape);
    const targetYaw=px*6.5*landscape;
    const k=last ? 1-Math.exp(-Math.min(now-last,64)/115) : 1;
    pitch+=(targetPitch-pitch)*k;
    yaw+=(targetYaw-yaw)*k;
    depth+=(distance-depth)*k;
    x+=(px-x)*k;
    y+=(py-y)*k;
    const scale=1-(.035+.065*landscape)*depth;
    const dx=x*15*landscape;
    const dy=-depth*(11+22*landscape)+y*6*landscape;
    panel.style.transform='translate3d('+dx+'px,'+dy+'px,0) rotateZ('+yaw*.068+'deg) '+
      'rotateY('+yaw+'deg) rotateX('+pitch+'deg) scale3d('+scale+','+scale+','+scale+')';
    panel.style.setProperty('--glow-x',50+x*49+'%');
    panel.style.setProperty('--glow-y',40+y*58+'%');
    last=now;
    if (Math.abs(pitch-targetPitch)+Math.abs(yaw-targetYaw)+Math.abs(distance-depth)+
        Math.abs(x-px)+Math.abs(y-py)>.001) schedule();
  }
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    last=0;
    schedule();
  },{rootMargin:'140px 0px'}).observe(stage);
  // Avoid a jump from a cold start when the pointer moves after a pause.
  function move() {
    if (last && !frame) last=performance.now()-12;
    schedule();
  }
  function clear() { pointer=null; move(); }
  window.addEventListener('scroll',move,{passive:true});
  window.addEventListener('resize',move);
  window.addEventListener('pointermove',e=>{
    if (e.pointerType!=='mouse' || e.buttons || held) return;
    pointer={x:e.clientX,y:e.clientY};
    move();
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',clear);
  window.addEventListener('blur',()=>{held=false;clear();});
  panel.addEventListener('pointerdown',()=>{held=true;});
  const release=()=>{if(held) {held=false;move();}};
  window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',release);
  section.addEventListener('keydown',clear);
  reduced.addEventListener('change',()=>{
    panel.style.removeProperty('transform');
    panel.style.removeProperty('--glow-x');
    panel.style.removeProperty('--glow-y');
    last=0;
    clear();
  });
}

function setupDashboard() {
  const stage = document.querySelector('.shell-stage');
  const panel = stage.querySelector('.dashboard');
  const graph = panel.querySelector('.graph');
  const tabs = [...panel.querySelectorAll('.dash-tabs button')];
  const inspector = panel.querySelector('.inspector');
  const counts = panel.querySelector('.dash-counts');
  const timeline = panel.querySelector('.review-timeline');
  const slider = timeline.querySelector('input');
  const play = timeline.querySelector('button');
  const time = timeline.querySelector('output');
  setupPerspective(stage,panel);
  let items = workflow, nodes = [], edges = [], active = -1, highlighted = -1;
  let percent = 100, running = false, inView = false, raf = 0, lastTick = 0;
  let introPending = !reduced.matches, introPlaying = false, introStart = 0;
  const isFiles = () => items === files;

  // Hover previews a node. Clicking keeps it selected when the pointer leaves.
  function highlight(index) {
    if (highlighted === index) return;
    highlighted = index;
    const [name,, explanation, detail] = items[index];
    nodes.forEach((node,i)=>node.toggleAttribute('data-highlight',i===index));
    edges.forEach(({path,from,to})=>path.classList.toggle('linked',from===index || to===index));
    inspector.innerHTML = '<small>'+(isFiles()?'File':'Task')+' inspector</small><h3>'+name+'</h3><p>'+explanation+'</p><div>'+detail+'</div>';
  }
  function inspect(index) {
    if (active !== index) {
      active = index;
      nodes.forEach((node,i)=>node.setAttribute('aria-pressed',String(i===index)));
    }
    highlight(index);
  }

  function connect() {
    const compact = !isFiles() && graph.clientWidth < 545;
    graph.classList.toggle('compact',compact);
    items.forEach((item,i)=>{
      const [col,row] = compact ? compactSlots[i] : item.slice(4,6);
      nodes[i].style.gridArea = (row+1)+' / '+(col+1);
    });
    // Work in local layout coordinates so the perspective tilt never pulls a line off its node.
    for (const {path,from,to} of edges) {
      const a=nodes[from], b=nodes[to];
      const ax=a.offsetLeft+a.offsetWidth/2, ay=a.offsetTop+a.offsetHeight/2;
      const bx=b.offsetLeft+b.offsetWidth/2, by=b.offsetTop+b.offsetHeight/2;
      const vertical = compact ? by!==ay : ax===bx;
      const dx = vertical ? 0 : (bx-ax)*.54;
      const dy = vertical ? (by-ay)*.54 : 0;
      path.setAttribute('d','M'+ax+','+ay+' C'+(ax+dx)+','+(ay+dy)+' '+(bx-dx)+','+(by-dy)+' '+bx+','+by);
    }
  }

  function update(progress, follow=true) {
    percent=clamp(progress,0,100);
    slider.value=Math.round(percent);
    slider.style.setProperty('--complete',percent+'%');
    const elapsed=(percent*.285).toFixed(1)+' s';
    if(time.textContent!==elapsed) {
      time.textContent=elapsed;
      slider.setAttribute('aria-valuetext',elapsed+' of 28.5 seconds');
    }
    let done=0;
    for (const [i,node] of nodes.entries()) {
      const item=items[i];
      const state = percent>=item[7] ? 'done' : percent>=item[6] ? 'running' : 'waiting';
      if(state==='done') done++;
      if(node.dataset.state!==state) {
        node.dataset.state=state;
        node.querySelector('small').textContent=state==='done'?item[1]:state==='running'?'Running':'Queued';
      }
    }
    const n = percent>=57?6:percent>=10?4:0;
    const label = done+' / 9 tasks · '+n+' findings';
    if(counts.textContent!==label) {
      counts.textContent=label;
      if(running && !reduced.matches) counts.animate([{color:'#fff',translate:'0 2px'},{translate:'0 0'}],{duration:310});
    }
    for(const {path,from,to} of edges) {
      path.classList.toggle('passed',percent>=items[from][7]);
      path.classList.toggle('flowing',percent>=items[to][6] && percent<items[to][7]);
    }
    if (follow) inspect(percent===100?8:items.findIndex(row=>row[6]<=percent && percent<row[7]));
  }

  function tick(now) {
    raf=0;
    if (!inView || !running || document.hidden) { lastTick=0; return; }
    if (introPlaying && now<introStart) { raf=requestAnimationFrame(tick);return; }
    const next=percent+(lastTick ? Math.min(now-lastTick,100)/(introPlaying?75:105) : 0);
    lastTick=now;
    if(next>=100) {
      update(100,!introPlaying);
      if (introPlaying) inspect(3); // Leave the concrete QA finding open after the introduction.
      playback(false);
    } else {
      update(next);
      raf=requestAnimationFrame(tick);
    }
  }
  function playback(enabled) {
    running=enabled;
    lastTick=0;
    cancelAnimationFrame(raf);
    inspector.setAttribute('aria-live',running?'off':'polite');
    if(running) {
      if(percent===100) update(0);
      raf=requestAnimationFrame(tick);
    } else introPlaying=false;
    play.textContent=running?'Pause':percent===100?'Replay':'Play';
  }

  function build(list) {
    items=list;
    active=-1;
    highlighted=-1;
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===Number(isFiles()))));
    graph.classList.toggle('files',isFiles());
    timeline.hidden=isFiles();
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('aria-hidden','true');
    graph.replaceChildren(svg);
    edges=(isFiles()?[[0,1]]:links).map(([from,to])=>{
      const path=document.createElementNS(svg.namespaceURI,'path');
      svg.append(path);
      return {from,to,path};
    });
    nodes=items.map(([name,sub],i)=>{
      const button=document.createElement('button');
      button.type='button';
      button.setAttribute('aria-label',name);
      button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+glyphs[isFiles()?8:i]+'"/></svg><strong>'+name+'</strong><small>'+sub+'</small>';
      button.addEventListener('pointerenter',event=>{
        if(!running && event.pointerType==='mouse') highlight(i);
      });
      button.addEventListener('pointerleave',()=>{if(!running) highlight(active);});
      button.addEventListener('click',()=>{playback(false);inspect(i);});
      graph.append(button);
      return button;
    });
    connect();
    if(isFiles()) counts.textContent='4 files · 1 import · 4 findings';
    else update(introPending?0:100,false);
    inspect(isFiles()?1:introPending?0:3);
    playback(false);
  }
  build(workflow);
  new ResizeObserver(connect).observe(graph);
  // Taking control before the graph is fully in view cancels its automatic introduction.
  panel.addEventListener('click',()=>{introPending=false;},true);
  tabs.forEach((tab,i)=>tab.addEventListener('click',()=>{
    if(i===Number(isFiles())) return;
    build(i?files:workflow);
    if(!reduced.matches) graph.animate([{opacity:.12,translate:'0 8px'},{opacity:1,translate:'0 0'}],
      {duration:330,easing:'ease-out'});
  }));
  play.addEventListener('click',()=>playback(!running));
  slider.addEventListener('input',()=>{
    introPending=false;
    update(Number(slider.value));
    playback(false);
  });
  function resume() {
    if(inView && running && !document.hidden) playback(true);
  }
  document.addEventListener('visibilitychange',resume);
  reduced.addEventListener('change',()=>{
    if(!reduced.matches) return;
    if (introPending || introPlaying) {
      introPending=false;
      update(100,false);
      inspect(3);
    }
    playback(false);
  });
  let appeared=false;
  new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;
    if(!inView) return;
    if(!appeared && introPending) {
      appeared=true;
      const titleAt=Number(stage.closest('.project').dataset.headlineAt || 0);
      const delay=titleAt ? Math.max(0, titleAt+740-performance.now()) : 0;
      introStart=performance.now()+delay+420;
      panel.animate([{opacity:0,translate:'0 74px'},{opacity:1,translate:'0 0'}],
        {duration:840,delay,fill:'backwards',easing:'cubic-bezier(.18,.8,.19,1)'});
    }
    if(introPending && entry.intersectionRatio>=.24) {
      introPending=false;
      introPlaying=true;
      const wait=Math.max(0,introStart-performance.now()-200);
      nodes.forEach((node,i)=>reveal(node,wait+60*i));
      playback(true);
    } else {
      resume();
    }
  },{threshold:[0,.24]}).observe(stage);

}
setupDashboard();
