import * as THREE from '../vendor/three/three.module.min.js';
import { buildTechnologyModel, studioEnvironment } from './technology-model.js';

// Positions, Euler angles and scale for each reusable component.
const pose = (x, y, z, rx, ry, rz, scale) => [x, y, z, rx, ry, rz, scale];
const omitted = pose(0, 0, 0, 0, 0, 0, 0);
const space = {
  hero: {
    heatSink: pose(0,-1.65,0,0,0,0,.94),
    opticalPlate: pose(0,-.99,0,0,0,0,.94),
    motherboard: pose(0,-.39,0,0,0,0,.94),
    processor: pose(0,.10,0,0,0,0,.96),
    memory: pose(0,.68,0,0,0,0,.95),
    interfaceLayer: pose(0,1.12,0,0,0,0,.94),
    shell: pose(0,1.73,0,0,0,0,.95),
    energy: pose(0,0,0,0,0,0,.96),
    orbits: pose(0,-.15,0,0,0,0,1),
    laptop: pose(-2.64,.30,.73,-.13,.31,.14,.40),
    phone: pose(2.48,-.08,-.57,.06,.31,-.20,.48),
    dashboard: pose(2.22,1.45,-.28,-.06,.37,-.16,.53),
    browser: pose(.66,.99,-2.31,.04,.41,.12,.46),
    code: pose(-2.03,.80,-1.03,.04,.51,.08,.46),
    cloud: pose(-2.03,-1.22,.96,0,.21,-.10,.36),
    shield: pose(2.26,-1.07,.88,0,.52,-.11,.40),
    cube: pose(2.77,.10,.87,.13,.41,.22,.61),
    robot: pose(-1.97,-.92,1.71,.23,.50,.12,.56),
    neural: pose(.37,1.44,-.27,0,.3,0,.41),
    satellites: pose(0,0,0,0,0,0,.94)
  },
  web: {
    heatSink: pose(.18,-1.28,0,0,.16,0,.47),
    opticalPlate: pose(.18,-1.10,0,0,.16,0,.61),
    motherboard: pose(.18,-.96,0,0,.16,0,.44),
    processor: pose(-.89,-.74,.51,0,.21,0,.43),
    energy: pose(0,-.41,0,0,0,0,.55),
    orbits: pose(0,-.46,0,.16,.28,.22,.73),
    laptop: pose(-.27,-.13,.48,-.08,.40,-.09,1.16),
    phone: pose(1.38,-.20,1.00,.08,.30,-.18,1.04),
    browser: pose(-.78,1.06,-.64,-.06,.47,.03,.96),
    code: pose(1.26,1.04,-.24,-.15,.46,-.16,.56),
    cloud: pose(-1.61,.43,.71,0,.21,-.09,.54),
    cube: pose(1.81,.49,.22,.21,.46,.18,.60)
  },
  software: {
    heatSink: pose(.17,-1.15,.21,0,.3,0,.57),
    motherboard: pose(.18,-.91,.18,0,.34,0,.55),
    processor: pose(.15,-.60,.18,0,.34,0,.61),
    energy: pose(0,-.19,0,0,0,0,.53),
    orbits: pose(.02,-.32,.12,.19,.30,.17,.73),
    dashboard: pose(-.02,.53,-.06,-.08,.42,-.06,1.36),
    database: pose(1.53,-.32,.64,.04,.35,-.10,1.11),
    server: pose(-1.58,-.35,.43,.04,.47,.05,.98),
    code: pose(-.91,1.27,-1.13,-.08,.46,.13,.55),
    browser: pose(1.13,1.14,-.93,.13,.39,-.23,.46),
    robot: pose(-.77,-.85,1.62,.19,.53,.10,.66),
    cube: pose(1.96,.68,-.20,.31,.47,.19,.57)
  },
  ai: {
    opticalPlate: pose(0,-1.22,.02,0,.32,0,.58),
    motherboard: pose(0,-1.02,.02,0,.32,0,.49),
    processor: pose(0,-.76,.02,0,.32,0,.58),
    energy: pose(0,-.12,.0,0,0,0,.68),
    orbits: pose(0,.15,0,.27,.31,-.19,.69),
    neural: pose(0,.19,0,-.01,.41,-.08,1.28),
    cube: pose(1.78,.83,.41,.28,.58,.20,.73),
    shield: pose(-1.82,.45,-.01,0,.48,.10,.71),
    code: pose(1.19,-.54,1.00,.12,.38,-.15,.46),
    cloud: pose(-1.64,-.39,.71,0,.32,-.07,.49)
  },
  stack: {
    heatSink: pose(0,-1.15,0,0,.27,0,.63),
    motherboard: pose(0,-.75,0,0,.3,0,.61),
    opticalPlate: pose(0,-.36,0,0,.32,0,.68),
    processor: pose(0,.18,0,0,.30,0,1.06),
    energy: pose(0,-.17,0,0,0,0,.69),
    orbits: pose(0,.17,0,.18,.12,.16,.79),
    marks: pose(0,.03,0,0,0,0,1),
    cube: pose(-1.69,-.19,.65,.16,.32,.23,.53),
    database: pose(1.57,-.38,-.68,.04,.35,-.14,.60),
    neural: pose(.3,1.18,-.44,.06,0,.06,.45)
  },
  contact: {
    sphere: pose(0,0,0,0,.15,0,1.05),
    neural: pose(0,0,0,.12,.25,.24,.88),
    orbits: pose(0,0,0,.06,0,0,.54),
    marks: pose(0,0,0,0,0,0,.61),
    cube: pose(1.54,.41,.42,.35,.65,.49,.39),
    cloud: pose(-1.57,.31,.31,0,.31,.12,.32),
    shield: pose(1.04,-.68,1.06,-.09,.47,-.21,.32),
    energy: pose(0,0,0,0,0,0,.34)
  }
};
const cameraPositions = {
  hero: [.58,.43,10.9],
  web: [.38,.29,9.1],
  software: [.37,.27,8.95],
  ai: [.56,.35,8.9],
  stack: [.58,.46,8.75],
  contact: [.52,.31,7.35]
};
const layers = new Set(['heatSink','opticalPlate','motherboard','processor','memory','interfaceLayer','shell']);
const drift = new Set(['cloud','cube','dashboard','database','phone','code','laptop','robot','browser','shield']);
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (n, min, max) => Math.max(min, Math.min(n, max));

export function createTechnologyRenderer(canvas, context, high) {
  const renderer = new THREE.WebGLRenderer({canvas, context, alpha: true, antialias: high, powerPreference: 'low-power'});
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.transmissionResolutionScale = .45;

  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer).texture;
  scene.environmentIntensity = 1.04;
  scene.add(new THREE.HemisphereLight(0xeff6ff, 0x8e9fc9, 1.92));
  const key = new THREE.DirectionalLight(0xffffff, 2.3);
  key.position.set(-3, 8, 6);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x8cafff, 1.8);
  fill.position.set(7, 3, -4);
  scene.add(fill);
  const activeLight = new THREE.PointLight(0x73a8ff, 9, 11, 2);
  activeLight.position.set(1, 2, 3);
  scene.add(activeLight);

  const camera = new THREE.PerspectiveCamera(37, 1, .06, 45);
  const { parts, animate } = buildTechnologyModel(scene, high);
  const angles = [.58,.43,10.9];
  const current = new Map([...parts].map(([name]) => [name, omitted.slice()]));
  let width = 0;
  let height = 0;
  let pixelRatio = 0;
  let budget = high ? 1.45 : 1;
  let busyFrames = 0;
  let previousTime = 0;
  let time = 0;

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return false;
    const ratio = Math.min(devicePixelRatio || 1, budget, 1060 / Math.max(w,h));
    if (w !== width || h !== height || pixelRatio !== ratio) {
      width = w;
      height = h;
      pixelRatio = ratio;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w,h,false);
      camera.aspect = w / h;
      camera.zoom = Math.min(1.06, Math.max(.69, w / h));
      camera.updateProjectionMatrix();
    }
    return true;
  }

  return (request, now, reset = false) => {
    const delta = previousTime && !reset ? Math.min((now - previousTime) * .001,.05) : .016;
    const realDelta = now - previousTime;
    if (high && previousTime && !reset) {
      busyFrames = realDelta > 23 && realDelta < 100 ? busyFrames + 1 : Math.max(0,busyFrames-1);
      if (busyFrames >= 24 && budget > .90) {
        budget = Math.max(.90,budget - .16);
        busyFrames = 0;
      }
    }
    previousTime = now;
    if (!resize()) return false;
    time += delta;
    const { from, to, amount, pointerX, pointerY, scroll } = request;
    const openness = .33 + .67 * (.5 + .5 * Math.cos(time * .63));
    const hero = mix(Number(from === 'hero'),Number(to === 'hero'),amount);
    const ease = reset ? 1 : 1 - Math.exp(-delta * 9);
    let index = 0;
    for (const [name, part] of parts) {
      const initial = space[from][name] || omitted;
      const destination = space[to][name] || omitted;
      const next = current.get(name);
      const layerTravel = layers.has(name) ? mix(1,openness,hero) : 1;
      const floating = drift.has(name) ? .08 * Math.sin(time * 1.3 + index * .8) : .021 * Math.sin(time * 1.15 + index * .6);
      for (let i = 0; i < next.length; i += 1) {
        let target = mix(initial[i],destination[i],amount);
        if (i === 1) target = target * layerTravel + floating * mix(initial[6],destination[6],amount);
        if (i === 4 && name === 'neural') target += time * .24;
        if (i === 4 && name === 'cube') target += time * .48;
        next[i] = mix(next[i],target,ease);
      }
      part.visible = next[6] > .012;
      if (part.visible) {
        part.position.set(next[0],next[1],next[2]);
        part.rotation.set(next[3],next[4],next[5]);
        part.scale.setScalar(next[6]);
      }
      index += 1;
    }
    const startCamera = cameraPositions[from];
    const endCamera = cameraPositions[to];
    const focus = [
      mix(startCamera[0],endCamera[0],amount) + pointerX * .37 + scroll * .16,
      mix(startCamera[1],endCamera[1],amount) - pointerY * .27,
      mix(startCamera[2],endCamera[2],amount)
    ];
    focus.forEach((value,i) => { angles[i] = mix(angles[i],value,ease); });
    const [yaw, tilt, distance] = angles;
    camera.position.set(Math.sin(yaw) * Math.cos(tilt) * distance,Math.sin(tilt) * distance,Math.cos(yaw) * Math.cos(tilt) * distance);
    camera.lookAt(0,0,0);
    activeLight.position.set(pointerX * 4,.8 + pointerY * 2.1,2.7);
    activeLight.intensity = 9 + 3 * Math.sin(time * 1.7);
    animate(time,mix(.81,openness,hero),clamp(distance / 11,.59,1),pointerX,pointerY);
    renderer.render(scene,camera);
    return true;
  };
}
