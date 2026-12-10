(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(pointer: fine) and (hover: hover)');
  const mobile = matchMedia('(max-width: 900px)');
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

  $('#year').textContent = new Date().getFullYear();

  const theme = $('#theme-toggle');
  const setTheme = (mode) => {
    root.dataset.theme = mode;
    theme.setAttribute('aria-pressed', String(mode === 'dark'));
  };
  setTheme(root.dataset.theme === 'dark' ? 'dark' : 'light');
  theme.hidden = false;
  theme.addEventListener('click', () => {
    const mode = root.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(mode);
    try { localStorage.setItem('zam-theme', mode); } catch { /* Theme still applies to this page. */ }
  });

  const nav = $('#site-nav');
  const menu = $('.menu-toggle');
  const categories = $('.services-toggle');
  const submenu = $('#services-menu');
  const setCategories = (open) => {
    categories.setAttribute('aria-expanded', String(open));
    submenu.hidden = !open;
  };
  const setMenu = (open) => {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    if (!open) setCategories(false);
  };
  menu.hidden = false;
  categories.hidden = false;
  menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  categories.addEventListener('click', () => setCategories(submenu.hidden));
  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('click', (event) => {
    if (!event.target.closest('.navbar')) setMenu(false);
    else if (!event.target.closest('.nav-drop')) setCategories(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!submenu.hidden) {
      setCategories(false);
      categories.focus();
    } else if (nav.classList.contains('open')) {
      setMenu(false);
      menu.focus();
    }
  });
  mobile.addEventListener('change', () => setMenu(false));

  const loader = $('.brand-loader');
  const heroImage = $('.core-stage-hero img');
  if (loader && heroImage && !heroImage.complete) {
    root.classList.add('loading');
    const finish = () => {
      root.classList.remove('loading');
      heroImage.removeEventListener('load', finish);
      heroImage.removeEventListener('error', finish);
    };
    heroImage.addEventListener('load', finish);
    heroImage.addEventListener('error', finish);
  }

  const header = $('.site-header');
  const progress = $('.scroll-progress');
  const process = $('[data-process]');
  const processList = process && $('.process-steps', process);
  const steps = process ? all('[data-process-step]', process) : [];
  const symbols = process ? all('.journey-symbol', process) : [];
  const currentStep = process ? $('[data-current-step]', process) : null;
  let activeStep = -1;
  let processVisible = false;
  let maximum = 0;
  let scrollFrame = 0;
  const updateScroll = () => {
    scrollFrame = 0;
    const listTop = processVisible ? processList.getBoundingClientRect().top : 0;
    const offsets = processVisible ? steps.map((step) => step.offsetTop) : [];
    const progressRatio = maximum > 0 ? clamp(scrollY / maximum, 0, 1) : 0;
    progress.style.transform = 'scaleX(' + progressRatio + ')';
    header.classList.toggle('scrolled', scrollY > 22);
    if (!offsets.length) return;

    const top = offsets[0];
    const last = offsets.at(-1);
    const target = innerHeight * .57 - listTop;
    const ratio = last > top ? clamp((target - top) / (last - top), 0, 1) : 0;
    process.style.setProperty('--journey-progress', ratio);
    const next = offsets.reduce((best, position, index) =>
      Math.abs(position - target) < Math.abs(offsets[best] - target) ? index : best, 0);
    if (next === activeStep) return;
    activeStep = next;
    currentStep.textContent = String(next + 1).padStart(2, '0');
    steps.forEach((step, index) => step.classList.toggle('current', index === next));
    symbols.forEach((symbol, index) => symbol.classList.toggle('active', index === next));
  };
  const scheduleScroll = () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
  };
  const syncHeight = () => {
    maximum = document.documentElement.scrollHeight - innerHeight;
    scheduleScroll();
  };
  window.addEventListener('scroll', scheduleScroll, { passive: true });
  window.addEventListener('resize', syncHeight, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(syncHeight).observe(document.body);
  else window.addEventListener('load', syncHeight, { once: true });
  scheduleScroll();

  const syncVisibility = () => root.classList.toggle('motion-paused', document.hidden);
  document.addEventListener('visibilitychange', syncVisibility);
  syncVisibility();

  if ('IntersectionObserver' in window) {
    if (process) {
      new IntersectionObserver(([entry]) => {
        processVisible = entry.isIntersecting;
        if (processVisible) scheduleScroll();
      }, { rootMargin: '55px' }).observe(process);
    }
    const motionObserver = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => target.classList.toggle('offscreen', !isIntersecting));
    }, { rootMargin: '65px' });
    all('[data-motion-region]').forEach((region) => motionObserver.observe(region));

    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        observer.unobserve(target);
        if (reduced.matches || target.getBoundingClientRect().top < 60) return;
        const items = target.classList.contains('reveal-group') ? [...target.children] : [target];
        const gsap = window.gsap;
        if (gsap) {
          gsap.fromTo(items, { opacity: .5, y: 15 }, {
            opacity: 1, y: 0, duration: .55, stagger: .045, ease: 'power2.out', clearProps: 'opacity,transform',
            ...(window.ScrollTrigger ? { scrollTrigger: { trigger: target, start: 'top 95%', once: true } } : {})
          });
        } else {
          items.forEach((item, index) => item.animate(
            [{ opacity: .55, translate: '0 13px' }, { opacity: 1, translate: '0 0' }],
            { duration: 425, delay: Math.min(index, 6) * 38, easing: 'cubic-bezier(.19,.78,.25,1)' }
          ));
        }
      });
    }, { rootMargin: '0px 0px -7% 0px' });
    if (!reduced.matches) all('.reveal, .reveal-group').forEach((item) => revealObserver.observe(item));
  }

  if (fine.matches) {
    const cursor = $('.cursor-glow');
    let pointerFrame = 0;
    let pointer;
    window.addEventListener('pointermove', (event) => {
      pointer = event;
      if (pointerFrame) return;
      pointerFrame = requestAnimationFrame(() => {
        pointerFrame = 0;
        const linked = !reduced.matches && pointer.pointerType === 'mouse' &&
          Boolean(pointer.target.closest?.('a, button, summary'));
        cursor.classList.toggle('linked', linked);
        if (!linked) return;
        cursor.style.setProperty('--point-x', (pointer.clientX - 10) + 'px');
        cursor.style.setProperty('--point-y', (pointer.clientY - 10) + 'px');
      });
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => cursor.classList.remove('linked'));

    all('[data-tilt], .hero-actions a, .nav-cta').forEach((item) => {
      const isCard = item.hasAttribute('data-tilt');
      const properties = ['--tilt-x', '--tilt-y', '--spot-x', '--spot-y'];
      item.addEventListener('pointermove', (event) => {
        if (reduced.matches || event.pointerType !== 'mouse') return;
        const box = item.getBoundingClientRect();
        const x = event.clientX - box.left;
        const y = event.clientY - box.top;
        const horizontal = x / box.width - .5;
        const vertical = y / box.height - .5;
        if (isCard) {
          item.style.setProperty('--tilt-x', -vertical * 5 + 'deg');
          item.style.setProperty('--tilt-y', horizontal * 6 + 'deg');
          item.style.setProperty('--spot-x', x + 'px');
          item.style.setProperty('--spot-y', y + 'px');
        } else {
          item.style.translate = (horizontal * 8) + 'px ' + (vertical * 6) + 'px';
        }
      }, { passive: true });
      item.addEventListener('pointerleave', () => {
        properties.forEach((property) => item.style.removeProperty(property));
        item.style.removeProperty('translate');
      });
    });

    // Load additional scroll effects when the visitor starts exploring.
    const loadMotion = async () => {
      if (reduced.matches || navigator.connection?.saveData) return;
      const fetchScript = (name) => new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/' + name + '.min.js';
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      });
      try {
        await fetchScript('gsap');
        await fetchScript('ScrollTrigger');
        window.gsap.registerPlugin(window.ScrollTrigger);
      } catch { /* Web Animations handles viewport reveals when the library is unavailable. */ }
    };
    window.addEventListener('scroll', loadMotion, { once: true, passive: true });
  }

  if ($('[data-device-exhibit]')) import('./studio.js').catch(() => {});
  if ($('[data-core-scene]')) import('./technology.js').catch(() => {});

  const marqueeToggle = $('.marquee-toggle');
  if (marqueeToggle) {
    const marquee = $('#technology-marquee');
    const syncMarquee = () => { marqueeToggle.hidden = reduced.matches; };
    marqueeToggle.addEventListener('click', () => {
      const paused = marquee.classList.toggle('paused');
      marqueeToggle.setAttribute('aria-pressed', String(paused));
    });
    reduced.addEventListener('change', syncMarquee);
    syncMarquee();
  }

  const filterRow = $('.filter-row');
  if (filterRow) {
    filterRow.hidden = false;
    filterRow.addEventListener('click', (event) => {
      const selected = event.target.closest('[data-filter]');
      if (!selected) return;

      all('[data-filter]', filterRow).forEach((item) => item.setAttribute('aria-pressed', String(item === selected)));
      all('.portfolio-card').forEach((card) => {
        card.hidden = selected.dataset.filter !== 'All' && card.dataset.category !== selected.dataset.filter;
        if (!card.hidden && !reduced.matches) card.animate([{ opacity: .6 }, { opacity: 1 }], { duration: 240 });
      });
      scheduleScroll();
    });
  }

  const compare = $('.compare-options');
  if (compare) {
    compare.hidden = false;
    const tableRows = all('.compare-table tr');
    const checkboxes = all('input', compare);
    const syncCompare = () => {
      const selected = checkboxes.filter((checkbox) => checkbox.checked);
      checkboxes.forEach((checkbox) => {
        checkbox.disabled = selected.length === 1 && checkbox.checked;
        tableRows.forEach((row) => { row.cells[Number(checkbox.value)].hidden = !checkbox.checked; });
      });
    };
    compare.addEventListener('change', syncCompare);
    window.addEventListener('pageshow', syncCompare);
    syncCompare();
  }

  const budget = $('#budget-range');
  if (budget) {
    const formatter = new Intl.NumberFormat('en-IN');
    const updateBudget = () => { $('#budget-output').textContent = '₹' + formatter.format(Number(budget.value)) + '+'; };
    budget.addEventListener('input', updateBudget);
    window.addEventListener('pageshow', updateBudget);
    updateBudget();
  }

  const startEmail = (form, subject, body) => {
    const note = $('.form-note', form);
    note.textContent = 'Email draft prepared. Review and send it in your email app.';
    note.classList.add('confirmed');
    const recipient = form.getAttribute('action');
    window.location.href = recipient + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  };

  const plans = {
    starter: ['Starter Website', 'website-development'],
    business: ['Business Website', 'website-development'],
    professional: ['Professional Website', 'website-development'],
    ecommerce: ['E-Commerce Website', 'e-commerce'],
    software: ['Custom Software', 'custom-software'],
    enterprise: ['Enterprise Solution', 'software-development']
  };
  const contact = $('#contact-form');
  if (contact) {
    const params = new URLSearchParams(location.search);
    const planKey = params.get('plan');
    const plan = Object.hasOwn(plans, planKey) ? plans[planKey] : null;
    const select = $('#service');
    const requestedService = plan?.[1] ?? params.get('service');
    if ([...select.options].some((option) => option.value === requestedService)) select.value = requestedService;
    if (plan) {
      const note = document.createElement('p');
      note.className = 'form-note';
      note.textContent = 'Selected package · ' + plan[0];
      note.style.marginBottom = '12px';
      contact.before(note);
    }

    all('[required]', contact).forEach((field) => {
      const error = document.createElement('span');
      error.className = 'field-error';
      error.id = field.id + '-error';
      error.hidden = true;
      field.after(error);
      field.setAttribute('aria-describedby', error.id);
      const validate = () => {
        field.setCustomValidity(field.value.length > 0 && field.value.trim() === '' ? 'Enter a value.' : '');
        const invalid = !field.validity.valid;
        error.textContent = invalid ? field.validationMessage : '';
        error.hidden = !invalid;
        field.classList.toggle('is-invalid', invalid);
        field.setAttribute('aria-invalid', String(invalid));
      };
      field.addEventListener('blur', validate);
      field.addEventListener('invalid', validate);
      field.addEventListener('input', () => {
        if (field.hasAttribute('aria-invalid')) validate();
      });
    });

    contact.addEventListener('submit', (event) => {
      event.preventDefault();
      const fields = new FormData(contact);
      const name = fields.get('name').trim();
      const message = fields.get('message').trim();
      const details = [
        ['Name', name],
        ['Email', fields.get('email')],
        ['Phone', fields.get('phone')],
        ['Company', fields.get('company')],
        ['Service', select.value ? select.selectedOptions[0].textContent : ''],
        ['Package', plan?.[0]],
        ['Budget', fields.get('budget')]
      ].filter(([, value]) => value).map(([label, value]) => label + ': ' + value);
      if (!name || !message || !contact.reportValidity()) return;
      startEmail(contact, 'Project inquiry from ' + name, details.join('\n') + '\n\n' + message);
    });
  }

  const newsletter = $('[data-newsletter]');
  newsletter?.addEventListener('submit', (event) => {
    event.preventDefault();
    const email = new FormData(newsletter).get('email').trim();
    startEmail(newsletter, 'Newsletter subscription request', 'Please add ' + email + ' to the ZAM Web Developers newsletter.');
  });
})();
