import * as THREE from '../vendor/three/three.module.min.js';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const SMALL_SPHERE = new THREE.SphereGeometry(1, 14, 10);
const PLANE = new THREE.PlaneGeometry(1, 1);
const HALF_PI = Math.PI / 2;
const TAU = Math.PI * 2;
const COLORS = { platinum: 0xe5e7eb, titanium: 0xbfc7d5, blue: 0x2563ff, purple: 0x8b5cf6, cyan: 0x00d9ff, navy: 0x0f172a };

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const result = new THREE.CanvasTexture(canvas);
  result.colorSpace = THREE.SRGBColorSpace;
  return result;
}

export function studioEnvironment(renderer) {
  const texture = canvasTexture(256, 128, (ctx, width, height) => {
    const ambient = ctx.createLinearGradient(0, 0, 0, height);
    ambient.addColorStop(0, '#f5f9ff');
    ambient.addColorStop(.36, '#9aaec9');
    ambient.addColorStop(.65, '#273556');
    ambient.addColorStop(1, '#d0d9e9');
    ctx.fillStyle = ambient;
    ctx.fillRect(0, 0, width, height);
    [
      [29, 36, 24, 10, '#ffffff'],
      [93, 24, 19, 13, '#eff4ff'],
      [161, 59, 34, 8, '#92bcff'],
      [219, 79, 21, 7, '#b395ff'],
      [246, 41, 7, 17, '#ecffff']
    ].forEach(([x, y, w, h, color]) => {
      ctx.fillStyle = color;
      ctx.fillRect(x - w, y - h, w * 2, h * 2);
    });
  });
  const filter = new THREE.PMREMGenerator(renderer);
  filter.compileEquirectangularShader();
  const target = filter.fromEquirectangular(texture);
  texture.dispose();
  filter.dispose();
  return target;
}

function roundedGeometry(w, d, t, radius = .12, bevel = .035) {
  const x = w / 2;
  const y = d / 2;
  const r = Math.min(x, y, radius);
  const shape = new THREE.Shape();
  shape.moveTo(-x + r, -y);
  shape.lineTo(x - r, -y);
  shape.quadraticCurveTo(x, -y, x, -y + r);
  shape.lineTo(x, y - r);
  shape.quadraticCurveTo(x, y, x - r, y);
  shape.lineTo(-x + r, y);
  shape.quadraticCurveTo(-x, y, -x, y - r);
  shape.lineTo(-x, -y + r);
  shape.quadraticCurveTo(-x, -y, -x + r, -y);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(.006, t - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel,
    bevelSegments: 2, curveSegments: 4, steps: 1
  });
  geometry.center();
  geometry.rotateX(-HALF_PI);
  return geometry;
}

function mesh(group, geometry, material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  group.add(object);
  return object;
}

function block(group, material, size, center = [0, 0, 0]) {
  const object = mesh(group, BOX, material, ...center);
  object.scale.set(...size);
  return object;
}

function ball(group, material, radius, center = [0, 0, 0]) {
  const object = mesh(group, SMALL_SPHERE, material, ...center);
  object.scale.setScalar(radius);
  return object;
}

function instances(group, material, geometry, values) {
  const batch = new THREE.InstancedMesh(geometry, material, values.length);
  const matrix = new THREE.Matrix4();
  values.forEach(([x, y, z, sx = 1, sy = 1, sz = 1], index) => {
    matrix.makeScale(sx, sy, sz).setPosition(x, y, z);
    batch.setMatrixAt(index, matrix);
  });
  batch.instanceMatrix.needsUpdate = true;
  group.add(batch);
  return batch;
}

function lineGeometry(vertices) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices.flat(), 3));
  return geometry;
}

function edge(group, vertices, color, opacity) {
  const lines = new THREE.LineSegments(lineGeometry(vertices), new THREE.LineBasicMaterial({
    color, transparent: true, opacity, depthWrite: false
  }));
  group.add(lines);
  return lines;
}

function surface(group, texture, w, h, position, horizontal = false) {
  const object = mesh(group, PLANE, new THREE.MeshBasicMaterial({
    map: texture, transparent: true, toneMapped: false, depthWrite: false
  }), ...position);
  object.scale.set(w, h, 1);
  if (horizontal) object.rotation.x = -HALF_PI;
  return object;
}

function traces(central = false) {
  return canvasTexture(512, 512, (ctx, size) => {
    ctx.fillStyle = central ? '#25297b' : '#111d38';
    ctx.fillRect(0, 0, size, size);
    const glow = ctx.createRadialGradient(256, 256, 10, 256, 256, 360);
    glow.addColorStop(0, central ? '#3576da' : '#274673');
    glow.addColorStop(.65, central ? '#45379b' : '#172846');
    glow.addColorStop(1, '#122445');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#81b1f580';
    ctx.lineWidth = 2;
    ctx.strokeRect(13, 13, 486, 486);

    for (let quadrant = 0; quadrant < 4; quadrant += 1) {
      ctx.save();
      ctx.translate(256, 256);
      ctx.rotate(quadrant * HALF_PI);
      for (let i = 0; i < 11; i += 1) {
        const spread = i * 9 - 46;
        const bend = 107 + (i % 3) * 20;
        const tip = 170 + (i % 4) * 18;
        ctx.strokeStyle = ['#76edff', '#448cf4', '#9c8df8', '#2e73a7'][i % 4];
        ctx.lineWidth = i % 4 === 0 ? 2.4 : 1.5;
        ctx.shadowColor = i % 2 ? '#15e4ff' : '#7971ff';
        ctx.shadowBlur = i % 4 === 0 ? 8 : 0;
        ctx.beginPath();
        ctx.moveTo(central ? 23 : 95, spread);
        ctx.lineTo(bend, spread);
        ctx.lineTo(bend + 12, spread + (i - 5) * 5);
        ctx.lineTo(tip, spread + (i - 5) * 5);
        ctx.stroke();
        ctx.fillStyle = '#a4edf9';
        ctx.fillRect(tip - 1, spread + (i - 5) * 5 - 2, 5, 4);
      }
      ctx.restore();
    }
    if (central) {
      ctx.fillStyle = '#d5f8ff';
      ctx.shadowColor = '#03d9ff';
      ctx.shadowBlur = 28;
      ctx.font = '800 96px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('AI', 256, 255);
    }
  });
}

function interfaceTexture(kind) {
  return canvasTexture(384, 240, (ctx, w, h) => {
    const fill = ctx.createLinearGradient(0, 0, w, h);
    fill.addColorStop(0, kind === 'web' ? '#253e96' : '#151c48');
    fill.addColorStop(1, kind === 'web' ? '#53268f' : '#352060');
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#b4d6ff';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = '#7fbcff22';
    ctx.fillRect(0, 0, w, 30);
    ['#a6ddff', '#af9ffa', '#cfedff'].forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(15 + i * 12, 15, 3, 0, TAU);
      ctx.fill();
    });
    ctx.textBaseline = 'middle';
    ctx.font = '700 19px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(kind === 'web' ? 'Digital studio' : kind === 'code' ? 'Workspace.ts' : 'Operations', 24, 58);
    if (kind === 'code') {
      ['const workflow = connect();', 'await sync(workflow);', 'return insights;'].forEach((line, i) => {
        ctx.fillStyle = ['#8defff', '#cdb6ff', '#f1f2ff'][i];
        ctx.font = '15px monospace';
        ctx.fillText(line, 25, 106 + i * 32);
      });
      return;
    }
    if (kind === 'web') {
      ctx.font = '700 36px sans-serif';
      ctx.fillText('Ideas into', 25, 107);
      ctx.fillText('impact.', 25, 145);
      ctx.fillStyle = '#e0e7ff';
      ctx.fillRect(25, 174, 100, 4);
      ctx.fillRect(25, 189, 73, 3);
      ctx.lineWidth = 15;
      ctx.strokeStyle = '#a5c6ff';
      ctx.shadowColor = '#00d9ff';
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.ellipse(277, 131, 66, 45, -.64, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = '#9f74f8';
      ctx.beginPath();
      ctx.ellipse(277, 131, 70, 47, .63, 0, TAU);
      ctx.stroke();
      return;
    }
    [11, 5, 18, 8, 25, 13, 30, 19].forEach((count, i) => {
      ctx.fillStyle = i % 2 ? '#a690ff' : '#75dfff';
      ctx.fillRect(26 + i * 41, 190 - count * 3, 18, count * 3);
    });
    ctx.strokeStyle = '#93d2ff6d';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(22, 191);
    ctx.lineTo(357, 191);
    ctx.stroke();
    ctx.fillStyle = '#dfdaff';
    ctx.font = '12px sans-serif';
    ctx.fillText('ILLUSTRATIVE DATA', 25, 214);
  });
}

function labelTexture(label) {
  return canvasTexture(128, 96, (ctx, w, h) => {
    ctx.fillStyle = '#ecf5ffe6';
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(4, 4, w - 8, h - 8, 18);
    else ctx.rect(4, 4, w - 8, h - 8);
    ctx.fill();
    ctx.strokeStyle = '#8b97ee';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#253275';
    ctx.font = '800 30px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w / 2, h / 2);
  });
}

function glowTexture() {
  return canvasTexture(64, 64, (ctx) => {
    const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 31);
    glow.addColorStop(0, '#b8f5ffcb');
    glow.addColorStop(.18, '#6bafff9c');
    glow.addColorStop(.44, '#547fff4c');
    glow.addColorStop(1, '#547fff00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 64);
  });
}

export function buildTechnologyModel(scene, high) {
  const parts = new Map();
  const group = (name) => {
    const object = new THREE.Group();
    object.visible = false;
    scene.add(object);
    parts.set(name, object);
    return object;
  };
  const metal = new THREE.MeshPhysicalMaterial({
    color: COLORS.titanium, metalness: .86, roughness: .24, clearcoat: .57, anisotropy: .28
  });
  const platinum = metal.clone();
  platinum.color.setHex(COLORS.platinum);
  platinum.roughness = .16;
  const dark = new THREE.MeshStandardMaterial({ color: 0x23365b, roughness: .35, metalness: .55 });
  const carbon = new THREE.MeshStandardMaterial({ color: COLORS.navy, roughness: .4, metalness: .34 });
  const foil = new THREE.MeshPhysicalMaterial({ color: 0x87b6fb, metalness: .55, roughness: .28 });
  const amber = new THREE.MeshStandardMaterial({ color: 0xe0cd97, metalness: .85, roughness: .33 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xb4d9fe, metalness: .07, roughness: .13, clearcoat: .88,
    transmission: high ? .68 : 0, thickness: .34, ior: 1.43,
    transparent: !high, opacity: high ? 1 : .51, depthWrite: high
  });
  const optic = glass.clone();
  optic.color.setHex(0xa6aafb);
  const blue = new THREE.MeshStandardMaterial({
    color: COLORS.blue, emissive: 0x234af6, emissiveIntensity: .5, metalness: .33, roughness: .21
  });
  const purple = new THREE.MeshStandardMaterial({
    color: COLORS.purple, emissive: 0x6034eb, emissiveIntensity: .47, metalness: .28, roughness: .26
  });
  const cyan = new THREE.MeshStandardMaterial({
    color: 0x77eaff, emissive: COLORS.cyan, emissiveIntensity: .66, metalness: .16, roughness: .32
  });
  const glow = glowTexture();
  const boardTexture = traces();
  const processorTexture = traces(true);
  const webTexture = interfaceTexture('web');
  const dashboardTexture = interfaceTexture('software');
  const codeTexture = interfaceTexture('code');
  const torch = (parent, scale, opacity, x = 0, y = 0, z = 0) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, opacity, depthWrite: false }));
    sprite.position.set(x, y, z);
    sprite.scale.set(scale, scale, 1);
    parent.add(sprite);
    return sprite;
  };

  const heatSink = group('heatSink');
  mesh(heatSink, roundedGeometry(4.08, 4.08, .22), metal);
  const fins = Array.from({ length: 14 }, (_, i) => [(i - 6.5) * .268, .14, 0, .087, .19, 3.66]);
  instances(heatSink, platinum, BOX, fins);
  mesh(heatSink, roundedGeometry(3.94, 3.94, .025, .11, .006), dark, 0, -.09, 0);

  const opticalPlate = group('opticalPlate');
  mesh(opticalPlate, roundedGeometry(3.87, 3.87, .095, .15, .023), glass);
  const opticalGrid = [];
  for (let i = -5; i <= 5; i += 1) {
    const interval = i * .31;
    opticalGrid.push([interval, .055, -1.56], [interval, .055, 1.56], [-1.56, .055, interval], [1.56, .055, interval]);
  }
  edge(opticalPlate, opticalGrid, 0x92e0ff, .39);
  instances(opticalPlate, cyan, SMALL_SPHERE, [
    [-1.7,.055,-1.7,.035,.035,.035],[1.7,.055,-1.7,.035,.035,.035],
    [-1.7,.055,1.7,.035,.035,.035],[1.7,.055,1.7,.035,.035,.035]
  ]);

  const motherboard = group('motherboard');
  mesh(motherboard, roundedGeometry(4.06, 4.06, .15), dark);
  mesh(motherboard, roundedGeometry(4.085, 4.085, .026, .11, .008), metal, 0, -.043, 0);
  surface(motherboard, boardTexture, 3.97, 3.97, [0, .084, 0], true);
  const circuitMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { clock: { value: 0 } },
    vertexShader: `
      varying vec2 boardUV;
      void main() {
        boardUV = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float clock;
      varying vec2 boardUV;
      void main() {
        vec2 p = (boardUV - 0.5) * 2.0;
        vec2 q = abs(p.x) > abs(p.y) ? p : p.yx;
        float lane = floor((q.y + 0.34) * 21.0);
        float track = 1.0 - smoothstep(0.013, 0.105, abs(fract((q.y + 0.34) * 21.0) - 0.40));
        float signal = pow(0.50 + 0.50 * cos(abs(q.x) * 14.0 - clock * 4.0 + lane * 0.56), 14.0);
        float clip = smoothstep(0.41, 0.46, abs(q.x)) * (1.0 - smoothstep(0.91, 0.94, abs(q.x))) * (1.0 - smoothstep(0.30, 0.37, abs(q.y)));
        gl_FragColor = vec4(mix(vec3(0.28, 0.76, 1.0), vec3(0.65, 0.58, 1.0), mod(lane, 2.0)), track * signal * clip * 0.87);
      }`
  });
  const circuitPulse = mesh(motherboard, PLANE, circuitMaterial, 0, .089, 0);
  circuitPulse.rotation.x = -HALF_PI;
  circuitPulse.scale.set(3.97,3.97,1);
  const transistors = [];
  const terminals = [];
  for (let i = 0; i < 9; i += 1) {
    const across = (i - 4) * .37;
    const size = .115 + (i % 3) * .035;
    transistors.push([across,.12,-1.62,size,.087,.27], [1.63,.12,across,.27,.087,size],
      [across,.12,1.62,size,.087,.27], [-1.63,.12,across,.27,.087,size]);
    terminals.push([across,.105,-1.48,size,.021,.044], [1.48,.105,across,.044,.021,size],
      [across,.105,1.48,size,.021,.044], [-1.48,.105,across,.044,.021,size]);
  }
  instances(motherboard, carbon, BOX, transistors);
  instances(motherboard, amber, BOX, terminals);
  instances(motherboard, platinum, SMALL_SPHERE, [-1,1].flatMap(x => [-1,1].map(z => [x*1.82,.095,z*1.82,.085,.028,.085])));

  const processor = group('processor');
  mesh(processor, roundedGeometry(1.88, 1.88, .18), platinum);
  mesh(processor, roundedGeometry(1.78, 1.78, .12), blue, 0, .10, 0);
  mesh(processor, roundedGeometry(1.64, 1.64, .062, .12, .015), optic, 0, .176, 0);
  surface(processor, processorTexture, 1.57, 1.57, [0, .21, 0], true);
  const pins = [];
  for (let i = 0; i < 19; i += 1) {
    const slide = (i - 9) * .089;
    pins.push([slide,-.002,1.01,.037,.126,.18], [slide,-.002,-1.01,.037,.126,.18],
      [1.01,-.002,slide,.18,.126,.037], [-1.01,-.002,slide,.18,.126,.037]);
  }
  instances(processor, platinum, BOX, pins);
  const processorGlow = torch(processor, 1.5, .38, 0, .25, 0);

  const memory = group('memory');
  const racks = [];
  for (const side of [-1, 1]) {
    mesh(memory, roundedGeometry(2.53, .49, .083, .072, .016), dark, 0, 0, side * 1.48);
    block(memory, amber, [2.37, .025, .055], [0, .03, side * 1.70]);
    for (let i = 0; i < 5; i += 1) racks.push([(i - 2) * .45, .065, side * 1.48, .34, .09, .31]);
  }
  instances(memory, carbon, BOX, racks);

  const interfaceLayer = group('interfaceLayer');
  const film = new THREE.MeshPhysicalMaterial({ color: 0xc8dcff, roughness: .18, transparent: true, opacity: .20, depthWrite: false, clearcoat: .26 });
  mesh(interfaceLayer, roundedGeometry(3.42, 3.42, .058, .14, .013), film);
  edge(interfaceLayer, [
    [-1.52,.04,-1.52], [1.52,.04,-1.52], [1.52,.04,-1.52], [1.52,.04,1.52],
    [1.52,.04,1.52], [-1.52,.04,1.52], [-1.52,.04,1.52], [-1.52,.04,-1.52],
    [-1.52,.04,0], [1.52,.04,0], [0,.04,-1.52], [0,.04,1.52]
  ], COLORS.cyan, .56);

  const shell = group('shell');
  const side = roundedGeometry(3.86, .235, .16, .085, .034);
  mesh(shell, side, platinum, 0, 0, -1.93);
  mesh(shell, side, platinum, 0, 0, 1.93);
  mesh(shell, side, platinum, -1.93, 0, 0).rotation.y = HALF_PI;
  mesh(shell, side, platinum, 1.93, 0, 0).rotation.y = HALF_PI;
  instances(shell, cyan, BOX, [
    [-1.5,.084,1.93,.35,.015,.032],[1.2,.084,1.93,.45,.015,.032],
    [1.93,.084,-.52,.032,.015,.38],[-1.93,.084,0,.032,.015,.31]
  ]);

  const energy = group('energy');
  const beams = [
    [-1.45,-1.54,-1.38],[-1.45,1.67,-1.38],[1.45,-1.54,-1.38],[1.45,1.67,-1.38],
    [-1.45,-1.54,1.38],[-1.45,1.67,1.38],[1.45,-1.54,1.38],[1.45,1.67,1.38],
    [0,-1.2,0],[0,1.5,0]
  ];
  edge(energy, beams, 0x48cfff, .61);
  const sparks = beams.filter((_, i) => i % 2 === 0).map(([x, , z]) => ball(energy, cyan, .038, [x, 0, z]));

  const orbits = group('orbits');
  const firstRing = mesh(orbits, new THREE.TorusGeometry(2.92, .023, 7, 112), platinum);
  const secondRing = mesh(orbits, new THREE.TorusGeometry(3.06, .017, 7, 112), foil);
  firstRing.rotation.set(1.27,.15,.28);
  secondRing.rotation.set(-1.40,.31,-.09);
  const trim = mesh(orbits, new THREE.TorusGeometry(3.075, .016, 6, 58, 1.65), purple);
  trim.rotation.copy(secondRing.rotation);
  trim.rotation.z += .85;
  const orbitDot = ball(orbits, cyan, .075);

  const laptop = group('laptop');
  mesh(laptop, roundedGeometry(2.30, 1.37, .085, .095, .017), metal, 0, -.39, .52);
  block(laptop, dark, [1.73, .022, .64], [0, -.337, .51]);
  instances(laptop, foil, BOX, Array.from({ length: 42 }, (_, i) => [((i % 14)-6.5)*.108,-.32,.37+Math.floor(i/14)*.14,.069,.02,.083]));
  block(laptop, foil, [.51,.012,.23], [0,-.332,.94]);
  block(laptop, metal, [2.26,1.4,.11], [0,.31,-.13]);
  block(laptop, carbon, [2.19,1.33,.05], [0,.31,-.061]);
  surface(laptop, webTexture, 2.03, 1.21, [0,.31,-.032]);

  const phone = group('phone');
  const phoneBody = mesh(phone, roundedGeometry(.64, 1.31, .09, .095, .023), platinum);
  phoneBody.rotation.x = HALF_PI;
  const phoneScreen = mesh(phone, roundedGeometry(.59, 1.25, .019, .078, .003), carbon, 0, 0, .046);
  phoneScreen.rotation.x = HALF_PI;
  surface(phone, webTexture, .51, 1.12, [0,-.024,.060]);
  block(phone, dark, [.12,.028,.014], [0,.515,.070]);

  const dashboard = group('dashboard');
  block(dashboard, optic, [2.16,1.34,.1]);
  surface(dashboard, dashboardTexture, 2.02, 1.24, [0,0,.062]);
  const code = group('code');
  block(code, optic, [1.89,1.17,.09]);
  surface(code, codeTexture, 1.76, 1.08, [0,0,.054]);
  const browser = group('browser');
  block(browser, glass, [2.32,1.45,.07]);
  surface(browser, webTexture, 2.2, 1.34, [0,0,.046]);

  const database = group('database');
  const disc = new THREE.CylinderGeometry(.46, .46, .18, 27);
  const lip = new THREE.TorusGeometry(.45,.019,6,32);
  for (let i = 0; i < 4; i += 1) {
    const y = (i - 1.5) * .22;
    mesh(database, disc, i % 2 ? foil : metal, 0, y, 0);
    mesh(database, lip, cyan, 0, y + .078, 0).rotation.x = HALF_PI;
  }

  const server = group('server');
  for (let i = 0; i < 4; i += 1) {
    const y = i * .24 - .35;
    block(server, i % 2 ? metal : dark, [1.01,.19,.62], [0,y,0]);
    block(server, carbon, [.86,.09,.028], [0,y,.319]);
    ball(server, cyan, .028, [.32,y,.341]);
    ball(server, purple, .025, [.21,y,.341]);
  }

  const cube = group('cube');
  mesh(cube, new THREE.BoxGeometry(.55,.55,.55), optic);
  const cubeFrame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.56,.56,.56)),
    new THREE.LineBasicMaterial({ color: 0xb6e7ff, transparent: true, opacity: .85 }));
  cube.add(cubeFrame);
  mesh(cube, new THREE.OctahedronGeometry(.17), purple);

  const satellites = group('satellites');
  const chipLocations = [[-2.29,-.57,-1.58],[2.34,.81,1.20],[.53,1.53,-2.09]];
  const chips = chipLocations.map(([x,y,z],index) => {
    const chip = new THREE.Group();
    chip.position.set(x,y,z);
    mesh(chip, roundedGeometry(.32,.33,.062,.046,.013), carbon);
    block(chip, index % 2 ? blue : purple, [.21,.04,.22], [0,.049,0]);
    const contacts = Array.from({ length: 6 },(_,i)=>[(i%3-1)*.095,.007,i < 3 ? -.166 : .166,.037,.033,.095]);
    instances(chip, platinum, BOX, contacts);
    satellites.add(chip);
    return chip;
  });

  const cloud = group('cloud');
  [[0,.12,.03,.30],[-.29,-.03,0,.23],[.29,-.05,.01,.22],[.08,-.14,.08,.24]].forEach(([x,y,z,r]) => ball(cloud, glass, r, [x,y,z]));
  block(cloud, foil, [.82,.058,.23], [0,-.23,0]);
  const shield = group('shield');
  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(-.41,.36);
  shieldShape.quadraticCurveTo(0,.60,.41,.36);
  shieldShape.lineTo(.36,-.16);
  shieldShape.quadraticCurveTo(.29,-.38,0,-.55);
  shieldShape.quadraticCurveTo(-.29,-.38,-.36,-.16);
  shieldShape.closePath();
  mesh(shield, new THREE.ExtrudeGeometry(shieldShape, {
    depth: .08, bevelEnabled: true, bevelSegments: 2, bevelSize: .025, bevelThickness: .025, steps: 1
  }), blue);
  edge(shield, [[-.19,-.01,.12],[-.055,-.15,.12],[-.055,-.15,.12],[.20,.13,.12]], 0xe8faff, 1);

  const robot = group('robot');
  const joint = new THREE.CylinderGeometry(.17,.17,.16,18);
  mesh(robot, joint, metal, -.32,-.20,0).rotation.x = HALF_PI;
  mesh(robot, joint, platinum, .02,.14,0).rotation.x = HALF_PI;
  mesh(robot, joint, metal, .38,.01,0).rotation.x = HALF_PI;
  block(robot, metal, [.49,.13,.16], [-.15,-.03,0]).rotation.z = .79;
  block(robot, foil, [.42,.15,.16], [.2,.08,0]).rotation.z = -.36;
  ball(robot, cyan, .075, [.02,.14,.1]);

  const neural = group('neural');
  const nodeCount = high ? 42 : 28;
  const nodes = Array.from({ length: nodeCount }, (_, index) => {
    const y = 1 - (index + .5) * 2 / nodeCount;
    const radius = Math.sqrt(1 - y * y) * (1.37 + .12 * Math.sin(index * 4.7));
    const angle = index * 2.399963;
    return [Math.cos(angle) * radius, 1.44 * y, Math.sin(angle) * radius];
  });
  const links = [];
  nodes.forEach((node, index) => {
    const nearest = nodes.map((other, i) => [i, Math.hypot(...other.map((n, j) => n - node[j]))])
      .filter(([i]) => i !== index).sort((a, b) => a[1] - b[1]).slice(0, index % 3 ? 3 : 4);
    nearest.filter(([i]) => i > index).forEach(([i]) => links.push(node, nodes[i]));
  });
  edge(neural, links, 0x79bcff, .71);
  instances(neural, cyan, SMALL_SPHERE, nodes.filter((_, i) => i % 3).map(point => [...point,.052,.052,.052]));
  instances(neural, purple, SMALL_SPHERE, nodes.filter((_, i) => i % 3 === 0).map(point => [...point,.075,.075,.075]));
  torch(neural, 1.83, .43);
  const neuralPulse = ball(neural, cyan, .084);

  const sphere = group('sphere');
  mesh(sphere, new THREE.SphereGeometry(1.19,32,24), optic);
  mesh(sphere, new THREE.IcosahedronGeometry(.78,1), blue);
  torch(sphere, 2.95, .49, 0, 0, .15);
  [.99,1.24,1.51].forEach((radius, index) => {
    const arc = mesh(sphere, new THREE.TorusGeometry(radius,.02,7,70), index % 2 ? cyan : platinum);
    arc.rotation.set(.63 + index * .62,.28 + index * .37,index * .37);
  });

  const marks = group('marks');
  const tags = ['JS','.NET','C#','SQL','API','AI'];
  const tagSprites = tags.map((label) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: labelTexture(label), transparent: true, toneMapped: false, depthWrite: false
    }));
    sprite.scale.set(.69,.52,1);
    marks.add(sprite);
    return sprite;
  });

  const count = high ? 110 : 36;
  const fieldCoordinates = new Float32Array(count * 3);
  const fieldFactors = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    fieldFactors[i * 4] = i * 2.399963;
    fieldFactors[i * 4 + 1] = 1.8 + (Math.sin(i * 4.6) + 1) * .8;
    fieldFactors[i * 4 + 2] = .9 + .99 * Math.cos(i * 8.1);
    fieldFactors[i * 4 + 3] = .4 + (i % 5) * .17;
  }
  const field = new THREE.BufferGeometry();
  field.setAttribute('position', new THREE.BufferAttribute(fieldCoordinates,3).setUsage(THREE.DynamicDrawUsage));
  const dust = new THREE.Points(field,new THREE.PointsMaterial({
    color: 0x518fef, map: glow, transparent: true, opacity: .76, depthWrite: false, size: high ? .14 : .19
  }));
  dust.frustumCulled = false;
  scene.add(dust);

  const animate = (time, exploded, pocket, pointerX, pointerY) => {
    circuitMaterial.uniforms.clock.value = time;
    processorGlow.material.opacity = .42 + .11 * Math.sin(time * 2.7);
    if (energy.visible) energy.scale.y *= .40 + exploded * .68;
    sparks.forEach((spark, index) => { spark.position.y = ((time * .78 + index * .38) % 3.1) - 1.50; });
    firstRing.rotation.z = .28 + time * .19;
    secondRing.rotation.z = -.09 - time * .14;
    firstRing.rotation.x = 1.27 + .13 * Math.sin(time * .43);
    secondRing.rotation.y = .31 + .14 * Math.sin(time * .32);
    trim.rotation.y = secondRing.rotation.y;
    trim.rotation.z = .85 - time * .14;
    chips.forEach((chip,index) => {
      chip.position.y = chipLocations[index][1] + .16 * Math.sin(time * 1.41 + index * 2);
      chip.rotation.set(.22 + .17 * Math.sin(time + index), time * (.19 + index * .06), -.16 * (index - 1));
    });
    orbitDot.position.set(Math.cos(time * .85) * 2.92, .51 * Math.sin(time * 1.2), Math.sin(time * .85) * 2.92);
    const linkNumber = Math.floor(time * 5) % (links.length / 2);
    const point = (time * 5) % 1;
    const start = links[linkNumber * 2];
    const end = links[linkNumber * 2 + 1];
    neuralPulse.position.set(...start.map((value, i) => value + (end[i] - value) * point));
    tagSprites.forEach((sprite, i) => {
      const phi = TAU * i / tags.length + time * .24;
      sprite.position.set(Math.cos(phi) * 2.29,.48 + Math.sin(phi * 2) * .38,Math.sin(phi) * 2.29);
    });
    for (let i = 0; i < count; i += 1) {
      const angle = fieldFactors[i * 4] + time * .14 * fieldFactors[i * 4 + 3];
      const radius = fieldFactors[i * 4 + 1] * pocket;
      const x = Math.cos(angle) * radius;
      const y = (fieldFactors[i * 4 + 2] - 1) * pocket + .23 * Math.sin(time + i);
      const dx = x - pointerX * 4;
      const dy = y + pointerY * 4;
      const deflection = Math.max(0,1 - Math.hypot(dx,dy) / 1.38) * .54;
      fieldCoordinates[i * 3] = x + dx * deflection + pointerX * .16;
      fieldCoordinates[i * 3 + 1] = y + dy * deflection;
      fieldCoordinates[i * 3 + 2] = Math.sin(angle) * radius;
    }
    field.attributes.position.needsUpdate = true;
  };
  return { parts, animate };
}
