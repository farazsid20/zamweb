from pathlib import Path
import re

def icon(name):
    return f'<svg class="icon" aria-hidden="true"><use href="assets/images/interface.svg#{name}"></use></svg>'

def core_stage(kind, fallback, caption):
    return f'''<div class="core-stage core-stage-{kind}" data-core-scene="{kind}" aria-hidden="true">
              <div class="core-grid"></div>
              <div class="core-traces">
                <svg viewBox="0 0 600 560" fill="none" preserveAspectRatio="xMidYMid slice">
                  <path d="M0 84h108l40 40h62m-210 42h72l51-52M600 55h-124l-52 52h-45m221 287h-75l-42 42h-41M0 468h114l44-44h34M600 514H424l-45-42h-47"/>
                  <path class="core-trace-live" pathLength="100" d="M0 84h108l40 40h62m390 270h-75l-42 42h-41M0 468h114l44-44h34"/>
                  <circle cx="210" cy="124" r="3"/><circle cx="379" cy="107" r="3"/><circle cx="442" cy="436" r="3"/><circle cx="192" cy="424" r="3"/>
                </svg>
              </div>
              <div class="core-fallback">{fallback}</div>
              <div class="core-canvas-host"></div>
              <div class="core-frame-corner" aria-hidden="true"></div>
              <div class="core-scene-label"><span></span>{caption}</div>
            </div>'''

poster = '''<picture class="core-poster">
                  <source type="image/avif" srcset="assets/images/ai-core-520.avif 520w, assets/images/ai-core-720.avif 720w, assets/images/ai-core-960.avif 960w" sizes="(max-width: 700px) 89vw, (max-width: 1200px) 48vw, 650px">
                  <img src="assets/images/ai-core.webp" alt="" width="820" height="820" fetchpriority="high" decoding="async">
                </picture>'''

journey_fallback = '''<div class="core-fallback-model">
                <span class="core-mini-orbit"></span><span class="core-mini-orbit"></span>
                <span class="core-mini-layer"></span><span class="core-mini-layer"></span><span class="core-mini-layer"></span>
                <span class="core-mini-chip"></span>
              </div>'''

journey = f'''          <div class="core-journey" data-core-journey>
            <div class="core-journey-visual">
              {core_stage('journey', journey_fallback, 'Web development')}
              <div class="core-journey-meter" aria-hidden="true"><span></span></div>
            </div>
            <div class="core-chapters">
              <article class="core-chapter theme-blue" id="website-development" data-core-phase="web">
                <div class="core-chapter-icon" aria-hidden="true">{icon('web')}</div>
                <div>
                  <h3>Website Development</h3>
                  <p>Fast, distinctive websites that turn a first impression into a lasting connection. We shape each interface around the people who use it, from the smallest phone to a full desktop.</p>
                  <a class="text-link" href="services.html#website-development">Explore website development{icon('out')}</a>
                </div>
              </article>
              <article class="core-chapter theme-violet" id="software-development" data-core-phase="software">
                <div class="core-chapter-icon" aria-hidden="true">{icon('code')}</div>
                <div>
                  <h3>Software Development</h3>
                  <p>Custom applications, dashboards, and business software that simplify complex work and connect the systems your team relies on.</p>
                  <a class="text-link" href="services.html#software-development">Explore software development{icon('out')}</a>
                </div>
              </article>
              <article class="core-chapter theme-mint" id="ai-integration" data-core-phase="ai">
                <div class="core-chapter-icon" aria-hidden="true">{icon('brain')}</div>
                <div>
                  <h3>AI Integration</h3>
                  <p>Put AI to work where it can solve a real problem in your product or workflow. We build around the task, the people using it, and the data it needs.</p>
                  <a class="text-link" href="services.html#ai-integration">Explore AI integration{icon('out')}</a>
                </div>
              </article>
            </div>
          </div>
'''

def globe_fallback(content):
    match = re.search(r'<div class="globe-scene" aria-hidden="true">.*?</div>\s*(?=</div>)',content,re.S)
    assert match, 'Globe content'
    return match

home=Path('index.html')
data=home.read_text(encoding='utf-8')
data=data.replace('    <link rel="stylesheet" href="assets/css/studio.css">','    <link rel="stylesheet" href="assets/css/studio.css">\n    <link rel="stylesheet" href="assets/css/technology.css">',1)
start=data.index('          <div class="z-artboard z-artboard-hero"')
end=data.index('          <div class="hero-bottom">',start)
data=data[:start]+'          '+core_stage('hero',poster,'AI compute core')+'\n'+data[end:]
old='<a class="scroll-cue" href="#capabilities">'
new=f'''<div class="hero-scene-actions">
              <button type="button" class="core-motion" data-core-motion aria-pressed="false" hidden>{icon("pause")}<span>Pause motion</span></button>
              {old}'''
data=data.replace(old,new,1)
data=data.replace('Scroll to explore</a>\n          </div>', 'Scroll to explore</a>\n            </div>\n          </div>',1)
start=data.index('          <div class="service-grid studio-services')
end=data.index('          <div class="service-grid studio-service-index">',start)
data=data[:start]+journey+data[end:]
start=data.index('      <section class="signature-story"')
end=data.index('      <section class="section-shell portfolio-section',start)
data=data[:start]+data[end:]

work_start=data.index('      <section class="section-shell portfolio-section')
lab_start=data.index('      <section class="section-shell lab"',work_start)
lab_end=data.index('      <section class="section-shell process-section"',lab_start)
lab=data[lab_start:lab_end]
orbital_start=lab.index('            <div class="orbital-scene')
orbital_end=lab.index('            <div class="tech-list"',orbital_start)
orbital=lab[orbital_start:orbital_end].strip()
lab=lab[:orbital_start]+'            '+core_stage('stack',orbital,'Technology stack')+'\n'+lab[orbital_end:]
data=data[:work_start]+lab+data[work_start:lab_start]+data[lab_end:]
globe=globe_fallback(data)
data=data[:globe.start()]+core_stage('contact',globe[0],'Connected systems')+data[globe.end():]
data=data.replace('The website you\'re browsing, built around a custom 3D identity, responsive design, and a direct project inquiry flow.',
    'The website you’re browsing, built around a real-time 3D processor, responsive design, and a direct project inquiry flow.')
home.write_text(data,encoding='utf-8')

contact=Path('contact.html')
data=contact.read_text(encoding='utf-8')
data=data.replace('    <link rel="stylesheet" href="assets/css/studio.css">','    <link rel="stylesheet" href="assets/css/studio.css">\n    <link rel="stylesheet" href="assets/css/technology.css">',1)
globe=globe_fallback(data)
data=data[:globe.start()]+core_stage('contact',globe[0],'Connected systems')+data[globe.end():]
contact.write_text(data,encoding='utf-8')

portfolio=Path('portfolio.html')
data=portfolio.read_text(encoding='utf-8')
data=data.replace('a 3D Z that separates and reassembles on scroll, interactive device previews, and custom service illustrations.',
    'an interactive 3D AI processor that transforms on scroll, device previews, and custom service illustrations.')
portfolio.write_text(data,encoding='utf-8')
