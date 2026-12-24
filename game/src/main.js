// ROADWILL: NEON DISTRICT — a top-down open world city in one canvas.
// Five districts, on foot or by car, a minimap with a live route, six chained
// courier missions, NPC traffic, pedestrians, and a day-night cycle.
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 1280, H = 720;
const WORLD = 3200;
const shot = new URLSearchParams(location.search).get('shot');

const DISTRICTS = [
  { name: 'HARBOR ROW', x: 0, y: 2100, w: 1500, h: 1100, hue: '#0e2a3a', neon: '#22d3ee' },
  { name: 'OLD MARKET', x: 0, y: 0, w: 1500, h: 2100, hue: '#2a1a0e', neon: '#f59e0b' },
  { name: 'NEON CORE', x: 1500, y: 900, w: 1700, h: 1400, hue: '#1d0b2e', neon: '#e879f9' },
  { name: 'GARDEN HEIGHTS', x: 1500, y: 0, w: 1700, h: 900, hue: '#0c2416', neon: '#4ade80' },
  { name: 'DEPOT YARDS', x: 1500, y: 2300, w: 1700, h: 900, hue: '#241016', neon: '#fb7185' },
];
const LANDMARKS = [
  { name: 'Harbor Crane', x: 420, y: 2750, icon: '⚓' },
  { name: 'Market Arch', x: 760, y: 1050, icon: '⛩' },
  { name: 'Neon Spire', x: 2350, y: 1500, icon: '◆' },
  { name: 'Garden Dome', x: 2400, y: 420, icon: '❀' },
  { name: 'Depot Tower', x: 2550, y: 2700, icon: '▲' },
  { name: 'Rooftop Cinema', x: 1850, y: 1150, icon: '★' },
];
const MISSIONS = [
  { title: 'First Drop', brief: 'Pick up the crate at Harbor Crane', x: 420, y: 2750 },
  { title: 'Market Run', brief: 'Deliver to the Market Arch stall', x: 760, y: 1050 },
  { title: 'Spire Signal', brief: 'Plant the beacon at Neon Spire', x: 2350, y: 1500 },
  { title: 'Garden Fresh', brief: 'Collect herbs at the Garden Dome', x: 2400, y: 420 },
  { title: 'Depot Dash', brief: 'Race the parcel to Depot Tower', x: 2550, y: 2700 },
  { title: 'Final Reel', brief: 'Screen the reel at Rooftop Cinema', x: 1850, y: 1150 },
];

let seed = 1234567;
function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }

const buildings = [];
for (let i = 0; i < 260; i++) {
  const bx = 80 + rnd() * (WORLD - 260), by = 80 + rnd() * (WORLD - 260);
  if (Math.abs(bx % 400) < 90 || Math.abs(by % 400) < 90) continue;
  buildings.push({ x: bx, y: by, w: 70 + rnd() * 110, h: 70 + rnd() * 110, c: ['#141428', '#1a1430', '#101c2c', '#201428'][i % 4], lit: rnd() });
}
const cars = [];
for (let i = 0; i < 26; i++) {
  const horiz = i % 2 === 0;
  cars.push({ x: rnd() * WORLD, y: Math.round(rnd() * 8) * 400 + (horiz ? 0 : 0), horiz, v: 90 + rnd() * 130, dir: rnd() > 0.5 ? 1 : -1, c: ['#f43f5e', '#38bdf8', '#facc15', '#a78bfa', '#34d399'][i % 5] });
  if (!horiz) { cars[i].x = Math.round(rnd() * 8) * 400; cars[i].y = rnd() * WORLD; }
}
const peds = [];
for (let i = 0; i < 40; i++) peds.push({ x: rnd() * WORLD, y: rnd() * WORLD, a: rnd() * 6.28, c: ['#fda4af', '#93c5fd', '#fde68a', '#6ee7b7'][i % 4] });

const player = { x: 400, y: 2600, a: -1.2, speed: 0, inCar: false, car: { x: 470, y: 2600, a: 0, v: 0 } };
const pickups = LANDMARKS.map((l, i) => ({ x: l.x + 90, y: l.y + 70, taken: false, id: i }));
let mission = 0, cash = 0, started = !!shot, t = 0, dayT = shot === 'night' ? 0.82 : 0.35;
const keys = {};
addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; started = true; if (e.key.toLowerCase() === 'e') toggleCar(); });
addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
cv.addEventListener('click', () => started = true);

function toggleCar() {
  if (player.inCar) { player.inCar = false; player.x = player.car.x + 34; player.y = player.car.y; }
  else if (Math.hypot(player.x - player.car.x, player.y - player.car.y) < 70) player.inCar = true;
}
function districtAt(x, y) { return DISTRICTS.find(d => x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h) || DISTRICTS[2]; }

if (shot === 'drive') { player.inCar = true; player.car.x = 1600; player.car.y = 1600; player.car.a = -0.6; player.car.v = 260; mission = 2; cash = 350; }
if (shot === 'map') { player.x = 2350; player.y = 1500; mission = 3; cash = 525; }
if (shot === 'night') { player.x = 1850; player.y = 1250; mission = 5; cash = 875; }

function update(dt) {
  t += dt; dayT = (dayT + dt / 240) % 1;
  const up = keys['w'] || keys['arrowup'], dn = keys['s'] || keys['arrowdown'];
  const lf = keys['a'] || keys['arrowleft'], rt = keys['d'] || keys['arrowright'];
  if (player.inCar) {
    const c = player.car;
    if (up) c.v += 340 * dt; if (dn) c.v -= 260 * dt;
    c.v *= Math.pow(0.35, dt); c.v = Math.max(-140, Math.min(430, c.v));
    if (lf) c.a -= 2.4 * dt * Math.sign(c.v || 1); if (rt) c.a += 2.4 * dt * Math.sign(c.v || 1);
    c.x += Math.cos(c.a) * c.v * dt; c.y += Math.sin(c.a) * c.v * dt;
    c.x = Math.max(40, Math.min(WORLD - 40, c.x)); c.y = Math.max(40, Math.min(WORLD - 40, c.y));
    player.x = c.x; player.y = c.y; player.a = c.a;
  } else {
    let mx = (rt ? 1 : 0) - (lf ? 1 : 0), my = (dn ? 1 : 0) - (up ? 1 : 0);
    const m = Math.hypot(mx, my) || 1, sp = keys['shift'] ? 300 : 185;
    player.x += mx / m * sp * dt * (mx || my ? 1 : 0);
    player.y += my / m * sp * dt * (mx || my ? 1 : 0);
    if (mx || my) player.a = Math.atan2(my, mx);
    player.x = Math.max(30, Math.min(WORLD - 30, player.x));
    player.y = Math.max(30, Math.min(WORLD - 30, player.y));
  }
  for (const c of cars) {
    if (c.horiz) { c.x += c.v * c.dir * dt; if (c.x > WORLD + 60) c.x = -60; if (c.x < -60) c.x = WORLD + 60; }
    else { c.y += c.v * c.dir * dt; if (c.y > WORLD + 60) c.y = -60; if (c.y < -60) c.y = WORLD + 60; }
  }
  for (const p of peds) { p.x += Math.cos(p.a) * 34 * dt; p.y += Math.sin(p.a) * 34 * dt; if (rnd() < 0.002) p.a = rnd() * 6.28; }
  const goal = MISSIONS[mission];
  if (goal && Math.hypot(player.x - goal.x, player.y - goal.y) < 64) { cash += 175; mission++; }
  for (const p of pickups) if (!p.taken && Math.hypot(player.x - p.x, player.y - p.y) < 42) { p.taken = true; cash += 40; }
}

function drawCar(x, y, a, c, big) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(-24, -10, 52, 24);
  ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(-26, -13, 52, 26, 7); ctx.fill();
  ctx.fillStyle = '#0b1020'; ctx.fillRect(-8, -10, 20, 20);
  ctx.fillStyle = '#fef9c3'; ctx.fillRect(24, -10, 4, 6); ctx.fillRect(24, 4, 4, 6);
  if (big) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(-28, -15, 56, 30, 8); ctx.stroke(); }
  ctx.restore();
}
function drawPerson(x, y, a, c, hero) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(2, 10, 12, 5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, hero ? 13 : 10, 0, 7); ctx.fill();
  ctx.fillStyle = '#fcd9b8'; ctx.beginPath(); ctx.arc(Math.cos(a) * 4, Math.sin(a) * 4 - 4, 7, 0, 7); ctx.fill();
  if (hero) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.stroke(); }
  ctx.restore();
}

function render() {
  const camX = Math.max(0, Math.min(WORLD - W, player.x - W / 2));
  const camY = Math.max(0, Math.min(WORLD - H, player.y - H / 2));
  const night = Math.max(0, Math.sin((dayT - 0.25) * Math.PI * 2)) * -0.5 + 0.5;
  ctx.fillStyle = '#0a0a18'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(-camX, -camY);
  for (const d of DISTRICTS) { ctx.fillStyle = d.hue; ctx.fillRect(d.x, d.y, d.w, d.h); }
  // roads grid every 400
  ctx.fillStyle = '#191926';
  for (let i = 0; i <= WORLD; i += 400) { ctx.fillRect(i - 46, 0, 92, WORLD); ctx.fillRect(0, i - 46, WORLD, 92); }
  ctx.strokeStyle = 'rgba(250,204,21,.55)'; ctx.lineWidth = 3; ctx.setLineDash([26, 22]);
  for (let i = 0; i <= WORLD; i += 400) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, WORLD); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(WORLD, i); ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const b of buildings) {
    if (b.x < camX - 220 || b.y < camY - 220 || b.x > camX + W + 60 || b.y > camY + H + 60) continue;
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(b.x + 8, b.y + 10, b.w, b.h);
    ctx.fillStyle = b.c; ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = districtAt(b.x, b.y).neon; ctx.globalAlpha = 0.5 + night * 0.5; ctx.lineWidth = 2;
    ctx.strokeRect(b.x, b.y, b.w, b.h); ctx.globalAlpha = 1;
    ctx.fillStyle = night > 0.45 ? 'rgba(254,240,138,.9)' : 'rgba(148,197,255,.35)';
    for (let wy = b.y + 12; wy < b.y + b.h - 10; wy += 22)
      for (let wx = b.x + 10; wx < b.x + b.w - 10; wx += 20)
        if ((wx * 7 + wy * 13) % 5 < 2) ctx.fillRect(wx, wy, 9, 11);
  }
  // route to mission
  const goal = MISSIONS[mission];
  if (goal) {
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 6; ctx.setLineDash([18, 14]); ctx.lineDashOffset = -t * 60;
    ctx.beginPath(); ctx.moveTo(player.x, player.y);
    ctx.lineTo(goal.x, player.y); ctx.lineTo(goal.x, goal.y); ctx.stroke(); ctx.setLineDash([]);
    const pulse = 26 + Math.sin(t * 5) * 7;
    ctx.fillStyle = 'rgba(250,204,21,.25)'; ctx.beginPath(); ctx.arc(goal.x, goal.y, pulse + 22, 0, 7); ctx.fill();
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(goal.x, goal.y, 15, 0, 7); ctx.fill();
    ctx.fillStyle = '#111'; ctx.font = 'bold 17px Verdana'; ctx.textAlign = 'center'; ctx.fillText('!', goal.x, goal.y + 6);
  }
  for (const l of LANDMARKS) {
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.arc(l.x, l.y - 44, 21, 0, 7); ctx.fill();
    ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '19px Verdana'; ctx.textAlign = 'center'; ctx.fillText(l.icon, l.x, l.y - 37);
    ctx.font = 'bold 15px Verdana'; ctx.fillStyle = 'rgba(0,0,0,.6)';
    const tw = ctx.measureText(l.name).width + 16;
    ctx.fillRect(l.x - tw / 2, l.y - 22, tw, 22);
    ctx.fillStyle = '#f5d0fe'; ctx.fillText(l.name, l.x, l.y - 6);
  }
  for (const p of pickups) if (!p.taken) { ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.arc(p.x, p.y, 11 + Math.sin(t * 4) * 2, 0, 7); ctx.fill(); ctx.fillStyle = '#052e16'; ctx.font = 'bold 13px Verdana'; ctx.textAlign = 'center'; ctx.fillText('$', p.x, p.y + 5); }
  for (const p of peds) if (p.x > camX - 40 && p.y > camY - 40 && p.x < camX + W + 40 && p.y < camY + H + 40) drawPerson(p.x, p.y, p.a, p.c, false);
  for (const c of cars) if (c.x > camX - 80 && c.y > camY - 80 && c.x < camX + W + 80 && c.y < camY + H + 80)
    drawCar(c.x, c.y + (c.horiz ? 22 * c.dir : 0), c.horiz ? (c.dir > 0 ? 0 : Math.PI) : (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2), c.c, false);
  if (!player.inCar) drawCar(player.car.x, player.car.y, player.car.a, '#e11d48', false);
  if (player.inCar) drawCar(player.car.x, player.car.y, player.car.a, '#e11d48', true);
  else drawPerson(player.x, player.y, player.a, '#e11d48', true);
  ctx.restore();
  if (night > 0.35) { ctx.fillStyle = `rgba(5,5,30,${(night - 0.35) * 0.55})`; ctx.fillRect(0, 0, W, H); }
  drawHud(night);
  if (!started) drawTitle();
}

function drawHud(night) {
  const d = districtAt(player.x, player.y);
  ctx.fillStyle = 'rgba(8,8,20,.78)'; ctx.beginPath(); ctx.roundRect(18, 16, 470, 104, 14); ctx.fill();
  ctx.strokeStyle = d.neon; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = '900 25px Verdana';
  ctx.fillText('ROADWILL: NEON DISTRICT', 36, 50);
  ctx.font = 'bold 16px Verdana'; ctx.fillStyle = d.neon;
  ctx.fillText(d.name + (player.inCar ? '  ·  DRIVING' : '  ·  ON FOOT'), 36, 76);
  ctx.fillStyle = '#fde68a'; ctx.font = 'bold 16px Verdana';
  ctx.fillText('$' + cash + '   ' + (night > 0.5 ? '🌙 NIGHT' : '☀ DAY'), 36, 100);
  const goal = MISSIONS[mission];
  ctx.fillStyle = 'rgba(8,8,20,.78)'; ctx.beginPath(); ctx.roundRect(18, H - 108, 560, 88, 14); ctx.fill();
  ctx.strokeStyle = '#facc15'; ctx.stroke();
  ctx.fillStyle = '#facc15'; ctx.font = '900 19px Verdana';
  ctx.fillText(goal ? 'MISSION ' + (mission + 1) + '/6 · ' + goal.title : 'ALL MISSIONS COMPLETE 🏆', 36, H - 74);
  ctx.fillStyle = '#fff'; ctx.font = '16px Verdana';
  ctx.fillText(goal ? goal.brief + '  ·  ' + Math.round(Math.hypot(player.x - goal.x, player.y - goal.y)) + 'm' : 'Free roam the district, courier.', 36, H - 48);
  ctx.fillStyle = '#cbd5e1'; ctx.font = '13px Verdana';
  ctx.fillText('WASD move/drive · E enter car · Shift sprint', 36, H - 28);
  drawMinimap();
}
function drawMinimap() {
  const mx = W - 238, my = 18, ms = 220, s = ms / WORLD;
  ctx.fillStyle = 'rgba(8,8,20,.85)'; ctx.beginPath(); ctx.roundRect(mx - 8, my - 8, ms + 16, ms + 42, 14); ctx.fill();
  ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 2; ctx.stroke();
  for (const d of DISTRICTS) { ctx.fillStyle = d.hue; ctx.fillRect(mx + d.x * s, my + d.y * s, d.w * s, d.h * s); }
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1;
  for (let i = 0; i <= WORLD; i += 400) {
    ctx.beginPath(); ctx.moveTo(mx + i * s, my); ctx.lineTo(mx + i * s, my + ms); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mx, my + i * s); ctx.lineTo(mx + ms, my + i * s); ctx.stroke();
  }
  for (const l of LANDMARKS) { ctx.fillStyle = '#e879f9'; ctx.beginPath(); ctx.arc(mx + l.x * s, my + l.y * s, 3.5, 0, 7); ctx.fill(); }
  const goal = MISSIONS[mission];
  if (goal) {
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(mx + player.x * s, my + player.y * s);
    ctx.lineTo(mx + goal.x * s, my + player.y * s); ctx.lineTo(mx + goal.x * s, my + goal.y * s); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(mx + goal.x * s, my + goal.y * s, 6, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(mx + player.x * s, my + player.y * s, 5.5, 0, 7); ctx.fill();
  ctx.strokeStyle = '#e11d48'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#f5d0fe'; ctx.font = 'bold 13px Verdana'; ctx.textAlign = 'center';
  ctx.fillText('NEON DISTRICT MAP', mx + ms / 2, my + ms + 24);
}
function drawTitle() {
  ctx.fillStyle = 'rgba(4,4,14,.55)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = '900 76px Verdana'; ctx.fillStyle = '#e879f9';
  ctx.fillText('NEON DISTRICT', W / 2, 300);
  ctx.font = '900 34px Verdana'; ctx.fillStyle = '#fff';
  ctx.fillText('R O A D W I L L', W / 2, 238);
  ctx.font = 'bold 21px Verdana'; ctx.fillStyle = '#fde68a';
  ctx.fillText('5 districts · on foot or by car · 6 courier missions', W / 2, 356);
  ctx.fillStyle = '#fff'; ctx.font = '19px Verdana';
  ctx.fillText('Press WASD to roam — E to drive', W / 2, 404);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (started) update(dt); else t += dt;
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
