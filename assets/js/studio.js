const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const precision = matchMedia('(min-width: 800px) and (hover: hover) and (pointer: fine) and (update: fast)');
const desktopLayout = matchMedia('(min-width: 701px)');
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smoothStep = (a, b, value) => {
  const t = clamp((value - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const exhibit = document.querySelector('[data-device-exhibit]');
if (exhibit) {
  const tabList = exhibit.querySelector('[data-exhibit-tabs]');
  const tabs = [...tabList.querySelectorAll('[data-device-tab]')];
  const panels = [...exhibit.querySelectorAll('[data-exhibit-panel]')];
  const views = [...exhibit.querySelectorAll('[data-device-view]')];
  const stage = exhibit.querySelector('[data-device-stage]');

  const selectTab = (tab, focus = false) => {
    const key = tab.dataset.deviceTab;
    tabs.forEach((item) => {
      item.tabIndex = item === tab ? 0 : -1;
      item.setAttribute('aria-selected', String(item === tab));
    });
    panels.forEach((panel) => { panel.hidden = panel.dataset.exhibitPanel !== key; });
    views.forEach((view) => { view.hidden = view.dataset.deviceView !== key; });
    if (focus) tab.focus();
  };

  tabList.setAttribute('role', 'tablist');
  tabs.forEach((tab, index) => {
    const panel = panels[index];
    tab.setAttribute('role', 'tab');
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', (event) => {
      const next = {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      selectTab(tabs[next], true);
    });
  });
  selectTab(tabs[0]);
  tabList.hidden = false;

  stage.addEventListener('pointermove', (event) => {
    if (reduced.matches || !precision.matches || event.pointerType !== 'mouse') return;
    const bounds = stage.getBoundingClientRect();
    const horizontal = (event.clientX - bounds.x) / bounds.width - .5;
    const vertical = (event.clientY - bounds.y) / bounds.height - .5;
    stage.style.setProperty('--device-x', (-4 - vertical * 11) + 'deg');
    stage.style.setProperty('--device-y', (-12 + horizontal * 13) + 'deg');
  }, { passive: true });
  stage.addEventListener('pointerleave', () => {
    stage.style.removeProperty('--device-x');
    stage.style.removeProperty('--device-y');
  });
}

const story = document.querySelector('[data-signature-story]');
if (story && 'IntersectionObserver' in window) {
  const hero = document.querySelector('[data-z-scene="hero"]');
  const storyBoard = story.querySelector('[data-z-scene="story"]');
  const chapters = [...story.querySelectorAll('[data-chapter]')];
  const caption = story.querySelector('[data-signature-caption]');
  let phase = -1;
  let frame = 0;
  let storyVisible = false;
  let importRenderer;

  const schedule = () => {
    if (!frame && !document.hidden) frame = requestAnimationFrame(render);
  };

  const setupScene = (element) => {
    const canvas = element.querySelector('canvas');
    const scene = {
      element, canvas, visible: false, needed: false, failed: false, pending: false,
      draw: null, pointerX: 0, pointerY: 0, x: 0, y: 0
    };
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      scene.draw = null;
      scene.failed = true;
      hideRenderer(scene);
      schedule();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      scene.failed = false;
      schedule();
    });
    return scene;
  };

  const heroScene = setupScene(hero);
  const diagramScene = setupScene(storyBoard);
  const scenes = [heroScene, diagramScene];

  function hideRenderer(scene) {
    scene.canvas.hidden = true;
    scene.element.classList.remove('z-webgl');
  }

  function tryRenderer(scene) {
    if (!scene.needed || scene.draw || scene.failed || scene.pending || !precision.matches ||
      navigator.connection?.saveData || (navigator.hardwareConcurrency ?? 4) < 3) return;

    scene.pending = true;
    importRenderer ??= import('./hero-3d.js');
    importRenderer.then(({ createZRenderer }) => {
      if (reduced.matches || !precision.matches || !scene.visible || document.hidden) return;
      scene.draw = createZRenderer(scene.canvas);
      scene.failed = !scene.draw;
    }).catch(() => { scene.failed = true; }).finally(() => {
      scene.pending = false;
      schedule();
    });
  }

  function renderScene(scene, pose) {
    if (!scene.visible) return;
    tryRenderer(scene);
    const element = scene.element;
    element.classList.add('z-guided');
    if (scene.draw && precision.matches) {
      scene.canvas.hidden = false;
      scene.draw(pose);
      element.classList.add('z-webgl');
      return;
    }
    hideRenderer(scene);
    const spread = pose.spread;
    element.classList.toggle('z-exploded', spread > .06);
    element.style.setProperty('--z-yaw', pose.yaw * 29 + 'deg');
    element.style.setProperty('--z-pitch', pose.pitch * 29 + 'deg');
    element.style.setProperty('--z-twist', pose.roll * 32 + 'deg');
    element.style.setProperty('--z-scale', 1 - spread * .17);
    element.style.setProperty('--z-sep-top-x', spread * 12 + '%');
    element.style.setProperty('--z-sep-top-y', -spread * 11 + '%');
    element.style.setProperty('--z-sep-mid-x', -spread * 8 + '%');
    element.style.setProperty('--z-sep-bottom-x', -spread * 12 + '%');
    element.style.setProperty('--z-sep-bottom-y', spread * 11 + '%');
  }

  function render(now) {
    frame = 0;
    if (reduced.matches || document.hidden) return;
    const time = now / 1000;
    if (heroScene.visible && (heroScene.needed || heroScene.x || heroScene.y)) {
      const gapX = heroScene.pointerX - heroScene.x;
      const gapY = heroScene.pointerY - heroScene.y;
      heroScene.x += gapX * .24;
      heroScene.y += gapY * .24;
      const lift = clamp(scrollY / Math.max(hero.clientHeight, 1));
      renderScene(heroScene, {
        yaw: .36 + heroScene.x * .62 + lift * .64,
        pitch: -.16 + heroScene.y * .48,
        roll: .04 - lift * .13,
        spread: smoothStep(.28, 1, lift) * .22,
        time
      });
      if (Math.abs(gapX) + Math.abs(gapY) > .005) schedule();
    }
    if (!storyVisible || !diagramScene.visible || !desktopLayout.matches) return;

    const start = chapters[0].getBoundingClientRect();
    const end = chapters.at(-1).getBoundingClientRect();
    const firstCenter = start.top + start.height * .35;
    const lastCenter = end.top + end.height * .57;
    const distance = Math.max(lastCenter - firstCenter, 1);
    const progress = clamp((innerHeight * .60 - firstCenter) / distance);
    const spread = smoothStep(.12, .50, progress) * (1 - smoothStep(.57, .89, progress));
    const nextPhase = progress < .29 ? 0 : progress < .72 ? 1 : 2;

    story.style.setProperty('--signature-progress', progress);
    if (nextPhase !== phase) {
      caption.textContent = chapters[nextPhase].dataset.chapter;
      phase = nextPhase;
    }

    diagramScene.needed = progress > .045 || diagramScene.needed;
    renderScene(diagramScene, {
      yaw: .40 + Math.sin(progress * Math.PI * 2) * .48 + spread * .32,
      pitch: -.16 - spread * .23,
      roll: .03 - spread * .16,
      spread,
      time
    });
  }

  const sceneObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const scene = scenes.find(({ element }) => element === entry.target);
      scene.visible = entry.isIntersecting;
    }
    schedule();
  });
  scenes.forEach(({ element }) => sceneObserver.observe(element));
  new IntersectionObserver(([entry]) => {
    storyVisible = entry.isIntersecting;
    schedule();
  }).observe(story);

  hero.addEventListener('pointermove', (event) => {
    if (reduced.matches || event.pointerType !== 'mouse') return;
    const bounds = hero.getBoundingClientRect();
    heroScene.needed = true;
    heroScene.pointerX = (event.clientX - bounds.x) / bounds.width - .5;
    heroScene.pointerY = (event.clientY - bounds.y) / bounds.height - .5;
    schedule();
  }, { passive: true });
  hero.addEventListener('pointerleave', () => {
    heroScene.pointerX = 0;
    heroScene.pointerY = 0;
    schedule();
  });
  window.addEventListener('scroll', () => {
    heroScene.needed ||= heroScene.visible && scrollY > 95 && precision.matches;
    if (heroScene.visible || storyVisible) schedule();
  }, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  document.addEventListener('visibilitychange', schedule);

  const syncMotion = () => {
    scenes.forEach(hideRenderer);
    scenes.forEach(({ element }) => element.classList.remove('z-exploded'));
    schedule();
  };
  reduced.addEventListener('change', syncMotion);
  precision.addEventListener('change', syncMotion);
  desktopLayout.addEventListener('change', syncMotion);
}
