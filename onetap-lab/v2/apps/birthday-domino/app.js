import * as THREE from './vendor/three.module.js';

/* ══════════════════════════════════════════════════════════
   도미노 데이 (V3)
   - V2 구조·디자인 그대로 + 아래 3가지 추가
     1) 기념일별 링크 버튼 문구 자동 맞춤 (직접 수정도 가능, 공유 파라미터 lt)
     2) 보내는 사람(선택) → 편지지 우측 하단 'From. 이름' (공유 파라미터 f)
     3) 편지지가 펼쳐진 뒤 하단 바가 '✨ 나도 도미노 보내기' 바이럴 버튼으로 전환 (받은 사람만 · 만든 사람은 공유 버튼 유지)
     4) 모든 입력창에 X(지우기) 버튼
   - 생일 도미노(V1) 구조·디자인 그대로
   - 기념일 성격(생일·결혼·졸업·개업·기념일) 칩 → 기본 문구 + 편지지 상단 배지
   - 연결 링크(선택) → 편지지 위에 실제 클릭 가능한 <a> 링크 버튼, 공유 링크에도 포함
   ══════════════════════════════════════════════════════════ */

/* ── 0. utils ── */
const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeInCubic = (t) => t * t * t;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const smoothstep = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/* 기본 날짜 — 기기에 보이는 오늘 날짜(YYYY.MM.DD). 공유 링크의 d 값이 있으면 그 값을 쓴다 */
const DEFAULT_D = todayDigits();
const DEFAULT_OCC = 'birthday';

/* 기념일 성격 — 고르면 그 기념일에 어울리는 기본 문구와 편지지 상단 배지가 바뀐다 */
const OCCASIONS = {
  birthday: { chip: '생일',      emoji: '🎂', color: '#F0876A', def: '당신의 모든 날을 응원해요 ❤️',              link: '🎁 생일 안내·선물 보기' },
  wedding:  { chip: '결혼',      emoji: '💍', color: '#EE8AA8', def: '두 사람의 새로운 시작을 진심으로 축하해요 ❤️', link: '💍 모바일 청첩장 보기' },
  grad:     { chip: '졸업·입학', emoji: '🎓', color: '#7FB4DA', def: '새로운 계절로 가는 첫걸음, 응원할게요 🎓',      link: '🎓 축하·안내 페이지 보기' },
  open:     { chip: '개업·오픈', emoji: '🎉', color: '#EFA24A', def: '첫 문을 여는 날, 좋은 일만 가득하길 🎉',       link: '🎉 오픈 행사·매장 보기' },
  anniv:    { chip: '기념일',    emoji: '✨', color: '#B49BDB', def: '함께한 시간만큼 더 빛나는 하루가 되길 ✨',      link: '✨ 특별한 페이지 보기' },
  christmas:{ chip: '크리스마스', emoji: '🎄', color: '#2F9C63', def: '따뜻한 크리스마스, 사랑하는 사람과 함께 보내세요 🎄', link: '🎄 크리스마스 페이지 보기' },
  newyear:  { chip: '새해',      emoji: '🌅', color: '#E08B2C', def: '새해 첫날, 바라는 모든 일이 이루어지길 바라요 🌅', link: '🌅 새해 인사·이벤트 보기' },
};
const OCC_ALIAS = { school: 'grad' };          // V2 공유 링크(c=school)도 그대로 열리게
const occKey = (k) => OCC_ALIAS[k] || k;
const occ = (k) => OCCASIONS[occKey(k)] || OCCASIONS[DEFAULT_OCC];
const DEFAULT_M = OCCASIONS[DEFAULT_OCC].def;
const URL_MAX = 600;

/* ── 1. 상수 ── */
const CFG = {
  tw: 1.0, th: 1.9, td: 0.5, gapX: 0.135, gapY: 0.12, layers: 3, layerGap: 0.035,
  gapChar: 0.64, dotW: 1.0, dotH: 1.5, dotD: 1.15,
};
const DIGIT_W = 4 * (CFG.tw + CFG.gapX) - CFG.gapX;
const DIGIT_H = 7 * (CFG.th + CFG.gapY) - CFG.gapY;
const DEPTH = CFG.layers * CFG.td + (CFG.layers - 1) * CFG.layerGap;

const CARD_W = 30;
const CARD_D = 32;
const CARD_TEX_W = 1680;
const CARD_TEX_H = Math.round(CARD_TEX_W * CARD_D / CARD_W); // 30 : 26
const CARD_Y = 0.05;
const CARD_Z = 24;

const COLORS = {
  '0': '#7FB4DA', '1': '#F0876A', '2': '#F2AE6A', '3': '#B49BDB', '4': '#F1A24A',
  '5': '#7FC8BC', '6': '#EE8AA8', '7': '#8FCFA6', '8': '#F0A79C', '9': '#F3C246',
  dot: '#F7F2E9',
};
// 무지개 파스텔 순서 (글자 순서대로) — 시안 1995.05.21 과 같은 배열
const PALETTE = ['#F0876A', '#F3C246', '#8FCFA6', '#B49BDB', '#F07A52', '#F5876F', '#7FB4DA', '#EE8AA8', '#F2AE6A', '#7FC8BC'];

const GLYPHS = {
  '0': ['.XX.', 'X..X', 'X..X', 'X..X', 'X..X', 'X..X', '.XX.'],
  '1': ['.X..', 'XX..', '.X..', '.X..', '.X..', '.X..', 'XXX.'],
  '2': ['.XX.', 'X..X', '...X', '..X.', '.X..', 'X...', 'XXXX'],
  '3': ['XXX.', '...X', '...X', '.XX.', '...X', '...X', 'XXX.'],
  '4': ['..X.', '.XX.', 'X.X.', 'X.X.', 'XXXX', '..X.', '..X.'],
  '5': ['XXXX', 'X...', 'XXX.', '...X', '...X', 'X..X', '.XX.'],
  '6': ['.XX.', 'X...', 'X...', 'XXX.', 'X..X', 'X..X', '.XX.'],
  '7': ['XXXX', '...X', '..X.', '..X.', '.X..', '.X..', '.X..'],
  '8': ['.XX.', 'X..X', 'X..X', '.XX.', 'X..X', 'X..X', '.XX.'],
  '9': ['.XX.', 'X..X', 'X..X', '.XXX', '...X', '...X', '.XX.'],
};

/* ── 2. state ── */
const state = {
  digits: DEFAULT_D,
  message: DEFAULT_M,
  occasion: DEFAULT_OCC,  // 생일·결혼·졸업·개업·기념일
  url: '',                // 편지지에 연결할 링크(선택) — http(s)만
  from: '',               // 보내는 사람(선택) → 편지지 우측 하단 'From. 이름'
  linkLabel: '',          // 링크 버튼 문구 직접 지정(선택) — 비우면 기념일별 자동
  phase: 'stand',       // stand | falling | revealed | restack
  sound: true,
};
let sheetOcc = DEFAULT_OCC;   // 시트에서 고르는 중인 기념일(적용 전)
let justBuilt = false;        // '도미노 세우기' 직후 — 하단 바를 공유 버튼으로 바꾼다
let isSharedView = false;     // 공유 링크(?d=…)로 '받은' 화면 — ≡ 메뉴에서는 원 발신자 정보를 비우고 연다

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isNarrow = () => innerWidth / innerHeight < 0.9;

/* ── 3. DOM cache ── */
const dom = {};
let W = innerWidth, H = innerHeight;

/* ── 4. three.js ── */
let renderer, scene, camera, rowGroup, cardMesh, cardTexture, cardCanvas, cardGroup;
let dustPool = [], confetti = [], confettiGroup;
let ringMesh, ringGlow, ringGroup;
let camBase = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 42 };
let camTween = null;
let shakeT = 0, shakeAmp = 0;
let rowInfo = { tokens: [], total: 0, height: 0 };
let tokenGeo, tileGeo;
let contactMesh;
let clockStart = performance.now() / 1000;
let timeScale = 1;
let virtualNow = clockStart;
let lastReal = clockStart;
const nowS = () => virtualNow;

/* ══════════════════════════════════════════
   geometry helpers
   ══════════════════════════════════════════ */
function roundedBoxGeometry(w, h, d, r) {
  r = Math.min(r, w / 2 - 0.002, h / 2 - 0.002);
  const bevel = Math.min(r * 0.42, d * 0.22, 0.055);
  const shape = new THREE.Shape();
  const x0 = -w / 2, y0 = -h / 2, x1 = w / 2, y1 = h / 2;
  shape.moveTo(x0 + r, y0);
  shape.lineTo(x1 - r, y0);
  shape.quadraticCurveTo(x1, y0, x1, y0 + r);
  shape.lineTo(x1, y1 - r);
  shape.quadraticCurveTo(x1, y1, x1 - r, y1);
  shape.lineTo(x0 + r, y1);
  shape.quadraticCurveTo(x0, y1, x0, y1 - r);
  shape.lineTo(x0, y0 + r);
  shape.quadraticCurveTo(x0, y0, x0 + r, y0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.02, d - bevel * 2), bevelEnabled: true, bevelSegments: 2, steps: 1,
    bevelSize: bevel, bevelThickness: bevel, curveSegments: 5,
  });
  geo.translate(0, 0, -(d / 2 - bevel));
  geo.computeVertexNormals();
  geo.name = `rbox-${w.toFixed(2)}x${h.toFixed(2)}x${d.toFixed(2)}`;
  return geo;
}

function tintGeometry(geo, w, h) {
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const hh = h / 2, hw = w / 2;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const t = clamp((y + hh) / h, 0, 1);
    let v = 0.70 + 0.30 * Math.pow(t, 0.75);
    const ex = clamp((hw - Math.abs(x)) / Math.min(0.24, hw * 0.5), 0, 1);
    v *= 0.84 + 0.16 * Math.pow(ex, 0.6);
    colors[i * 3] = v; colors[i * 3 + 1] = v; colors[i * 3 + 2] = v;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function makeGlowTexture(inner = 'rgba(255,236,205,0.95)', outer = 'rgba(255,236,205,0)') {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, inner); g.addColorStop(0.45, inner.replace(/[\d.]+\)$/, '0.35)')); g.addColorStop(1, outer);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeRingTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  ctx.save();
  ctx.shadowColor = 'rgba(255,196,128,0.9)';
  ctx.shadowBlur = 18;
  ctx.strokeStyle = 'rgba(255,203,139,0.98)';
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.arc(128, 128, 94, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,250,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(128, 128, 94, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeDustTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,248,238,0.9)');
  g.addColorStop(0.45, 'rgba(250,232,210,0.45)');
  g.addColorStop(1, 'rgba(250,232,210,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ══════════════════════════════════════════
   scene init
   ══════════════════════════════════════════ */
function initScene() {
  const canvas = $('#gl');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(42, W / H, 0.5, 600);

  scene.environment = makeEnvironment();

  const hemi = new THREE.HemisphereLight(0xFFF6E9, 0xC6A583, 0.52);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xFFF2E2, 1.42);
  key.position.set(-52, 44, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -46;
  key.shadow.camera.right = 46;
  key.shadow.camera.top = 46;
  key.shadow.camera.bottom = -22;
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 170;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 3.5;
  scene.add(key);
  scene.add(key.target);

  const fill = new THREE.DirectionalLight(0xFFE9D2, 0.22);
  fill.position.set(40, 20, 34);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xFFFBF4, 0.16);
  rim.position.set(8, 18, -40);
  scene.add(rim);

  // shadow catcher
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(420, 420),
    new THREE.ShadowMaterial({ color: 0x7A5334, opacity: 0.22 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.material.depthWrite = false;
  ground.position.y = 0.002;
  scene.add(ground);

  // ambient contact shadow under the row
  const contactTex = makeGlowTexture('rgba(120,78,42,0.55)', 'rgba(120,78,42,0)');
  contactMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: 0.42, depthWrite: false })
  );
  contactMesh.rotation.x = -Math.PI / 2;
  contactMesh.position.y = 0.004;
  scene.add(contactMesh);

  rowGroup = new THREE.Group();
  scene.add(rowGroup);

  tileGeo = roundedBoxGeometry(CFG.tw, CFG.th, CFG.td, 0.10);
  tintGeometry(tileGeo, CFG.tw, CFG.th);
  tileGeo.name = 'tile';

  // dust sprites
  const dustTex = makeDustTexture();
  for (let i = 0; i < 16; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, transparent: true, opacity: 0, depthWrite: false, color: 0xFBEDDC }));
    s.visible = false;
    s.userData = { life: 0, max: 1 };
    scene.add(s);
    dustPool.push(s);
  }

  // hint ring
  ringGroup = new THREE.Group();
  const ringTex = makeRingTexture();
  ringMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, opacity: 0.95, depthWrite: false })
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringGroup.add(ringMesh);
  ringGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: makeGlowTexture('rgba(255,220,170,0.5)', 'rgba(255,220,170,0)'), transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  ringGlow.rotation.x = -Math.PI / 2;
  ringGlow.position.y = 0.002;
  ringGroup.add(ringGlow);
  ringGroup.visible = false;
  ringMesh.visible = false;
  scene.add(ringGroup);

  cardGroup = new THREE.Group();
  scene.add(cardGroup);

  cardCanvas = document.createElement('canvas');
  cardCanvas.width = CARD_TEX_W;
  cardCanvas.height = CARD_TEX_H;
  cardTexture = new THREE.CanvasTexture(cardCanvas);
  cardTexture.colorSpace = THREE.SRGBColorSpace;
  cardTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const cardMat = new THREE.MeshStandardMaterial({
    map: cardTexture, transparent: true, opacity: 0, alphaTest: 0.06,
    roughness: 0.93, metalness: 0, side: THREE.FrontSide,
  });
  cardMesh = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W, CARD_D), cardMat);
  cardMesh.rotation.x = -Math.PI / 2 + 0.03;
  cardMesh.rotation.z = 0.014;
  cardMesh.position.set(0, CARD_Y, CARD_Z);
  cardMesh.castShadow = true;
  cardMesh.receiveShadow = true;
  cardMesh.visible = false;
  cardMesh.renderOrder = 2;
  cardGroup.add(cardMesh);

  const shC = document.createElement('canvas');
  shC.width = 512; shC.height = 512;
  const sc = shC.getContext('2d');
  const shg = sc.createRadialGradient(256, 250, 40, 256, 250, 250);
  shg.addColorStop(0, 'rgba(96,62,34,0.55)');
  shg.addColorStop(0.55, 'rgba(96,62,34,0.38)');
  shg.addColorStop(0.82, 'rgba(96,62,34,0.14)');
  shg.addColorStop(1, 'rgba(96,62,34,0)');
  sc.fillStyle = shg; sc.fillRect(0, 0, 512, 512);
  const shTex = new THREE.CanvasTexture(shC);
  shTex.colorSpace = THREE.SRGBColorSpace;
  const cardShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: shTex, transparent: true, opacity: 0, depthWrite: false })
  );
  cardShadow.rotation.copy(cardMesh.rotation);
  cardShadow.rotation.x = -Math.PI / 2;
  cardShadow.position.set(0.7, 0.014, CARD_Z + 1.0);
  cardShadow.scale.set(CARD_W * 1.34, CARD_D * 1.22, 1);
  cardShadow.visible = false;
  cardShadow.renderOrder = -1;
  cardGroup.add(cardShadow);
  cardMesh.userData.shadow = cardShadow;

  // confetti
  confettiGroup = new THREE.Group();
  scene.add(confettiGroup);
  buildConfetti();

  resize();
}

function makeEnvironment() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#FFFDF9');
  g.addColorStop(0.42, '#FCF3E6');
  g.addColorStop(0.52, '#F2E2CC');
  g.addColorStop(1, '#D8C0A0');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256);
  const r = ctx.createRadialGradient(120, 54, 0, 120, 54, 120);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = r; ctx.fillRect(0, 0, 512, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const env = pmrem.fromEquirectangular(tex).texture;
  pmrem.dispose();
  tex.dispose();
  return env;
}

/* ══════════════════════════════════════════
   row build
   ══════════════════════════════════════════ */
function layoutTokens(str) {
  const chars = [...str].filter((c) => c === '.' || /\d/.test(c)).slice(0, 12);
  const tokens = [];
  let x = 0;
  let ci = 0;
  for (const ch of chars) {
    if (ch === '.') {
      tokens.push({ kind: 'dot', ch, x, w: CFG.dotW });
      x += CFG.dotW + CFG.gapChar;
    } else {
      const rowsArr = GLYPHS[ch];
      const cells = [];
      rowsArr.forEach((row, r) => {
        [...row].forEach((v, c) => { if (v === 'X' || v === '1') cells.push({ c, r }); });
      });
      tokens.push({ kind: 'digit', ch, x, w: DIGIT_W, cells, color: PALETTE[ci % PALETTE.length] });
      ci++;
      x += DIGIT_W + CFG.gapChar;
    }
  }
  const total = Math.max(0, x - CFG.gapChar);
  for (const t of tokens) t.x -= total / 2;
  return { tokens, total, height: DIGIT_H };
}

function buildRow(str) {
  disposeRow();
  rowInfo = layoutTokens(str);

  for (const t of rowInfo.tokens) {
    const depth = t.kind === 'dot' ? CFG.dotD : DEPTH;
    const pivot = new THREE.Group();
    pivot.position.set(t.x + t.w / 2, 0, -depth / 2);
    rowGroup.add(pivot);
    t.pivot = pivot;
    t.depth = depth;
    t.color = t.kind === 'dot' ? COLORS.dot : (t.color || COLORS[t.ch] || '#F0876A');
    t.height = t.kind === 'dot' ? CFG.dotH : DIGIT_H;
    t.fadeStart = -1;
    t.impacted = false;
    t.start = 0;

    if (t.kind === 'dot') {
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(t.color), roughness: 0.6, metalness: 0.02, vertexColors: true,
        envMapIntensity: 0.5, transparent: true, opacity: 1,
      });
      const geo = roundedBoxGeometry(t.w, t.height, depth, 0.11);
      tintGeometry(geo, t.w, t.height);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(0, t.height / 2, depth / 2);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      pivot.add(mesh);
      t.tileObj = mesh;
      t.tileMat = mat;
      t.ownGeo = geo;
    } else {
      const count = t.cells.length * CFG.layers;
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff, roughness: 0.58, metalness: 0.02, vertexColors: true,
        envMapIntensity: 0.5, transparent: true, opacity: 1,
      });
      const im = new THREE.InstancedMesh(tileGeo, mat, count);
      im.castShadow = true;
      im.receiveShadow = true;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const m = new THREE.Matrix4();
      const col = new THREE.Color(t.color);
      let i = 0;
      for (const cell of t.cells) {
        const px = (cell.c - 1.5) * (CFG.tw + CFG.gapX);
        const py = ((6 - cell.r) + 0.5) * (CFG.th + CFG.gapY);
        for (let l = 0; l < CFG.layers; l++) {
          const pz = (l - (CFG.layers - 1) / 2) * (CFG.td + CFG.layerGap) + depth / 2;
          m.makeTranslation(px, py, pz);
          im.setMatrixAt(i, m);
          im.setColorAt(i, col);
          i++;
        }
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      pivot.add(im);
      t.tileObj = im;
      t.tileMat = mat;
    }

    // final fallen domino
    const domW = t.kind === 'dot' ? 1.05 : t.w + 0.62;
    const domL = t.kind === 'dot' ? 1.35 : 2.28;
    const domT = t.kind === 'dot' ? 0.7 : 0.84;
    const domGeo = roundedBoxGeometry(domW, domT, domL, 0.2);
    const domMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(t.color), roughness: 0.56, metalness: 0.02,
      envMapIntensity: 0.45, transparent: true, opacity: 0,
    });
    const dom = new THREE.Mesh(domGeo, domMat);
    const tilt = 0.235;
    dom.rotation.set(0.10, (Math.random() - 0.5) * 0.05, tilt);
    dom.position.set(t.x + t.w / 2, (domW / 2) * Math.sin(tilt) + (domT / 2) * Math.cos(tilt) + 0.02, 0.55);
    dom.castShadow = true;
    dom.receiveShadow = true;
    dom.visible = false;
    const groove = new THREE.Mesh(
      new THREE.BoxGeometry(domW * 0.82, 0.03, 0.05),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(t.color).multiplyScalar(0.86), roughness: 0.8, metalness: 0 })
    );
    groove.position.set(0, domT / 2 + 0.004, 0);
    groove.castShadow = false;
    dom.add(groove);
    rowGroup.add(dom);
    t.dom = dom;
    t.domGeo = domGeo;
    t.domMat = domMat;
    t.domBaseY = dom.position.y;

    const dsh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: makeGlowTexture('rgba(96,62,36,0.6)', 'rgba(96,62,36,0)'), transparent: true, opacity: 0, depthWrite: false })
    );
    dsh.rotation.x = -Math.PI / 2;
    dsh.scale.set(domW * 1.35, domL * 1.5, 1);
    dsh.position.set(t.x + t.w / 2, 0.007, 0.5);
    dsh.visible = false;
    rowGroup.add(dsh);
    t.domShadow = dsh;

    // soft contact shadow at the base
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: makeGlowTexture('rgba(104,68,40,0.62)', 'rgba(104,68,40,0)'), transparent: true, opacity: 0.42, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.scale.set(t.w * 1.35, 2.5, 1);
    sh.position.set(t.x + t.w / 2, 0.006, 0.55);
    rowGroup.add(sh);
    t.contact = sh;
  }

  // contact shadow sizing
  const w = rowInfo.total * 1.16;
  contactMesh.scale.set(w, Math.max(8, rowInfo.height * 0.95), 1);
  contactMesh.position.set(0, 0.004, 0.6);

  // hint ring at first token
  const first = rowInfo.tokens[0];
  if (first) {
    ringGroup.position.set(first.x + first.w / 2 + 0.2, 0.012, 2.9);
    ringGroup.visible = true;
    ringMesh.scale.set(6.4, 6.4, 1);
    ringGlow.scale.set(7.6, 7.6, 1);
  }
  updateHintPos();
}

function disposeRow() {
  if (!rowInfo.tokens) return;
  for (const t of rowInfo.tokens) {
    if (t.pivot) rowGroup.remove(t.pivot);
    if (t.dom) rowGroup.remove(t.dom);
    if (t.ownGeo) t.ownGeo.dispose();
    if (t.contact) { rowGroup.remove(t.contact); t.contact.geometry.dispose(); t.contact.material.map.dispose(); t.contact.material.dispose(); }
    if (t.domShadow) { rowGroup.remove(t.domShadow); t.domShadow.geometry.dispose(); t.domShadow.material.map.dispose(); t.domShadow.material.dispose(); }
    if (t.domGeo) t.domGeo.dispose();
    if (t.tileMat) t.tileMat.dispose();
    if (t.domMat) t.domMat.dispose();
  }
  rowInfo.tokens = [];
}

/* ══════════════════════════════════════════
   camera framing
   ══════════════════════════════════════════ */
function viewportAspect() { return W / H; }

function fitDistance(worldWidth, fill) {
  const v = (camera.fov * Math.PI) / 180;
  const hf = 2 * Math.atan(Math.tan(v / 2) * viewportAspect());
  return (worldWidth / fill / 2) / Math.tan(hf / 2);
}

function buildView(target, dist, pitch, screenFrac, fov) {
  const f = fov || camera.fov;
  const cam = new THREE.PerspectiveCamera(f, viewportAspect(), 0.5, 800);
  cam.position.set(
    target.x,
    target.y + Math.sin(pitch) * dist,
    target.z + Math.cos(pitch) * dist
  );
  cam.lookAt(target);
  cam.updateMatrixWorld();
  const v = (f * Math.PI) / 180;
  const ndcWant = 1 - 2 * screenFrac;
  const delta = Math.atan(-ndcWant * Math.tan(v / 2));
  if (ndcWant !== 0) cam.rotateX(delta);
  cam.updateMatrixWorld();
  return { pos: cam.position.clone(), quat: cam.quaternion.clone(), fov: f };
}

function computeViews() {
  const aspect = viewportAspect();
  const fov = aspect > 1.25 ? 36 : aspect > 0.75 ? 42 : 46;
  camera.fov = fov;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();

  // start
  const fillStart = Math.min(aspect > 1.2 ? 0.62 : 0.915, 980 / W);
  const dStart = fitDistance(rowInfo.total, fillStart) * 1.02;
  const targetStart = new THREE.Vector3(0, rowInfo.height * 0.5, 0);
  const viewStart = buildView(targetStart, dStart, 17.0 * Math.PI / 180, 0.5, fov);

  // reveal
  const fillCard = aspect > 1.2 ? Math.min(0.42, 600 / W) : 0.845;
  const dCard = fitDistance(CARD_W, fillCard) * 1.04;
  const targetCard = new THREE.Vector3(0, 0.0, CARD_Z);
  const frac = aspect > 1.2 ? 0.605 : 0.645;
  const viewReveal = buildView(targetCard, dCard, 41 * Math.PI / 180, frac, fov);

  return { viewStart, viewReveal };
}

function computeViewsCustom(pitchDeg) {
  const aspect = viewportAspect();
  const fov = aspect > 1.25 ? 36 : aspect > 0.75 ? 42 : 46;
  camera.fov = fov; camera.aspect = aspect; camera.updateProjectionMatrix();
  const fillStart = Math.min(aspect > 1.2 ? 0.62 : 0.915, 980 / W);
  const dStart = fitDistance(rowInfo.total, fillStart) * 1.02;
  const targetStart = new THREE.Vector3(0, rowInfo.height * 0.5, 0);
  const viewStart = buildView(targetStart, dStart, pitchDeg * Math.PI / 180, 0.5, fov);
  const fillCard = aspect > 1.2 ? Math.min(0.42, 600 / W) : 0.845;
  const dCard = fitDistance(CARD_W, fillCard) * 1.04;
  const targetCard = new THREE.Vector3(0, 0.0, CARD_Z);
  const frac = aspect > 1.2 ? 0.605 : 0.645;
  const viewReveal = buildView(targetCard, dCard, 41 * Math.PI / 180, frac, fov);
  return { viewStart, viewReveal };
}

function applyViewNow(v) {
  camTween = null;
  camBase.pos.copy(v.pos);
  camBase.quat.copy(v.quat);
  camBase.fov = v.fov;
}

function tweenView(to, dur = 1.25) {
  camTween = {
    from: { pos: camBase.pos.clone(), quat: camBase.quat.clone(), fov: camBase.fov },
    to: { pos: to.pos.clone(), quat: to.quat.clone(), fov: to.fov },
    t0: nowS(), dur,
  };
}

/* ══════════════════════════════════════════
   card texture
   ══════════════════════════════════════════ */
function splitHeart(msg) {
  const has = /[❤♥]/.test(msg || '');
  const text = (msg || '').replace(/[❤♥]\uFE0F?/g, '').replace(/[ \t]+/g, ' ').trim();
  return { text, has };
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function hexToRgba(hex, a) {
  const h = (hex || '#F0876A').replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/* 편지지 상단 기념일 배지 — 고른 기념일의 색·이모지·이름으로 바뀐다 */
function drawOccasionBadge(ctx, Wc, Hc) {
  const o = occ(state.occasion);
  const label = `${o.emoji}  ${o.chip}`;
  const fs = Math.round(Wc * 0.076);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${fs}px "Pretendard Variable", "Pretendard", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
  const tw = ctx.measureText(label).width;
  const padX = fs * 0.9;
  const boxW = tw + padX * 2;
  const boxH = fs * 1.62;
  const cx = Wc / 2;
  const cy = Hc * 0.133;
  roundRectPath(ctx, cx - boxW / 2, cy - boxH / 2, boxW, boxH, boxH / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.80)';
  ctx.fill();
  ctx.strokeStyle = hexToRgba(o.color, 0.88);
  ctx.lineWidth = Math.max(3.5, Wc * 0.0028);
  ctx.stroke();
  ctx.fillStyle = '#3A2B21';
  ctx.fillText(label, cx, cy + fs * 0.02);
  ctx.restore();
  window.__badgeInfo = { key: state.occasion, label, boxW: +boxW.toFixed(0), boxH: +boxH.toFixed(0), cy: +cy.toFixed(0), fs };
}

function wrapWords(ctx, text, maxW, maxLines = 3) {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  if (words.length === 1) return [words[0]];
  const spaceW = ctx.measureText(' ').width;
  const widths = words.map((w) => ctx.measureText(w).width);
  const n = words.length;
  const lineW = (i, j) => {
    let s = 0;
    for (let k = i; k < j; k++) s += widths[k] + (k > i ? spaceW : 0);
    return s;
  };
  const INF = 1e12;
  const dp = Array.from({ length: n + 1 }, () => new Array(maxLines + 1).fill(INF));
  const prev = Array.from({ length: n + 1 }, () => new Array(maxLines + 1).fill(-1));
  dp[0][0] = 0;
  const linePenalty = maxW * maxW * 0.10;
  for (let lines = 1; lines <= maxLines; lines++) {
    for (let i = 1; i <= n; i++) {
      for (let j = 0; j < i; j++) {
        if (dp[j][lines - 1] >= INF) continue;
        const lw = lineW(j, i);
        if (lw > maxW * 1.0005) continue;
        const slack = maxW - lw;
        const cost = dp[j][lines - 1] + slack * slack + linePenalty;
        if (cost < dp[i][lines]) { dp[i][lines] = cost; prev[i][lines] = j; }
      }
    }
  }
  let best = -1, bestCost = INF;
  for (let lines = 1; lines <= maxLines; lines++) {
    if (dp[n][lines] < bestCost - 1e-6) { bestCost = dp[n][lines]; best = lines; }
  }
  if (best < 0) return null;
  const out = [];
  let i = n, lines = best;
  while (i > 0) {
    const j = prev[i][lines];
    out.unshift(words.slice(j, i).join(' '));
    i = j; lines--;
  }
  return out;
}

/* 편지지 우측 하단 서명 — From. 보내는 사람 (없으면 그리지 않음) */
function drawFromLine(ctx, Wc, Hc) {
  const name = state.from;
  if (!name) return false;
  const maxW = Wc * 0.40;
  const fontOf = (px) => `700 ${px}px "Pretendard Variable", "Pretendard", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
  let fs = Math.round(Wc * 0.040);
  let text = `From. ${name}`;
  ctx.save();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  for (let i = 0; i < 30; i++) {
    ctx.font = fontOf(fs);
    if (ctx.measureText(text).width <= maxW || fs <= 16) break;
    fs -= 1;
  }
  const right = Wc * 0.912;
  const y = Hc * 0.934;
  ctx.fillStyle = '#8A6A4E';
  ctx.fillText(text, right, y);
  ctx.strokeStyle = 'rgba(196,160,120,0.65)';
  ctx.lineWidth = Math.max(2, Wc * 0.0016);
  const tw = ctx.measureText(text).width;
  ctx.beginPath();
  ctx.moveTo(right - tw, y + fs * 0.26);
  ctx.lineTo(right, y + fs * 0.26);
  ctx.stroke();
  ctx.restore();
  window.__fromInfo = { text, fs, right: +right.toFixed(0), y: +y.toFixed(0) };
  return true;
}

function drawHeart(ctx, cx, cy, size, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(size / 100, size / 100);
  ctx.beginPath();
  ctx.moveTo(0, 34);
  ctx.bezierCurveTo(-46, 2, -52, -30, -28, -40);
  ctx.bezierCurveTo(-12, -46, -2, -34, 0, -24);
  ctx.bezierCurveTo(2, -34, 12, -46, 28, -40);
  ctx.bezierCurveTo(52, -30, 46, 2, 0, 34);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function updateCardTexture() {
  if (!cardCanvas) return;
  const Wc = CARD_TEX_W, Hc = CARD_TEX_H;
  const ctx = cardCanvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, Wc, Hc);

  const pad = 6;
  roundRectPath(ctx, pad, pad, Wc - pad * 2, Hc - pad * 2, 46);
  ctx.save();
  ctx.clip();

  // paper
  const bg = ctx.createLinearGradient(0, 0, Wc * 0.35, Hc);
  bg.addColorStop(0, '#FDF6E8');
  bg.addColorStop(0.55, '#FBF1DC');
  bg.addColorStop(1, '#F5E8CE');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, Wc, Hc);

  // warm light from top-left
  const lg = ctx.createRadialGradient(Wc * 0.18, Hc * 0.02, 0, Wc * 0.18, Hc * 0.02, Hc * 1.05);
  lg.addColorStop(0, 'rgba(255,255,255,0.72)');
  lg.addColorStop(0.65, 'rgba(255,255,255,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(0, 0, Wc, Hc);

  // paper grain
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * Wc, y = Math.random() * Hc;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(180,150,110,0.05)' : 'rgba(255,255,255,0.35)';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;

  // printed pastel diamonds
  const conf = [
    [0.075, 0.20, 0.62, '#F6D8CF'], [0.085, 0.70, 0.5, '#F7C6BC'],
    [0.905, 0.17, 0.55, '#CFE2F3'], [0.92, 0.62, 0.48, '#F3E3B4'],
    [0.80, 0.86, 0.42, '#CFE7D7'], [0.20, 0.88, 0.5, '#E5D8F1'],
    [0.155, 0.50, 0.34, '#F3E3B4'],
  ];
  for (const [fx, fy, fs, col] of conf) {
    ctx.save();
    ctx.translate(fx * Wc, fy * Hc);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = col;
    const s = fs * Wc * 0.016;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  }

  // 기념일 배지
  drawOccasionBadge(ctx, Wc, Hc);

  // text
  // 링크 버튼·From. 서명이 들어오면 그만큼 메시지 블록을 위로 모아 서로 겹치지 않게 한다.
  const linkMode = !!state.url;
  const hasFrom = !!state.from;
  const maxBodyH = linkMode ? (hasFrom ? 0.36 : 0.42) : (hasFrom ? 0.50 : 0.58);
  const bodyCenter = linkMode ? (hasFrom ? 0.515 : 0.565) : (hasFrom ? 0.60 : 0.63);
  const { text, has } = splitHeart(state.message);
  const body = text || occ(state.occasion).def;
  const maxW = Wc * 0.86;
  let size = Wc * 0.225;
  let lines = [];
  let heartSize = 0;
  const fontOf = (px) => `900 ${px}px "Pretendard Variable", "Pretendard", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
  for (let i = 0; i < 120; i++) {
    ctx.font = fontOf(size);
    lines = wrapWords(ctx, body, maxW, body.length <= 18 ? 2 : 3);
    if (!lines) { size *= 0.94; continue; }
    heartSize = has ? size * 0.8 : 0;
    const widths = lines.map((l) => ctx.measureText(l).width);
    const lastW = widths.length ? widths[widths.length - 1] + (has ? heartSize * 1.4 : 0) : 0;
    const maxLine = Math.max(lastW, ...widths);
    const totalH = lines.length * size * 1.2;
    if (maxLine <= Wc * 0.93 && totalH <= Hc * maxBodyH) break;
    size *= 0.96;
  }
  window.__cardInfo = { size: +size.toFixed(1), lines, widths: lines.map((l) => +ctx.measureText(l).width.toFixed(1)), canvas: [Wc, Hc], linkMode };

  const lineH = size * 1.26;
  const blockH = lines.length * lineH;
  const startY = Hc * bodyCenter - blockH / 2 + size * 0.36;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = fontOf(size);
  ctx.fillStyle = '#3A2B21';
  ctx.shadowColor = 'rgba(120,85,50,0.16)';
  ctx.shadowBlur = size * 0.07;
  ctx.shadowOffsetY = size * 0.02;

  lines.forEach((line, i) => {
    const y = startY + i * lineH;
    const isLast = i === lines.length - 1;
    if (isLast && has) {
      const tw = ctx.measureText(line).width;
      const total = tw + heartSize * 1.32;
      ctx.textAlign = 'left';
      const left = Wc / 2 - total / 2;
      ctx.fillText(line, left, y);
      drawHeart(ctx, left + tw + heartSize * 0.72, y - size * 0.28, heartSize, '#F0755A');
      ctx.textAlign = 'center';
    } else {
      ctx.fillText(line, Wc / 2, y);
    }
  });
  ctx.shadowColor = 'transparent';

  drawFromLine(ctx, Wc, Hc);

  ctx.restore();

  // edge
  roundRectPath(ctx, pad, pad, Wc - pad * 2, Hc - pad * 2, 46);
  ctx.strokeStyle = 'rgba(216,188,146,0.75)';
  ctx.lineWidth = 6;
  ctx.stroke();

  cardTexture.needsUpdate = true;
}

/* ══════════════════════════════════════════
   편지지 연결 링크 (선택) — 완성 편지지 위의 실제 <a> 버튼
   ══════════════════════════════════════════ */
const CARD_LINK_FY = 0.878;                                  // 편지지 위 세로 위치(위에서부터 비율)
const CARD_LINK_FY_FROM = 0.785;                              // From. 서명이 있으면 서명 위로 한 칸 올린다
const CARD_LINK_Z = CARD_Z + (CARD_LINK_FY - 0.5) * CARD_D;
const cardLinkZ = (fy) => CARD_Z + (fy - 0.5) * CARD_D;

/* 입력된 주소를 http(s)로 정리하고, 위험한 스킴은 막는다 */
function normalizeLinkUrl(raw) {
  let s = (raw || '').replace(/[\s\u0000-\u001f\u007f]+/g, '');
  if (!s) return { url: '', error: '' };
  if (s.length > URL_MAX) s = s.slice(0, URL_MAX);
  if (/^(javascript|data|vbscript|file|blob|about|chrome):/i.test(s)) {
    return { url: '', error: 'http:// 또는 https:// 주소만 연결할 수 있어요' };
  }
  if (!/^[a-z][a-z0-9+.\-]*:\/\//i.test(s)) {
    if (/^[a-z][a-z0-9+.\-]*:/i.test(s)) return { url: '', error: 'http:// 또는 https:// 주소만 연결할 수 있어요' };
    s = 'https://' + s.replace(/^\/+/, '');
  }
  let u;
  try { u = new URL(s); } catch (e) { return { url: '', error: '주소 형식을 확인해 주세요' }; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    return { url: '', error: 'http:// 또는 https:// 주소만 연결할 수 있어요' };
  }
  const host = u.hostname || '';
  const okHost = /^[^\s.]+(\.[^\s.]+)+$/.test(host) || host === 'localhost' || /^(\d{1,3}\.){3}\d{1,3}$/.test(host);
  if (!okHost) return { url: '', error: '주소 형식을 확인해 주세요' };
  return { url: u.toString(), error: '' };
}

function linkHostLabel(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    const path = u.pathname === '/' ? '' : u.pathname.replace(/\/$/, '');
    const label = (host + path).replace(/\/$/, '');
    return label.length > 42 ? label.slice(0, 41) + '…' : label;
  } catch (e) { return url; }
}

function syncCardLink() {
  const el = dom.cardLink;
  if (!el) return;
  if (!state.url) {
    el.hidden = true;
    el.style.opacity = '0';
    el.style.pointerEvents = 'none';
    return;
  }
  if (el.getAttribute('href') !== state.url) el.setAttribute('href', state.url);
  const label = linkHostLabel(state.url);
  if (dom.lkHost) dom.lkHost.textContent = label;
  // 버튼 문구: 직접 넣은 문구 → 없으면 고른 기념일에 맞는 자동 문구
  const auto = occ(state.occasion).link;
  const txt = (state.linkLabel || auto).replace(/[→›»>\s]+$/, '').trim() || '연결된 페이지 열기';
  if (dom.lkTxt) dom.lkTxt.textContent = txt;
  el.setAttribute('aria-label', txt + ': ' + label);
  el.hidden = false;
  positionCardLink();
}

/* 편지지 위 위치를 매 프레임 3D 좌표로부터 화면 좌표로 계산 */
function positionCardLink() {
  const el = dom.cardLink;
  if (!el || el.hidden) return;
  const cardOp = cardMesh && cardMesh.visible ? cardMesh.material.opacity : 0;
  const show = state.phase === 'revealed' && !!state.url;
  const op = show ? clamp((cardOp - 0.2) / 0.8, 0, 1) : 0;
  el.style.opacity = op.toFixed(3);
  el.style.pointerEvents = op > 0.55 ? 'auto' : 'none';
  el.setAttribute('aria-hidden', op > 0.55 ? 'false' : 'true');
  if (op <= 0) return;
  const lz = cardLinkZ(state.from ? CARD_LINK_FY_FROM : CARD_LINK_FY);
  const v = new THREE.Vector3(0, CARD_Y, lz).project(camera);
  const x = (v.x * 0.5 + 0.5) * W;
  const y = (-v.y * 0.5 + 0.5) * H;
  const a = new THREE.Vector3(-CARD_W / 2, CARD_Y, lz).project(camera);
  const b = new THREE.Vector3(CARD_W / 2, CARD_Y, lz).project(camera);
  const cardPx = Math.abs((b.x - a.x) * 0.5 * W);
  const w = clamp(cardPx * 0.8, 210, 430);
  el.style.width = w.toFixed(0) + 'px';
  el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
}

/* ══════════════════════════════════════════
   confetti
   ══════════════════════════════════════════ */
function buildConfetti() {
  const colors = ['#F6B5A8', '#F7D98A', '#A9D9BE', '#A9CBE8', '#C7B5E6', '#F4A9C0', '#F5F0E6'];
  const geo = new THREE.PlaneGeometry(0.5, 0.5);
  geo.rotateZ(Math.PI / 4);
  for (let i = 0; i < 30; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colors[i % colors.length]), roughness: 0.7, metalness: 0,
      side: THREE.DoubleSide, transparent: true, opacity: 0,
    });
    const m = new THREE.Mesh(geo, mat);
    m.visible = false;
    m.userData = { active: false, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, state: 'idle', rest: 0 };
    confettiGroup.add(m);
    confetti.push(m);
  }
}

function resetConfetti() {
  for (const m of confetti) { m.visible = false; m.userData.active = false; }
}

function burstConfetti() {
  const t0 = nowS();
  confetti.forEach((m, i) => {
    const u = m.userData;
    u.active = true;
    u.state = 'fall';
    u.t0 = t0 + Math.random() * 3.4;
    u.px = (Math.random() - 0.5) * CARD_W * 0.95;
    u.py = 13 + Math.random() * 9;
    u.pz = CARD_Z + (Math.random() - 0.5) * (CARD_D * 0.85);
    u.vx = (Math.random() - 0.5) * 1.1;
    u.vy = -(1.4 + Math.random() * 1.5);
    u.vz = (Math.random() - 0.5) * 1.1;
    u.rx = Math.random() * Math.PI * 2;
    u.ry = Math.random() * Math.PI * 2;
    u.rz = Math.random() * Math.PI * 2;
    u.srx = (Math.random() - 0.5) * 7;
    u.sry = (Math.random() - 0.5) * 7;
    u.srz = (Math.random() - 0.5) * 7;
    m.visible = false;
    m.material.opacity = 0;
    m.scale.setScalar(0.75 + Math.random() * 0.55);
    m.position.set(u.px, u.py, u.pz);
  });
}

function updateConfetti(t) {
  for (const m of confetti) {
    const u = m.userData;
    if (!u.active) continue;
    if (t < u.t0) { m.visible = false; continue; }
    m.visible = true;
    if (u.state === 'fall') {
      u.vy -= 7.5 * (1 / 60);
      u.vy = Math.max(u.vy, -9);
      u.px += u.vx * (1 / 60);
      u.py += u.vy * (1 / 60);
      u.pz += u.vz * (1 / 60);
      u.rx += u.srx * (1 / 60);
      u.ry += u.sry * (1 / 60);
      u.rz += u.srz * (1 / 60);
      const insideCard = Math.abs(u.px) < CARD_W / 2 - 0.4 && u.pz > CARD_Z - CARD_D / 2 + 0.4 && u.pz < CARD_Z + CARD_D / 2 - 0.3;
      const floor = insideCard ? 0.24 : 0.02;
      if (u.py <= floor) {
        u.py = floor;
        u.state = 'rest';
        u.rx = -Math.PI / 2;
        u.ry = 0;
        u.rz = Math.random() * Math.PI;
      }
      m.rotation.set(u.rx, u.ry, u.rz);
      m.position.set(u.px, u.py, u.pz);
      m.material.opacity = Math.min(1, (t - u.t0) * 6);
    }
  }
}

/* ══════════════════════════════════════════
   sound
   ══════════════════════════════════════════ */
const Sound = (() => {
  let ctx = null, master = null, noiseBuf = null, verb = null, verbGain = null;
  let enabled = true;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);

    // simple generated reverb
    const len = Math.floor(ctx.sampleRate * 1.5);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    verb = ctx.createConvolver();
    verb.buffer = buf;
    verbGain = ctx.createGain();
    verbGain.gain.value = 0.16;
    verb.connect(verbGain).connect(master);

    const nLen = Math.floor(ctx.sampleRate * 1.2);
    noiseBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nLen; i++) nd[i] = Math.random() * 2 - 1;

    return ctx;
  }

  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume();
  }

  function tick(at, { vol = 0.5, freq = 1300, body = 240, dur = 0.1 } = {}) {
    if (!enabled) return;
    const c = ensure(); if (!c) return;
    const t = Math.max(c.currentTime + 0.01, at);

    // noise transient
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    src.playbackRate.value = 0.8 + Math.random() * 0.5;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq * (0.92 + Math.random() * 0.16);
    bp.Q.value = 2.6;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g);
    g.connect(master);
    const send = c.createGain(); send.gain.value = 0.5; g.connect(send).connect(verb);
    src.start(t, Math.random() * 0.3);
    src.stop(t + dur + 0.05);

    // wooden body
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(body * (0.95 + Math.random() * 0.1), t);
    o.frequency.exponentialRampToValueAtTime(body * 0.72, t + dur * 0.9);
    const og = c.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.linearRampToValueAtTime(vol * 0.75, t + 0.006);
    og.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.35);
    o.connect(og).connect(master);
    o.start(t); o.stop(t + dur * 1.5);

    // acrylic click
    const o2 = c.createOscillator();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(freq * 2.35, t);
    const g2 = c.createGain();
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.linearRampToValueAtTime(vol * 0.16, t + 0.002);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    o2.connect(g2).connect(master);
    o2.start(t); o2.stop(t + 0.07);
  }

  function chime(at) {
    if (!enabled) return;
    const c = ensure(); if (!c) return;
    const t0 = Math.max(c.currentTime + 0.01, at);
    const notes = [784, 988, 1175, 1568];
    notes.forEach((f, i) => {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = c.createGain();
      const t = t0 + i * 0.11;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.16 / (1 + i * 0.25), t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
      o.connect(g).connect(master);
      const send = c.createGain(); send.gain.value = 0.9; g.connect(send).connect(verb);
      o.start(t); o.stop(t + 1.6);
    });
  }

  function whoosh(at) {
    if (!enabled) return;
    const c = ensure(); if (!c) return;
    const t = Math.max(c.currentTime + 0.01, at);
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(420, t);
    bp.frequency.exponentialRampToValueAtTime(1900, t + 0.5);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.10, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    src.connect(bp).connect(g).connect(master);
    src.start(t); src.stop(t + 0.65);
  }

  function sparkle(at) {
    if (!enabled) return;
    const c = ensure(); if (!c) return;
    for (let i = 0; i < 5; i++) {
      const t = Math.max(c.currentTime + 0.01, at) + i * 0.045 + Math.random() * 0.03;
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = 1600 + Math.random() * 1400;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g).connect(master);
      o.start(t); o.stop(t + 0.4);
    }
  }

  return {
    unlock,
    tick, chime, whoosh, sparkle,
    setEnabled(v) { enabled = v; if (master) master.gain.value = v ? 0.5 : 0; },
    get enabled() { return enabled; },
  };
})();

/* ══════════════════════════════════════════
   dust
   ══════════════════════════════════════════ */
let dustIdx = 0;
function spawnDust(x, z, strength = 1) {
  const s = dustPool[dustIdx++ % dustPool.length];
  s.visible = true;
  s.material.opacity = 0.55 * strength;
  s.position.set(x + (Math.random() - 0.5) * 1.6, 0.7 + Math.random() * 0.5, z + (Math.random() - 0.5) * 0.8);
  s.scale.setScalar(1.4);
  s.userData.life = 0;
  s.userData.max = 0.75 + Math.random() * 0.35;
  s.userData.vy = 0.5 + Math.random() * 0.8;
  s.userData.vx = (Math.random() - 0.5) * 0.8;
}
function updateDust(dt) {
  for (const s of dustPool) {
    if (!s.visible) continue;
    s.userData.life += dt;
    const p = s.userData.life / s.userData.max;
    if (p >= 1) { s.visible = false; s.material.opacity = 0; continue; }
    s.material.opacity = (1 - p) * 0.5;
    s.scale.setScalar(1.4 + p * 5.2);
    s.position.y += s.userData.vy * dt;
    s.position.x += s.userData.vx * dt;
  }
}

/* ══════════════════════════════════════════
   interaction flow
   ══════════════════════════════════════════ */
const FALL_T = 0.46;
const STEP = 0.135;

function topple() {
  if (state.phase !== 'stand') return;
  state.phase = 'falling';
  paintCta();
  Sound.unlock();
  hintHide();
  ringGroup.visible = false;
  if (dom.ringWrap) dom.ringWrap.style.opacity = '0';

  const t0 = nowS();
  rowInfo.tokens.forEach((t, i) => {
    t.start = t0 + i * STEP + 0.06;
    t.impacted = false;
    t.fadeStart = -1;
    t.dom.visible = false;
    t.domMat.opacity = 0;
    t.dom.scale.setScalar(0.9);
    t.impactAt = t.start + FALL_T;
  });

  const views = computeViews();
  revealView = views.viewReveal;
  startView = views.viewStart;

  const last = rowInfo.tokens[rowInfo.tokens.length - 1];
  state.fallEnd = last.impactAt + 0.06;
  state.cardAt = state.fallEnd + 0.22;
  state.camAt = state.fallEnd;
  navigator.vibrate && navigator.vibrate(8);
}

let startView = null, revealView = null;

function camTweenToReveal() {
  if (!revealView) return;
  tweenView(revealView, 1.35);
}

function revealCard() {
  if (state.phase !== 'falling') return;
  try { window.BANBAN && window.BANBAN.count && window.BANBAN.count('done'); } catch (e) { }
  state.phase = 'revealed';
  paintCta();
  cardMesh.visible = true;
  cardMesh.material.opacity = 0;
  cardMesh.userData.shadow.visible = true;
  cardMesh.position.set(0, CARD_Y + 0.35, CARD_Z - 2.2);
  cardMesh.rotation.x = -Math.PI / 2 + 0.30;
  cardMesh.scale.setScalar(0.965);
  cardMesh.userData.revealAt = nowS();
  shakeT = 0.34; shakeAmp = 0.16;
  Sound.chime(0);
  Sound.sparkle(0);
  setTimeout(() => Sound.whoosh(0), 60);
  burstConfetti();
  syncCardLink();
  positionCardLink();
  navigator.vibrate && navigator.vibrate([6, 30, 8]);
  dom.hint.classList.add('hidden');
}

function restack(silent) {
  if (state.phase === 'restack' || state.phase === 'falling') return;
  if (state.phase === 'stand') { rebuildAll(); return; }
  state.phase = 'restack';
  paintCta();
  setHintVisible(false);
  resetConfetti();
  cardMesh.visible = false;
  cardMesh.material.opacity = 0;
  if (cardMesh.userData.shadow) cardMesh.userData.shadow.visible = false;

  const t0 = nowS();
  const views = computeViews();
  if (!silent) tweenView(views.viewStart, 1.1);
  else applyViewNow(views.viewStart);

  // dominoes disappear, digits stand up
  rowInfo.tokens.forEach((t, i) => {
    t.dom.visible = false;
    t.domMat.opacity = 0;
    if (t.domShadow) t.domShadow.visible = false;
    t.standStart = t0 + i * 0.05;
    t.fadeStart = -1;
    t.tileMat.opacity = 1;
    t.tileObj.scale.y = 1;
    t.tileObj.visible = true;
    t.pivot.rotation.x = -Math.PI / 2;
    t.pivot.visible = true;
  });

  if (Sound.enabled && !silent) Sound.whoosh(0);
}

function finishRestack() {
  state.phase = 'stand';
  paintCta();
  ringGroup.visible = true;
  setHintVisible(true);
  if (dom.ringWrap) dom.ringWrap.style.opacity = '1';
  setTimeout(() => hintShow(), 160);
}

/* ══════════════════════════════════════════
   animation loop
   ══════════════════════════════════════════ */
let lastT = performance.now() / 1000;

function loop() {
  requestAnimationFrame(loop);
  const real = performance.now() / 1000;
  const rdt = Math.min(0.06, real - lastReal);
  lastReal = real;
  virtualNow += rdt * timeScale;
  const t = virtualNow;
  const dt = Math.min(0.05, t - lastT);
  lastT = t;

  updateCameraFrame(t);
  applyEntrance(t);
  updateFlow(t);
  updateTokens(t, dt);
  updateDust(dt);
  updateConfetti(t);
  updateRing(t);
  updateHintPos(t);
  updateCardAnim(t);
  positionCardLink();

  renderer.render(scene, camera);
}

function updateFlow(t) {
  if (state.phase === 'falling') {
    if (state.camAt && t >= state.camAt) {
      camTweenToReveal();
      state.camAt = 0;
    }
    if (state.cardAt && t >= state.cardAt) {
      revealCard();
      state.cardAt = 0;
    }
  }
}

function updateCameraFrame(t) {
  if (camTween) {
    const p = clamp((t - camTween.t0) / camTween.dur, 0, 1);
    const e = easeInOutCubic(p);
    camBase.pos.lerpVectors(camTween.from.pos, camTween.to.pos, e);
    camBase.quat.slerpQuaternions(camTween.from.quat, camTween.to.quat, e);
    camBase.fov = lerp(camTween.from.fov, camTween.to.fov, e);
    if (p >= 1) camTween = null;
  }
  camera.position.copy(camBase.pos);
  camera.quaternion.copy(camBase.quat);
  if (Math.abs(camera.fov - camBase.fov) > 0.01) {
    camera.fov = camBase.fov;
    camera.updateProjectionMatrix();
  }
  if (shakeT > 0) {
    shakeT = Math.max(0, shakeT - 1 / 60);
    const k = shakeT / 0.34;
    const a = shakeAmp * k * k;
    camera.position.x += Math.sin(t * 92) * a;
    camera.position.y += Math.cos(t * 78) * a * 0.7;
  }
}

function updateTokens(t, dt) {
  let allDone = true;
  rowInfo.tokens.forEach((tk) => {
    // falling
    if (state.phase === 'falling' || state.phase === 'revealed') {
      if (t < tk.start) { allDone = false; return; }
      const lt = t - tk.start;
      const a = clamp(lt / FALL_T, 0, 1);
      const ang = (Math.PI / 2) * Math.pow(a, 1.75);
      if (tk.pivot.rotation.x > -Math.PI / 2 + 0.0005) {
        tk.pivot.rotation.x = -ang;
      }
      if (!tk.impacted && lt >= FALL_T) {
        tk.impacted = true;
        onImpact(tk);
      }
      if (tk.impacted) {
        tk.fadeStart = tk.fadeStart < 0 ? t : tk.fadeStart;
        const f = clamp((t - tk.fadeStart) / 0.22, 0, 1);
        tk.tileMat.opacity = 1 - f;
        tk.tileObj.scale.y = Math.max(0.02, 1 - f * 1.05);
        if (f >= 1) tk.tileObj.visible = false;
        // domino appear
        const d = clamp((t - tk.fadeStart - 0.02) / 0.34, 0, 1);
        if (d > 0) {
          tk.dom.visible = true;
          if (tk.domShadow) { tk.domShadow.visible = true; tk.domShadow.material.opacity = Math.min(0.5, d * 0.6); }
          tk.domMat.opacity = Math.min(1, d * 1.6);
          const sc = 0.86 + 0.14 * easeOutBack(d);
          tk.dom.scale.setScalar(sc);
          tk.dom.position.y = tk.domBaseY + (1 - easeOutCubic(d)) * 0.5;
        }
      }
      if (state.phase === 'falling' && !tk.impacted) allDone = false;
    }
    // restack
    if (state.phase === 'restack') {
      if (t < tk.standStart) { allDone = false; return; }
      const lt = t - tk.standStart;
      const p = clamp(lt / 0.5, 0, 1);
      const e = easeOutBack(p);
      tk.pivot.rotation.x = -Math.PI / 2 * (1 - e);
      const d = clamp((lt - 0.1) / 0.3, 0, 1);
      tk.domMat.opacity = 1 - d;
      if (d >= 1) { tk.dom.visible = false; if (tk.domShadow) tk.domShadow.visible = false; }
      if (p < 1) allDone = false;
    }
  });

  if (state.phase === 'restack' && allDone) finishRestack();
}

function onImpact(tk) {
  spawnDust(tk.x + tk.w / 2, 0.4, 1);
  spawnDust(tk.x + tk.w / 2, 0.1, 0.7);
  Sound.tick(0, { vol: 0.46, freq: 1320 + Math.random() * 320, body: 250, dur: 0.11 });
  if (Math.random() > 0.4) setTimeout(() => Sound.tick(0, { vol: 0.2, freq: 1760, body: 330, dur: 0.07 }), 55);
  if (rowInfo.tokens.indexOf(tk) === rowInfo.tokens.length - 1) {
    shakeT = 0.26; shakeAmp = 0.1;
    setTimeout(() => Sound.tick(0, { vol: 0.3, freq: 980, body: 190, dur: 0.14 }), 90);
  }
}

function updateRing(t) {
  if (!ringGroup.visible) return;
  const p = (t * 0.62) % 1;
  ringGroup.children.forEach((m) => { m.visible = true; });
  ringMesh.material.opacity = 0.85 * (1 - p) * (0.35 + 0.65 * Math.sin(p * Math.PI));
  const s = 4.2 + p * 3.4;
  ringMesh.scale.set(s, s, 1);
  ringGlow.material.opacity = 0.34 + 0.1 * Math.sin(t * 1.7);
}

function updateCardAnim(t) {
  if (!cardMesh.visible) return;
  const r = cardMesh.userData.revealAt;
  if (!r) return;
  const lt = t - r;
  const p = clamp(lt / 0.85, 0, 1);
  const e = easeOutCubic(p);
  cardMesh.material.opacity = Math.min(1, p * 1.5);
  cardMesh.userData.shadow.material.opacity = Math.min(0.75, p * 0.9);
  cardMesh.position.set(0, lerp(CARD_Y + 0.35, CARD_Y, e), lerp(CARD_Z - 2.2, CARD_Z, e));
  cardMesh.rotation.x = lerp(-Math.PI / 2 + 0.22, -Math.PI / 2 + 0.03, e);
  cardMesh.scale.setScalar(lerp(0.965, 1, e));
  // gentle breathing hover
  if (p >= 1) {
    cardMesh.position.y = CARD_Y + Math.sin((lt - 0.85) * 1.1) * 0.012;
    cardMesh.rotation.x = -Math.PI / 2 + 0.03 + Math.sin((lt - 0.85) * 0.8) * 0.004;
  }
}

/* ══════════════════════════════════════════
   hint
   ══════════════════════════════════════════ */
function updateHintPos(t) {
  if (!dom.hint || dom.hint.classList.contains('hidden')) return;
  if (!rowInfo.tokens.length) return;
  const tk = rowInfo.tokens[0];
  const v = new THREE.Vector3(tk.x + tk.w / 2 + 0.55, 0.15, 3.05);
  v.project(camera);
  const sx = (v.x * 0.5 + 0.5) * W;
  const bob = Math.sin((t || nowS()) * 1.9) * 3.5;
  if (dom.ringWrap) {
    const rv = ringGroup.position.clone().project(camera);
    const rx = (rv.x * 0.5 + 0.5) * W;
    const ry = (-rv.y * 0.5 + 0.5) * H;
    dom.ringWrap.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0)`;
    dom.ringWrap.style.opacity = (state.phase === 'stand' && ringGroup.visible) ? '1' : '0';
  }
  const size = hintSize();
  const bounds = rowScreenBounds();
  const ctaTop = dom.cta ? dom.cta.getBoundingClientRect().top : H - 92;
  const limitBottom = Math.min(H - 10, ctaTop - 10);
  const barBottom = dom.bar ? dom.bar.getBoundingClientRect().bottom : 56;
  // 기본은 숫자 도미노 블록의 맨 아래(바닥선)보다 충분히 아래 책상 공간.
  const below = (bounds ? bounds.bottom : 0) + HINT_GAP + bob;
  const above = (bounds ? bounds.top : 0) - HINT_GAP - 8 - size.h;
  let by = below;
  let squeeze = false;
  if (below + size.h > limitBottom) {
    // 아래 공간이 부족한 아주 작은 화면: 위로 올리고, 그것도 안 되면 숫자를 가리지 않도록 숨긴다.
    if (above > barBottom + 8) by = above;
    else squeeze = true;
  }
  dom.hint.classList.toggle('squeeze', squeeze);
  const bx = clamp(sx - 6, 12, Math.max(12, W - size.w - 12));
  dom.hint.style.transform = `translate3d(${bx.toFixed(1)}px, ${by.toFixed(1)}px, 0)`;
}

const HINT_GAP = 24; // 블록 바닥선과 말풍선 윗변 사이 여백(px)
let hintMetrics = { w: 0, h: 0, key: '' };

function hintSize() {
  const key = W + 'x' + H;
  if (hintMetrics.key !== key) {
    const w = dom.hint.offsetWidth, h = dom.hint.offsetHeight;
    if (w && h) hintMetrics = { w, h, key };
    else if (!hintMetrics.w) hintMetrics = { w: 104, h: 56, key: '' };
  }
  return hintMetrics;
}

// 화면 위 숫자 도미노 블록 전체의 화면 좌표 범위(위·아래). 블록은 y 0~높이, z 0~깊이에 놓인다.
function rowScreenBounds() {
  let minX = Infinity, maxX = -Infinity, maxH = 0, maxD = 0;
  for (const tk of rowInfo.tokens) {
    minX = Math.min(minX, tk.x);
    maxX = Math.max(maxX, tk.x + tk.w);
    maxH = Math.max(maxH, tk.height || DIGIT_H);
    maxD = Math.max(maxD, tk.depth || DEPTH);
  }
  if (!isFinite(minX)) return null;
  const v = new THREE.Vector3();
  let top = Infinity, bottom = -Infinity;
  const N = 12;
  for (let i = 0; i <= N; i++) {
    const x = minX + (maxX - minX) * (i / N);
    for (const z of [-0.02, maxD + 0.02]) {
      v.set(x, 0, z).project(camera);
      bottom = Math.max(bottom, (-v.y * 0.5 + 0.5) * H);
      v.set(x, maxH + 0.04, z).project(camera);
      top = Math.min(top, (-v.y * 0.5 + 0.5) * H);
    }
  }
  return { top, bottom };
}

function hintHide() { if (dom.hint) dom.hint.classList.add('gone'); }
function hintShow() {
  if (!dom.hint) return;
  dom.hint.classList.remove('hidden');
  dom.hint.classList.remove('gone');
}
function setHintVisible(v) {
  if (!dom.hint) return;
  if (v) dom.hint.classList.remove('hidden');
  else dom.hint.classList.add('hidden');
}

/* ══════════════════════════════════════════
   UI
   ══════════════════════════════════════════ */
function initDom() {
  dom.loading = $('#loading');
  dom.bar = $('.bar');
  dom.stage = $('#stage');
  dom.hint = $('#hint');
  dom.ringWrap = $('#ringWrap');
  dom.cta = $('#cta');
  dom.ctaText = $('#ctaText');
  dom.menuBtn = $('#menuBtn');
  dom.sheet = $('#sheet');
  dom.sheetTitle = $('#sheetTitle');
  dom.sheetSub = $('#sheetSub');
  dom.scrim = $('#scrim');
  dom.numInput = $('#numInput');
  dom.datePick = $('#datePick');
  dom.dateNative = $('#dateNative');
  dom.msgInput = $('#msgInput');
  dom.msgClear = $('#msgClear');
  dom.applyBtn = $('#applyBtn');
  dom.copyBtn = $('#copyBtn');
  dom.resetBtn = $('#resetBtn');
  dom.soundBtn = $('#soundBtn');
  dom.closeBtn = $('#closeBtn');
  dom.formError = $('#formError');
  dom.urlError = $('#urlError');
  dom.urlInput = $('#urlInput');
  dom.urlClear = $('#urlClear');
  dom.fromInput = $('#fromInput');
  dom.fromClear = $('#fromClear');
  dom.ltInput = $('#ltInput');
  dom.ltClear = $('#ltClear');
  dom.fieldLt = $('#fieldLt');
  dom.numClear = $('#numClear');
  dom.lkTxt = $('#cardLink .lkTxt');
  dom.chips = $('#chips');
  dom.cardLink = $('#cardLink');
  dom.lkHost = $('#lkHost');
  dom.toast = $('#toast');
}

function sanitizeDigits(raw) {
  return (raw || '').replace(/[^0-9.]/g, '').slice(0, 10);
}

function normalizeDigits(raw) {
  let d = sanitizeDigits(raw);
  if (/^\d{8}$/.test(d)) d = d.slice(0, 4) + '.' + d.slice(4, 6) + '.' + d.slice(6, 8);
  return d;
}

/* 날짜 칸(YYYY.MM.DD) ↔ 네이티브 달력(input[type=date]) 양방향 동기화 */
function digitsToDateValue(raw) {
  const m = /^(\d{4})\.(\d{1,2})\.(\d{1,2})$/.exec(normalizeDigits(raw));
  if (!m) return '';
  const y = +m[1], mo = +m[2], da = +m[3];
  if (y < 1900 || y > 2099) return '';
  const dt = new Date(Date.UTC(y, mo - 1, da));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== da) return '';
  return `${m[1]}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`;
}

function syncDateFromText() {
  if (!dom.dateNative) return;
  dom.dateNative.value = digitsToDateValue(dom.numInput.value);
}

/* 오늘 날짜를 숫자 칸 형식(YYYY.MM.DD)으로 — '나도 도미노 보내기'의 기본값 */
function todayDigits() {
  const d = new Date();
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

function syncTextFromDate() {
  if (!dom.dateNative) return;
  const v = dom.dateNative.value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
  dom.numInput.value = v.replace(/-/g, '.');
  dom.formError.hidden = true;
}

function sanitizeMessage(raw) {
  return (raw || '').replace(/[<>\u0000-\u001f\u007f]/g, ' ').replace(/[ \t]+/g, ' ').trim().slice(0, 48);
}

function sanitizeFrom(raw) {
  return (raw || '').replace(/[<>\u0000-\u001f\u007f]/g, ' ').replace(/[ \t]+/g, ' ').trim().slice(0, 16);
}

/* 버튼 문구 — 끝의 화살표는 버튼이 직접 그리므로 떼어 낸다 */
function sanitizeLinkLabel(raw) {
  return (raw || '').replace(/[<>\u0000-\u001f\u007f]/g, ' ').replace(/[ \t]+/g, ' ').replace(/[→›»>\s]+$/, '').trim().slice(0, 24);
}

/* 모든 입력창 공통 X(지우기) 버튼 */
function paintClear(input, btn) {
  if (!input || !btn) return;
  btn.hidden = input.value.length === 0;
}
function bindClear(input, btn) {
  if (!input || !btn) return;
  input.addEventListener('input', () => paintClear(input, btn));
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    input.value = '';
    paintClear(input, btn);
    input.focus();
    try { input.setSelectionRange(0, 0); } catch (err) {}
    if (input === dom.urlInput) paintLinkFields();
  });
}
function paintAllClears() {
  paintClear(dom.numInput, dom.numClear);
  paintClear(dom.msgInput, dom.msgClear);
  paintClear(dom.fromInput, dom.fromClear);
  paintClear(dom.urlInput, dom.urlClear);
  paintClear(dom.ltInput, dom.ltClear);
}

/* '버튼 문구' 칸은 연결 링크를 넣었을 때만 보인다 (시트를 깔끔하게) */
function paintLinkFields() {
  if (!dom.fieldLt) return;
  dom.fieldLt.hidden = dom.urlInput.value.trim() === '';
}

/* opts.reply === true : '✨ 나도 도미노 보내기' — 받은 사람 정보는 모두 비우고 새로 쓰게 한다
   공유 링크로 받은 화면에서 ≡를 눌러도(!justBuilt) 같은 새 작성 모드 — 원 발신자의 From.·링크·메시지·날짜는 보이지 않는다 */
function openSheet(opts) {
  if (dom.sheet.classList.contains('on')) return;
  const reply = !!(opts && opts.reply);
  const fresh = reply || (isSharedView && !justBuilt);
  sheetOcc = state.occasion;
  paintChips();
  if (fresh) {
    dom.numInput.value = todayDigits();
    dom.msgInput.value = occ(sheetOcc).def;
    dom.fromInput.value = '';
    dom.urlInput.value = '';
    dom.ltInput.value = '';
  } else {
    dom.numInput.value = state.digits;
    dom.msgInput.value = state.message;
    dom.fromInput.value = state.from;
    dom.urlInput.value = state.url;
    dom.ltInput.value = state.linkLabel;
  }
  dom.ltInput.placeholder = occ(state.occasion).link;
  if (reply) {
    dom.sheetTitle.textContent = '나도 도미노 보내기';
    dom.sheetSub.textContent = '오늘 날짜와 내 마음으로 새 도미노를 세워보세요';
    dom.applyBtn.textContent = '내 도미노 세우기';
  } else {
    dom.sheetTitle.textContent = '나만의 도미노 데이';
    dom.sheetSub.textContent = '어떤 날인지 고르고, 마음과 링크를 담아보세요';
    dom.applyBtn.textContent = '도미노 세우기';
  }
  dom.numInput.value = normalizeDigits(dom.numInput.value);
  syncDateFromText();
  paintLinkFields();
  paintAllClears();
  dom.formError.hidden = true;
  dom.urlError.hidden = true;
  dom.sheet.hidden = false;
  dom.scrim.hidden = false;
  requestAnimationFrame(() => {
    dom.scrim.classList.add('on');
    dom.sheet.classList.add('on');
  });
  document.body.classList.add('sheetOpen');
}

function closeSheet() {
  if (!dom.sheet.classList.contains('on')) return;
  dom.sheet.classList.remove('on');
  dom.scrim.classList.remove('on');
  document.body.classList.remove('sheetOpen');
  setTimeout(() => {
    if (!dom.sheet.classList.contains('on')) {
      dom.sheet.hidden = true;
      dom.scrim.hidden = true;
    }
  }, 430);
}

function toast(msg) {
  dom.toast.textContent = msg;
  dom.toast.classList.add('on');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => dom.toast.classList.remove('on'), 2400);
}

function shareUrl() {
  const u = new URL(location.href);
  u.hash = '';
  u.search = '';
  u.searchParams.set('d', state.digits);
  u.searchParams.set('m', state.message);
  u.searchParams.set('c', state.occasion);
  if (state.url) u.searchParams.set('u', state.url);
  if (state.url && state.linkLabel) u.searchParams.set('lt', state.linkLabel);
  if (state.from) u.searchParams.set('f', state.from);
  return u.toString();
}

function updateUrl(push) {
  try {
    const u = shareUrl();
    if (push) history.replaceState(null, '', u);
  } catch (e) {}
}

async function copyLink() {
  const url = shareUrl();
  try {
    await navigator.clipboard.writeText(url);
    toast('링크를 복사했어요 · 붙여넣으면 그대로 열려요');
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('링크를 복사했어요'); }
    catch (err) { toast('복사가 안 되면 주소창의 링크를 복사해 주세요'); }
    ta.remove();
  }
  closeSheet();
}

/* 세운 직후 메인 화면에서 바로 공유 — 모바일은 공유 시트, 아니면 링크 복사 */
async function shareOrCopy() {
  try { window.BANBAN && window.BANBAN.count && window.BANBAN.count('share'); } catch (e) { }
  const url = shareUrl();
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || matchMedia('(pointer: coarse)').matches;
  if (navigator.share && mobile) {
    try {
      await navigator.share({ title: '도미노 데이 🎉', text: `${state.digits} 도미노를 톡 밀어봐요 — ${state.message}`, url });
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return;   // 사용자가 공유 시트를 닫음
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('공유 링크를 복사했어요 · 바로 붙여넣어 보내세요');
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('공유 링크를 복사했어요 · 바로 붙여넣어 보내세요'); }
    catch (err) { toast('복사가 안 되면 주소창의 링크를 복사해 주세요'); }
    ta.remove();
  }
}

/* 하단 바 — 세운 직후엔 '🔗 만든 도미노 공유하기', 편지지가 펼쳐지면 받은 사람에게만 '✨ 나도 도미노 보내기'
   만든 사람(justBuilt)은 테스트로 넘어뜨려 편지지가 펼쳐져도 공유 버튼을 그대로 유지한다 */
function paintCta() {
  if (!dom.cta || !dom.ctaText) return;
  const viral = state.phase === 'revealed' && !justBuilt;
  const share = justBuilt;
  dom.cta.classList.toggle('viral', viral);
  dom.cta.classList.toggle('share', share);
  if (viral) dom.ctaText.textContent = '✨ 나도 도미노 보내기';
  else if (share) dom.ctaText.innerHTML = '🔗 만든 도미노 공유하기<span class="ctaSub">눌러서 링크 복사 · 바로 붙여넣어 보내세요</span>';
  else dom.ctaText.innerHTML = '도미노를 모두 넘어뜨리면<br>메시지가 나타나요';
  dom.cta.setAttribute('aria-label', viral ? '나도 도미노 보내기 — 만들기 열기' : share ? '만든 도미노 공유하기 — 링크 복사' : '내 도미노 만들기');
}

function applySettings() {
  const digits = normalizeDigits(dom.numInput.value);
  if (digits.replace(/\./g, '').length < 2) {
    dom.formError.hidden = false;
    dom.formError.textContent = '숫자를 2자 이상 넣어주세요';
    dom.numInput.focus();
    return;
  }
  dom.formError.hidden = true;

  // 연결 링크(선택) — https 보정·안전하지 않은 스킴 차단
  const link = normalizeLinkUrl(dom.urlInput.value);
  if (link.error) {
    dom.urlError.hidden = false;
    dom.urlError.textContent = link.error;
    dom.urlInput.focus();
    return;
  }
  dom.urlError.hidden = true;

  const msg = sanitizeMessage(dom.msgInput.value) || occ(sheetOcc).def;
  state.digits = digits;
  state.message = msg;
  state.occasion = sheetOcc;
  state.url = link.url;
  state.from = sanitizeFrom(dom.fromInput.value);
  state.linkLabel = link.url ? sanitizeLinkLabel(dom.ltInput.value) : '';
  if (link.url) dom.urlInput.value = link.url;
  dom.fromInput.value = state.from;
  dom.ltInput.value = state.linkLabel;   // 링크가 없으면 문구도 비운다
  syncDateFromText();

  rebuildAll();
  justBuilt = true;      // 세운 직후 — 시트를 다시 열지 않고 하단 바에서 바로 공유
  isSharedView = false;  // 이제 내가 세운 도미노 — ≡에는 내가 넣은 값이 그대로 보인다
  paintCta();
  updateUrl(true);
  closeSheet();
  toast(link.url ? '도미노를 세웠어요 · 아래 버튼으로 바로 공유하세요' : '새 도미노를 세웠어요 · 아래 버튼으로 바로 공유하세요');
}

/* 기념일 칩 — 시트에서 고르는 중인 값만 바꾸고, '도미노 세우기'를 눌러야 반영 */
function paintChips() {
  if (!dom.chips) return;
  [...dom.chips.querySelectorAll('.chip')].forEach((b) => {
    b.setAttribute('aria-checked', String(b.dataset.occ === sheetOcc));
  });
}

function selectOccasion(key) {
  if (!OCCASIONS[key] || key === sheetOcc) return;
  const prevDef = occ(sheetOcc).def;
  const typed = sanitizeMessage(dom.msgInput.value);
  sheetOcc = key;
  paintChips();
  dom.ltInput.placeholder = occ(key).link;
  // 직접 고친 문구는 건드리지 않는다. 비었거나 이전 기념일의 기본 문구일 때만 새 기본 문구로.
  if (!typed || typed === prevDef || Object.values(OCCASIONS).some((o) => o.def === typed)) {
    dom.msgInput.value = occ(key).def;
  }
}

function rebuildAll() {
  resetConfetti();
  cardMesh.visible = false;
  cardMesh.material.opacity = 0;
  state.phase = 'stand';
  paintCta();
  buildRow(state.digits);
  updateCardTexture();
  syncCardLink();
  const views = computeViews();
  applyViewNow(views.viewStart);
  ringGroup.visible = true;
  setHintVisible(true);
  if (dom.ringWrap) dom.ringWrap.style.opacity = '1';
  hintShow();
}

function bindUI() {
  dom.stage.addEventListener('pointerup', (e) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    Sound.unlock();
    if (state.phase === 'stand') topple();
    else if (state.phase === 'revealed') restack(false);
  });
  dom.stage.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (state.phase === 'stand') topple();
      else if (state.phase === 'revealed') restack(false);
    }
  });

  dom.cta.addEventListener('click', (e) => {
    e.stopPropagation();
    if (state.phase === 'revealed' && !justBuilt) { openSheet({ reply: true }); return; }
    if (justBuilt) { shareOrCopy(); return; }
    openSheet();
  });
  dom.menuBtn.addEventListener('click', (e) => { e.stopPropagation(); openSheet(); });
  dom.closeBtn.addEventListener('click', closeSheet);
  dom.scrim.addEventListener('click', closeSheet);

  dom.applyBtn.addEventListener('click', applySettings);
  if (dom.chips) {
    dom.chips.addEventListener('click', (e) => {
      const btn = e.target.closest('.chip');
      if (btn) selectOccasion(btn.dataset.occ);
    });
  }
  bindClear(dom.numInput, dom.numClear);
  bindClear(dom.msgInput, dom.msgClear);
  bindClear(dom.fromInput, dom.fromClear);
  bindClear(dom.urlInput, dom.urlClear);
  bindClear(dom.ltInput, dom.ltClear);
  if (dom.urlInput) {
    dom.urlInput.addEventListener('input', () => { dom.urlError.hidden = true; paintLinkFields(); });
    dom.urlInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); applySettings(); } });
  }
  dom.copyBtn.addEventListener('click', copyLink);
  dom.resetBtn.addEventListener('click', () => { closeSheet(); setTimeout(() => restack(false), 120); });
  dom.soundBtn.addEventListener('click', () => {
    state.sound = !state.sound;
    Sound.setEnabled(state.sound);
    dom.soundBtn.setAttribute('aria-pressed', String(state.sound));
    if (state.sound) Sound.unlock();
  });

  dom.numInput.addEventListener('input', () => {
    const v = sanitizeDigits(dom.numInput.value);
    if (v !== dom.numInput.value) dom.numInput.value = v;
    syncDateFromText();
  });

  // 달력 버튼: 열기 전에 지금 입력된 날짜를 달력에 맞춰 두고(투명 input[type=date]가 그대로 열립니다),
  // 달력에서 고른 날짜는 즉시 YYYY.MM.DD로 들어옵니다.
  if (dom.datePick && dom.dateNative) {
    dom.datePick.addEventListener('pointerdown', syncDateFromText, { passive: true });
    dom.dateNative.addEventListener('input', syncTextFromDate);
    dom.dateNative.addEventListener('change', syncTextFromDate);
    dom.dateNative.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') syncTextFromDate();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSheet();
  });

  // focus trap inside sheet
  dom.sheet.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const items = [...dom.sheet.querySelectorAll('button, input, textarea, [href]')].filter((el) => !el.disabled && el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
}

/* ══════════════════════════════════════════
   resize / boot
   ══════════════════════════════════════════ */
function resize() {
  W = innerWidth; H = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
  if (!rowInfo.tokens.length) return;
  const views = computeViews();
  startView = views.viewStart;
  revealView = views.viewReveal;
  if (state.phase === 'revealed') applyViewNow(views.viewReveal);
  else if (state.phase === 'stand' || state.phase === 'restack') applyViewNow(views.viewStart);
  updateHintPos();
}

function boot() {
  initDom();
  if (dom.numInput) dom.numInput.placeholder = todayDigits();   // 빈 칸 안내도 오늘 날짜로
  W = innerWidth; H = innerHeight;

  const params = new URLSearchParams(location.search);
  const d = normalizeDigits(params.get('d') || '');
  const m = sanitizeMessage(params.get('m') || '');
  const c = occKey((params.get('c') || '').trim());
  const lk = normalizeLinkUrl(params.get('u') || '');
  const f = sanitizeFrom(params.get('f') || '');
  state.digits = d.replace(/\./g, '').length >= 2 ? d : DEFAULT_D;
  state.occasion = OCCASIONS[c] ? c : DEFAULT_OCC;
  state.url = lk.url;
  state.from = f;
  state.linkLabel = lk.url ? sanitizeLinkLabel(params.get('lt') || '') : '';
  // 공유 링크로 들어온 '받은 화면'인지 — 값이 하나라도 실려 있으면 받은 화면으로 본다.
  isSharedView = ['d', 'm', 'c', 'u', 'lt', 'f'].some((k) => (params.get(k) || '').trim() !== '');
  sheetOcc = state.occasion;
  state.message = m || occ(state.occasion).def;
  paintChips();
  syncCardLink();

  const webglOK = (() => {
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
    catch (e) { return false; }
  })();

  if (webglOK) {
    initScene();
    buildRow(state.digits);
    updateCardTexture();
    const views = computeViews();
    startView = views.viewStart;
    revealView = views.viewReveal;
    applyViewNow(views.viewStart);
    // entrance: digits rise from the table
    rowInfo.tokens.forEach((t, i) => {
      t.pivot.position.y = -0.2;
      t.pivot.userData.riseAt = nowS() + i * 0.045;
      t.pivot.userData.risen = false;
    });
    bindUI();
    loop();
    requestAnimationFrame(() => {
      setTimeout(() => {
        dom.loading.classList.add('done');
        dom.hint.classList.remove('hidden');
      }, 260);
      updateHintPos();
    });
  } else {
    dom.loading.classList.add('done');
    toast('이 브라우저에서는 3D 도미노를 볼 수 없어요');
    bindUI();
  }

  // fonts → redraw card text crisply
  if (document.fonts && document.fonts.load) {
    Promise.all([
      document.fonts.load('900 40px "Pretendard Variable"', state.message + ' 당신의 모든 날을 응원해요 0123456789'),
      document.fonts.load('800 40px "Pretendard Variable"', '생일 도미노 특별한 메시지'),
    ]).then(() => document.fonts.ready).then(() => updateCardTexture()).catch(() => {});
  }

  addEventListener('resize', () => { clearTimeout(resize._t); resize._t = setTimeout(resize, 120); });
  document.addEventListener('visibilitychange', () => { lastT = nowS(); });
}

/* entrance rise handled in loop via userData — simple overlay */
function applyEntrance(t) {
  for (const tk of rowInfo.tokens) {
    const p = tk.pivot;
    if (!p.userData.riseAt || p.userData.risen) continue;
    const lt = t - p.userData.riseAt;
    if (lt < 0) continue;
    const k = clamp(lt / 0.6, 0, 1);
    p.position.y = lerp(-0.9, 0, easeOutBack(k));
    if (k >= 1) { p.userData.risen = true; p.position.y = 0; }
  }
}

/* debug hooks for QA */
window.__bday = {
  get phase() { return state.phase; },
  get digits() { return state.digits; },
  get message() { return state.message; },
  get occasion() { return state.occasion; },
  get url() { return state.url; },
  get from() { return state.from; },
  get linkLabel() { return state.linkLabel; },
  get ctaText() { return dom.ctaText ? dom.ctaText.textContent : ''; },
  get ctaClass() { return dom.cta ? dom.cta.className : ''; },
  get justBuilt() { return justBuilt; },
  get share() { return shareUrl(); },
  get link() {
    const el = dom.cardLink;
    if (!el || el.hidden) return null;
    const r = el.getBoundingClientRect();
    return { href: el.getAttribute('href'), opacity: +el.style.opacity, box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] };
  },
  topple,
  restack,
  apply(d, m, c, u) {
    state.digits = d || state.digits;
    state.message = m || occ(c || state.occasion).def;
    state.occasion = OCCASIONS[c] ? c : state.occasion;
    state.url = u === undefined ? state.url : normalizeLinkUrl(u).url;
    sheetOcc = state.occasion;
    paintChips();
    rebuildAll();
  },
  dbg() {
    const feet = new THREE.Vector3(0, 0, 0).project(camera);
    const top = new THREE.Vector3(0, rowInfo.height, 0).project(camera);
    const arr = tileGeo.attributes.position.array;
    let bad = 0;
    for (let i = 0; i < arr.length; i++) if (!Number.isFinite(arr[i])) bad++;
    return {
      cam: camera.position.toArray().map((n) => +n.toFixed(2)),
      fov: camera.fov, aspect: +camera.aspect.toFixed(3), inner: [innerWidth, innerHeight],
      row: [+rowInfo.total.toFixed(2), +rowInfo.height.toFixed(2)],
      feet: [+feet.x.toFixed(2), +feet.y.toFixed(2)], top: [+top.x.toFixed(2), +top.y.toFixed(2)],
      tileSphere: tileGeo.boundingSphere ? +tileGeo.boundingSphere.radius.toFixed(2) : 'none',
      bad, tokens: rowInfo.tokens.length,
    };
  },
  ready: true,
  setTimeScale(v) { timeScale = v; },
  step(dt) {
    virtualNow += dt;
    const t = virtualNow;
    updateFlow(t);
    updateCameraFrame(t);
    applyEntrance(t);
    updateTokens(t, dt);
    updateDust(dt);
    updateConfetti(t);
    updateRing(t);
    updateHintPos(t);
    updateCardAnim(t);
    positionCardLink();
    renderer.render(scene, camera);
    return { phase: state.phase, t: +t.toFixed(2) };
  },
  setPitch(deg) {
    const views = computeViewsCustom(deg);
    applyViewNow(views.viewStart);
  },
  cam() { return { pos: camera.position.toArray().map((n) => +n.toFixed(2)), rot: camera.rotation.toArray().slice(0,3).map((n)=>+n.toFixed(3)) }; },
  _scene: () => scene, _renderer: () => renderer, _key: () => scene.children.find(c=>c.isDirectionalLight && c.castShadow), _THREE: THREE,
};

boot();
