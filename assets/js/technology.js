const stages = [...document.querySelectorAll('[data-core-scene]')];
const media = matchMedia('(prefers-reduced-motion: reduce)');
const coarse = matchMedia('(pointer: coarse)').matches;
const high = !coarse && (navigator.hardwareConcurrency || 4) >= 6 && (navigator.deviceMemory || 8) >= 4;
const connection = navigator.connection;
const motionButton = document.querySelector('[data-core-motion]');
const journey = document.querySelector('[data-core-journey]');
const chapters = journey ? [...journey.querySelectorAll('[data-core-phase]')] : [];
const visible = new Map();
const canvas = document.createElement('canvas');
const clamp = (value) => Math.min(1, Math.max(0, value));
const smooth = (value) => value * value * (3 - 2 * value);
const sceneNames = ['hero','web','software','ai'];
const sceneLabels = ['AI compute core','Web development','Software development','AI integration'];
let renderer;
let active;
let request;
let context;
let id = 0;
let lastFrame = 0;
let pointerX = 0;
let pointerY = 0;
let loading = false;
let unavailable = false;
let userPaused = false;
let dirty = true;
let firstFrame = true;

function motionAllowed() {
  return !media.matches && !userPaused && !document.hidden;
}

function canRender() {
  return motionAllowed() && !unavailable && !connection?.saveData &&
    !['slow-2g','2g'].includes(connection?.effectiveType);
}

function syncButton() {
  if (!motionButton) return;
  motionButton.hidden = !renderer || media.matches || unavailable;
  motionButton.setAttribute('aria-pressed',String(userPaused));
  motionButton.querySelector('span').textContent = userPaused ? 'Resume motion' : 'Pause motion';
  motionButton.querySelector('use').setAttribute('href',userPaused ?
    'assets/images/interface.svg#play' : 'assets/images/interface.svg#pause');
}

function schedule() {
  if (!id && active && motionAllowed()) id = requestAnimationFrame(frame);
}

function stop() {
  cancelAnimationFrame(id);
  id = 0;
  lastFrame = 0;
}

function switchStage(stage) {
  if (stage === active) return;
  active?.classList.remove('core-live');
  active = stage;
  dirty = true;
  pointerX = 0;
  pointerY = 0;
  if (!active) {
    stop();
    canvas.remove();
    return;
  }
  if (renderer && canRender()) {
    active.querySelector('.core-canvas-host').append(canvas);
    firstFrame = true;
  }
  schedule();
}

function selectStage() {
  const choices = stages
    .map((stage) => ({
      stage,
      score: (visible.get(stage) || 0) * (stage === active ? 1.13 : 1)
    }))
    .sort((a,b) => b.score - a.score);
  switchStage(choices[0]?.score >= .05 ? choices[0].stage : null);
}

function readRequest() {
  const bounds = active.getBoundingClientRect();
  const entrance = clamp((innerHeight - bounds.top) / Math.max(bounds.height,1));
  const travel = clamp((Math.max(-innerHeight,-bounds.top) + 70) / Math.max(innerHeight,1));
  const kind = active.dataset.coreScene;
  let from = kind;
  let to = kind;
  let amount = 0;
  let phase = kind;

  if (kind === 'journey') {
    const positions = chapters.map((chapter) => {
      const box = chapter.getBoundingClientRect();
      return box.top + box.height * .46;
    });
    positions.unshift(positions[0] - Math.min(260, innerHeight * .31));
    const mark = innerHeight * .59;
    let index = positions.findIndex((position) => mark < position);
    if (index === -1) index = positions.length - 1;
    const start = Math.max(0,index - 1);
    amount = smooth(clamp((mark - positions[start]) / Math.max(1,positions[index] - positions[start])));
    from = sceneNames[start];
    to = sceneNames[index];
    const activePhase = amount < .48 ? start : index;
    phase = sceneNames[activePhase];
    const label = active.querySelector('.core-scene-label');
    if (label.lastChild.textContent !== sceneLabels[activePhase]) label.lastChild.textContent = sceneLabels[activePhase];
    journey.style.setProperty('--core-progress',String((start + amount) / 3));
  } else if (kind === 'stack') {
    to = 'web';
    amount = smooth(clamp((travel - .44) * 1.8)) * .82;
  } else if (kind === 'contact') {
    from = 'stack';
    amount = smooth(clamp((entrance - .12) / .74));
  }
  active.dataset.phase = phase;
  return {from, to, amount, scroll: travel, pointerX, pointerY};
}

function frame(now) {
  id = 0;
  if (!active || !motionAllowed()) return;
  if (!renderer || !canRender()) {
    if (dirty) { readRequest(); dirty = false; }
    return;
  }
  if (!high && lastFrame && now - lastFrame < 30 && !firstFrame) {
    schedule();
    return;
  }
  if (dirty || !request) {
    request = readRequest();
    dirty = false;
  }
  request.pointerX = pointerX;
  request.pointerY = pointerY;
  try {
    if (renderer(request,now,firstFrame)) {
      lastFrame = now;
      firstFrame = false;
      active.classList.add('core-live');
    }
  } catch {
    unavailable = true;
    active.classList.remove('core-live');
    canvas.remove();
    syncButton();
    return;
  }
  schedule();
}

async function boot() {
  if (renderer || loading || !active || !canRender()) return;
  if (coarse && (navigator.hardwareConcurrency || 4) < 4) return;
  context ||= canvas.getContext('webgl2',{
    alpha: true, antialias: high, depth: true, powerPreference: 'low-power',
    failIfMajorPerformanceCaveat: true
  });
  if (!context) {
    unavailable = true;
    return;
  }
  loading = true;
  try {
    const { createTechnologyRenderer } = await import('./hero-3d.js');
    if (!canRender()) return;
    renderer = createTechnologyRenderer(canvas,context,high);
    syncButton();
    if (active) {
      active.querySelector('.core-canvas-host').append(canvas);
      firstFrame = true;
    }
    schedule();
  } catch {
    unavailable = true;
  } finally {
    loading = false;
  }
}

if ('IntersectionObserver' in window) {
  // One canvas moves between visible scenes, which keeps GPU memory bounded.
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => { visible.set(entry.target,entry.intersectionRatio); });
    selectStage();
  }, {threshold: [0,.05,.20,.4,.6,.8,1]});
  stages.forEach((stage) => {
    observer.observe(stage);
    stage.addEventListener('pointermove',(event) => {
      if (stage !== active || event.pointerType === 'touch' || !motionAllowed()) return;
      const rect = stage.getBoundingClientRect();
      pointerX = (event.clientX - rect.left) / rect.width - .5;
      pointerY = (event.clientY - rect.top) / rect.height - .5;
      if (!renderer) boot();
      schedule();
    }, {passive:true});
    stage.addEventListener('pointerleave',() => {
      if (stage !== active) return;
      pointerX = 0;
      pointerY = 0;
    });
  });

  const update = () => {
    dirty = true;
    schedule();
  };

  let canStartFromScroll = false;
  const ready = () => {
    canStartFromScroll = true;
    if (!coarse) setTimeout(boot,1600);
  };
  if (document.readyState === 'complete') ready();
  else window.addEventListener('load',ready,{once:true});
  window.addEventListener('scroll',() => {
    update();
    if (canStartFromScroll && !renderer) boot();
  }, {passive:true});
  window.addEventListener('resize',update,{passive:true});
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(update);
    stages.forEach((stage) => observer.observe(stage));
  }

  document.addEventListener('visibilitychange',() => {
    if (document.hidden) stop();
    else {
      firstFrame = true;
      schedule();
    }
  });

  media.addEventListener('change',() => {
    syncButton();
    if (media.matches) {
      stop();
      active?.classList.remove('core-live');
      canvas.remove();
    } else if (active) {
      if (renderer) active.querySelector('.core-canvas-host').append(canvas);
      else boot();
      firstFrame = true;
      schedule();
    }
  });

  canvas.addEventListener('webglcontextlost',(event) => {
    event.preventDefault();
    unavailable = true;
    stop();
    active?.classList.remove('core-live');
    syncButton();
  });
  canvas.addEventListener('webglcontextrestored',() => {
    unavailable = false;
    firstFrame = true;
    syncButton();
    schedule();
  });

  motionButton?.addEventListener('click',() => {
    userPaused = !userPaused;
    document.documentElement.toggleAttribute('data-core-paused',userPaused);
    syncButton();
    if (userPaused) stop();
    else {
      if (active && renderer) active.querySelector('.core-canvas-host').append(canvas);
      firstFrame = true;
      schedule();
    }
  });
}
