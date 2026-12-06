// 蟲籠戦記 — ゲーム本体（マップ、操作、AI、会話、進行）
const T = 32, SW = COLS * T, SH = ROWS * T;
const $ = s => document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const K = (x, y) => x + ',' + y;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const G = {
  map: [], stage: null, stageIdx: 0, units: [], turn: 1, phase: 'p', state: 'title', busy: false,
  cursor: { x: 5, y: 12 }, sel: null, inspect: null, moveTiles: null, atkTiles: null, healTiles: null, origin: null,
  danger: false, floats: [], roster: [], fallen: [], metBoss: {}, menu: null, pick: null,
  settings: { anim: 'normal' },
  unitAt(x, y) { return this.units.find(u => u.x === x && u.y === y && u.hp > 0) || null; },
  inMap: (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS,
};
try { Object.assign(G.settings, JSON.parse(localStorage.getItem('mushikago_settings') || '{}')); } catch (e) { }
const saveSettings = () => { try { localStorage.setItem('mushikago_settings', JSON.stringify(G.settings)); } catch (e) { } };

// ---------------- ユニット ----------------
let UID = 0;
function makeUnit(key, def, team, lv) {
  const L = lv || def.lv || 1;
  const u = { id: ++UID, key, name: def.name, sp: def.sp, cls: def.cls, face: def.face, voice: def.voice, spr: def.spr, team, lv: L, exp: 0,
    mhp: def.s[0], str: def.s[1], skl: def.s[2], spd: def.s[3], lck: def.s[4], def: def.s[5], g: def.g || null, lord: !!def.lord, boss: !!def.boss, x: 0, y: 0, moved: false, bound: 0 };
  if (!def.lv && L > 1) { u.mhp += L - 1; u.str += (L - 1) >> 1; u.skl += (L - 1) >> 1; u.spd += (L - 1) >> 1; u.def += (L - 1) >> 1; u.lck += Math.floor((L - 1) / 3); }
  u.hp = u.mhp; return u;
}
const cls = u => CLASSES[u.cls];
const army = () => G.units.filter(u => u.team === 'p' && u.hp > 0);
const foes = () => G.units.filter(u => u.team === 'e' && u.hp > 0);
function movOf(u) { let m = cls(u).mov; if (G.stage.rain && cls(u).mt === 'fly') m -= 1; return u.bound ? 0 : m; }

// 移動範囲（ダイクストラ）。敵ユニットは通れない、味方はすり抜け可
function moveRange(u, opts = {}) {
  const mt = MT_INDEX[cls(u).mt], mov = opts.mov ?? movOf(u);
  const best = new Map([[K(u.x, u.y), { c: 0, prev: null, x: u.x, y: u.y }]]); const q = [[0, u.x, u.y]];
  while (q.length) {
    q.sort((a, b) => a[0] - b[0]); const [c, x, y] = q.shift();
    if (c > best.get(K(x, y)).c) continue;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy; if (!G.inMap(nx, ny)) continue;
      const tc = TERRAIN[G.map[ny][nx]].cost[mt]; const nc = c + tc; if (nc > mov) continue;
      const o = G.unitAt(nx, ny); if (o && o.team !== u.team && !opts.ghost) continue;
      const k = K(nx, ny); if (!best.has(k) || best.get(k).c > nc) { best.set(k, { c: nc, prev: K(x, y), x: nx, y: ny }); q.push([nc, nx, ny]); }
    }
  }
  // 他ユニットがいるマスには止まれない
  for (const [k, v] of [...best]) { const o = G.unitAt(v.x, v.y); if (o && o !== u) v.pass = true; }
  return best;
}
function rangeTiles(x, y, r) { const s = []; for (let dy = -r[1]; dy <= r[1]; dy++) for (let dx = -r[1]; dx <= r[1]; dx++) { const d = Math.abs(dx) + Math.abs(dy); if (d >= r[0] && d <= r[1] && G.inMap(x + dx, y + dy)) s.push([x + dx, y + dy]); } return s; }
function threatTiles(u, mv) {
  const s = new Set(); const r = cls(u).rng; const isHeal = cls(u).w === 'honey';
  for (const v of mv.values()) { if (v.pass) continue; for (const [x, y] of rangeTiles(v.x, v.y, isHeal ? [1, 1] : r)) s.add(K(x, y)); }
  return s;
}
function pathTo(mv, x, y) { const p = []; let k = K(x, y); while (k) { const v = mv.get(k); if (!v) break; p.unshift([v.x, v.y]); k = v.prev; } return p; }

// ---------------- 描画 ----------------
let scr, sx, cv, ctx, baseTiles = [];
function buildBase() {
  baseTiles = [0, 1].map(fr => {
    const c = document.createElement('canvas'); c.width = SW; c.height = SH; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    for (let y = 0; y < ROWS; y++) for (let xx = 0; xx < COLS; xx++) x.drawImage(Art.tile(G.map[y][xx], (xx * 7 + y * 13) % 11, fr), xx * T, y * T, T, T);
    return c;
  });
}
const grayCache = new WeakMap();
function gray(img) {
  let g = grayCache.get(img); if (g) return g;
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const id = x.getImageData(0, 0, c.width, c.height), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const l = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) * .7; d[i] = d[i + 1] = d[i + 2] = l; }
  x.putImageData(id, 0, 0); grayCache.set(img, c); return c;
}
// 盤面が変わったときだけ再計算する
const memoStore = {};
function memo(name, fn) { const key = G.units.map(u => u.id + ':' + u.x + ',' + u.y + ':' + u.team + ':' + u.bound).join('|') + G.turn; const m = memoStore[name]; if (m && m.key === key) return m.v; const v = fn(); memoStore[name] = { key, v }; return v; }
function render(ts) {
  requestAnimationFrame(render);
  if (!G.stage || !scr) return;
  const t = ts / 1000, x = sx;
  x.drawImage(baseTiles[Math.floor(t * 1.5) % 2], 0, 0);
  const fillTiles = (set, col) => { if (!set) return; x.fillStyle = col; for (const k of set) { const [a, b] = k.split(',').map(Number); x.fillRect(a * T + 1, b * T + 1, T - 2, T - 2); } };
  if (G.danger) fillTiles(memo('danger', () => { const s = new Set(); for (const e of foes()) for (const k of threatTiles(e, moveRange(e))) s.add(k); return s; }), 'rgba(200,20,70,.28)');
  if (G.inspect && G.inspect.hp > 0) { const [mvS, thS] = memo('insp' + G.inspect.id, () => { const mv = moveRange(G.inspect); return [new Set([...mv.values()].map(v => K(v.x, v.y))), new Set([...threatTiles(G.inspect, mv)].filter(k => !mv.has(k)))]; }); fillTiles(mvS, G.inspect.team === 'p' ? 'rgba(60,130,255,.35)' : 'rgba(255,140,60,.35)'); fillTiles(thS, 'rgba(255,50,50,.35)'); }
  if (G.state === 'move' && G.moveTiles) {
    fillTiles(new Set([...G.moveTiles.values()].map(v => K(v.x, v.y))), 'rgba(60,130,255,.45)');
    fillTiles(new Set([...G.atkTiles].filter(k => !G.moveTiles.has(k))), cls(G.sel).w === 'honey' ? 'rgba(60,220,120,.4)' : 'rgba(255,50,50,.4)');
    const v = G.moveTiles.get(K(G.cursor.x, G.cursor.y));
    if (v && !v.pass) { const p = pathTo(G.moveTiles, G.cursor.x, G.cursor.y); x.strokeStyle = 'rgba(255,240,120,.9)'; x.lineWidth = 4; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a * T + 16, b * T + 16) : x.moveTo(a * T + 16, b * T + 16)); x.stroke(); }
  }
  if (G.targets) fillTiles(new Set(G.targets.map(u => K(u.x, u.y))), G.targetKind === 'heal' ? 'rgba(60,220,120,.45)' : G.targetKind === 'talk' ? 'rgba(255,220,60,.45)' : 'rgba(255,50,50,.5)');
  // ユニット
  const sorted = G.units.filter(u => u.hp > 0 || u.fade).sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    const fly = cls(u).mt === 'fly'; const leg = u.moved ? 0 : Math.floor(t * 2.5 + u.id) % 2; const wing = fly && !u.moved ? Math.floor(t * 10 + u.id) % 2 : 0;
    const v2 = (G.settings.gfx || 2) === 2, fi = u.moved ? 0 : Math.floor(t * (u.dx != null ? 9 : 3) + u.id) % 3;
    let img = v2 ? Art2.sprite(u.spr, 'idle', fi, .25 * Math.max(.72, Math.min(1, Art2.SIZE[u.spr] || 1)), false) : Art.sprite(u.spr, { leg, wing }, .5);
    const foot = v2 ? img.height * 88 / 96 : 22;
    if (u.moved && u.team === 'p') img = gray(img); if (u.blink && Math.floor(t * 12) % 2) img = Art.tinted(img, '#ffffff');
    const px = (u.dx ?? u.x) * T, py = (u.dy ?? u.y) * T; const bob = fly ? Math.round(Math.sin(t * 4 + u.id) * 1.5) - 3 : 0;
    const ix = Math.round(px + 16 - img.width / 2), iy = Math.round(py + 28 - foot + bob);
    x.globalAlpha = u.fade ?? 1;
    x.fillStyle = u.team === 'p' ? 'rgba(70,140,255,.75)' : 'rgba(255,60,60,.75)'; x.beginPath(); x.ellipse(px + 16, py + 27, 12, 4, 0, 0, 7); x.fill();
    if (u.team === 'e') { x.save(); x.translate(ix + img.width, iy); x.scale(-1, 1); x.drawImage(img, 0, 0); x.restore(); } else x.drawImage(img, ix, iy);
    // HPバー
    x.fillStyle = '#000'; x.fillRect(px + 4, py + 29, 24, 3); x.fillStyle = u.hp / u.mhp > .5 ? '#60e060' : u.hp / u.mhp > .25 ? '#f0c040' : '#f04040'; x.fillRect(px + 5, py + 30, Math.max(0, 22 * u.hp / u.mhp), 1);
    if (u.boss) { x.fillStyle = '#f2c94c'; x.fillRect(px + 2, py + 2, 7, 3); x.fillRect(px + 2, py, 1, 3); x.fillRect(px + 5, py, 1, 3); x.fillRect(px + 8, py, 1, 3); }
    if (u.talk && u.team === 'e') { x.fillStyle = '#fff'; x.fillRect(px + 22, py, 9, 6); x.fillRect(px + 24, py + 6, 2, 2); x.fillStyle = '#c03050'; x.fillRect(px + 24, py + 2, 1, 1); x.fillRect(px + 26, py + 2, 1, 1); x.fillRect(px + 28, py + 2, 1, 1); }
    if (u.bound) { x.strokeStyle = 'rgba(240,240,255,.9)'; x.lineWidth = 1; x.beginPath(); x.moveTo(px + 4, py + 8); x.lineTo(px + 28, py + 24); x.moveTo(px + 28, py + 8); x.lineTo(px + 4, py + 24); x.moveTo(px + 2, py + 16); x.lineTo(px + 30, py + 16); x.stroke(); }
    x.globalAlpha = 1;
  }
  // 雨
  if (G.stage.rain) { x.fillStyle = 'rgba(160,190,230,.5)'; for (let i = 0; i < 70; i++) { const rx = (i * 97 + t * 160) % SW, ry = (i * 61 + t * 520) % SH; x.fillRect(rx, ry, 1, 6); } x.fillStyle = 'rgba(20,30,60,.12)'; x.fillRect(0, 0, SW, SH); }
  // カーソル
  if (['idle', 'move', 'target'].includes(G.state) && G.phase === 'p') {
    const c = G.cursor, o = Math.floor(t * 4) % 2; x.fillStyle = '#ffe060';
    const L = c.x * T - o, U = c.y * T - o, R = c.x * T + T + o, D = c.y * T + T + o;
    [[L, U, 1, 1], [R, U, -1, 1], [L, D, 1, -1], [R, D, -1, -1]].forEach(([a, b, h, v]) => { x.fillRect(h > 0 ? a : a - 8, v > 0 ? b : b - 2, 8, 2); x.fillRect(h > 0 ? a : a - 2, v > 0 ? b : b - 8, 2, 8); });
  }
  // 浮かぶ文字
  G.floats = G.floats.filter(f => f.life-- > 0);
  for (const f of G.floats) { x.font = '14px "DotGothic16", monospace'; x.textAlign = 'center'; x.fillStyle = '#000'; x.fillText(f.t, f.x * T + 17, f.y * T + 1 - (40 - f.life) * .4); x.fillStyle = f.c; x.fillText(f.t, f.x * T + 16, f.y * T - (40 - f.life) * .4); }
  ctx.imageSmoothingEnabled = false; ctx.drawImage(scr, 0, 0, cv.width, cv.height);
}

// ---------------- 画面レイアウト ----------------
function layout() {
  const vw = window.innerWidth, vh = window.innerHeight, land = vw / vh > 1.05;
  document.body.classList.toggle('land', land); document.body.classList.toggle('port', !land);
  let s;
  if (land) s = Math.min((vw - 2 * Math.max(230, vw * .2)) / SW, (vh - 16) / SH);
  else { const hud = $('#hud').offsetHeight || 40, cmd = $('#cmds').offsetHeight || 48; s = Math.min((vw - 4) / SW, (vh - hud - cmd - 190) / SH); }
  s = Math.max(.5, s); if (s > 1.5) s = Math.floor(s * 4) / 4;
  const w = Math.round(SW * s), h = Math.round(SH * s), dpr = Math.min(3, window.devicePixelRatio || 1);
  cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  document.documentElement.style.setProperty('--mapw', w + 'px');
  document.documentElement.style.setProperty('--uiz', land ? Math.max(1, Math.min(1.7, vh / 720)).toFixed(2) : 1);
}

// ---------------- パネル表示 ----------------
function faceCanvas(key, size = 64) { return `<canvas class="face" data-face="${key}" width="64" height="64"${size ? ` style="width:${size}px;height:${size}px"` : ''}></canvas>`; }
const paintFaces = root => BattleScene.drawFaces(root);
function updateHud() {
  if (!G.stage) return;
  $('#hud').innerHTML = `<div class="st">${G.stage.title}</div><div class="tn">ターン <b>${G.turn}</b> <span class="ph ${G.phase}">${G.phase === 'p' ? '自軍' : '敵軍'}</span></div><div class="goal">勝利：${G.stage.goalText}${G.stage.rain ? '　<span class="rain">雨</span>' : ''}</div>`;
  $('#btn-danger').classList.toggle('on', G.danger);
}
function showInfo() {
  const c = G.cursor; const u = G.unitAt(c.x, c.y) || (G.state === 'move' ? G.sel : null); const tr = TERRAIN[G.map[c.y][c.x]];
  const terrHTML = `<div class="terr"><b>${tr.name}</b> 回避${tr.avo >= 0 ? '+' : ''}${tr.avo} 守+${tr.def}${tr.heal ? ' 回復' : ''}${tr.cost[0] >= 99 ? ' 通行不可' : ''}</div>`;
  if (!u) { $('#info').innerHTML = `<div class="hint">${G.phase === 'p' ? '仲間を選んで動かそう。敵をタップすると移動・攻撃範囲が見える。' : '敵の行動中……'}</div>${terrHTML}`; return; }
  const C = cls(u), wt = WTYPE[C.w];
  const strong = BEATS[C.w] ? `<span class="good">${WTYPE[BEATS[C.w]].name}に強い</span> <span class="bad">${WTYPE[Object.keys(BEATS).find(k => BEATS[k] === C.w)].name}に弱い</span>` : C.w === 'silk' ? '<span class="good">飛行に特効</span>' : C.w === 'acid' ? '<span class="good">重甲に特効</span>' : '<span>回復役</span>';
  const weak = [C.mt === 'fly' ? '<span class="bad">糸に弱い</span>' : '', C.mt === 'heavy' ? '<span class="bad">酸に弱い</span>' : ''].join(' ');
  $('#info').innerHTML = `<div class="u ${u.team}">${faceCanvas(u.face, 72)}<div class="ub">
    <div class="nm">${u.name}<small>${u.sp}</small></div>
    <div class="cl">${C.name} Lv${u.lv}${u.team === 'p' ? ` <small>EXP ${u.exp}</small>` : ''}${u.boss ? ' <span class="bad">将</span>' : ''}${u.bound ? ' <span class="bad">糸絡み</span>' : ''}</div>
    <div class="hp">HP <b>${u.hp}</b>/${u.mhp}<div class="bar"><i style="width:${u.hp / u.mhp * 100}%"></i></div></div></div></div>
    <div class="stats">${['str', 'skl', 'spd', 'lck', 'def'].map(k => `<span>${STAT_NAMES[k]}<b>${u[k]}</b></span>`).join('')}<span>移<b>${movOf(u)}</b></span></div>
    <div class="wep"><span class="wt" style="--c:${wt.color}">${wt.name}</span>${C.arm.name} 威${C.arm.mt} 命${C.arm.hit} 射${C.rng[0]}${C.rng[1] > 1 ? '-' + C.rng[1] : ''}</div>
    <div class="tri">${strong} ${weak}</div>${terrHTML}`;
  paintFaces($('#info'));
}
function setCtx(html) { $('#ctx').innerHTML = html; $('#ctx').classList.toggle('on', !!html); }

// 汎用メニュー（クリック／キーボード／パッド対応）
function menu(items, opts = {}) {
  return new Promise(res => {
    let i = 0;
    const draw = () => { setCtx(`${opts.head || ''}<div class="menu">${items.map((it, k) => `<button class="${k === i ? 'sel' : ''} ${it.cls || ''}" data-k="${k}">${it.label}</button>`).join('')}</div>`); paintFaces($('#ctx')); };
    G.menu = {
      move(d) { i = (i + d + items.length) % items.length; Snd.sfx('cursor'); draw(); if (opts.onMove) opts.onMove(items[i]); },
      ok() { done(items[i].id); }, cancel() { if (opts.noCancel) return; done(null); },
    };
    const done = v => { G.menu = null; setCtx(''); Snd.sfx(v === null ? 'cancel' : 'select'); res(v); };
    draw(); $('#ctx').onclick = e => { const b = e.target.closest('button[data-k]'); if (b) { i = +b.dataset.k; done(items[i].id); } };
    if (opts.onMove) opts.onMove(items[0]);
  });
}

// ---------------- 会話 ----------------
function speakerInfo(k) {
  if (k === 'nar') return { name: '', face: null, voice: 'nar' };
  if (k === 'soldier') return { name: '敵兵', face: 'ant', voice: 'soldier' };
  const c = CHARS[k]; return { name: c.name, face: c.face, voice: c.voice, side: c.g ? 'L' : 'R' };
}
let dlgSkip = false;
async function say(lines, opts = {}) {
  const list = lines.filter(([k]) => {
    if (!CHARS[k] || !CHARS[k].g) return true;
    return G.units.some(u => u.key === k && u.hp > 0 && (!opts.allyOnly || u.team === 'p'));
  });
  if (!list.length) return;
  const el = $('#dialog'); el.classList.add('show'); dlgSkip = false; const prev = G.state; G.state = 'dialog';
  for (const [k, text] of list) {
    if (dlgSkip) break;
    const s = speakerInfo(k); const side = s.side || 'R';
    el.className = 'show ' + (k === 'nar' ? 'nar' : side === 'L' ? 'left' : 'right') + (text.startsWith('【') ? ' tip' : '');
    el.innerHTML = `${s.face ? `<div class="portrait">${faceCanvas(s.face, 0)}</div>` : ''}<div class="box">${s.name ? `<div class="name">${s.name}</div>` : ''}<div class="text"></div><div class="next">▼</div></div><button class="skip">スキップ</button>`;
    paintFaces(el);
    const tx = el.querySelector('.text'); let i = 0, full = false;
    const adv = new Promise(r => {
      el.onclick = e => { if (e.target.classList.contains('skip')) { dlgSkip = true; r(); return; } if (!full) { full = true; } else r(); };
      G.dlgAdvance = () => { if (!full) full = true; else r(); };
    });
    const rate = Snd.voiceRate(s.voice);
    while (i < text.length && !full) {
      tx.textContent = text.slice(0, ++i); const ch = text[i - 1];
      if (i % 2 === 1 && !'、。…！？「」（）―　 '.includes(ch)) Snd.blip(s.voice);
      await sleep('。！？'.includes(ch) ? rate * 5 : '、…'.includes(ch) ? rate * 3 : rate);
      if (dlgSkip) break;
    }
    full = true; tx.textContent = text; el.classList.add('done');
    await adv;
  }
  el.className = ''; el.innerHTML = ''; el.onclick = null; G.dlgAdvance = null; G.state = prev;
}

// ---------------- バナー ----------------
async function banner(text, cls2 = '', ms = 1100) {
  const b = $('#banner'); b.className = 'show ' + cls2; b.innerHTML = `<span>${text}</span>`; await sleep(ms); b.className = ''; await sleep(150);
}

// ---------------- ステージ進行 ----------------
function save() { try { localStorage.setItem('mushikago_save', JSON.stringify({ stage: G.stageIdx, roster: G.roster, fallen: G.fallen })); } catch (e) { } }
function loadSave() { try { return JSON.parse(localStorage.getItem('mushikago_save')); } catch (e) { return null; } }

async function startStage(idx, data) {
  G.stageIdx = idx; G.stage = STAGES[idx]; G.map = G.stage.map; G.metBoss = {}; G.floats = []; G.danger = false; G.inspect = null; G.targets = null;
  if (G.map.length !== ROWS || G.map.some(r => r.length !== COLS)) throw new Error('map size');
  G.fallen = data ? [...data.fallen] : [];
  let roster = data ? data.roster.map(u => ({ ...u })) : ['kagura', 'gotetsu', 'hayate', 'beni'].map(k => makeUnit(k, CHARS[k], 'p'));
  for (const k of G.stage.join || []) if (!roster.some(u => u.key === k) && !G.fallen.includes(k)) roster.push(makeUnit(k, CHARS[k], 'p'));
  roster.forEach(u => { u.hp = u.mhp; u.moved = false; u.bound = 0; u.id = ++UID; delete u.dx; delete u.dy; delete u.fade; });
  G.roster = roster.map(u => ({ ...u })); save();
  G.units = roster; roster.forEach((u, i) => { [u.x, u.y] = G.stage.start[i]; });
  for (const e of G.stage.enemies) spawn(e);
  G.turn = 1; G.phase = 'p'; buildBase(); G.cursor = { x: roster[0].x, y: roster[0].y };
  $('#title').classList.remove('show'); $('#game').classList.add('show'); layout(); updateHud(); showInfo();
  Snd.playBgm('title');
  await banner(G.stage.title, 'chapter', 1800);
  await say(G.stage.intro);
  await startPlayerPhase();
}
function spawn(e) {
  const def = e.c ? CHARS[e.c] : GENERIC[e.g]; const u = makeUnit(e.c || e.g, def, e.team || 'e', e.lv);
  u.ai = e.ai; u.wake = e.wake; u.talk = e.talk; u.spare = e.spare;
  let [x, y] = [e.x, e.y];
  if (G.unitAt(x, y)) { const alt = [...rangeTiles(x, y, [1, 3])].find(([a, b]) => !G.unitAt(a, b) && TERRAIN[G.map[b][a]].cost[MT_INDEX[cls(u).mt]] < 99); if (!alt) return null;[x, y] = alt; }
  u.x = x; u.y = y; G.units.push(u); return u;
}

async function startPlayerPhase() {
  G.phase = 'p'; G.state = 'busy'; updateHud();
  for (const r of G.stage.reinf || []) if (r.turn === G.turn) {
    const made = r.units.map(spawn).filter(Boolean); made.forEach(u => { u.blink = true; });
    if (made.length) { Snd.sfx('phaseE'); await sleep(700); made.forEach(u => u.blink = false); if (r.line) await say([r.line]); }
  }
  for (const u of army()) { u.moved = false; terrainHeal(u); }
  Snd.playBgm(G.stage.bgm); Snd.sfx('phaseP'); await banner(`第${G.turn}ターン　自軍`, 'pp');
  G.state = 'idle'; G.sel = null; showInfo();
}
function terrainHeal(u) { const t = TERRAIN[G.map[u.y][u.x]]; if (t.heal && u.hp < u.mhp) { const a = Math.min(u.mhp - u.hp, Math.ceil(u.mhp * t.heal)); u.hp += a; G.floats.push({ x: u.x, y: u.y, t: '+' + a, c: '#80ff80', life: 40 }); } }

async function endPlayerPhase() {
  if (G.state !== 'idle') return; G.state = 'busy'; G.inspect = null; G.sel = null;
  army().forEach(u => { if (u.bound) u.bound--; });
  G.phase = 'e'; updateHud(); showInfo();
  Snd.playBgm('enemy'); Snd.sfx('phaseE'); await banner('敵軍の行動', 'ep');
  for (const e of foes()) terrainHeal(e);
  for (const e of foes().sort((a, b) => nearestDist(a) - nearestDist(b))) {
    if (e.hp <= 0) continue; await enemyAct(e); if (await checkEnd()) return;
  }
  foes().forEach(u => { if (u.bound) u.bound--; });
  G.turn++; await startPlayerPhase();
}
function nearestDist(e) { return Math.min(...army().map(p => Combat.dist(e.x, e.y, p.x, p.y)), 99); }

// ---------------- 敵AI ----------------
function distField(u) {
  const mt = MT_INDEX[cls(u).mt], f = new Map(), q = [];
  for (const p of army()) for (const [x, y] of rangeTiles(p.x, p.y, cls(u).rng)) { if (TERRAIN[G.map[y][x]].cost[mt] >= 99) continue; f.set(K(x, y), 0); q.push([0, x, y]); }
  while (q.length) {
    q.sort((a, b) => a[0] - b[0]); const [c, x, y] = q.shift(); if (c > f.get(K(x, y))) continue;
    for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy; if (!G.inMap(nx, ny)) continue; const tc = TERRAIN[G.map[y][x]].cost[mt]; if (tc >= 99) continue; const nc = c + tc; const k = K(nx, ny); if (!f.has(k) || f.get(k) > nc) { f.set(k, nc); q.push([nc, nx, ny]); } }
  }
  return f;
}
async function enemyAct(e) {
  if (e.wake && G.turn >= e.wake) e.ai = 'charge';
  const mv = e.ai === 'hold' ? new Map([[K(e.x, e.y), { c: 0, x: e.x, y: e.y }]]) : moveRange(e);
  let best = null;
  if (Combat.canFight(e)) for (const v of mv.values()) {
    if (v.pass) continue;
    for (const p of army()) {
      if (e.spare === p.key) continue;
      const d = Combat.dist(v.x, v.y, p.x, p.y); if (!Combat.inRange(e, d)) continue;
      const ox = e.x, oy = e.y; e.x = v.x; e.y = v.y; const fc = Combat.forecast(e, v.x, v.y, p); e.x = ox; e.y = oy;
      const hits = fc.A.x2 ? 2 : 1; let sc = fc.A.dmg * hits * fc.A.hit / 100;
      if (fc.A.dmg * hits >= p.hp && fc.A.hit >= 25) sc += 60;
      if (p.lord) sc += 12; if (cls(p).w === 'honey') sc += 8;
      if (fc.D) sc -= fc.D.dmg * (fc.D.x2 ? 2 : 1) * fc.D.hit / 100 * .5;
      sc += TERRAIN[G.map[v.y][v.x]].avo * .05 - v.c * .01;
      if (!best || sc > best.sc) best = { sc, v, p };
    }
  }
  if (best) {
    await moveAlong(e, pathTo(mv, best.v.x, best.v.y));
    await doCombat(e, best.p); if (e.ai === 'range') e.ai = 'charge';
  } else if (e.ai === 'charge') {
    const f = distField(e); let tgt = null;
    for (const v of mv.values()) { if (v.pass) continue; const d = f.get(K(v.x, v.y)) ?? 999; if (!tgt || d < tgt.d || (d === tgt.d && v.c < tgt.v.c)) tgt = { d, v }; }
    if (tgt && (tgt.v.x !== e.x || tgt.v.y !== e.y)) await moveAlong(e, pathTo(mv, tgt.v.x, tgt.v.y));
  }
  e.moved = true;
}

// ---------------- 移動・戦闘 ----------------
async function moveAlong(u, path) {
  if (path.length < 2) return; const step = G.settings.anim === 'fast' ? 45 : 80;
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1], [bx, by] = path[i]; Snd.sfx('step');
    for (let k = 1; k <= 4; k++) { u.dx = ax + (bx - ax) * k / 4; u.dy = ay + (by - ay) * k / 4; await sleep(step / 4); }
  }
  [u.x, u.y] = path[path.length - 1]; delete u.dx; delete u.dy;
}

async function doCombat(a, d) {
  const fc = Combat.forecast(a, a.x, a.y, d); const res = Combat.resolve(a, d, fc);
  // ボスとの初遭遇の台詞
  const boss = a.boss ? a : d.boss ? d : null; const pair = (a.team === 'p' ? a : d).key + ':' + boss?.key;
  if (boss && G.stage.special && G.stage.special[pair] && !G.metBoss[pair]) { G.metBoss[pair] = G.metBoss[boss.key] = 1; await say(G.stage.special[pair]); }
  else if (boss && !G.metBoss[boss.key] && G.stage.bossLines[boss.key]) { G.metBoss[boss.key] = 1; await say([G.stage.bossLines[boss.key]]); }
  if (G.settings.anim === 'off') {
    for (const s of res.seq) { const tg = s.who === 'a' ? d : a; G.floats.push({ x: tg.x, y: tg.y, t: s.hit ? (s.crit ? '必殺' : '') + s.dmg : 'MISS', c: s.hit ? '#fff' : '#a0c8ff', life: 40 }); Snd.sfx(s.hit ? (s.crit ? 'crit' : 'hit') : 'miss'); await sleep(320); }
  } else await BattleScene.play(a, d, fc, res);
  a.hp = res.hpA; d.hp = res.hpD;
  // 糸の拘束
  for (const s of res.seq) if (s.hit) { const at = s.who === 'a' ? a : d, tg = s.who === 'a' ? d : a; if (cls(at).w === 'silk' && tg.hp > 0) tg.bound = G.phase === tg.team ? 2 : 1; }
  Snd.playBgm(G.phase === 'p' ? G.stage.bgm : 'enemy');
  // 経験値
  const pu = a.team === 'p' ? a : d, eu = pu === a ? d : a;
  if (pu.hp > 0) { const dealt = res.seq.some(s => (s.who === 'a') === (pu === a) && s.hit); await gainExp(pu, expGain(pu, eu, dealt, eu.hp <= 0)); }
  for (const u of [d, a]) if (u.hp <= 0) await unitDies(u);
}
function expGain(u, t, dealt, killed) { const diff = (t.lv + (t.boss ? 3 : 0)) - u.lv; let e = dealt ? Math.max(3, 10 + diff * 3) : 1; if (killed) e += Math.max(8, 20 + diff * 4) + (t.boss ? 30 : 0); return Math.min(100, e); }
async function gainExp(u, n) {
  if (!u.g || u.lv >= 20) return;
  G.floats.push({ x: u.x, y: u.y, t: 'EXP+' + n, c: '#ffe060', life: 40 });
  u.exp += n; if (u.exp < 100) return; u.exp -= 100; u.lv++;
  const gains = {}; STAT_KEYS.forEach((k, i) => { gains[k] = Math.random() * 100 < u.g[i] ? 1 : 0; });
  if (!Object.values(gains).some(Boolean)) gains[STAT_KEYS[Math.floor(Math.random() * 6)]] = 1;
  STAT_KEYS.forEach(k => { u[k] += gains[k]; }); u.hp += gains.mhp;
  await levelUp(u, gains);
}
async function levelUp(u, gains) {
  const el = $('#levelup'); Snd.sfx('levelup');
  el.innerHTML = `<div class="lv-box">${faceCanvas(u.face, 96)}<div><div class="lv-t">レベルアップ！</div><div class="lv-n">${u.name}　Lv ${u.lv - 1} → <b>${u.lv}</b></div>
    <div class="lv-s">${STAT_KEYS.map(k => `<span data-k="${k}">${STAT_NAMES[k]} <b>${u[k] - gains[k]}</b><i></i></span>`).join('')}</div></div></div>`;
  paintFaces(el); el.classList.add('show'); await sleep(500);
  for (const k of STAT_KEYS) if (gains[k]) { const s = el.querySelector(`[data-k="${k}"]`); s.querySelector('b').textContent = u[k]; s.querySelector('i').textContent = '+1'; s.classList.add('up'); Snd.sfx('stat'); await sleep(170); }
  await waitTap(el, 2600); el.classList.remove('show');
}
function waitTap(el, maxMs) { return new Promise(r => { let done = false; const f = () => { if (done) return; done = true; el.onclick = null; G.dlgAdvance = null; r(); }; el.onclick = f; G.dlgAdvance = f; if (maxMs) setTimeout(f, maxMs); }); }

async function unitDies(u) {
  if (u.team === 'p' && CHARS[u.key]) await say([[u.key, DEATH_LINES[u.key]]]);
  else if (u.boss) await say([[u.key, DEATH_LINES[u.key]]]);
  else if (u.key === 'jin') await say([['jin', '……ここまで、か。悪くない、腕だ……']]);
  u.fade = 1; for (let i = 0; i < 10; i++) { u.fade -= .1; await sleep(30); } delete u.fade;
  G.units = G.units.filter(x => x !== u);
  if (u.team === 'p' && u.g && !u.lord) G.fallen.push(u.key);
}

// 勝敗判定
async function checkEnd() {
  if (!army().some(u => u.lord)) { await gameOver(); return true; }
  const st = G.stage;
  const won = (st.goal === 'rout' && !foes().length) || (st.goal === 'boss' && !G.units.some(u => u.boss && u.hp > 0)) || G.seized;
  if (won) { await stageClear(); return true; }
  return false;
}
async function gameOver() {
  G.state = 'over'; Snd.stopBgm(); Snd.sfx('lose');
  const el = $('#over'); el.innerHTML = `<div class="ov-t">GAME OVER</div><div class="ov-s">カグラは倒れた……</div><div class="ov-b"><button id="ov-retry">この章をやり直す</button><button id="ov-title">タイトルへ</button></div>`;
  el.classList.add('show');
  $('#ov-retry').onclick = () => { el.classList.remove('show'); startStage(G.stageIdx, loadSave()); };
  $('#ov-title').onclick = () => { el.classList.remove('show'); toTitle(); };
}
async function stageClear() {
  G.state = 'busy'; G.seized = false; Snd.stopBgm(); Snd.sfx('win'); await banner('勝利！', 'win', 1800);
  Snd.playBgm('title');
  const outro = [...G.stage.outro];
  if (G.stageIdx === STAGES.length - 1) {
    const memo = G.fallen.filter(k => CHARS[k]).map(k => ['kagura', `${CHARS[k].name}……あなたの分まで、私は生きる。`]);
    outro.splice(outro.length - 3, 0, ...memo);
  }
  await say(outro, { allyOnly: true });
  const next = G.stageIdx + 1;
  G.roster = army().map(u => ({ ...u, hp: u.mhp, moved: false, bound: 0 }));
  if (next < STAGES.length) {
    try { localStorage.setItem('mushikago_save', JSON.stringify({ stage: next, roster: G.roster, fallen: G.fallen })); } catch (e) { }
    await results(`次の章へ`); startStage(next, loadSave() || { roster: G.roster, fallen: G.fallen });
  } else {
    try { localStorage.removeItem('mushikago_save'); } catch (e) { }
    await results('タイトルへ', true); toTitle();
  }
}
function results(btn, end) {
  return new Promise(r => {
    const el = $('#over');
    el.innerHTML = `<div class="ov-t clear">${end ? '試作版クリア！' : G.stage.title + ' クリア'}</div><div class="ov-s">${G.turn}ターンで勝利</div>
      <div class="res">${G.roster.map(u => `<div>${faceCanvas(u.face, 48)}<span>${u.name}<br><small>Lv${u.lv}</small></span></div>`).join('')}
      ${G.fallen.map(k => `<div class="fallen">${faceCanvas(CHARS[k].face, 48)}<span>${CHARS[k].name}<br><small>戦死</small></span></div>`).join('')}</div>
      <div class="ov-b"><button id="ov-next">${btn}</button></div>`;
    paintFaces(el); el.classList.add('show'); $('#ov-next').onclick = () => { el.classList.remove('show'); Snd.sfx('select'); r(); };
  });
}

// ---------------- プレイヤー操作 ----------------
function selectUnit(u) {
  G.sel = u; G.inspect = null; G.origin = { x: u.x, y: u.y }; G.moveTiles = moveRange(u); G.atkTiles = threatTiles(u, G.moveTiles); G.state = 'move'; Snd.sfx('select'); showInfo();
}
function deselect() { G.sel = null; G.moveTiles = null; G.atkTiles = null; G.state = 'idle'; Snd.sfx('cancel'); showInfo(); }

async function onTile(x, y) {
  if (G.busy || G.phase !== 'p') return;
  G.cursor = { x, y }; showInfo();
  if (G.pick) { G.pick(x, y); return; }
  const t = G.unitAt(x, y);
  if (G.state === 'idle') {
    if (t && t.team === 'p' && !t.moved) selectUnit(t);
    else if (t) { G.inspect = G.inspect === t ? null : t; Snd.sfx('cursor'); }
    else { G.inspect = null; await mapMenu(); }
  } else if (G.state === 'move') {
    const u = G.sel, k = K(x, y), v = G.moveTiles.get(k);
    if (t && t.team === 'e' && G.atkTiles.has(k) && Combat.canFight(u)) {
      // 敵を直接タップ：届く位置へ自動で移動して攻撃
      const spots = [...G.moveTiles.values()].filter(s => !s.pass && Combat.inRange(u, Combat.dist(s.x, s.y, x, y)));
      spots.sort((a, b) => (Combat.dist(a.x, a.y, u.x, u.y) - Combat.dist(b.x, b.y, u.x, u.y)) || (TERRAIN[G.map[b.y][b.x]].avo - TERRAIN[G.map[a.y][a.x]].avo));
      if (spots.length) { await commitMove(spots[0].x, spots[0].y); await actionMenu(u, t); }
    } else if (v && !v.pass) { await commitMove(x, y); await actionMenu(u); }
    else if (t && t.team === 'p' && t !== u && !t.moved) selectUnit(t);
    else deselect();
  }
}
async function commitMove(x, y) {
  const u = G.sel; G.busy = true; G.state = 'moving'; await moveAlong(u, pathTo(G.moveTiles, x, y)); G.busy = false; G.cursor = { x, y };
}
function adjacent(u, f) { return DIRS.map(([dx, dy]) => G.unitAt(u.x + dx, u.y + dy)).filter(o => o && f(o)); }

async function actionMenu(u, preTarget) {
  G.state = 'action'; showInfo();
  const enemiesIn = foes().filter(e => Combat.inRange(u, Combat.dist(u.x, u.y, e.x, e.y)));
  const healT = cls(u).w === 'honey' ? adjacent(u, o => o.team === 'p' && o.hp < o.mhp) : [];
  const talkT = u.lord ? adjacent(u, o => o.team === 'e' && o.talk) : [];
  const items = [];
  if (Combat.canFight(u) && enemiesIn.length) items.push({ id: 'atk', label: '攻撃' });
  if (healT.length) items.push({ id: 'heal', label: '回復' });
  if (talkT.length) items.push({ id: 'talk', label: '話す', cls: 'gold' });
  if (G.stage.goal === 'seize' && u.lord && G.map[u.y][u.x] === 'S') items.push({ id: 'seize', label: '制圧', cls: 'gold' });
  items.push({ id: 'wait', label: '待機' });
  let ch = preTarget && enemiesIn.includes(preTarget) ? 'atk' : await menu(items, { head: `<div class="mh">${u.name}の行動</div>` });
  if (ch === null) { [u.x, u.y] = [G.origin.x, G.origin.y]; G.cursor = { x: u.x, y: u.y }; selectUnit(u); return; }
  if (ch === 'atk') { const t = await chooseTarget(u, enemiesIn, 'atk', preTarget); if (!t) return actionMenu(u); G.busy = true; G.state = 'busy'; await doCombat(u, t); }
  if (ch === 'heal') {
    const t = await chooseTarget(u, healT, 'heal'); if (!t) return actionMenu(u);
    G.busy = true; G.state = 'busy'; const amt = Math.min(t.mhp - t.hp, cls(u).arm.mt + u.str);
    if (G.settings.anim !== 'off') await BattleScene.heal(u, t, amt); else Snd.sfx('heal');
    t.hp += amt; G.floats.push({ x: t.x, y: t.y, t: '+' + amt, c: '#80ff80', life: 40 }); await gainExp(u, 12);
  }
  if (ch === 'talk') {
    const t = await chooseTarget(u, talkT, 'talk'); if (!t) return actionMenu(u);
    G.busy = true; G.state = 'busy'; await say(TALKS[t.talk]); t.team = 'p'; t.ai = null; t.talk = null; t.spare = null; t.moved = true; Snd.sfx('recruit');
    G.floats.push({ x: t.x, y: t.y, t: '仲間になった！', c: '#ffe060', life: 60 }); await sleep(600);
  }
  if (ch === 'seize') { G.seized = true; }
  u.moved = true; G.sel = null; G.moveTiles = null; G.busy = false; G.state = 'idle'; showInfo(); updateHud();
  if (await checkEnd()) return;
  if (!army().some(p => !p.moved)) { await sleep(250); endPlayerPhase(); }
}

// 対象選択＋戦闘予測
function chooseTarget(u, list, kind, pre) {
  return new Promise(res => {
    let i = Math.max(0, list.indexOf(pre)); G.targets = list; G.targetKind = kind; G.state = 'target';
    const draw = () => {
      const t = list[i]; G.cursor = { x: t.x, y: t.y }; showInfo();
      let h = '';
      if (kind === 'atk') {
        const fc = Combat.forecast(u, u.x, u.y, t);
        const row = (lab, a, b) => `<tr><td>${a}</td><th>${lab}</th><td>${b}</td></tr>`;
        const parts = (f) => f.parts.map(([n, v]) => `<span class="${v >= 0 ? 'good' : 'bad'}">${n} ${v >= 0 ? '+' : ''}${v}</span>`).join('');
        const eff = (f) => f && f.eff ? ' <em>特効</em>' : '';
        h = `<div class="fc"><div class="fc-h"><div class="p">${faceCanvas(u.face, 40)}<b>${u.name}</b></div><div class="e"><b>${t.name}</b>${faceCanvas(t.face, 40)}</div></div>
          <table>${row('HP', u.hp, t.hp)}${row('威力', fc.A.dmg + (fc.A.x2 ? '×2' : '') + eff(fc.A), fc.D ? fc.D.dmg + (fc.D.x2 ? '×2' : '') + eff(fc.D) : '－')}
          ${row('命中', `<big>${fc.A.hit}</big>`, fc.D ? `<big>${fc.D.hit}</big>` : '－')}${row('必殺', fc.A.crit, fc.D ? fc.D.crit : '－')}</table>
          <details class="why" ${G.settings.why ? 'open' : ''}><summary>命中の内訳</summary><div class="parts">${parts(fc.A)}</div>${fc.D ? `<div class="parts foe">反撃：${parts(fc.D)}</div>` : '<div class="parts">反撃なし</div>'}</details></div>`;
      } else if (kind === 'heal') h = `<div class="fc"><div class="fc-h"><div class="p">${faceCanvas(u.face, 40)}<b>${u.name}</b></div><div class="e"><b>${t.name}</b>${faceCanvas(t.face, 40)}</div></div><div class="healp">HP ${t.hp} → <b>${Math.min(t.mhp, t.hp + cls(u).arm.mt + u.str)}</b> / ${t.mhp}</div></div>`;
      else h = `<div class="fc"><div class="healp">${t.name}に話しかける</div></div>`;
      setCtx(h + `<div class="menu row">${list.length > 1 ? '<button data-a="prev">◀</button>' : ''}<button class="sel" data-a="ok">決定</button><button data-a="back">戻る</button>${list.length > 1 ? '<button data-a="next">▶</button>' : ''}</div>`);
      paintFaces($('#ctx')); const det = $('#ctx details'); if (det) det.ontoggle = () => { G.settings.why = det.open; saveSettings(); };
    };
    const done = v => { G.pick = null; G.menu = null; G.targets = null; setCtx(''); res(v); };
    G.menu = { move(d) { i = (i + d + list.length) % list.length; Snd.sfx('cursor'); draw(); }, ok() { Snd.sfx('select'); done(list[i]); }, cancel() { Snd.sfx('cancel'); done(null); } };
    G.pick = (x, y) => { const k = list.findIndex(o => o.x === x && o.y === y); if (k < 0) return; if (k === i) G.menu.ok(); else { i = k; Snd.sfx('cursor'); draw(); } };
    $('#ctx').onclick = e => { const b = e.target.closest('button[data-a]'); if (!b) return; const a = b.dataset.a; if (a === 'ok') G.menu.ok(); else if (a === 'back') G.menu.cancel(); else G.menu.move(a === 'next' ? 1 : -1); };
    draw();
  });
}
async function mapMenu() {
  const ch = await menu([{ id: 'end', label: 'ターン終了' }, { id: 'danger', label: G.danger ? '敵範囲を消す' : '敵範囲を表示' }, { id: 'close', label: '閉じる' }]);
  if (ch === 'end') endPlayerPhase(); else if (ch === 'danger') { G.danger = !G.danger; updateHud(); }
}

// ---------------- 入力 ----------------
function cancel() {
  if (G.state === 'dialog') return;
  if (G.menu) { G.menu.cancel(); return; }
  if (G.state === 'move') deselect(); else if (G.inspect) { G.inspect = null; Snd.sfx('cancel'); }
}
function confirm() {
  if (G.dlgAdvance) { G.dlgAdvance(); return; }
  if (G.menu) { G.menu.ok(); return; }
  if (['idle', 'move'].includes(G.state)) onTile(G.cursor.x, G.cursor.y);
}
function moveCursor(dx, dy) {
  if (G.menu) { G.menu.move(dx || dy); return; }
  if (!['idle', 'move'].includes(G.state) || G.phase !== 'p') return;
  const nx = Math.max(0, Math.min(COLS - 1, G.cursor.x + dx)), ny = Math.max(0, Math.min(ROWS - 1, G.cursor.y + dy));
  if (nx !== G.cursor.x || ny !== G.cursor.y) { G.cursor = { x: nx, y: ny }; Snd.sfx('cursor'); showInfo(); }
}
function setupInput() {
  const tileOf = e => { const r = cv.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * COLS), Math.floor((e.clientY - r.top) / r.height * ROWS)]; };
  cv.addEventListener('pointerup', e => { Snd.init(); const [x, y] = tileOf(e); if (G.inMap(x, y)) onTile(x, y); });
  cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || !['idle', 'move'].includes(G.state)) return; const [x, y] = tileOf(e); if (G.inMap(x, y) && (x !== G.cursor.x || y !== G.cursor.y)) { G.cursor = { x, y }; showInfo(); } });
  cv.addEventListener('contextmenu', e => { e.preventDefault(); cancel(); });
  window.addEventListener('keydown', e => {
    if ($('#title').classList.contains('show')) { if (['Enter', ' ', 'z', 'Z'].includes(e.key)) titleConfirm(); else if (e.key.startsWith('Arrow')) titleMove(e.key === 'ArrowUp' ? -1 : 1); return; }
    const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (m) { e.preventDefault(); moveCursor(...m); return; }
    if (['Enter', ' ', 'z', 'Z'].includes(e.key)) { e.preventDefault(); confirm(); }
    else if (['Escape', 'x', 'X', 'Backspace'].includes(e.key)) { e.preventDefault(); cancel(); }
    else if (e.key === 'e' || e.key === 'E') toggleDanger();
  });
  // ゲームパッド（Steam Deck／コントローラ）
  const prev = {}; let rep = 0;
  (function poll() {
    requestAnimationFrame(poll);
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; const p = [...pads].find(Boolean); if (!p) return;
    const b = i => p.buttons[i] && p.buttons[i].pressed;
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    const dir = b(12) || ay < -.5 ? [0, -1] : b(13) || ay > .5 ? [0, 1] : b(14) || ax < -.5 ? [-1, 0] : b(15) || ax > .5 ? [1, 0] : null;
    if (dir) { if (rep <= 0) { if ($('#title').classList.contains('show')) titleMove(dir[1] || dir[0]); else moveCursor(...dir); rep = prev.dir ? 6 : 16; } rep--; prev.dir = 1; } else { rep = 0; prev.dir = 0; }
    const edge = (i, f) => { const v = b(i); if (v && !prev[i]) { Snd.init(); f(); } prev[i] = v; };
    edge(0, () => $('#title').classList.contains('show') ? titleConfirm() : confirm()); edge(1, cancel); edge(3, toggleDanger); edge(9, () => { if (G.state === 'idle') mapMenu(); });
  })();
  $('#btn-end').onclick = () => { Snd.init(); if (G.state === 'idle' && G.phase === 'p') endPlayerPhase(); };
  $('#btn-danger').onclick = toggleDanger;
  $('#btn-snd').onclick = () => { Snd.init(); Snd.setMute(!Snd.muted); updateButtons(); };
  $('#btn-anim').onclick = () => { G.settings.anim = { normal: 'fast', fast: 'off', off: 'normal' }[G.settings.anim]; saveSettings(); updateButtons(); };
  $('#btn-menu').onclick = async () => { if (G.state !== 'idle') return; const ch = await menu([{ id: 'gfx', label: '画風：' + gfxName() }, { id: 'title', label: 'タイトルへ戻る' }, { id: 'close', label: '閉じる' }]); if (ch === 'title') toTitle(); if (ch === 'gfx') { toggleGfx(); showInfo(); } };
  $('#dialog').addEventListener('pointerdown', () => Snd.init());
  window.addEventListener('resize', layout); window.addEventListener('orientationchange', () => setTimeout(layout, 200));
}
const gfxName = () => (G.settings.gfx || 2) === 2 ? 'ver2（写実）' : 'ver1（デフォルメ）';
function toggleGfx() { G.settings.gfx = (G.settings.gfx || 2) === 2 ? 1 : 2; saveSettings(); const b = $('#t-gfx'); if (b) b.textContent = '画風：' + gfxName(); paintFaces($('#t-faces')); }
function toggleDanger() { if (!G.stage || G.phase !== 'p') return; G.danger = !G.danger; Snd.sfx('cursor'); updateHud(); }
function updateButtons() {
  $('#btn-snd').textContent = Snd.muted ? '音：OFF' : '音：ON';
  $('#btn-anim').textContent = '戦闘：' + { normal: '通常', fast: '速い', off: '省略' }[G.settings.anim];
}

// ---------------- タイトル ----------------
let titleSel = 0;
function titleItems() { return [...$('#title').querySelectorAll('.tbtn:not([disabled])')]; }
function titleMove(d) { const it = titleItems(); titleSel = (titleSel + d + it.length) % it.length; it.forEach((b, i) => b.classList.toggle('sel', i === titleSel)); Snd.sfx('cursor'); }
function titleConfirm() { Snd.init(); const it = titleItems(); if (it[titleSel]) it[titleSel].click(); }
function toTitle() {
  G.stage = null; G.state = 'title'; G.units = []; $('#game').classList.remove('show'); $('#title').classList.add('show');
  const sv = loadSave(); $('#t-cont').disabled = !sv; $('#t-cont').textContent = sv ? `つづきから（${STAGES[sv.stage].title.split(' ')[0]}）` : 'つづきから';
  titleSel = sv ? 1 : 0; titleItems().forEach((b, i) => b.classList.toggle('sel', i === titleSel));
  Snd.playBgm('title');
}
function titleScene() {
  const c = $('#t-cv'), x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  const grass = Art.tile('g', 3), dirt = Art.tile('.', 2), flower = Art.tile('f', 1);
  const party = ['mantis', 'rhino', 'dragonfly', 'ladybug', 'jorou', 'wasp', 'bombardier'];
  (function loop(ts) {
    if (!$('#title').classList.contains('show')) { requestAnimationFrame(loop); return; }
    const t = ts / 1000; x.fillStyle = '#0d1a10'; x.fillRect(0, 0, 320, 120);
    for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(255,240,170,${.3 + .3 * Math.sin(t * 2 + i)})`; x.fillRect((i * 71 + Math.sin(t + i) * 8) % 320, (i * 23) % 60 + 5, 1, 1); }
    for (let i = 0; i < 21; i++) { x.drawImage(i % 5 === 2 ? flower : grass, i * 16 - (t * 8 % 16), 88); x.drawImage(dirt, i * 16 - (t * 8 % 16), 104); }
    party.forEach((k, i) => { const fly = ['dragonfly', 'ladybug', 'wasp'].includes(k); const v2 = (G.settings.gfx || 2) === 2; const img = v2 ? Art2.sprite(k, 'idle', Math.floor(t * 5 + i) % 3, .36) : Art.sprite(k, { leg: Math.floor(t * 4 + i) % 2, wing: fly ? Math.floor(t * 12) % 2 : 0 }, .5); const foot = v2 ? img.foot : 22; x.drawImage(img, Math.round(266 - i * 38 - img.width / 2), Math.round(94 - foot - (fly ? 10 + Math.sin(t * 3 + i) * 3 : 0))); });
    requestAnimationFrame(loop);
  })(0);
  // 顔のギャラリー
  $('#t-faces').innerHTML = ['kagura', 'gotetsu', 'hayate', 'beni', 'tsumugi', 'jin', 'kurogane'].map(k => faceCanvas(k, 0)).join('');
  paintFaces($('#t-faces'));
}

// ---------------- 起動 ----------------
function boot() {
  scr = document.createElement('canvas'); scr.width = SW; scr.height = SH; sx = scr.getContext('2d'); sx.imageSmoothingEnabled = false;
  cv = $('#map'); ctx = cv.getContext('2d');
  setupInput(); updateButtons(); titleScene(); toTitle(); layout(); requestAnimationFrame(render);
  $('#t-new').onclick = () => { Snd.init(); Snd.sfx('select'); try { localStorage.removeItem('mushikago_save'); } catch (e) { } startStage(0, null); };
  $('#t-cont').onclick = () => { const sv = loadSave(); if (!sv) return; Snd.init(); Snd.sfx('select'); startStage(sv.stage, sv); };
  $('#t-help').onclick = () => { Snd.init(); Snd.sfx('select'); $('#help').classList.add('show'); };
  $('#help').onclick = () => $('#help').classList.remove('show');
  $('#t-gfx').textContent = '画風：' + gfxName(); $('#t-gfx').onclick = () => { Snd.init(); Snd.sfx('select'); toggleGfx(); };
  document.fonts && document.fonts.ready.then(layout);
}
window.addEventListener('DOMContentLoaded', boot);
