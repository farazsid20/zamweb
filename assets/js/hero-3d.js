const pieces = [
  [[-1.13, .59], [1.13, .59], [1.13, 1.12], [-1.13, 1.12]],
  [[-1.11, -.60], [-.43, -.60], [1.11, .60], [.43, .60]],
  [[-1.13, -1.12], [1.13, -1.12], [1.13, -.59], [-1.13, -.59]]
];

const vertexSource = `
  attribute vec3 position;
  attribute vec3 normal;
  uniform vec2 aspect;
  uniform vec3 cameraAngle;
  uniform vec3 pieceAngle;
  uniform vec3 offset;
  uniform vec3 center;
  uniform float scale;
  varying vec3 location;
  varying vec3 surface;
  varying vec3 local;

  vec3 rotate(vec3 p, vec3 angle) {
    vec3 s = sin(angle);
    vec3 c = cos(angle);
    p.yz = mat2(c.x, s.x, -s.x, c.x) * p.yz;
    p.xz = mat2(c.y, -s.y, s.y, c.y) * p.xz;
    p.xy = mat2(c.z, s.z, -s.z, c.z) * p.xy;
    return p;
  }

  void main() {
    vec3 world = rotate(rotate(position - center, pieceAngle) + center + offset, cameraAngle);
    float perspective = 4.5 / (4.5 - world.z);
    gl_Position = vec4(world.xy * aspect * scale * perspective, -world.z * 0.22, 1.0);
    location = world;
    surface = rotate(rotate(normal, pieceAngle), cameraAngle);
    local = position;
  }
`;

const fragmentSource = `
  precision mediump float;
  uniform float time;
  varying vec3 location;
  varying vec3 surface;
  varying vec3 local;

  void main() {
    vec3 n = normalize(surface);
    vec3 view = normalize(vec3(0.0, 0.0, 4.5) - location);
    vec3 reflection = reflect(-view, n);
    float diffuse = 0.38 + 0.62 * max(0.0, dot(n, normalize(vec3(-0.4, 0.75, 0.75))));
    float facing = abs(dot(n, view));
    float fresnel = pow(1.0 - facing, 2.2);
    float flow = 0.5 + 0.5 * sin(local.x * 3.5 + local.y * 4.2 - reflection.x * 5.0 + time * 0.24);
    float secondary = 0.5 + 0.5 * cos(local.x * 5.0 - local.y * 2.5 + reflection.y * 6.0);
    float strip = exp(-13.0 * pow(reflection.y + local.x * 0.32 - 0.53, 2.0));
    float softbox = pow(max(0.0, dot(reflection, normalize(vec3(-0.37, 0.52, 0.77)))), 7.0);
    float rim = pow(max(0.0, dot(reflection, normalize(vec3(0.85, -0.14, 0.55)))), 6.0);
    vec3 cobalt = vec3(0.06, 0.17, 0.58);
    vec3 violet = vec3(0.41, 0.21, 0.78);
    vec3 cyan = vec3(0.05, 0.72, 0.95);
    vec3 pearl = vec3(0.79, 0.85, 1.0);
    vec3 pigment = mix(cobalt, violet, secondary * 0.77);
    pigment = mix(pigment, cyan, pow(flow, 3.0) * 0.87);
    float edge = 1.0 - smoothstep(0.01, 0.08, abs(abs(local.z) - 0.15));
    float brushed = 0.008 * sin(local.x * 91.0 + local.y * 29.0);
    vec3 color = pigment * (0.61 + 0.46 * diffuse);
    color = mix(color, pearl, 0.15 + 0.46 * strip * diffuse + 0.43 * softbox);
    color += rim * vec3(0.07, 0.16, 0.27) + fresnel * vec3(0.15, 0.10, 0.29);
    color += (edge * (0.16 * diffuse + 0.31 * softbox) + brushed) * pearl;
    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
  }
`;

function normalize(vector) {
  const length = Math.hypot(...vector);
  return vector.map((value) => value / length);
}

function insetCorner(previous, point, next, amount) {
  const incoming = normalize([previous[1] - point[1], point[0] - previous[0]]);
  const outgoing = normalize([point[1] - next[1], next[0] - point[0]]);
  const direction = normalize([incoming[0] + outgoing[0], incoming[1] + outgoing[1]]);
  const miter = amount / (direction[0] * incoming[0] + direction[1] * incoming[1]);
  return [point[0] + direction[0] * miter, point[1] + direction[1] * miter];
}

function beveledPrism(outline) {
  const profile = [
    [-.20, .072], [-.192, .044], [-.174, .020], [-.151, .005], [-.128, 0],
    [.128, 0], [.151, .005], [.174, .020], [.192, .044], [.20, .072]
  ];
  const points = profile.map(([z, bevel]) => outline.map((point, index) => [
    ...insetCorner(outline.at(index - 1), point, outline[(index + 1) % outline.length], bevel), z
  ]));
  const data = [];
  const triangle = (a, b, c) => {
    const u = b.map((value, i) => value - a[i]);
    const v = c.map((value, i) => value - a[i]);
    const normal = normalize([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
    [a, b, c].forEach((point) => data.push(...point, ...normal));
  };
  for (let layer = 0; layer < points.length - 1; layer += 1) {
    const start = points[layer];
    const end = points[layer + 1];
    start.forEach((point, index) => {
      const next = (index + 1) % start.length;
      triangle(point, start[next], end[next]);
      triangle(point, end[next], end[index]);
    });
  }
  const back = points[0];
  const front = points.at(-1);
  for (let index = 1; index < outline.length - 1; index += 1) {
    triangle(front[0], front[index], front[index + 1]);
    triangle(back[0], back[index + 1], back[index]);
  }
  return data;
}

function linkProgram(gl) {
  const program = gl.createProgram();
  const shaders = [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]];
  for (const [type, source] of shaders) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      gl.deleteProgram(program);
      return null;
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  gl.deleteProgram(program);
  return null;
}

export function createZRenderer(canvas) {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    depth: true,
    powerPreference: 'low-power',
    failIfMajorPerformanceCaveat: true
  });
  if (!gl) return null;
  const program = linkProgram(gl);
  if (!program) return null;

  const vertices = [];
  const meshes = pieces.map((piece) => {
    const first = vertices.length / 6;
    vertices.push(...beveledPrism(piece));
    const center = piece.reduce(([x, y, z], [px, py]) => [x + px / piece.length, y + py / piece.length, z], [0, 0, 0]);
    return { first, count: vertices.length / 6 - first, center };
  });
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.clearColor(0, 0, 0, 0);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  ['position', 'normal'].forEach((name, index) => {
    const attribute = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, 3, gl.FLOAT, false, 24, index * 12);
  });

  const uniforms = Object.fromEntries(
    ['aspect', 'cameraAngle', 'pieceAngle', 'offset', 'center', 'scale', 'time']
      .map((name) => [name, gl.getUniformLocation(program, name)])
  );
  let width = 0;
  let height = 0;

  return ({ yaw, pitch, roll, spread, time }) => {
    const ratio = Math.min(devicePixelRatio || 1, 1.5, 960 / Math.max(canvas.clientWidth, canvas.clientHeight, 1));
    const nextWidth = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const nextHeight = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (width !== nextWidth || height !== nextHeight) {
      width = nextWidth;
      height = nextHeight;
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.uniform2f(uniforms.aspect, Math.min(1, height / width), Math.min(1, width / height));
    }

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(uniforms.cameraAngle, pitch, yaw, roll);
    gl.uniform1f(uniforms.scale, .71 - spread * .22);
    gl.uniform1f(uniforms.time, time);
    meshes.forEach(({ first, count, center }, index) => {
      const side = 1 - index;
      const middle = index === 1;
      gl.uniform3f(uniforms.center, ...center);
      gl.uniform3f(uniforms.pieceAngle, spread * side * .29, spread * (middle ? -.52 : .22 * side), spread * (.12 + side * .31));
      const verticalOffset = index === 0 ? .79 : side * .51 + .04;
      gl.uniform3f(uniforms.offset, spread * (middle ? -.40 : .38 * side), spread * verticalOffset, spread * (middle ? .42 : -.08 * side));
      gl.drawArrays(gl.TRIANGLES, first, count);
    });
  };
}
