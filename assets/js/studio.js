const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const precision = matchMedia('(min-width: 800px) and (hover: hover) and (pointer: fine) and (update: fast)');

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
