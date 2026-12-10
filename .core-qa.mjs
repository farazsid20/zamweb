import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
const [,, mode = 'screens', browser = 'chrome'] = process.argv;
const app = browser === 'edge' ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' : 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile = await mkdtemp(join(tmpdir(),'zam-core-'));
const flags = mode === 'live' ? ['--use-angle=swiftshader','--enable-unsafe-swiftshader'] : ['--disable-gpu'];
const child = spawn(app,['--headless=new','--no-first-run','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,...flags,'about:blank'], {windowsHide:true,stdio:['ignore','ignore','pipe']});
const delay = (ms) => new Promise((resolve)=>setTimeout(resolve,ms));
const assert = (ok,message) => { if(!ok) throw Error(message); };
let socket;
try {
  const port = await Promise.race([new Promise((resolve,reject)=>{
    let output = '';
    child.stderr.on('data',data=>{
      output += data;
      const match = output.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);
      if(match) resolve(match[1]);
    });
    child.on('error',reject);
    child.on('exit',code=>reject(Error('Browser exit '+code)));
  }),delay(8500).then(()=>{throw Error('Browser startup timed out');})]);
  const targets = await fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json());
  socket = new WebSocket(targets.find(x=>x.type==='page').webSocketDebuggerUrl);
  await once(socket,'open');
  const pending = new Map();
  const errors = [];
  const logs = [];
  let id = 0;
  socket.addEventListener('message',({data})=>{
    const event = JSON.parse(data);
    if(event.id && pending.has(event.id)) {
      pending.get(event.id)(event);
      pending.delete(event.id);
    }
    if(event.method==='Runtime.exceptionThrown') errors.push(event.params.exceptionDetails.exception?.description || event.params.exceptionDetails.text);
    if(event.method==='Runtime.consoleAPICalled' && ['error','warning'].includes(event.params.type)) logs.push(event.params.args.map(x=>x.value || x.description).join(' '));
    const response = event.params?.response;
    if(event.method==='Network.responseReceived' && response.status>=400 && response.url.startsWith('http://127.0.0.1:8765')) errors.push(response.status+' '+response.url);
  });
  const call = (method,params={}) => new Promise((resolve,reject)=>{
    const timeout = setTimeout(()=>reject(Error('CDP timeout '+method)),16000);
    pending.set(++id,event=>{
      clearTimeout(timeout);
      if(event.error) reject(Error(event.error.message));
      else resolve(event.result);
    });
    socket.send(JSON.stringify({id,method,params}));
  });
  const js = async (expression) => {
    const result = await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});
    if(result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  const root = 'http://127.0.0.1:8765/';
  const expect = async (expression,message,rounds=65) => {
    for(let i=0;i<rounds;i+=1) {
      if(await js(expression)) return;
      await delay(110);
    }
    throw Error(message+'\n'+logs.join('\n')+'\n'+errors.join('\n'));
  };
  const open = async (route='index.html',width=1440,height=900,touch=false,reduce=false) => {
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:touch});
    await call('Emulation.setTouchEmulationEnabled',{enabled:touch});
    await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:reduce?'reduce':'no-preference'}]});
    await call('Page.navigate',{url:root+route});
    await expect('location.href === '+JSON.stringify(root+route)+' && document.readyState !== "loading"','Page did not load');
    await js('document.fonts.ready.then(()=>true)');
    await delay(130);
  };
  const snap = async (file,width=1440,height=900,scale=1,format='png') => {
    const result = await call('Page.captureScreenshot',{format,...(format==='webp'?{quality:86}:{}),clip:{x:0,y:await js('scrollY'),width,height,scale},captureBeyondViewport:true});
    await writeFile(file,Buffer.from(result.data,'base64'));
  };
  const show = async (selector,block='start') => {
    await js('document.querySelector('+JSON.stringify(selector)+').scrollIntoView({behavior:"instant",block:'+JSON.stringify(block)+'})');
    await delay(430);
  };
  await call('Page.enable');
  await call('Runtime.enable');
  await call('Network.enable');
  await call('Page.addScriptToEvaluateOnNewDocument',{source:mode==='live'?`
    const context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type,opts) {
      return context.call(this,type,type==='webgl2'?{...opts,failIfMajorPerformanceCaveat:false}:opts);
    };
  `:`
    const context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type,opts) {
      return type==='webgl2'?null:context.call(this,type,opts);
    };
  `});
  if(mode==='screens') {
    await open();
    await expect('document.querySelector(".core-poster img").naturalWidth>0','Missing fallback');
    await snap(join(tmpdir(),'zam-core-desktop.png'));
    await open('index.html',390,844,true,true);
    await snap(join(tmpdir(),'zam-core-mobile.png'),390,844);
  } else if(mode==='project') {
    await open('index.html',1440,900,false,true);
    await expect('document.querySelector(".core-poster img").naturalWidth>0','Missing fallback');
    await snap('assets/images/zam-project.webp',1440,774,800/1440,'webp');
    await snap('assets/images/zam-project-small.webp',1440,774,400/1440,'webp');
  } else if(mode==='live') {
    await open();
    const board = await js('document.querySelector(".core-stage-hero").getBoundingClientRect().toJSON()');
    await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:board.x+board.width*.50,y:board.y+board.height*.51});
    await expect('document.querySelector(".core-stage-hero").classList.contains("core-live")','WebGL did not activate',115);
    await delay(900);
    await snap(join(tmpdir(),'zam-core-live.png'));
    await js('document.querySelector("[data-core-motion]").click()');
    assert(await js('document.querySelector("[data-core-motion]").getAttribute("aria-pressed")==="true"'), 'Core pause');
    await js('document.querySelector("[data-core-motion]").click()');
    await show('#software-development','center');
    await expect('document.querySelector(".core-stage-journey").classList.contains("core-live") && document.querySelector(".core-stage-journey").dataset.phase==="software"','Software phase did not render');
    await delay(750);
    await snap(join(tmpdir(),'zam-core-software.png'));
    await show('#ai-integration','center');
    await expect('document.querySelector(".core-stage-journey").dataset.phase==="ai"','Neural phase did not activate');
    await show('.contact-cta','center');
    await expect('document.querySelector(".contact-cta .core-stage").classList.contains("core-live")','Contact sphere did not activate');
    assert(await js('document.querySelectorAll(".core-canvas-host canvas").length===1'), 'Engine should reuse one canvas');
    await snap(join(tmpdir(),'zam-core-contact.png'));
    console.log('Verified native processor, pause/resume, software and neural phases, contact sphere and canvas reuse.');
    if(logs.length) console.log(logs);
  } else {
    const routes = ['index.html','services.html','portfolio.html','pricing.html','about.html','contact.html'];
    for(const [width,height,touch] of [[1920,1080,false],[1440,900,false],[768,1024,true],[390,844,true],[320,720,true]]) {
      for(const route of routes) {
        await open(route,width,height,touch,true);
        const result=await js(`({available:!!document.querySelector('h1'),width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,viewport:innerWidth,old:!!document.querySelector('[data-z-scene],.footer-wordmark'),navBrand:!!document.querySelector('.site-header .brand'),footerBrand:!!document.querySelector('footer .brand'),missing:[...document.images].filter(img=>img.loading!=='lazy' && (!img.complete||!img.naturalWidth)).map(img=>img.src)})`);
        assert(result.available&&result.viewport===width&&result.width===result.scroll&&!result.missing.length&&!result.old&&result.navBrand&&result.footerBrand,route+' '+JSON.stringify(result));
      }
      console.log('Checked six routes at '+width+'px');
    }
    await open();
    assert(await js('document.querySelector("h1").innerText.replace(/\\s+/g," ").trim() === "Engineering the Digital Future."'), 'Hero headline');
    await show('#software-development','center');
    await expect('document.querySelector(".core-stage-journey").dataset.phase==="software"','Software fallback did not transform');
    await show('#work');
    assert(await js(`(() => {
      const tab=document.querySelector('#exhibit-site');
      tab.focus();
      tab.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
      return document.activeElement.id==='exhibit-operations'&&!document.querySelector('.dashboard-preview').hidden;
    })()`),'Portfolio tabs');
    await open('contact.html?plan=ecommerce#inquiry');
    assert(await js('document.querySelector("#service").value==="e-commerce"'), 'Contact prefill');
    await open('pricing.html');
    assert(await js(`(() => {
      document.querySelector('.compare-options input').click();
      return document.querySelector('.compare-table th:nth-child(2)').hidden;
    })()`),'Pricing comparison controls');
    await open('portfolio.html');
    assert(await js(`(() => {
      document.querySelector('[data-filter=School]').click();
      const schools=[...document.querySelectorAll('.portfolio-card:not([hidden])')];
      return schools.length===1&&schools[0].id==='project-evergreen';
    })()`),'Portfolio filters');
    console.log('Verified fallback, headline, keyboard portfolio controls, quote form and pricing comparison.');
  }
  assert(!errors.length,errors.join('\n'));
} finally {
  socket?.close();
  child.kill();
  await delay(350);
  try { await rm(profile,{recursive:true,force:true,maxRetries:2,retryDelay:100}); } catch {}
}
