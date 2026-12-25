// Lanterns of Bianjing 汴京灯火 — light 6 great lanterns across a Song-dynasty river
// capital: 6 quests, 60 coins, 70 townsfolk, on foot / horseback / by boat, ending in
// fireworks over Rainbow Bridge. Each lit lantern pushes the dark back over its district
// and makes hidden coins glint. Canvas 2D, WebAudio synth, no assets, no network.

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const statusEl = document.getElementById('status');
let VW = 0, VH = 0, DPR = 1;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  VW = window.innerWidth; VH = window.innerHeight;
  cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR);
}
window.addEventListener('resize', resize); resize();

// ---------- deterministic random ----------
let seed = 20261224;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function rr(a, b) { return a + rnd() * (b - a); }
function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- world layout ----------
const W = 3600, H = 2600;
const RIVER = { y0: 1120, y1: 1480 };            // the Bian River, west-east
const BRIDGE = { x0: 1720, x1: 1960 };           // Rainbow Bridge 虹桥
const ROADS_X = [420, 980, 1540, 1840, 2320, 2900, 3320];
const ROADS_Y = [360, 760, 1020, 1620, 1980, 2320];
const WALL = 90;                                  // city wall inset

const LANDMARKS = [
  { id: 'bridge', name: 'Rainbow Bridge', cn: '虹桥', x: 1840, y: 1300 },
  { id: 'pagoda', name: 'Iron Pagoda', cn: '佛塔', x: 2880, y: 520 },
  { id: 'tavern', name: 'Fanlou Tavern', cn: '樊楼酒楼', x: 1180, y: 830 },
  { id: 'market', name: 'Night Market', cn: '夜市', x: 1840, y: 1780 },
  { id: 'gate', name: 'South Gate', cn: '南熏门', x: 1840, y: 2440 },
  { id: 'dock', name: 'River Docks', cn: '汴河码头', x: 760, y: 1560 },
  { id: 'stable', name: 'Horse Stable', cn: '马厩', x: 2380, y: 2080 },
  { id: 'temple', name: 'City God Temple', cn: '城隍庙', x: 620, y: 560 },
  { id: 'palace', name: 'Imperial City', cn: '皇城', x: 1840, y: 300 },
  { id: 'teahouse', name: 'Riverside Teahouse', cn: '河畔茶肆', x: 2620, y: 1600 },
];
const lm = id => LANDMARKS.find(l => l.id === id);

function onRoad(x, y, pad = 0) {
  if (x > BRIDGE.x0 - pad && x < BRIDGE.x1 + pad && y > RIVER.y0 - 160 && y < RIVER.y1 + 160) return true;
  for (const rx of ROADS_X) if (Math.abs(x - rx) < 52 + pad) return true;
  for (const ry of ROADS_Y) if (Math.abs(y - ry) < 46 + pad) return true;
  return false;
}
function inRiver(x, y) { return y > RIVER.y0 && y < RIVER.y1; }
function nearLandmark(x, y, r) { return LANDMARKS.some(l => Math.hypot(x - l.x, y - l.y) < r); }

// buildings: seeded blocks between roads, kept off river, roads and landmark plazas
const buildings = [];
const ROOFS = ['#3d4a63', '#46536e', '#37435c', '#4c5872', '#424e66'];
const WALLS = ['#e8dcc4', '#dfd0b2', '#e2d4ba', '#d8c8a8', '#e6d8c0'];
for (let i = 0; i < 900 && buildings.length < 240; i++) {
  const w = rr(90, 190), h = rr(80, 160);
  const x = rr(WALL + 60, W - WALL - 60 - w), y = rr(WALL + 60, H - WALL - 60 - h);
  const cx = x + w / 2, cy = y + h / 2;
  if (inRiver(cx, cy - 40) || inRiver(cx, cy + 40)) continue;
  if (onRoad(cx, cy, Math.max(w, h) / 2 - 10)) continue;
  if (nearLandmark(cx, cy, 240)) continue;
  if (buildings.some(b => x < b.x + b.w + 26 && x + w + 26 > b.x && y < b.y + b.h + 26 && y + h + 26 > b.y)) continue;
  buildings.push({
    x, y, w, h, tall: rr(26, 74), roof: pick(ROOFS), wall: pick(WALLS),
    sign: rnd() < 0.4 ? pick(['酒', '茶', '药', '布', '书', '面', '饼', '灯', '瓷', '香']) : '',
    lit: rnd(),
  });
}
// market stalls around the night market and along the south bank
const stalls = [];
for (let i = 0; i < 46; i++) {
  const a = rnd() * Math.PI * 2, r = rr(90, 330);
  const x = 1840 + Math.cos(a) * r * 1.5, y = 1780 + Math.sin(a) * r * 0.72;
  if (onRoad(x, y, -6)) continue;
  stalls.push({ x, y, hue: pick(['#c8433c', '#d97b36', '#b83a4a', '#c9962e', '#7d9b57']), sign: pick(['灯', '糖', '面', '茶', '扇', '花', '糕', '酒']) });
}
for (let i = 0; i < 22; i++) stalls.push({ x: rr(300, 3300), y: pick([1545, 1055]) + rr(-14, 14), hue: pick(['#c8433c', '#d97b36', '#c9962e']), sign: pick(['茶', '饼', '灯', '鱼']) });

// trees, lantern poles, festival lanterns to light, coins
const trees = [];
for (let i = 0; i < 260; i++) {
  const x = rr(WALL + 40, W - WALL - 40), y = rr(WALL + 40, H - WALL - 40);
  if (inRiver(x, y) || onRoad(x, y, -18)) continue;
  if (buildings.some(b => x > b.x - 20 && x < b.x + b.w + 20 && y > b.y - 20 && y < b.y + b.h + 20)) continue;
  trees.push({ x, y, s: rr(0.7, 1.5), tone: rnd() });
}
const poles = [];
for (const rx of ROADS_X) for (let y = 220; y < H - 160; y += 210) if (!inRiver(rx, y)) poles.push({ x: rx + 58, y: y + rr(-30, 30) });
for (const ry of ROADS_Y) for (let x = 240; x < W - 160; x += 230) poles.push({ x: x + rr(-30, 30), y: ry + 52 });
for (let x = 240; x < W - 160; x += 190) { poles.push({ x, y: RIVER.y0 - 34 }); poles.push({ x: x + 90, y: RIVER.y1 + 34 }); }

const festival = [
  { x: 1840, y: 1620, name: 'Market Gate Lantern' }, { x: 980, y: 1020, name: 'West Bank Lantern' },
  { x: 2620, y: 1600, name: 'Teahouse Lantern' }, { x: 1180, y: 760, name: 'Tavern Lantern' },
  { x: 2880, y: 760, name: 'Pagoda Road Lantern' }, { x: 620, y: 760, name: 'Temple Lantern' },
].map(f => ({ ...f, lit: false }));
const coins = [];
for (let i = 0; i < 60; i++) {
  const onX = rnd() < 0.5;
  const x = onX ? pick(ROADS_X) + rr(-26, 26) : rr(240, W - 240);
  const y = onX ? rr(220, H - 220) : pick(ROADS_Y) + rr(-22, 22);
  if (inRiver(x, y) && !(x > BRIDGE.x0 && x < BRIDGE.x1)) continue;
  coins.push({ x, y, got: false, ph: rnd() * 6.28 });
}
const riverLanterns = [520, 1080, 2260, 2820, 3260].map((x, i) => ({ x, y: 1300 + (i % 2 ? -95 : 95), got: false, ph: i * 1.3 }));

// NPC townsfolk wandering the streets
const NPC_COLORS = ['#7a8ba8', '#a86a5a', '#6d8a6a', '#9a7fae', '#b09a5e', '#5e7f8f', '#a85a72', '#7d7466'];
const npcs = [];
for (let i = 0; i < 70; i++) {
  const onX = rnd() < 0.5;
  let nx = onX ? pick(ROADS_X) + rr(-30, 30) : rr(260, W - 260);
  let ny = onX ? rr(240, H - 240) : pick(ROADS_Y) + rr(-26, 26);
  if (inRiver(nx, ny) && !(nx > BRIDGE.x0 + 40 && nx < BRIDGE.x1 - 40)) ny = RIVER.y1 + 90;
  npcs.push({
    x: nx, y: ny,
    dir: rnd() * 6.28, sp: rr(24, 52), col: pick(NPC_COLORS), ph: rnd() * 6.28, turn: rr(2, 7),
  });
}
const boatsAmbient = [0.15, 0.45, 0.8].map((t, i) => ({ x: t * W, y: 1240 + i * 110, sp: (i % 2 ? -1 : 1) * rr(14, 24), ph: i * 2 }));

// ---------- game state ----------
const player = { x: 1840, y: 1960, dir: -Math.PI / 2, moving: false, ph: 0, mode: 'foot' }; // foot | horse | boat
const horse = { x: 2380, y: 2020, dir: 0.6 };
const boat = { x: 760, y: 1410, dir: 0 };
const cam = { x: player.x, y: player.y, zoom: 0.92 };
let timeOfDay = 0.32;          // 0 dusk -> 1 deep night, advances slowly
let elapsed = 0, started = false, muted = false;
let score = 0, coinCount = 0, banner = '', bannerT = 0, toast = '', toastT = 0;
let clickTarget = null, fireworks = [], finale = false;
const LIT_RADIUS = 560;   // a lit great lantern brightens its whole district
const litCount = () => festival.filter(f => f.lit).length;
const inLitDistrict = (x, y) => festival.some(f => f.lit && Math.hypot(x - f.x, y - f.y) < LIT_RADIUS);

const keeper = { x: 1840, y: 1690, name: 'Lantern Keeper', cn: '掌灯人' };
const monk = { x: 2880, y: 640, name: 'Pagoda Monk', cn: '守塔僧' };
const host = { x: 1180, y: 920, name: 'Tavern Host', cn: '酒楼掌柜' };

const QUESTS = [
  { title: 'The Festival Begins', cn: '灯会将始', text: 'Speak with the Lantern Keeper at the Night Market', target: () => keeper },
  { title: 'Light the City', cn: '点亮汴京', text: () => `Light the festival lanterns (${festival.filter(f => f.lit).length}/6) — follow the dotted route`, target: () => festival.filter(f => !f.lit).sort((a, b) => dist(player, a) - dist(player, b))[0] },
  { title: 'A Parcel for the Pagoda', cn: '塔前之托', text: 'Collect the parcel from the Fanlou Tavern host', target: () => host },
  { title: 'Across the River City', cn: '穿城送达', text: 'Deliver the parcel to the monk at the Iron Pagoda — a horse waits at the stable', target: () => monk },
  { title: 'Lanterns on the Water', cn: '河灯寄愿', text: () => `Row from the River Docks and gather floating lanterns (${riverLanterns.filter(f => f.got).length}/5)`, target: () => player.mode === 'boat' ? riverLanterns.filter(f => !f.got).sort((a, b) => dist(player, a) - dist(player, b))[0] : lm('dock') },
  { title: 'The Whole City Glows', cn: '满城灯火', text: 'Return to the Rainbow Bridge for the festival finale', target: () => lm('bridge') },
  { title: 'Free Roam', cn: '自由漫游', text: 'The city is yours — gather coins, ride, row, and enjoy the lanterns', target: () => null },
];
let questIdx = 0;
const quest = () => QUESTS[questIdx];
function advanceQuest(msg) {
  questIdx = Math.min(questIdx + 1, QUESTS.length - 1);
  banner = `${quest().title} · ${quest().cn}`; bannerT = 4.2;
  if (msg) { toast = msg; toastT = 4.5; }
  score += 100; chime(880); setTimeout(() => chime(1318), 140);
  statusEl.textContent = `${quest().title}. ${typeof quest().text === 'function' ? quest().text() : quest().text}`;
}

// ---------- input ----------
const keys = {};
window.addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true; started = true; initAudio();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) e.preventDefault();
  if (e.key.toLowerCase() === 'e') interact();
  if (e.key.toLowerCase() === 'm') muted = !muted;
  if (e.key.toLowerCase() === 'f') toggleMount();
});
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
cv.addEventListener('pointerdown', e => {
  started = true; initAudio();
  const wx = cam.x + (e.clientX - VW / 2) / cam.zoom, wy = cam.y + (e.clientY - VH / 2) / cam.zoom;
  clickTarget = { x: clamp(wx, WALL, W - WALL), y: clamp(wy, WALL, H - WALL) };
});
window.addEventListener('wheel', e => { cam.zoom = clamp(cam.zoom * (e.deltaY < 0 ? 1.09 : 0.92), 0.45, 1.6); }, { passive: true });

// ---------- audio: WebAudio synth, pentatonic plucks + chimes ----------
let AC = null, nextNote = 0;
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { AC = null; }
}
function pluck(freq, vol = 0.05, dur = 1.6) {
  if (!AC || muted) return;
  const t = AC.currentTime, o = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain();
  o.type = 'triangle'; o.frequency.value = freq; o2.type = 'sine'; o2.frequency.value = freq * 2;
  const g2 = AC.createGain(); g2.gain.value = 0.35;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); o2.connect(g2); g2.connect(g); g.connect(AC.destination);
  o.start(t); o2.start(t); o.stop(t + dur); o2.stop(t + dur);
}
function chime(freq) { pluck(freq, 0.09, 2.2); }
const SCALE = [293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99];
function ambientMusic() {
  if (!AC || muted || !started) return;
  if (elapsed > nextNote) {
    nextNote = elapsed + rr(0.9, 2.4);
    pluck(SCALE[Math.floor(Math.random() * SCALE.length)] / (Math.random() < 0.3 ? 2 : 1), 0.035, 2.4);
    if (Math.random() < 0.25) setTimeout(() => pluck(SCALE[Math.floor(Math.random() * SCALE.length)], 0.025, 2), 320);
  }
}

// ---------- collision ----------
function blocked(x, y) {
  if (x < WALL + 24 || x > W - WALL - 24 || y < WALL + 24 || y > H - WALL - 24) return true;
  if (player.mode === 'boat') return !inRiver(x, y) || (x > BRIDGE.x0 - 10 && x < BRIDGE.x1 + 10 && Math.abs(y - 1300) < 26);
  if (inRiver(x, y) && !(x > BRIDGE.x0 + 26 && x < BRIDGE.x1 - 26)) return true;
  for (const b of buildings) if (x > b.x - 14 && x < b.x + b.w + 14 && y > b.y - 8 && y < b.y + b.h + 18) return true;
  return false;
}
function tryMove(dx, dy) {
  if (!blocked(player.x + dx, player.y)) player.x += dx;
  if (!blocked(player.x, player.y + dy)) player.y += dy;
}

// ---------- interaction ----------
function nearestInteract() {
  const cands = [];
  if (questIdx === 0 && dist(player, keeper) < 95) cands.push({ label: 'E — Speak with the Lantern Keeper 掌灯人', fn: () => advanceQuest('“Light the six great lanterns before full dark, friend.”') });
  if (questIdx === 1) for (const f of festival) if (!f.lit && dist(player, f) < 85)
    cands.push({ label: `E — Light the ${f.name} 点灯`, fn: () => { f.lit = true; score += 60; chime(1046); toast = `${f.name} lit (${litCount()}/6) — the district brightens, hidden coins glint`; toastT = 3.6; if (festival.every(q => q.lit)) advanceQuest('All six lanterns burn. The tavern host is asking for you.'); } });
  if (questIdx === 2 && dist(player, host) < 95) cands.push({ label: 'E — Take the parcel 取包裹', fn: () => advanceQuest('A lacquered box of festival cakes, for the pagoda monk.') });
  if (questIdx === 3 && dist(player, monk) < 95) cands.push({ label: 'E — Deliver the parcel 送达', fn: () => advanceQuest('“Blessings on you. Now set the river lanterns drifting.”') });
  if (player.mode === 'foot' && dist(player, horse) < 90) cands.push({ label: 'E / F — Mount the horse 上马', fn: () => { player.mode = 'horse'; toast = 'Riding — twice as fast. F to dismount.'; toastT = 3; } });
  if (player.mode === 'horse') cands.push({ label: 'F — Dismount 下马', fn: () => { player.mode = 'foot'; horse.x = player.x + 34; horse.y = player.y + 10; } });
  if (player.mode === 'foot' && dist(player, boat) < 110) cands.push({ label: 'E / F — Board the boat 上船', fn: () => { player.mode = 'boat'; player.x = boat.x; player.y = boat.y; toast = 'Rowing the Bian River. F near a bank to step ashore.'; toastT = 3.5; } });
  if (player.mode === 'boat' && (player.y < RIVER.y0 + 70 || player.y > RIVER.y1 - 70))
    cands.push({ label: 'F — Step ashore 上岸', fn: () => { boat.x = player.x; boat.y = player.y; player.mode = 'foot'; player.y = player.y < 1300 ? RIVER.y0 - 46 : RIVER.y1 + 46; } });
  return cands[0] || null;
}
function interact() { const c = nearestInteract(); if (c && !c.label.startsWith('F —')) c.fn(); else if (c) c.fn(); }
function toggleMount() {
  if (player.mode !== 'foot') { const c = nearestInteract(); if (c) c.fn(); }
  else { const c = nearestInteract(); if (c && /Mount|Board/.test(c.label)) c.fn(); }
}

// ---------- update ----------
function update(dt) {
  elapsed += dt;
  if (!shotMode) timeOfDay = clamp(timeOfDay + dt / 420, 0, 1);
  if (bannerT > 0) bannerT -= dt;
  if (toastT > 0) toastT -= dt;
  ambientMusic();

  let mx = 0, my = 0;
  if (keys['a'] || keys['arrowleft']) mx -= 1;
  if (keys['d'] || keys['arrowright']) mx += 1;
  if (keys['w'] || keys['arrowup']) my -= 1;
  if (keys['s'] || keys['arrowdown']) my += 1;
  if (mx || my) clickTarget = null;
  else if (clickTarget) {
    const dx = clickTarget.x - player.x, dy = clickTarget.y - player.y;
    if (Math.hypot(dx, dy) < 16) clickTarget = null; else { mx = dx; my = dy; }
  }
  const len = Math.hypot(mx, my);
  player.moving = len > 0;
  if (len > 0) {
    const run = keys['shift'] ? 1.65 : 1;
    const sp = (player.mode === 'horse' ? 430 : player.mode === 'boat' ? 265 : 225) * run;
    const vx = mx / len * sp * dt, vy = my / len * sp * dt;
    player.dir = Math.atan2(my, mx);
    const ox = player.x, oy = player.y;
    tryMove(vx, vy);
    if (player.x === ox && player.y === oy && clickTarget) clickTarget = null;
    player.ph += dt * (player.mode === 'foot' ? 11 : 7);
    if (player.mode === 'horse') { horse.x = player.x; horse.y = player.y; horse.dir = player.dir; }
    if (player.mode === 'boat') { boat.x = player.x; boat.y = player.y; boat.dir = player.dir; }
  }
  // pickups
  for (const c of coins) if (!c.got && dist(player, c) < 42) { c.got = true; coinCount++; score += 10; pluck(1568, 0.04, 0.7); }
  if (questIdx === 4 && player.mode === 'boat') for (const f of riverLanterns)
    if (!f.got && dist(player, f) < 78) {
      f.got = true; score += 60; chime(1175);
      toast = `River lantern gathered (${riverLanterns.filter(q => q.got).length}/5)`; toastT = 3;
      if (riverLanterns.every(q => q.got)) advanceQuest('Five wishes drift downstream. To the bridge!');
    }
  if (questIdx === 5 && dist(player, lm('bridge')) < 150 && !finale) {
    finale = true; advanceQuest('Fireworks over the Bian River — the festival is complete!');
    for (let i = 0; i < 7; i++) setTimeout(() => launchFirework(), i * 450);
  }
  if (finale && Math.random() < dt * 0.7) launchFirework();
  fireworks = fireworks.filter(f => (f.t += dt) < 2.4);

  for (const n of npcs) {
    n.turn -= dt;
    if (n.turn < 0) { n.dir += rr(-1.4, 1.4); n.turn = rr(2, 7); }
    const nx = n.x + Math.cos(n.dir) * n.sp * dt, ny = n.y + Math.sin(n.dir) * n.sp * dt;
    if (inRiver(nx, ny) && !(nx > BRIDGE.x0 + 30 && nx < BRIDGE.x1 - 30)) n.dir += Math.PI;
    else if (nx < WALL + 40 || nx > W - WALL - 40 || ny < WALL + 40 || ny > H - WALL - 40) n.dir += Math.PI;
    else { n.x = nx; n.y = ny; n.ph += dt * 8; }
  }
  for (const b of boatsAmbient) { b.x += b.sp * dt; if (b.x < 160) b.sp = Math.abs(b.sp); if (b.x > W - 160) b.sp = -Math.abs(b.sp); }

  if (!shotMode) {
    cam.x = lerp(cam.x, player.x, 1 - Math.pow(0.0015, dt));
    cam.y = lerp(cam.y, player.y, 1 - Math.pow(0.0015, dt));
  }
  const vw = VW / cam.zoom, vh = VH / cam.zoom;
  cam.x = vw >= W ? W / 2 : clamp(cam.x, vw / 2 - 120, W - vw / 2 + 120);
  cam.y = vh >= H ? H / 2 : clamp(cam.y, vh / 2 - 120, H - vh / 2 + 120);
}
function launchFirework() {
  fireworks.push({ x: player.x + rr(-520, 520), y: player.y + rr(-420, 60), t: 0, hue: pick(['#ffd166', '#ff7b6b', '#7be0c3', '#c39bff', '#ffb3d9']) });
}

// ---------- drawing helpers ----------
function nightness() { return 0.25 + timeOfDay * 0.75; }
function glow(x, y, r, color, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color.replace('A', String(a)));
  g.addColorStop(1, color.replace('A', '0'));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function lantern(x, y, s, color, lit = true) {
  if (lit) { glow(x, y, 74 * s * nightness() + 16, 'rgba(255,176,84,A)', 0.42 * nightness()); glow(x, y, 30 * s, 'rgba(255,214,140,A)', 0.5 * nightness()); }
  ctx.strokeStyle = 'rgba(40,26,18,0.85)'; ctx.lineWidth = 1.6 * s;
  ctx.beginPath(); ctx.moveTo(x, y - 15 * s); ctx.lineTo(x, y - 8 * s); ctx.stroke();
  const g = ctx.createRadialGradient(x - 3 * s, y - 3 * s, 1, x, y, 13 * s);
  g.addColorStop(0, lit ? '#ffe9b0' : '#8a7a63'); g.addColorStop(0.55, lit ? color : '#6d5f4c'); g.addColorStop(1, lit ? '#a33b2e' : '#54483a');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(x, y, 10.5 * s, 12.5 * s, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(120,40,28,0.55)'; ctx.lineWidth = 1;
  for (const k of [-0.6, 0, 0.6]) { ctx.beginPath(); ctx.ellipse(x, y, Math.abs(k) * 10 * s + 2.5 * s, 12.5 * s, 0, 0, 6.29); ctx.stroke(); }
  ctx.fillStyle = '#7a2d20'; ctx.fillRect(x - 4 * s, y - 14.5 * s, 8 * s, 3 * s); ctx.fillRect(x - 4 * s, y + 11.5 * s, 8 * s, 3 * s);
  ctx.strokeStyle = '#c8433c'; ctx.lineWidth = 1.6 * s;
  ctx.beginPath(); ctx.moveTo(x, y + 14 * s); ctx.lineTo(x + Math.sin(elapsed * 2 + x) * 2.5 * s, y + 24 * s); ctx.stroke();
}
function person(x, y, col, dir, ph, scale = 1, hat = true) {
  const bob = Math.abs(Math.sin(ph)) * 2.2 * scale;
  ctx.fillStyle = 'rgba(10,12,24,0.35)';
  ctx.beginPath(); ctx.ellipse(x, y + 4 * scale, 13 * scale, 5 * scale, 0, 0, 6.29); ctx.fill();
  // robe
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x - 10 * scale, y + 3 * scale);
  ctx.quadraticCurveTo(x - 9 * scale, y - 22 * scale - bob, x - 4.5 * scale, y - 30 * scale - bob);
  ctx.lineTo(x + 4.5 * scale, y - 30 * scale - bob);
  ctx.quadraticCurveTo(x + 9 * scale, y - 22 * scale - bob, x + 10 * scale, y + 3 * scale);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(x - 10 * scale, y - 13 * scale - bob, 20 * scale, 3.4 * scale); // sash
  // sleeves swinging
  const sw = Math.sin(ph) * 5 * scale;
  ctx.strokeStyle = col; ctx.lineWidth = 6.5 * scale; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 6 * scale, y - 26 * scale - bob); ctx.lineTo(x - 12 * scale, y - 12 * scale - bob + sw); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 6 * scale, y - 26 * scale - bob); ctx.lineTo(x + 12 * scale, y - 12 * scale - bob - sw); ctx.stroke();
  // head + futou hat
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath(); ctx.arc(x, y - 38 * scale - bob, 7.6 * scale, 0, 6.29); ctx.fill();
  if (hat) {
    ctx.fillStyle = '#232733';
    ctx.beginPath(); ctx.ellipse(x, y - 44 * scale - bob, 8.6 * scale, 4.6 * scale, 0, Math.PI, 6.29); ctx.fill();
    ctx.fillRect(x - 13 * scale, y - 46 * scale - bob, 5 * scale, 7 * scale);
    ctx.fillRect(x + 8 * scale, y - 46 * scale - bob, 5 * scale, 7 * scale);
  }
  ctx.fillStyle = '#2b2118';
  const fx = Math.cos(dir) * 2.6 * scale;
  ctx.beginPath(); ctx.arc(x + fx - 2.6 * scale, y - 38 * scale - bob, 1.05 * scale, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(x + fx + 2.6 * scale, y - 38 * scale - bob, 1.05 * scale, 0, 6.29); ctx.fill();
}

// ---------- world rendering ----------
function roofPath(x, y, w, h, lift) {
  // tiled hip roof with upturned eaves, seen obliquely
  ctx.beginPath();
  ctx.moveTo(x - 12, y - lift * 0.55);
  ctx.quadraticCurveTo(x + w * 0.18, y - lift, x + w * 0.5, y - lift - 7);
  ctx.quadraticCurveTo(x + w * 0.82, y - lift, x + w + 12, y - lift * 0.55);
  ctx.quadraticCurveTo(x + w * 0.8, y - lift * 0.18, x + w - 8, y + 4);
  ctx.lineTo(x + 8, y + 4);
  ctx.quadraticCurveTo(x + w * 0.2, y - lift * 0.18, x - 12, y - lift * 0.55);
  ctx.closePath();
}
function drawBuilding(b) {
  const { x, y, w, h, tall } = b;
  ctx.fillStyle = 'rgba(10,12,24,0.30)';
  ctx.beginPath(); ctx.ellipse(x + w / 2 + 10, y + h + 12, w * 0.58, 15, 0, 0, 6.29); ctx.fill();
  // front wall
  const wg = ctx.createLinearGradient(x, y, x, y + h);
  wg.addColorStop(0, b.wall); wg.addColorStop(1, '#b7a37f');
  ctx.fillStyle = wg; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(90,64,40,0.55)'; ctx.fillRect(x, y + h - 7, w, 7);
  // windows, warm at night
  const cols = Math.max(2, Math.floor(w / 44)), rows = Math.max(1, Math.floor(h / 52));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const wx = x + 14 + i * (w - 28) / Math.max(1, cols - 1) - 8, wy = y + 16 + j * 48;
    const litW = ((i * 7 + j * 13 + Math.floor(b.lit * 97)) % 10) / 10 < 0.35 + nightness() * 0.55;
    ctx.fillStyle = litW ? '#ffca7a' : '#4a4238';
    ctx.fillRect(wx, wy, 16, 22);
    ctx.strokeStyle = 'rgba(70,48,30,0.8)'; ctx.lineWidth = 1.6; ctx.strokeRect(wx, wy, 16, 22);
    ctx.beginPath(); ctx.moveTo(wx + 8, wy); ctx.lineTo(wx + 8, wy + 22); ctx.stroke();
    if (litW) glow(wx + 8, wy + 11, 30, 'rgba(255,190,100,A)', 0.13 * nightness());
  }
  // door
  ctx.fillStyle = '#5d3d26'; ctx.fillRect(x + w / 2 - 13, y + h - 40, 26, 40);
  ctx.fillStyle = '#c9962e'; ctx.beginPath(); ctx.arc(x + w / 2, y + h - 20, 3, 0, 6.29); ctx.fill();
  // roof
  roofPath(x, y + 6, w, h, tall);
  const rg = ctx.createLinearGradient(x, y - tall, x, y + 10);
  rg.addColorStop(0, b.roof); rg.addColorStop(1, '#2c3549');
  ctx.fillStyle = rg; ctx.fill();
  ctx.strokeStyle = 'rgba(16,20,32,0.5)'; ctx.lineWidth = 1.4;
  for (let i = 1; i < 7; i++) {
    const t = i / 7;
    ctx.beginPath();
    ctx.moveTo(x - 8 + t * (w + 16), y - tall * 0.55 + Math.sin(t * Math.PI) * -tall * 0.42);
    ctx.lineTo(x + 10 + t * (w - 20), y + 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#59667f'; ctx.fillRect(x + w * 0.22, y - tall - 9, w * 0.56, 7); // ridge
  if (b.sign) {
    ctx.fillStyle = '#8c2f28'; roundRect(x + w - 6, y + 12, 24, 34, 3); ctx.fill();
    ctx.strokeStyle = '#e8c87a'; ctx.lineWidth = 1.6; roundRect(x + w - 6, y + 12, 24, 34, 3); ctx.stroke();
    ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 19px "Noto Serif CJK SC", serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.sign, x + w + 6, y + 30);
    lantern(x + w + 6, y + 62, 0.72, '#e0543e');
  }
}
function drawStall(s) {
  ctx.fillStyle = 'rgba(10,12,24,0.3)';
  ctx.beginPath(); ctx.ellipse(s.x, s.y + 16, 44, 9, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#7a5636'; ctx.fillRect(s.x - 36, s.y - 6, 72, 22);
  ctx.fillStyle = '#96693f'; ctx.fillRect(s.x - 40, s.y - 12, 80, 8);
  for (let i = 0; i < 6; i++) { ctx.fillStyle = ['#e8a13c', '#c8433c', '#7d9b57', '#e6d8c0'][i % 4]; ctx.beginPath(); ctx.arc(s.x - 28 + i * 11, s.y - 16, 5, 0, 6.29); ctx.fill(); }
  // striped canopy
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#efe3cb' : s.hue;
    ctx.beginPath();
    ctx.moveTo(s.x - 46 + i * 15.4, s.y - 34); ctx.lineTo(s.x - 31 + i * 15.4, s.y - 34);
    ctx.lineTo(s.x - 26 + i * 15.4, s.y - 52); ctx.lineTo(s.x - 41 + i * 15.4, s.y - 52);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = '#5d3d26'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(s.x - 42, s.y - 34); ctx.lineTo(s.x - 42, s.y + 14); ctx.moveTo(s.x + 42, s.y - 34); ctx.lineTo(s.x + 42, s.y + 14); ctx.stroke();
  lantern(s.x - 42, s.y - 22, 0.8, '#e0543e'); lantern(s.x + 42, s.y - 22, 0.8, '#e8933e');
  ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 15px "Noto Serif CJK SC", serif';
  ctx.textAlign = 'center'; ctx.fillText(s.sign, s.x, s.y - 40);
}
function drawTree(t) {
  ctx.fillStyle = 'rgba(10,12,24,0.3)';
  ctx.beginPath(); ctx.ellipse(t.x + 6, t.y + 6, 24 * t.s, 7 * t.s, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#4c3826'; ctx.lineWidth = 5 * t.s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(t.x, t.y); ctx.quadraticCurveTo(t.x + 3 * t.s, t.y - 22 * t.s, t.x - 2 * t.s, t.y - 38 * t.s); ctx.stroke();
  const greens = ['#2e5238', '#38603f', '#2a4a3c', '#42683f'];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * 6.28 + t.tone * 3, r = 17 * t.s;
    ctx.fillStyle = greens[(i + Math.floor(t.tone * 9)) % 4];
    ctx.beginPath(); ctx.arc(t.x + Math.cos(a) * r * 0.75, t.y - 52 * t.s + Math.sin(a) * r * 0.55, (19 - i) * t.s + 7, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,214,150,0.20)';
  ctx.beginPath(); ctx.arc(t.x - 9 * t.s, t.y - 62 * t.s, 13 * t.s, 0, 6.29); ctx.fill();
  if (t.tone > 0.72) lantern(t.x + 16 * t.s, t.y - 34 * t.s, 0.66, '#e0543e');
}
function drawBridge() {
  const cx = (BRIDGE.x0 + BRIDGE.x1) / 2;
  // arch deck over the river
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, y = lerp(RIVER.y0 - 130, RIVER.y1 + 130, t);
    const lift = Math.sin(t * Math.PI) * 58;
    ctx.fillStyle = i % 2 ? '#9a7a52' : '#a8875e';
    ctx.fillRect(BRIDGE.x0 + 18, y - 13 - lift * 0.32, BRIDGE.x1 - BRIDGE.x0 - 36, 26);
  }
  // great timber arch ribs
  ctx.strokeStyle = '#6d4c2c'; ctx.lineWidth = 15; ctx.lineCap = 'round';
  for (const bx of [BRIDGE.x0 + 34, BRIDGE.x1 - 34]) {
    ctx.beginPath();
    ctx.moveTo(bx, RIVER.y0 - 90);
    ctx.quadraticCurveTo(bx, 1300 - 215, bx, RIVER.y1 + 90);
    ctx.stroke();
    ctx.strokeStyle = '#7d5834'; ctx.lineWidth = 7;
    for (let i = 1; i < 8; i++) {
      const t = i / 8, y = lerp(RIVER.y0 - 60, RIVER.y1 + 60, t);
      ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx + (bx < cx ? 52 : -52), y - Math.sin(t * Math.PI) * 34); ctx.stroke();
    }
    ctx.strokeStyle = '#6d4c2c'; ctx.lineWidth = 15;
  }
  // railings + lanterns
  for (let i = 0; i <= 10; i++) {
    const t = i / 10, y = lerp(RIVER.y0 - 110, RIVER.y1 + 110, t), lift = Math.sin(t * Math.PI) * 20;
    lantern(BRIDGE.x0 + 30, y - 34 - lift, 0.95, i % 2 ? '#e0543e' : '#e8933e');
    lantern(BRIDGE.x1 - 30, y - 34 - lift, 0.95, i % 2 ? '#e8933e' : '#e0543e');
  }
  ctx.fillStyle = 'rgba(255,233,176,0.95)'; ctx.font = 'bold 30px "Noto Serif CJK SC", serif';
  ctx.textAlign = 'center'; ctx.fillText('虹 桥', cx, RIVER.y0 - 168);
}
function drawPagoda(x, y) {
  ctx.fillStyle = 'rgba(10,12,24,0.35)';
  ctx.beginPath(); ctx.ellipse(x + 16, y + 26, 150, 26, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#8a7a5e'; ctx.fillRect(x - 105, y - 6, 210, 34);
  let w = 168, yy = y - 6;
  for (let tier = 0; tier < 7; tier++) {
    const th = 62;
    const g = ctx.createLinearGradient(x - w / 2, yy - th, x + w / 2, yy);
    g.addColorStop(0, '#9a5a44'); g.addColorStop(0.5, '#b06a4e'); g.addColorStop(1, '#7d4634');
    ctx.fillStyle = g; ctx.fillRect(x - w / 2, yy - th, w, th);
    ctx.fillStyle = '#ffca7a';
    ctx.beginPath(); ctx.arc(x, yy - th / 2, 11, Math.PI, 0); ctx.fillRect(x - 11, yy - th / 2, 22, 20); ctx.fill();
    glow(x, yy - th / 2, 52, 'rgba(255,190,100,A)', 0.16 * nightness());
    roofPath(x - w / 2 - 16, yy - th + 8, w + 32, 30, 30);
    ctx.fillStyle = '#333e55'; ctx.fill();
    lantern(x - w / 2 - 24, yy - th + 16, 0.7, '#e0543e');
    lantern(x + w / 2 + 24, yy - th + 16, 0.7, '#e0543e');
    yy -= th + 16; w *= 0.86;
  }
  ctx.strokeStyle = '#c9962e'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x, yy + 6); ctx.lineTo(x, yy - 62); ctx.stroke();
  ctx.fillStyle = '#e8c87a'; ctx.beginPath(); ctx.arc(x, yy - 70, 10, 0, 6.29); ctx.fill();
  glow(x, yy - 70, 90, 'rgba(255,214,130,A)', 0.4 * nightness());
}
function drawTavern(x, y) {
  // three-storey wine house with banners
  for (let f = 0; f < 3; f++) {
    const w = 330 - f * 44, fy = y - f * 96;
    ctx.fillStyle = f % 2 ? '#e2d0ae' : '#eaddc2'; ctx.fillRect(x - w / 2, fy - 96, w, 96);
    ctx.fillStyle = 'rgba(90,64,40,0.6)'; ctx.fillRect(x - w / 2, fy - 8, w, 8);
    for (let i = 0; i < 6 - f; i++) {
      const wx = x - w / 2 + 26 + i * (w - 52) / Math.max(1, 5 - f);
      ctx.fillStyle = '#ffca7a'; ctx.fillRect(wx - 13, fy - 74, 26, 40);
      ctx.strokeStyle = '#6d4c2c'; ctx.lineWidth = 2.4; ctx.strokeRect(wx - 13, fy - 74, 26, 40);
      glow(wx, fy - 54, 44, 'rgba(255,190,100,A)', 0.15 * nightness());
    }
    roofPath(x - w / 2 - 14, fy - 92, w + 28, 40, 42);
    ctx.fillStyle = '#3a465f'; ctx.fill();
  }
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#8c2f28'; ctx.fillRect(x + s * 196 - 17, y - 300, 34, 190);
    ctx.strokeStyle = '#e8c87a'; ctx.lineWidth = 2; ctx.strokeRect(x + s * 196 - 17, y - 300, 34, 190);
    ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 27px "Noto Serif CJK SC", serif'; ctx.textAlign = 'center';
    '樊楼美酒'.split('').forEach((ch, i) => ctx.fillText(ch, x + s * 196, y - 262 + i * 42));
    lantern(x + s * 196, y - 92, 1.15, '#e0543e');
  }
  ctx.fillStyle = '#5d3d26'; ctx.fillRect(x - 34, y - 74, 68, 74);
  lantern(x - 62, y - 84, 1.05, '#e8933e'); lantern(x + 62, y - 84, 1.05, '#e8933e');
}
function drawGate(x, y, label) {
  ctx.fillStyle = '#7d7264'; ctx.fillRect(x - 210, y - 66, 420, 92);
  ctx.fillStyle = '#8d8172';
  for (let i = 0; i < 12; i++) ctx.fillRect(x - 206 + i * 35, y - 88, 22, 24);
  ctx.fillStyle = '#2e2a33';
  ctx.beginPath(); ctx.arc(x, y + 26, 58, Math.PI, 0); ctx.fillRect(x - 58, y + 26 - 58, 116, 58); ctx.fill();
  ctx.fillStyle = '#e8dcc4'; ctx.fillRect(x - 120, y - 196, 240, 112);
  for (let i = 0; i < 5; i++) { ctx.fillStyle = '#ffca7a'; ctx.fillRect(x - 96 + i * 44, y - 168, 26, 44); }
  roofPath(x - 150, y - 192, 300, 40, 56); ctx.fillStyle = '#333e55'; ctx.fill();
  roofPath(x - 104, y - 252, 208, 34, 44); ctx.fillStyle = '#3d4a63'; ctx.fill();
  ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 34px "Noto Serif CJK SC", serif'; ctx.textAlign = 'center';
  ctx.fillText(label, x, y - 96);
  lantern(x - 150, y - 40, 1.1, '#e0543e'); lantern(x + 150, y - 40, 1.1, '#e0543e');
}
function drawPalace(x, y) {
  ctx.fillStyle = '#a8433a'; ctx.fillRect(x - 430, y - 40, 860, 120);
  ctx.fillStyle = '#8c352f';
  for (let i = 0; i < 22; i++) ctx.fillRect(x - 424 + i * 39, y - 62, 24, 24);
  ctx.fillStyle = '#2e2a33';
  ctx.beginPath(); ctx.arc(x, y + 80, 66, Math.PI, 0); ctx.fillRect(x - 66, y + 14, 132, 66); ctx.fill();
  // great hall behind the wall
  ctx.fillStyle = '#eaddc2'; ctx.fillRect(x - 240, y - 250, 480, 150);
  for (let i = 0; i < 9; i++) { ctx.fillStyle = '#ffca7a'; ctx.fillRect(x - 208 + i * 52, y - 214, 30, 62); }
  roofPath(x - 300, y - 246, 600, 60, 88); ctx.fillStyle = '#2f4a44'; ctx.fill();
  roofPath(x - 196, y - 330, 392, 48, 64); ctx.fillStyle = '#38554c'; ctx.fill();
  ctx.fillStyle = '#e8c87a'; ctx.font = 'bold 36px "Noto Serif CJK SC", serif'; ctx.textAlign = 'center';
  ctx.fillText('皇 城', x, y - 128);
  for (const s of [-1, 1]) lantern(x + s * 110, y - 16, 1.2, '#e0543e');
}
function drawTemple(x, y) {
  ctx.fillStyle = '#e2d0ae'; ctx.fillRect(x - 150, y - 120, 300, 120);
  for (let i = 0; i < 5; i++) { ctx.fillStyle = '#ffca7a'; ctx.fillRect(x - 118 + i * 54, y - 92, 30, 52); }
  roofPath(x - 186, y - 116, 372, 50, 72); ctx.fillStyle = '#4a3a52'; ctx.fill();
  ctx.fillStyle = '#5d3d26'; ctx.fillRect(x - 30, y - 66, 60, 66);
  ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 28px "Noto Serif CJK SC", serif'; ctx.textAlign = 'center';
  ctx.fillText('城隍庙', x, y - 142);
  lantern(x - 84, y - 80, 1.05, '#e0543e'); lantern(x + 84, y - 80, 1.05, '#e0543e');
}
function drawBoatShape(x, y, dir, withCanopy = true) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(dir);
  ctx.fillStyle = 'rgba(160,210,235,0.35)';
  ctx.beginPath(); ctx.ellipse(-52, 0, 46, 13, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#6d4c2c';
  ctx.beginPath();
  ctx.moveTo(-58, -13); ctx.quadraticCurveTo(30, -20, 68, 0); ctx.quadraticCurveTo(30, 20, -58, 13);
  ctx.quadraticCurveTo(-70, 0, -58, -13); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a653c'; ctx.fillRect(-46, -11, 92, 22);
  if (withCanopy) {
    ctx.fillStyle = '#4a4238';
    ctx.beginPath(); ctx.moveTo(-34, -16); ctx.quadraticCurveTo(0, -34, 34, -16); ctx.lineTo(30, 14); ctx.quadraticCurveTo(0, -2, -30, 14); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(230,216,192,0.5)'; ctx.lineWidth = 1.6;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 14, -24 + Math.abs(i) * 3); ctx.lineTo(i * 13, 12); ctx.stroke(); }
  }
  ctx.restore();
  lantern(x + Math.cos(dir) * 58, y + Math.sin(dir) * 58 - 26, 0.85, '#e8933e');
}
function drawHorseShape(x, y, dir, ph) {
  ctx.save(); ctx.translate(x, y);
  const flip = Math.cos(dir) < 0 ? -1 : 1;
  ctx.scale(flip, 1);
  ctx.fillStyle = 'rgba(10,12,24,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 16, 46, 10, 0, 0, 6.29); ctx.fill();
  const trot = Math.sin(ph * 1.6) * 7;
  ctx.strokeStyle = '#5d3a26'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  for (const [lx, off] of [[-30, trot], [-18, -trot], [24, -trot], [36, trot]]) {
    ctx.beginPath(); ctx.moveTo(lx, 2); ctx.lineTo(lx + off, 26); ctx.stroke();
  }
  ctx.fillStyle = '#7a4a2e';
  ctx.beginPath(); ctx.ellipse(0, -12, 48, 21, -0.04, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.moveTo(34, -24); ctx.quadraticCurveTo(58, -52, 74, -54); ctx.lineTo(82, -38); ctx.quadraticCurveTo(62, -30, 48, -6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a2618';
  ctx.beginPath(); ctx.moveTo(36, -28); ctx.quadraticCurveTo(54, -58, 70, -58); ctx.quadraticCurveTo(52, -44, 44, -16); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-46, -20); ctx.quadraticCurveTo(-66, 2, -60, 26); ctx.quadraticCurveTo(-50, 4, -40, -8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a8433a'; ctx.fillRect(-20, -34, 42, 17);
  ctx.strokeStyle = '#e8c87a'; ctx.lineWidth = 2.4; ctx.strokeRect(-20, -34, 42, 17);
  ctx.fillStyle = '#241a12'; ctx.beginPath(); ctx.arc(72, -48, 3, 0, 6.29); ctx.fill();
  ctx.restore();
}

function drawGround(vx0, vy0, vx1, vy1) {
  const g = ctx.createLinearGradient(0, vy0, 0, vy1);
  g.addColorStop(0, '#2c3348'); g.addColorStop(0.5, '#323a4e'); g.addColorStop(1, '#293044');
  ctx.fillStyle = g; ctx.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
  // city floor tint inside walls
  ctx.fillStyle = '#3d4054'; ctx.fillRect(WALL, WALL, W - WALL * 2, H - WALL * 2);
  // streets
  ctx.fillStyle = '#5d5a66';
  for (const rx of ROADS_X) ctx.fillRect(rx - 52, WALL, 104, H - WALL * 2);
  for (const ry of ROADS_Y) ctx.fillRect(WALL, ry - 46, W - WALL * 2, 92);
  ctx.fillStyle = '#6b6774';
  for (const rx of ROADS_X) ctx.fillRect(rx - 40, WALL, 80, H - WALL * 2);
  for (const ry of ROADS_Y) ctx.fillRect(WALL, ry - 34, W - WALL * 2, 68);
  // paving joints
  ctx.strokeStyle = 'rgba(70,60,46,0.35)'; ctx.lineWidth = 2;
  for (const rx of ROADS_X) for (let y = Math.floor(vy0 / 64) * 64; y < vy1; y += 64) { ctx.beginPath(); ctx.moveTo(rx - 40, y); ctx.lineTo(rx + 40, y); ctx.stroke(); }
  for (const ry of ROADS_Y) for (let x = Math.floor(vx0 / 64) * 64; x < vx1; x += 64) { ctx.beginPath(); ctx.moveTo(x, ry - 34); ctx.lineTo(x, ry + 34); ctx.stroke(); }
  // market plaza
  ctx.fillStyle = '#716a72';
  ctx.beginPath(); ctx.ellipse(1840, 1780, 560, 300, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(120,90,55,0.5)'; ctx.lineWidth = 4;
  for (const r of [170, 320, 470]) { ctx.beginPath(); ctx.ellipse(1840, 1780, r * 1.18, r * 0.63, 0, 0, 6.29); ctx.stroke(); }
  // river
  const rg = ctx.createLinearGradient(0, RIVER.y0, 0, RIVER.y1);
  rg.addColorStop(0, '#1d3a56'); rg.addColorStop(0.5, '#26506e'); rg.addColorStop(1, '#1a3550');
  ctx.fillStyle = rg; ctx.fillRect(0, RIVER.y0, W, RIVER.y1 - RIVER.y0);
  ctx.fillStyle = '#7d7264'; ctx.fillRect(0, RIVER.y0 - 26, W, 26); ctx.fillRect(0, RIVER.y1, W, 26);
  ctx.fillStyle = '#8d8172'; ctx.fillRect(0, RIVER.y0 - 26, W, 7); ctx.fillRect(0, RIVER.y1 + 19, W, 7);
  // animated water sparkle + lantern reflections
  ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 130; i++) {
    const x = ((i * 733) % W + Math.sin(elapsed * 0.7 + i) * 26 + W) % W;
    const y = RIVER.y0 + 24 + ((i * 389) % (RIVER.y1 - RIVER.y0 - 48));
    if (x < vx0 - 60 || x > vx1 + 60) continue;
    ctx.strokeStyle = i % 5 === 0 ? 'rgba(255,190,110,0.5)' : 'rgba(190,225,245,0.34)';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 26 + (i % 4) * 9, y); ctx.stroke();
  }
  for (let x = 260; x < W - 160; x += 190) {
    glow(x, RIVER.y0 + 60, 96, 'rgba(255,176,84,A)', 0.16 * nightness());
    glow(x + 90, RIVER.y1 - 60, 96, 'rgba(255,176,84,A)', 0.16 * nightness());
    // lantern reflections shimmering on the water
    ctx.lineCap = 'round';
    for (const [lx, ly, dirn] of [[x, RIVER.y0 + 18, 1], [x + 90, RIVER.y1 - 18, -1]]) {
      for (let i = 0; i < 7; i++) {
        const wob = Math.sin(elapsed * 2.2 + lx * 0.05 + i * 1.7) * (4 + i * 2.2);
        ctx.strokeStyle = `rgba(255,${176 - i * 9},84,${(0.5 - i * 0.06) * nightness()})`;
        ctx.lineWidth = 5 - i * 0.5;
        ctx.beginPath(); ctx.moveTo(lx - 15 + i * 2 + wob, ly + dirn * i * 21); ctx.lineTo(lx + 15 - i * 2 + wob, ly + dirn * i * 21); ctx.stroke();
      }
    }
  }
  // city wall
  ctx.strokeStyle = '#6d6255'; ctx.lineWidth = 34;
  ctx.strokeRect(WALL, WALL, W - WALL * 2, H - WALL * 2);
  ctx.strokeStyle = '#7d7264'; ctx.lineWidth = 26;
  ctx.strokeRect(WALL, WALL, W - WALL * 2, H - WALL * 2);
  ctx.fillStyle = '#8d8172';
  for (let x = WALL; x < W - WALL; x += 54) { ctx.fillRect(x, WALL - 24, 30, 18); ctx.fillRect(x, H - WALL + 6, 30, 18); }
  for (let y = WALL; y < H - WALL; y += 54) { ctx.fillRect(WALL - 24, y, 18, 30); ctx.fillRect(W - WALL + 6, y, 18, 30); }
  // corner watchtowers
  for (const [tx, ty] of [[WALL, WALL], [W - WALL, WALL], [WALL, H - WALL], [W - WALL, H - WALL]]) {
    ctx.fillStyle = '#e2d0ae'; ctx.fillRect(tx - 44, ty - 58, 88, 72);
    roofPath(tx - 62, ty - 54, 124, 30, 44); ctx.fillStyle = '#333e55'; ctx.fill();
    lantern(tx, ty - 22, 0.9, '#e0543e');
  }
}

function drawWorld() {
  const vx0 = cam.x - VW / 2 / cam.zoom - 160, vy0 = cam.y - VH / 2 / cam.zoom - 220;
  const vx1 = cam.x + VW / 2 / cam.zoom + 160, vy1 = cam.y + VH / 2 / cam.zoom + 220;
  const inView = (x, y, m = 190) => x > vx0 - m && x < vx1 + m && y > vy0 - m && y < vy1 + m;

  drawGround(vx0, vy0, vx1, vy1);
  drawBridge();

  // route to objective: dotted golden path (via bridge when crossing the river)
  const target = quest().target();
  if (target) {
    const pts = [{ x: player.x, y: player.y }];
    const crossRiver = (player.y < RIVER.y0 && target.y > RIVER.y1) || (player.y > RIVER.y1 && target.y < RIVER.y0);
    if (crossRiver && player.mode !== 'boat') {
      pts.push({ x: 1840, y: player.y < RIVER.y0 ? RIVER.y0 - 150 : RIVER.y1 + 150 });
      pts.push({ x: 1840, y: player.y < RIVER.y0 ? RIVER.y1 + 150 : RIVER.y0 - 150 });
    }
    pts.push({ x: target.x, y: target.y });
    ctx.strokeStyle = 'rgba(255,209,102,0.9)'; ctx.lineWidth = 5; ctx.setLineDash([2, 17]); ctx.lineCap = 'round';
    ctx.lineDashOffset = -elapsed * 46;
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 1 + Math.sin(elapsed * 3.4) * 0.14;
    glow(target.x, target.y - 30, 86 * pulse, 'rgba(255,209,102,A)', 0.4);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(target.x, target.y - 96 * pulse); ctx.lineTo(target.x - 17, target.y - 128 * pulse);
    ctx.lineTo(target.x + 17, target.y - 128 * pulse); ctx.closePath(); ctx.fill();
    lantern(target.x, target.y - 52, 1.25, '#e8933e');
  }
  if (clickTarget) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(clickTarget.x, clickTarget.y, 16 + Math.sin(elapsed * 6) * 4, 0, 6.29); ctx.stroke();
  }

  // depth-sorted entities
  const ents = [];
  for (const b of buildings) if (inView(b.x + b.w / 2, b.y + b.h / 2)) ents.push({ y: b.y + b.h, fn: () => drawBuilding(b) });
  for (const s of stalls) if (inView(s.x, s.y)) ents.push({ y: s.y + 16, fn: () => drawStall(s) });
  for (const t of trees) if (inView(t.x, t.y)) ents.push({ y: t.y, fn: () => drawTree(t) });
  for (const p of poles) if (inView(p.x, p.y, 120)) ents.push({
    y: p.y, fn: () => {
      ctx.strokeStyle = '#4c3826'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 74); ctx.lineTo(p.x + 20, p.y - 74); ctx.stroke();
      lantern(p.x + 22, p.y - 58, 0.92, '#e0543e');
    }
  });
  for (const f of festival) ents.push({
    y: f.y, fn: () => {
      ctx.strokeStyle = '#4c3826'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(f.x - 34, f.y + 26); ctx.lineTo(f.x - 34, f.y - 96); ctx.moveTo(f.x + 34, f.y + 26); ctx.lineTo(f.x + 34, f.y - 96);
      ctx.moveTo(f.x - 48, f.y - 96); ctx.lineTo(f.x + 48, f.y - 96); ctx.stroke();
      lantern(f.x, f.y - 66, 1.9, '#e0543e', f.lit);
      ctx.fillStyle = f.lit ? '#ffe9b0' : 'rgba(240,230,210,0.75)';
      ctx.font = 'bold 17px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(f.lit ? '★ lit' : f.name, f.x, f.y + 52);
    }
  });
  for (const c of coins) if (!c.got && inView(c.x, c.y, 80)) ents.push({
    y: c.y, fn: () => {
      const bob = Math.sin(elapsed * 3 + c.ph) * 4;
      const revealed = inLitDistrict(c.x, c.y) || dist(player, c) < 300;
      if (revealed) {
        glow(c.x, c.y - 14 + bob, 46, 'rgba(255,209,102,A)', 0.5);
        const tw = 0.6 + Math.abs(Math.sin(elapsed * 3.4 + c.ph)) * 0.9;   // glint sparkle
        ctx.strokeStyle = 'rgba(255,240,190,0.95)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(c.x - 15 * tw, c.y - 14 + bob); ctx.lineTo(c.x + 15 * tw, c.y - 14 + bob);
        ctx.moveTo(c.x, c.y - 29 * tw + bob); ctx.lineTo(c.x, c.y + 1 + bob);
        ctx.stroke();
      }
      ctx.globalAlpha = revealed ? 1 : 0.38;
      ctx.fillStyle = '#e8c87a'; ctx.beginPath(); ctx.arc(c.x, c.y - 14 + bob, 10, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#8a6a2a'; ctx.fillRect(c.x - 3.4, c.y - 17.4 + bob, 6.8, 6.8);
      ctx.globalAlpha = 1;
    }
  });
  for (const f of riverLanterns) if (!f.got) ents.push({
    y: f.y, fn: () => {
      const bob = Math.sin(elapsed * 2 + f.ph) * 4;
      glow(f.x, f.y + bob, 66, 'rgba(255,176,84,A)', 0.4);
      ctx.fillStyle = '#e8933e';
      ctx.beginPath(); ctx.ellipse(f.x, f.y + bob, 26, 13, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.ellipse(f.x, f.y - 4 + bob, 15, 8, 0, 0, 6.29); ctx.fill();
      lantern(f.x, f.y - 26 + bob, 0.8, '#e0543e');
    }
  });
  for (const b of boatsAmbient) if (inView(b.x, b.y)) ents.push({ y: b.y, fn: () => drawBoatShape(b.x, b.y, b.sp > 0 ? 0 : Math.PI) });
  // landmarks
  ents.push({ y: lm('pagoda').y + 30, fn: () => drawPagoda(lm('pagoda').x, lm('pagoda').y) });
  ents.push({ y: lm('tavern').y + 30, fn: () => drawTavern(lm('tavern').x, lm('tavern').y) });
  ents.push({ y: lm('gate').y + 30, fn: () => drawGate(lm('gate').x, lm('gate').y, '南 熏 门') });
  ents.push({ y: lm('palace').y + 84, fn: () => drawPalace(lm('palace').x, lm('palace').y) });
  ents.push({ y: lm('temple').y + 10, fn: () => drawTemple(lm('temple').x, lm('temple').y) });
  // stable + dock dressing
  ents.push({
    y: lm('stable').y + 40, fn: () => {
      const { x, y } = lm('stable');
      ctx.fillStyle = '#7a5636'; ctx.fillRect(x - 150, y - 70, 300, 110);
      ctx.strokeStyle = '#5d3d26'; ctx.lineWidth = 5;
      for (let i = 0; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(x - 150 + i * 50, y - 70); ctx.lineTo(x - 150 + i * 50, y + 40); ctx.stroke(); }
      roofPath(x - 172, y - 66, 344, 40, 52); ctx.fillStyle = '#6d5a3a'; ctx.fill();
      ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 26px "Noto Serif CJK SC", serif'; ctx.textAlign = 'center';
      ctx.fillText('马 厩', x, y - 92);
      lantern(x - 130, y - 30, 0.95, '#e8933e'); lantern(x + 130, y - 30, 0.95, '#e8933e');
    }
  });
  ents.push({
    y: lm('dock').y + 20, fn: () => {
      const { x, y } = lm('dock');
      ctx.fillStyle = '#8a653c'; ctx.fillRect(x - 130, y - 30, 260, 44);
      ctx.strokeStyle = 'rgba(70,48,30,0.6)'; ctx.lineWidth = 2;
      for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(x - 130 + i * 32, y - 30); ctx.lineTo(x - 130 + i * 32, y + 14); ctx.stroke(); }
      ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 26px "Noto Serif CJK SC", serif'; ctx.textAlign = 'center';
      ctx.fillText('汴河码头', x, y + 52);
      lantern(x - 118, y - 52, 0.95, '#e0543e'); lantern(x + 118, y - 52, 0.95, '#e0543e');
    }
  });
  // named NPCs
  for (const [n, col] of [[keeper, '#a8433a'], [monk, '#8a6a3a'], [host, '#3a5a6e']])
    ents.push({
      y: n.y, fn: () => {
        glow(n.x, n.y - 30, 64, 'rgba(255,209,102,A)', 0.3);
        person(n.x, n.y, col, Math.PI / 2, elapsed * 2, 1.12);
        lantern(n.x + 24, n.y - 44, 0.85, '#e8933e');
        ctx.fillStyle = '#fff3d6'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(`${n.name} ${n.cn}`, n.x, n.y - 76);
      }
    });
  for (const n of npcs) if (inView(n.x, n.y, 100)) ents.push({ y: n.y, fn: () => person(n.x, n.y, n.col, n.dir, n.ph, 0.96) });
  if (player.mode !== 'horse') ents.push({ y: horse.y, fn: () => drawHorseShape(horse.x, horse.y, horse.dir, 0) });
  if (player.mode !== 'boat') ents.push({ y: boat.y, fn: () => drawBoatShape(boat.x, boat.y, boat.dir) });
  ents.push({
    y: player.y + 2, fn: () => {
      if (player.mode === 'boat') { ctx.save(); ctx.translate(player.x, player.y); ctx.scale(1.3, 1.3); ctx.translate(-player.x, -player.y); drawBoatShape(player.x, player.y, player.dir); ctx.restore(); person(player.x, player.y - 8, '#2e6e6a', player.dir, player.ph, 1.18); }
      else if (player.mode === 'horse') { ctx.save(); ctx.translate(player.x, player.y); ctx.scale(1.5, 1.5); ctx.translate(-player.x, -player.y); drawHorseShape(player.x, player.y, player.dir, player.ph); ctx.restore(); person(player.x, player.y - 50, '#2e6e6a', player.dir, player.ph, 1.18); }
      else person(player.x, player.y, '#2e6e6a', player.dir, player.moving ? player.ph : 0, 1.12);
      lantern(player.x + 30, player.y - 52, 0.8, '#e8933e');
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('▼ You', player.x, player.y - (player.mode === 'foot' ? 92 : 128));
    }
  });
  ents.sort((a, b) => a.y - b.y).forEach(e => e.fn());

  // ---- night darkness, pushed back district by district ----
  // Unlit quarters sink into blue-violet dark; every lit great lantern holds a wide
  // warm pool of light over its district, so the city visibly brightens as you play.
  const darkA = 0.16 + nightness() * 0.34 - litCount() * 0.012;
  ctx.fillStyle = `rgba(13,16,44,${darkA})`;
  ctx.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of festival) {
    if (!f.lit || !inView(f.x, f.y, LIT_RADIUS)) continue;
    const flick = 1 + Math.sin(elapsed * 2.6 + f.x * 0.01) * 0.03;
    glow(f.x, f.y - 60, LIT_RADIUS * flick, 'rgba(255,166,66,A)', 0.15 * nightness());
    glow(f.x, f.y - 60, LIT_RADIUS * 0.45, 'rgba(255,196,96,A)', 0.16 * nightness());
    glow(f.x, f.y - 66, 130, 'rgba(255,220,150,A)', 0.28 * nightness());
  }
  for (const p of poles) if (inView(p.x, p.y, 160)) glow(p.x + 22, p.y - 58, 120, 'rgba(255,176,84,A)', 0.06 * nightness());
  for (const s of stalls) if (inView(s.x, s.y, 200)) glow(s.x, s.y - 30, 170, 'rgba(255,176,84,A)', 0.07 * nightness());
  glow(player.x + 30, player.y - 52, 210, 'rgba(255,196,96,A)', 0.16 * nightness());
  if (finale) glow(1840, 1300, 900, 'rgba(255,190,100,A)', 0.07);
  ctx.restore();

  // landmark name plates
  ctx.textAlign = 'center';
  for (const l of LANDMARKS) {
    if (!inView(l.x, l.y, 60)) continue;
    ctx.font = 'bold 19px system-ui, sans-serif';
    const label = `${l.name} ${l.cn}`, wdt = ctx.measureText(label).width + 26;
    const viewL = cam.x - VW / 2 / cam.zoom, viewR = cam.x + VW / 2 / cam.zoom;
    const viewT = cam.y - VH / 2 / cam.zoom;
    if (l.x - wdt / 2 < viewL + 8 || l.x + wdt / 2 > viewR - 8 || l.y - 196 < viewT + 8) continue;
    ctx.fillStyle = 'rgba(18,20,38,0.62)'; roundRect(l.x - wdt / 2, l.y - 196, wdt, 32, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(232,200,122,0.75)'; ctx.lineWidth = 1.6; roundRect(l.x - wdt / 2, l.y - 196, wdt, 32, 16); ctx.stroke();
    ctx.fillStyle = '#ffe9b0'; ctx.fillText(label, l.x, l.y - 174);
  }
  // fireworks
  for (const f of fireworks) {
    if (f.t < 0) continue;
    const t = f.t / 2.4;
    for (let i = 0; i < 42; i++) {
      const a = i / 42 * 6.28 + (i % 5) * 0.05, r = t * (105 + (i % 7) * 13);
      ctx.fillStyle = f.hue; ctx.globalAlpha = 1 - t;
      ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r * 0.82 + t * t * 70, 5 - t * 2.6, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
    glow(f.x, f.y, 150 * (1 - t) + 30, 'rgba(255,220,160,A)', 0.35 * (1 - t));
  }
}

// ---------- HUD ----------
function panel(x, y, w, h) {
  ctx.fillStyle = 'rgba(16,18,36,0.78)'; roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(232,200,122,0.8)'; ctx.lineWidth = 1.8; roundRect(x, y, w, h, 14); ctx.stroke();
}
function wrapText(text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) { ctx.fillText(line, x, yy); line = ''; yy += lh; }
    line += word + ' ';
  }
  ctx.fillText(line.trim(), x, yy);
  return yy;
}
function drawMinimap() {
  const mw = 252, mh = 182, x = VW - mw - 18, y = 18;
  panel(x - 8, y - 8, mw + 16, mh + 40);
  ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`MAP · 汴京全图 · lit ${litCount()}/6`, x, y + 14);
  const mx = x, my = y + 24, sx = mw / W, sy = mh / H;
  ctx.fillStyle = '#3c4636'; ctx.fillRect(mx, my, mw, mh);
  ctx.fillStyle = '#35708c'; ctx.fillRect(mx, my + RIVER.y0 * sy, mw, (RIVER.y1 - RIVER.y0) * sy);
  ctx.strokeStyle = 'rgba(230,216,192,0.55)'; ctx.lineWidth = 2.4;
  for (const rx of ROADS_X) { ctx.beginPath(); ctx.moveTo(mx + rx * sx, my); ctx.lineTo(mx + rx * sx, my + mh); ctx.stroke(); }
  for (const ry of ROADS_Y) { ctx.beginPath(); ctx.moveTo(mx, my + ry * sy); ctx.lineTo(mx + mw, my + ry * sy); ctx.stroke(); }
  ctx.strokeStyle = '#c9b896'; ctx.lineWidth = 3; ctx.strokeRect(mx + WALL * sx, my + WALL * sy, mw - WALL * 2 * sx, mh - WALL * 2 * sy);
  ctx.fillStyle = '#ffd166'; ctx.fillRect(mx + BRIDGE.x0 * sx, my + RIVER.y0 * sy, (BRIDGE.x1 - BRIDGE.x0) * sx, (RIVER.y1 - RIVER.y0) * sy);
  ctx.font = '11px system-ui, sans-serif';
  for (const l of LANDMARKS) {
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.arc(mx + l.x * sx, my + l.y * sy, 3.4, 0, 6.29); ctx.fill();
  }
  for (const f of festival) {
    if (f.lit) {   // brightened district on the minimap
      ctx.fillStyle = 'rgba(255,176,84,0.34)';
      ctx.beginPath(); ctx.arc(mx + f.x * sx, my + f.y * sy, LIT_RADIUS * sx, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = f.lit ? '#ffb054' : '#7a7264';
    ctx.beginPath(); ctx.arc(mx + f.x * sx, my + f.y * sy, 4.4, 0, 6.29); ctx.fill();
  }
  const target = quest().target();
  if (target) {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.2; ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.moveTo(mx + player.x * sx, my + player.y * sy); ctx.lineTo(mx + target.x * sx, my + target.y * sy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(mx + target.x * sx, my + target.y * sy, 6 + Math.sin(elapsed * 4) * 1.6, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#7a2d20'; ctx.font = 'bold 10px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('!', mx + target.x * sx, my + target.y * sy + 3.5);
  }
  // viewport + player arrow
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.4;
  ctx.strokeRect(mx + (cam.x - VW / 2 / cam.zoom) * sx, my + (cam.y - VH / 2 / cam.zoom) * sy, VW / cam.zoom * sx, VH / cam.zoom * sy);
  ctx.save(); ctx.translate(mx + player.x * sx, my + player.y * sy); ctx.rotate(player.dir);
  ctx.fillStyle = '#7be0c3';
  ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -5.5); ctx.lineTo(-6, 5.5); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#d8e2f2'; ctx.font = '11.5px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('● landmark   ● lantern   ! objective', x, y + mh + 26);
}
function drawHUD() {
  // title + quest panel
  panel(18, 18, 392, 158);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 27px "Noto Serif CJK SC", serif';
  ctx.fillText('汴京灯火', 38, 56);
  ctx.fillStyle = '#fff3d6'; ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('Lanterns of Bianjing', 152, 54);
  ctx.fillStyle = '#c9d4ea'; ctx.font = '13.5px system-ui, sans-serif';
  ctx.fillText('6 quests · 60 coins · 70 townsfolk · foot / horse / boat', 38, 78);
  ctx.strokeStyle = 'rgba(232,200,122,0.5)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(38, 92); ctx.lineTo(390, 92); ctx.stroke();
  ctx.fillStyle = '#ffb054'; ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`Quest ${Math.min(questIdx + 1, 6)}/6 — ${quest().title} ${quest().cn}`, 38, 116);
  ctx.fillStyle = '#eef2fb'; ctx.font = '15px system-ui, sans-serif';
  wrapText(typeof quest().text === 'function' ? quest().text() : quest().text, 38, 140, 356, 20);
  // stats chips
  const chips = [`★ Lanterns ${litCount()}/6`, `☀ Districts lit ${litCount()}/6`, `● Coins ${coinCount}`, `★ Score ${score}`, player.mode === 'horse' ? 'Riding' : player.mode === 'boat' ? 'Rowing' : 'On foot', timeOfDay < 0.45 ? '☀ Dusk' : 'Night'];
  ctx.font = 'bold 14.5px system-ui, sans-serif';
  let cx = 18;
  for (const c of chips) {
    const w = ctx.measureText(c).width + 26;
    panel(cx, 188, w, 34);
    ctx.fillStyle = '#fff3d6'; ctx.fillText(c, cx + 13, 210);
    cx += w + 10;
  }
  drawMinimap();
  // controls bar
  const help = 'WASD / arrows move · Shift run · E interact · F mount horse / board boat · click walk-to · wheel zoom · M mute';
  ctx.font = '14px system-ui, sans-serif';
  const hw = ctx.measureText(help).width + 36;
  panel(VW / 2 - hw / 2, VH - 52, hw, 36);
  ctx.fillStyle = '#d8e2f2'; ctx.textAlign = 'center'; ctx.fillText(help, VW / 2, VH - 29);
  // interact prompt
  const act = shotMode ? null : nearestInteract();
  if (act) {
    ctx.font = 'bold 17px system-ui, sans-serif';
    const w = ctx.measureText(act.label).width + 44;
    panel(VW / 2 - w / 2, VH - 112, w, 42);
    ctx.fillStyle = '#ffd166'; ctx.fillText(act.label, VW / 2, VH - 85);
  }
  if (toastT > 0) {
    ctx.font = 'italic 16.5px system-ui, sans-serif';
    const w = ctx.measureText(toast).width + 44;
    panel(VW / 2 - w / 2, 86, w, 40);
    ctx.fillStyle = '#fff3d6'; ctx.fillText(toast, VW / 2, 112);
  }
  if (bannerT > 0) {
    ctx.globalAlpha = clamp(bannerT, 0, 1);
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 44px "Noto Serif CJK SC", serif';
    ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 16;
    ctx.fillText(banner, VW / 2, VH * 0.3);
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }
  if (!started) {
    ctx.fillStyle = 'rgba(12,14,30,0.42)'; ctx.fillRect(0, 0, VW, VH);
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 62px "Noto Serif CJK SC", serif';
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 20;
    ctx.fillText('汴 京 灯 火', VW / 2, VH * 0.34);
    ctx.font = 'bold 30px system-ui, sans-serif'; ctx.fillStyle = '#fff3d6';
    ctx.fillText('Lanterns of Bianjing', VW / 2, VH * 0.34 + 52);
    ctx.font = '18px system-ui, sans-serif'; ctx.fillStyle = '#d8e2f2';
    ctx.fillText('Cross the river city on foot, horseback and boat. Light the festival lanterns.', VW / 2, VH * 0.34 + 92);
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press WASD or click to begin', VW / 2, VH * 0.34 + 140);
    ctx.shadowBlur = 0;
  }
}

// ---------- screenshot presets (?shot=1..4): coherent real game states ----------
// Score/coins/progress match actual play: quest advance +100, great lantern +60,
// river lantern +60, coin +10. Order: river cover, night market, horse, fireworks.
let shotMode = false;
function shotState({ quest: q, lit = [], river = 0, coinN = 0, score: sc, tod }) {
  started = true; shotMode = true; timeOfDay = tod; questIdx = q;
  festival.forEach((f, i) => f.lit = lit.includes(i));
  riverLanterns.forEach((f, i) => f.got = i < river);
  coins.forEach((c, i) => c.got = i < coinN);
  coinCount = coinN; score = sc;
}
const SHOTS = {
  1: () => { // COVER: rowing the lantern river, all 6 districts lit, bridge + market behind
    // play history: 4 quest advances (400) + 6 lanterns (360) + 2 river lanterns (120) + 14 coins (140)
    shotState({ quest: 4, lit: [0, 1, 2, 3, 4, 5], river: 2, coinN: 14, score: 1020, tod: 0.95 });
    player.mode = 'boat'; player.x = 2130; player.y = 1355; player.dir = 0.12;
    boat.x = player.x; boat.y = player.y; cam.zoom = 0.74;
    cam.x = 1980; cam.y = 1420;
  },
  2: () => { // night market: 2 districts lit, dark quarters beyond the light pool
    // play history: 1 quest advance (100) + 2 lanterns (120) + 8 coins (80)
    shotState({ quest: 1, lit: [0, 2], coinN: 8, score: 300, tod: 0.8 });
    player.mode = 'foot'; player.x = 1790; player.y = 1930; player.dir = -Math.PI / 2;
    cam.zoom = 0.84; cam.x = 1800; cam.y = 1840;
  },
  3: () => { // riding to the Iron Pagoda with the parcel, whole pagoda in frame
    // play history: 3 quest advances (300) + 6 lanterns (360) + 18 coins (180)
    shotState({ quest: 3, lit: [0, 1, 2, 3, 4, 5], coinN: 18, score: 840, tod: 0.9 });
    player.mode = 'horse'; player.x = 2520; player.y = 810; player.dir = -0.72;
    horse.x = player.x; horse.y = player.y; cam.zoom = 0.54;
    cam.x = 2640; cam.y = 520;
  },
  4: () => { // Quest 6 fireworks finale over Rainbow Bridge, whole city lit
    // play history: 6 quest advances (600) + 6 lanterns (360) + 5 river lanterns (300) + 24 coins (240)
    shotState({ quest: 6, lit: [0, 1, 2, 3, 4, 5], river: 5, coinN: 24, score: 1500, tod: 1 });
    finale = true;
    player.mode = 'foot'; player.x = 1840; player.y = 1360; player.dir = -Math.PI / 2;
    cam.zoom = 0.8; cam.x = 1840; cam.y = 1290;
    for (let i = 0; i < 8; i++) launchFirework();
    fireworks.forEach((f, i) => { f.t = 0.12 + (i % 4) * 0.22; f.x = 1240 + i * 165; f.y = 900 + (i % 3) * 95; });
  },
};
const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam && SHOTS[shotParam]) {
  SHOTS[shotParam]();
  banner = ''; bannerT = 0; toastT = 0; // keep covers clean
}
statusEl.textContent = 'Lanterns of Bianjing. Speak with the Lantern Keeper at the Night Market.';

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // dusk sky backdrop beyond the walls
  const sky = ctx.createLinearGradient(0, 0, 0, VH);
  sky.addColorStop(0, timeOfDay < 0.5 ? '#2c3358' : '#171d38');
  sky.addColorStop(0.55, timeOfDay < 0.5 ? '#6e4a5e' : '#232a4a');
  sky.addColorStop(1, '#1c2138');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, VH);
  // moon + stars
  ctx.fillStyle = 'rgba(255,244,214,0.95)';
  ctx.beginPath(); ctx.arc(VW - 330, 84, 27, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(23,29,56,0.9)';
  ctx.beginPath(); ctx.arc(VW - 318, 76, 23, 0, 6.29); ctx.fill();
  for (let i = 0; i < 90; i++) {
    const sx = (i * 613) % VW, sy = (i * 271) % (VH * 0.5);
    ctx.fillStyle = `rgba(255,255,255,${0.25 + nightness() * 0.6 * ((i * 37) % 10) / 10})`;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.save();
  ctx.translate(VW / 2, VH / 2); ctx.scale(cam.zoom, cam.zoom); ctx.translate(-cam.x, -cam.y);
  drawWorld();
  ctx.restore();
  // night vignette
  const vg = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.42, VW / 2, VH / 2, VH * 0.95);
  vg.addColorStop(0, 'rgba(10,12,34,0)');
  vg.addColorStop(1, `rgba(8,10,30,${0.24 + nightness() * 0.3})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
  drawHUD();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
