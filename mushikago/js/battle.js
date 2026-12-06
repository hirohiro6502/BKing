// 蟲籠戦記 — 戦闘計算と戦闘アニメーション
const Combat = (() => {
  const cls = u => CLASSES[u.cls];
  const isFly = u => cls(u).mt === 'fly';
  const dist = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
  function terr(x, y) { return TERRAIN[G.map[y][x]]; }
  function terrBonus(u, x, y) { if (isFly(u)) return { avo: 0, def: 0, name: '空中' }; const t = terr(x, y); return { avo: t.avo, def: t.def, name: t.name }; }
  const canFight = u => cls(u).w !== 'honey';
  const inRange = (u, d) => { const r = cls(u).rng; return d >= r[0] && d <= r[1]; };
  function effective(a, d) { const w = cls(a).w; return (w === 'silk' && isFly(d)) || (w === 'acid' && cls(d).mt === 'heavy'); }

  // 命中率の内訳（ax,ay：攻撃側の位置／防御側は現在位置）
  function hitInfo(a, ax, ay, d) {
    const c = cls(a), parts = [];
    const base = c.arm.hit + a.skl * 2 + Math.floor(a.lck / 2); parts.push(['武器と技', base]);
    const ev = d.spd * 2 + d.lck; parts.push(['相手の見切り', -ev]);
    const tb = terrBonus(d, d.x, d.y); if (tb.avo) parts.push(['地形:' + tb.name, -tb.avo]);
    const tri = triangle(c.w, cls(d).w); if (tri) parts.push(['三すくみ', tri * 15]);
    if (!isFly(a) && terr(ax, ay).high && !terr(d.x, d.y).high) parts.push(['高所', 10]);
    if (dist(ax, ay, d.x, d.y) === 1) { const ox = d.x * 2 - ax, oy = d.y * 2 - ay; const f = G.unitAt(ox, oy); if (f && f !== a && f.team === a.team) parts.push(['挟撃', 15]); }
    let sup = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const f = G.unitAt(ax + dx, ay + dy); if (f && f !== a && f !== d && f.team === a.team) sup += bonded(a, f) ? 10 : 5; }
    if (sup) parts.push(['支援', Math.min(15, sup)]);
    if (a.hp <= a.mhp / 3) parts.push(['手負いの焦り', -10]);
    if (G.stage && G.stage.rain && isFly(a)) parts.push(['雨', -10]);
    if (d.bound) parts.push(['糸絡み', 20]);
    const hit = Math.max(0, Math.min(100, parts.reduce((s, p) => s + p[1], 0)));
    return { hit, parts };
  }
  function bonded(a, b) { return BONDS.some(([p, q]) => (a.key === p && b.key === q) || (a.key === q && b.key === p)); }
  function dmgOf(a, d) {
    const c = cls(a); const eff = effective(a, d); const tri = triangle(c.w, cls(d).w);
    const atk = a.str + c.arm.mt * (eff ? 3 : 1) + tri * 2; const df = d.def + terrBonus(d, d.x, d.y).def;
    return { dmg: Math.max(0, atk - df), eff, tri };
  }
  const critOf = (a, d) => Math.max(0, cls(a).arm.crit + Math.floor(a.skl / 2) - d.lck);
  const doubles = (a, d) => a.spd - d.spd >= 4;

  // 戦闘予測：攻撃側が(ax,ay)から防御側を攻撃
  function forecast(a, ax, ay, d) {
    const dd = dist(ax, ay, d.x, d.y);
    const A = { ...hitInfo(a, ax, ay, d), ...dmgOf(a, d), crit: critOf(a, d), x2: doubles(a, d) };
    let D = null;
    if (canFight(d) && inRange(d, dd)) {
      // 反撃側の命中計算では攻撃側を仮の位置に置く
      const ox = a.x, oy = a.y; a.x = ax; a.y = ay;
      D = { ...hitInfo(d, d.x, d.y, a), ...dmgOf(d, a), crit: critOf(d, a), x2: doubles(d, a) };
      a.x = ox; a.y = oy;
    }
    return { A, D };
  }
  // 戦闘解決（乱数1回判定＝表示どおりの命中率）
  function resolve(a, d, fc) {
    const seq = []; let hp = { a: a.hp, d: d.hp }; const rolls = { a: 0, d: 0 };
    const strike = (who) => {
      const f = who === 'a' ? fc.A : fc.D; const tgt = who === 'a' ? 'd' : 'a';
      if (!f || hp.a <= 0 || hp.d <= 0) return;
      const hit = Math.random() * 100 < f.hit; const crit = hit && Math.random() * 100 < f.crit;
      const dmg = hit ? Math.min(hp[tgt], f.dmg * (crit ? 3 : 1)) : 0; hp[tgt] -= dmg; rolls[who]++;
      seq.push({ who, hit, crit, dmg, hpA: hp.a, hpD: hp.d, eff: f.eff });
    };
    strike('a'); strike('d'); if (fc.A.x2) strike('a'); if (fc.D && fc.D.x2) strike('d');
    return { seq, hpA: hp.a, hpD: hp.d };
  }
  return { forecast, resolve, hitInfo, dmgOf, critOf, doubles, inRange, canFight, isFly, dist, terrBonus, effective, cls };
})();

// ---------------- 戦闘アニメーション ----------------
const BattleScene = (() => {
  let W = 256, H = 144, GY = 120;
  let cv, cx, st = null, raf = 0, speed = 1, fast = false;
  const sleep = ms => new Promise(r => setTimeout(r, ms / speed / (fast ? 3 : 1)));

  function sideHTML(u, f, side) {
    const c = CLASSES[u.cls]; const wt = WTYPE[c.w];
    return `<div class="bs-side ${side} ${u.team === 'p' ? 'ally' : 'foe'}">
      <div class="bs-head"><canvas class="bs-face" data-face="${u.face}" width="64" height="64"></canvas>
        <div><div class="bs-name">${u.name}</div><div class="bs-wep"><span class="wt" style="--c:${wt.color}">${wt.name}</span>${c.arm.name}</div></div></div>
      <div class="bs-hp"><span class="bs-hpn">${u.hp}</span><div class="bar"><i style="width:${u.hp / u.mhp * 100}%"></i></div></div>
      <div class="bs-stats"><span>命中<b>${f ? f.hit : '-'}</b></span><span>威力<b>${f ? f.dmg + (f.x2 ? '×2' : '') : '-'}</b></span><span>必殺<b>${f ? f.crit : '-'}</b></span></div>
    </div>`;
  }
  const V2 = () => (G.settings.gfx || 2) === 2;
  const faceImg = key => V2() ? Art2.face(key) : Art.face(key);
  function drawFaces(root) { root.querySelectorAll('canvas[data-face]').forEach(c => { const img = faceImg(c.dataset.face); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0); }); }

  // コマ選択：待機は3コマ、攻撃は4コマ、被弾・回避は1コマ
  function spriteOf(a, t) {
    const idle = a.fi < 0; const fi = idle ? Math.floor((t + a.t) * 5) % 3 : a.fi; const act = idle ? 'idle' : a.act;
    if (V2()) return Art2.sprite(a.u.spr, act, fi, 1);
    const atk = act === 'attack' ? [.25, .5, 1, .5][fi] : act === 'hurt' ? 0 : 0;
    const c = Art.sprite(a.u.spr, { leg: fi % 2, wing: a.fly ? fi % 2 : 0, atk }, 1.6); c.foot = 44 * 1.6; return c;
  }
  function actor(u, side) {
    const fly = CLASSES[u.cls].mt === 'fly';
    const bx = Math.round(side === 'L' ? W * .26 : W * .74);
    const a = { u, side, x: bx, baseX: bx, fly, act: 'idle', fi: -1, flash: 0, red: 0, alpha: 1, shake: 0, hop: 0, t: Math.random() * 10 };
    const img = spriteOf(a, 0); a.w = img.width; a.y = GY - (fly ? Math.round(H * .16) : 0); a.cy = a.y - img.foot * .42;
    return a;
  }
  const setF = (a, act, fi) => { a.act = act; a.fi = fi; };
  function draw(ts) {
    if (!st) return; const x = cx; const t = ts / 1000;
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    if (st.screenFlash > 0) { x.fillStyle = `rgba(255,255,255,${st.screenFlash})`; x.fillRect(0, 0, W, H); st.screenFlash = Math.max(0, st.screenFlash - .06); }
    const sh = st.quake > 0 ? (Math.random() - .5) * st.quake : 0; st.quake = Math.max(0, st.quake - .4);
    x.translate(sh, 0);
    x.fillStyle = '#16140f'; x.fillRect(0, GY, W, 1);
    if (G.stage && G.stage.rain) { x.fillStyle = '#2a3a4a'; for (let i = 0; i < 60; i++) { const rx = (i * 53 + t * 260) % W, ry = (i * 37 + t * 480) % H; x.fillRect(rx, ry, 1, 5); } }
    for (const a of [st.L, st.R]) {
      if (!a || a.alpha <= 0) continue;
      let img = spriteOf(a, t);
      if (a.flash > 0) { img = Art.tinted(img, '#ffffff'); a.flash--; } else if (a.red > 0) { img = Art.tinted(img, '#ff4040'); a.red--; }
      const bob = a.fly ? Math.round(Math.sin((t + a.t) * 4) * 2) : 0; const sx = a.shake ? (Math.random() - .5) * a.shake : 0; a.shake = Math.max(0, a.shake - .5);
      const px = Math.round(a.x + sx - img.width / 2), py = Math.round(a.y + bob - a.hop - img.foot);
      x.globalAlpha = .55 * a.alpha; x.fillStyle = '#2a2620'; x.beginPath(); x.ellipse(a.x, GY, img.width * .34, 3, 0, 0, 7); x.fill();
      x.globalAlpha = a.alpha;
      if (a.side === 'R') { x.save(); x.translate(px + img.width, py); x.scale(-1, 1); x.drawImage(img, 0, 0); x.restore(); } else x.drawImage(img, px, py);
      x.globalAlpha = 1;
    }
    st.fx = st.fx.filter(f => f.life > 0);
    for (const f of st.fx) {
      f.life--; f.x += f.vx || 0; f.y += f.vy || 0; if (f.g) f.vy += f.g;
      if (f.kind === 'p') { x.fillStyle = f.c; x.fillRect(Math.round(f.x), Math.round(f.y), f.s || 2, f.s || 2); }
      if (f.kind === 'silk') { x.strokeStyle = '#e8e8f8'; x.lineWidth = 1; x.beginPath(); x.moveTo(f.sx, f.sy); x.lineTo(f.x, f.y); x.stroke(); }
      if (f.kind === 'blob') { x.fillStyle = f.c; x.beginPath(); x.arc(f.x, f.y, 3, 0, 7); x.fill(); }
      if (f.kind === 'slash') { x.strokeStyle = `rgba(255,255,240,${f.life / 10})`; x.lineWidth = 2; x.beginPath(); x.arc(f.x, f.y, 22, f.a, f.a + 1.8); x.stroke(); }
      if (f.kind === 'txt') {
        x.font = `${f.big ? 18 : 13}px "DotGothic16", monospace`; x.textAlign = 'center';
        x.fillStyle = '#000'; x.fillText(f.t, f.x + 1, f.y + 1); x.fillStyle = f.c; x.fillText(f.t, f.x, f.y);
      }
    }
    x.setTransform(1, 0, 0, 1, 0, 0);
    raf = requestAnimationFrame(draw);
  }
  function burst(x0, y0, c, n = 10, sp = 2.5) { for (let i = 0; i < n; i++) { const a = Math.random() * 7; st.fx.push({ kind: 'p', x: x0, y: y0, vx: Math.cos(a) * sp * Math.random(), vy: Math.sin(a) * sp * Math.random() - 1, g: .12, c, life: 20 + Math.random() * 10 }); } }
  function text(t, x0, y0, c, big) { st.fx.push({ kind: 'txt', t, x: x0, y: y0, vy: -.4, c, big, life: 50 }); }
  async function tween(obj, key, to, ms) { const from = obj[key]; const n = Math.max(1, Math.round(ms / 16 / speed / (fast ? 3 : 1))); for (let i = 1; i <= n; i++) { obj[key] = from + (to - from) * (i / n); await new Promise(r => requestAnimationFrame(r)); } }

  async function strike(s, A, D) {
    const atk = s.who === 'a' ? A : D, def = s.who === 'a' ? D : A;
    const w = CLASSES[atk.u.cls].w, ranged = (w === 'silk' || w === 'acid') && st.dist > 1;
    const dir = atk.side === 'L' ? 1 : -1;
    if (s.crit) { Snd.sfx('critCharge'); for (let i = 0; i < 3; i++) { atk.flash = 4; await sleep(90); } text('必殺！', atk.x, atk.cy - 40, '#ffe060', true); }
    setF(atk, 'attack', 0); await sleep(110);            // コマ1：構え
    setF(atk, 'attack', 1); await sleep(170);            // コマ2：振りかぶり
    if (ranged) {
      setF(atk, 'attack', 2);                            // コマ3：放つ
      const sx = atk.x + dir * atk.w * .32, sy = atk.cy - 4;
      if (w === 'silk') { Snd.sfx('silk'); st.fx.push({ kind: 'silk', sx, sy, x: sx, y: sy, vx: (def.x - sx) / 14, vy: (def.cy - sy) / 14, life: 14 }); }
      else { Snd.sfx('acid'); for (let i = 0; i < 6; i++) st.fx.push({ kind: 'blob', x: sx, y: sy, vx: (def.x - sx) / 16 + (Math.random() - .5), vy: (def.cy - sy) / 16 - 1.2 + Math.random() * .6, g: .15, c: i % 2 ? '#c8f060' : '#80c030', life: 16 }); }
      await sleep(240);
    } else {
      const gap = (atk.w + def.w) * .28; const tx = dir > 0 ? Math.max(atk.baseX, def.x - gap) : Math.min(atk.baseX, def.x + gap);
      Snd.sfx('swing'); await tween(atk, 'x', tx, 170);
      setF(atk, 'attack', 2);                            // コマ3：攻撃
      if (w !== 'honey') st.fx.push({ kind: 'slash', x: def.x, y: def.cy, a: dir > 0 ? -2.2 : .4, life: 10 });
      await sleep(40);
    }
    if (s.hit) {
      setF(def, 'hurt', 0);
      if (s.dmg === 0) { Snd.sfx('nodmg'); text('0', def.x, def.cy - 34, '#c0c0c0'); def.shake = 2; }
      else {
        Snd.sfx(s.crit ? 'crit' : 'hit'); def.flash = 5; def.shake = s.crit ? 10 : 6; if (s.crit) { st.screenFlash = .8; st.quake = 7; }
        burst(def.x, def.cy, s.crit ? '#ffe060' : '#fff0c0', s.crit ? 24 : 14);
        text(String(s.dmg), def.x, def.cy - 34, s.eff ? '#80ff80' : '#ffffff', s.crit);
        if (s.eff) text('特効', def.x, def.cy - 50, '#80ff80');
      }
      setHP(def, s.who === 'a' ? s.hpD : s.hpA);
    } else {
      Snd.sfx('miss'); text('MISS', def.x, def.cy - 34, '#a0c8ff'); setF(def, 'dodge', 0);
      const bx = def.x; tween(def, 'x', bx - dir * 18, 90).then(() => tween(def, 'x', bx, 160)); tween(def, 'hop', 8, 90).then(() => tween(def, 'hop', 0, 160));
    }
    await sleep(300);
    setF(atk, 'attack', 3);                              // コマ4：戻り
    if (!ranged) await tween(atk, 'x', atk.baseX, 200); else await sleep(140);
    setF(atk, 'idle', -1);
    const dead = (s.who === 'a' ? s.hpD : s.hpA) <= 0;
    if (dead) {
      Snd.sfx('death');
      for (let i = 0; i < 6; i++) { def.red = 3; await sleep(70); def.alpha = i % 2 ? 1 : .3; await sleep(50); }
      await tween(def, 'alpha', 0, 350); burst(def.x, def.cy, '#888070', 18, 1.5);
    } else setF(def, 'idle', -1);
    await sleep(160);
  }
  function setup(root, bottom, tip) {
    const port = window.innerHeight > window.innerWidth;
    W = port ? 260 : 384; H = port ? 230 : 216; GY = H - 30;
    root.innerHTML = `<canvas id="bs-cv" width="${W}" height="${H}"></canvas><div class="bs-bottom">${bottom}</div>${tip ? '<div class="bs-tip">タップで早送り</div>' : ''}`;
    cv = root.querySelector('#bs-cv'); cx = cv.getContext('2d'); cx.imageSmoothingEnabled = false;
    const w = Math.min(window.innerWidth, (window.innerHeight - (port ? 230 : 200)) * W / H, 1440);
    cv.style.width = w + 'px'; cv.style.height = (w * H / W) + 'px';
    drawFaces(root);
  }
  function setHP(a, hp) {
    const side = st.root.querySelector(a.side === 'L' ? '.bs-side.l' : '.bs-side.r');
    side.querySelector('.bs-hpn').textContent = hp; side.querySelector('.bar i').style.width = (hp / a.u.mhp * 100) + '%';
  }

  // 攻撃側 a, 防御側 d, 予測 fc, 解決 res
  async function play(a, d, fc, res, opts = {}) {
    const root = document.getElementById('battle'); speed = G.settings.anim === 'fast' ? 2 : 1; fast = false;
    const left = a.team === 'p' || (d.team !== 'p' && a.team === 'e') ? a : d; // 味方を左
    const aLeft = left === a;
    setup(root, sideHTML(left, aLeft ? fc.A : fc.D, 'l') + sideHTML(aLeft ? d : a, aLeft ? fc.D : fc.A, 'r'), true);
    const L = actor(left, 'L'), R = actor(aLeft ? d : a, 'R');
    const A = aLeft ? L : R, D = aLeft ? R : L;
    root.classList.add('show'); root.onclick = () => { fast = true; };
    st = { L, R, fx: [], screenFlash: 0, quake: 0, root, dist: Combat.dist(a.x, a.y, d.x, d.y) };
    L.alpha = R.alpha = 0; raf = requestAnimationFrame(draw);
    Snd.playBgm(a.boss || d.boss ? 'boss' : 'battle');
    await Promise.all([tween(L, 'alpha', 1, 250), tween(R, 'alpha', 1, 250)]);
    if (opts.pre) await opts.pre();
    await sleep(250);
    for (const s of res.seq) await strike(s, A, D);
    await sleep(350);
    cancelAnimationFrame(raf); st = null; root.classList.remove('show'); root.innerHTML = ''; root.onclick = null;
  }
  // 回復演出（同じ黒背景で）
  async function heal(h, t, amount) {
    const root = document.getElementById('battle'); speed = G.settings.anim === 'fast' ? 2 : 1; fast = false;
    setup(root, sideHTML(h, null, 'l') + sideHTML(t, null, 'r'), false);
    const L = actor(h, 'L'), R = actor(t, 'R');
    root.classList.add('show'); root.onclick = () => { fast = true; };
    st = { L, R, fx: [], screenFlash: 0, quake: 0, root, dist: 1 }; raf = requestAnimationFrame(draw);
    await sleep(250); setF(L, 'attack', 0); await sleep(140); setF(L, 'attack', 1); await sleep(160); setF(L, 'attack', 2);
    Snd.sfx('heal'); for (let i = 0; i < 18; i++) st.fx.push({ kind: 'p', x: R.x + (Math.random() - .5) * 40, y: R.cy + 20, vy: -.6 - Math.random(), c: i % 2 ? '#f0c040' : '#fff0a0', life: 40, s: 2 });
    R.flash = 3; text('+' + amount, R.x, R.cy - 34, '#80ff80', true); setHP(R, Math.min(t.mhp, t.hp + amount));
    await sleep(600); setF(L, 'attack', 3); await sleep(150); setF(L, 'idle', -1); await sleep(200);
    cancelAnimationFrame(raf); st = null; root.classList.remove('show'); root.innerHTML = ''; root.onclick = null;
  }
  return { play, heal, drawFaces, faceImg };
})();
