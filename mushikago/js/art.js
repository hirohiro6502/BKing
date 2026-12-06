// 蟲籠戦記 — ドット絵生成（顔グラフィック・戦闘スプライト・地形タイル）
// すべてコードで描画し、パレット量子化＋輪郭線でドット絵風に仕上げる。
const Art = (() => {
  const rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

  class P {
    constructor(w, h, s = 1) {
      this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h;
      this.x = this.c.getContext('2d'); this.x.scale(s, s);
      this.x.lineCap = 'round'; this.x.lineJoin = 'round'; this.pal = new Map();
    }
    col(c) { if (!this.pal.has(c)) this.pal.set(c, rgb(c)); return c; }
    ell(cx, cy, rx, ry, c, r = 0) { const x = this.x; x.fillStyle = this.col(c); x.beginPath(); x.ellipse(cx, cy, Math.max(.1, rx), Math.max(.1, ry), r, 0, 7); x.fill(); return this; }
    poly(p, c) { const x = this.x; x.fillStyle = this.col(c); x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.closePath(); x.fill(); return this; }
    rect(a, b, w, h, c) { this.x.fillStyle = this.col(c); this.x.fillRect(a, b, w, h); return this; }
    line(p, w, c) { const x = this.x; x.strokeStyle = this.col(c); x.lineWidth = w; x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.stroke(); return this; }
    curve(p, w, c) { const x = this.x; x.strokeStyle = this.col(c); x.lineWidth = w; x.beginPath(); x.moveTo(p[0], p[1]); x.quadraticCurveTo(p[2], p[3], p[4], p[5]); x.stroke(); return this; }
    tr(tx, ty, a, fn) { const x = this.x; x.save(); x.translate(tx, ty); x.rotate(a); fn(); x.restore(); return this; }
    done(outline = '#140c10') {
      const { width: w, height: h } = this.c; const id = this.x.getImageData(0, 0, w, h); const d = id.data; const pal = [...this.pal.values()];
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 110) { d[i + 3] = 0; continue; }
        let best = pal[0], bd = 1e9;
        for (const p of pal) { const dr = d[i] - p[0], dg = d[i + 1] - p[1], db = d[i + 2] - p[2]; const dd = dr * dr + dg * dg + db * db; if (dd < bd) { bd = dd; best = p; } }
        d[i] = best[0]; d[i + 1] = best[1]; d[i + 2] = best[2]; d[i + 3] = 255;
      }
      if (outline) {
        const o = rgb(outline); const a = new Uint8Array(w * h);
        for (let i = 0; i < w * h; i++) a[i] = d[i * 4 + 3];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const i = y * w + x; if (a[i]) continue;
          if ((x > 0 && a[i - 1]) || (x < w - 1 && a[i + 1]) || (y > 0 && a[i - w]) || (y < h - 1 && a[i + w])) { d[i * 4] = o[0]; d[i * 4 + 1] = o[1]; d[i * 4 + 2] = o[2]; d[i * 4 + 3] = 255; }
        }
      }
      this.x.putImageData(id, 0, 0); return this.c;
    }
  }

  // ---------- 顔グラフィック用の部品 ----------
  // 擬人化した瞳（白目・虹彩・瞳孔・ハイライト・まぶた・眉）
  function eye(p, cx, cy, rx, ry, o = {}) {
    const iris = o.iris || '#3a2a1a', dx = o.dx || 0, dy = o.dy || 0;
    p.ell(cx, cy, rx, ry, o.white || '#f4f0e2');
    p.ell(cx + dx, cy + dy, rx * .62, ry * .72, iris);
    p.ell(cx + dx, cy + dy, rx * .32, ry * .4, '#0c0a10');
    p.ell(cx + dx - rx * .28, cy + dy - ry * .32, Math.max(.8, rx * .18), Math.max(.8, ry * .18), '#ffffff');
    if (o.lid) p.poly([cx - rx - 1, cy - ry - 2, cx + rx + 1, cy - ry - 2, cx + rx + 1, cy - ry + ry * 2 * o.lid + (o.lidTilt || 0), cx - rx - 1, cy - ry + ry * 2 * o.lid - (o.lidTilt || 0)], o.skin);
  }
  const mirror = (p, fn) => { fn(1, 0); p.x.save(); p.x.translate(64, 0); p.x.scale(-1, 1); fn(-1, 64); p.x.restore(); };

  const FACES = {
    kagura(p) { // オオカマキリの姫
      const g = '#8fd14f', gd = '#5e9e34', gdd = '#2d5a1c';
      mirror(p, () => { p.poly([2, 64, 8, 46, 15, 40, 19, 47, 13, 64], gd); p.poly([9, 47, 5, 44, 10, 45], '#d8f0a8'); p.poly([11, 53, 6, 51, 11, 51], '#d8f0a8'); });
      p.poly([24, 46, 40, 46, 44, 64, 20, 64], gd);
      p.poly([16, 50, 48, 50, 50, 57, 14, 57], '#c8303a'); p.poly([42, 53, 60, 59, 57, 64, 40, 59], '#a02430'); p.line([18, 54, 46, 54], 1, '#e85a5a');
      p.ell(32, 22, 23, 10, g); p.poly([9, 20, 55, 20, 40, 46, 24, 46], g);
      p.poly([25, 40, 39, 40, 37, 47, 27, 47], gd);
      p.line([28, 12, 22, 3, 17, 0], 1.2, gdd); p.line([36, 12, 42, 3, 47, 0], 1.2, gdd);
      mirror(p, () => { eye(p, 15, 22, 8, 9, { iris: '#5a7a1a', dx: 1.6, white: '#eaf6c8' }); p.line([6, 11, 21, 14], 2.4, gdd); });
      p.poly([26, 16, 28, 9, 31, 13, 32, 8, 33, 13, 36, 9, 38, 16], '#f2c94c'); p.ell(32, 14, 1.4, 1.4, '#d0304a');
      p.line([29, 43, 32, 45, 35, 43], 1.4, '#3a2a1a');
      p.ell(23, 34, 3, 1.6, '#b8e07a'); p.ell(41, 34, 3, 1.6, '#b8e07a');
    },
    gotetsu(p) { // カブトムシの老兵
      p.ell(32, 61, 31, 12, '#5a3420'); p.ell(22, 55, 10, 3, '#9a6238');
      p.ell(32, 38, 19, 15, '#6b3e24'); p.ell(25, 30, 7, 3, '#a8703f');
      p.poly([26, 34, 31, 14, 36, 4, 41, 0, 45, 3, 41, 8, 46, 6, 43, 14, 38, 18, 38, 34], '#4a2a18');
      p.line([33, 28, 36, 12, 40, 4], 1.3, '#9a6238');
      mirror(p, () => { eye(p, 19, 41, 4.2, 3.4, { iris: '#7a4a1a', lid: .42, skin: '#6b3e24', dx: .8 }); p.line([11, 34, 25, 38], 3.2, '#2a160c'); });
      p.line([41, 33, 52, 47], 1.4, '#e0c49a');
      p.line([26, 50, 32, 52, 38, 50], 1.4, '#2a160c');
      p.line([28, 51, 25, 58], 1.8, '#e8dcc0'); p.line([36, 51, 39, 58], 1.8, '#e8dcc0');
      p.line([4, 62, 60, 50], 2.2, '#c8b078');
    },
    hayate(p) { // シオカラトンボの若者
      mirror(p, () => { p.ell(6, 50, 12, 4, '#cfeef8', -.55); p.line([0, 54, 14, 46], 1, '#9cc8d8'); });
      p.ell(32, 62, 20, 10, '#2f7fb0'); p.line([20, 56, 22, 64], 2, '#e8d060'); p.line([44, 56, 42, 64], 2, '#e8d060');
      p.ell(32, 42, 14, 10, '#e2cf5a'); p.ell(32, 47, 11, 5, '#c8b448');
      mirror(p, () => { p.ell(20, 25, 13, 13, '#43b7d6'); p.ell(18, 20, 5, 3, '#8ad8ec'); eye(p, 21, 27, 7, 8, { iris: '#1a4a8a', dx: 1.5 }); });
      p.poly([6, 13, 58, 13, 58, 18, 6, 18], '#3c9a4a'); p.poly([55, 15, 64, 9, 63, 21], '#2c7a3a');
      p.ell(32, 46, 8, 4, '#3a1414'); p.rect(25, 43, 14, 2.5, '#fafaf0'); p.ell(36, 48, 3, 1.5, '#e05060');
    },
    beni(p) { // ナナホシテントウの癒し手
      p.ell(18, 62, 16, 12, '#d8322f'); p.ell(46, 62, 16, 12, '#d8322f'); p.line([32, 50, 32, 64], 1.5, '#1c1c22');
      [[11, 58, 3], [24, 61, 2.5], [40, 61, 2.5], [53, 58, 3], [17, 64, 2]].forEach(([x, y, r]) => p.ell(x, y, r, r, '#1c1c22'));
      p.ell(32, 50, 16, 6, '#1c1c22'); p.ell(20, 50, 4, 2.6, '#f4f0e8'); p.ell(44, 50, 4, 2.6, '#f4f0e8');
      p.line([26, 24, 21, 12], 1.4, '#1c1c22'); p.ell(21, 11, 2.2, 2.2, '#1c1c22'); p.line([38, 24, 43, 12], 1.4, '#1c1c22'); p.ell(43, 11, 2.2, 2.2, '#1c1c22');
      p.ell(32, 35, 16, 14, '#2e2630'); p.ell(26, 27, 6, 3, '#4a3e4a');
      mirror(p, () => { eye(p, 24, 34, 6.2, 7.2, { iris: '#c83050', dx: .8, dy: .6 }); p.line([18, 24, 28, 22], 1.6, '#d8c8c8'); p.ell(17, 42, 3, 1.8, '#f08aa0'); });
      p.line([30, 45, 32, 46, 34, 45], 1.1, '#d8c8c8');
    },
    tsumugi(p) { // ジョロウグモの糸繰り
      mirror(p, () => {
        p.line([22, 38, 10, 12, 2, 36], 2.6, '#e2b830'); p.line([24, 42, 14, 22, 5, 58], 2.6, '#e2b830');
        p.line([13, 17, 11, 21], 2.8, '#1a1418'); p.line([6, 25, 4, 30], 2.8, '#1a1418'); p.line([16, 27, 14, 31], 2.8, '#1a1418'); p.line([9, 44, 7, 49], 2.8, '#1a1418');
      });
      p.ell(32, 63, 20, 9, '#2a2430'); p.ell(32, 64, 8, 4, '#c03050'); p.line([18, 58, 46, 58], 1.4, '#e2b830');
      p.ell(32, 36, 13, 14, '#3a3040'); p.poly([25, 25, 32, 20, 39, 25, 32, 28], '#e2b830');
      [[28, 24], [36, 24], [24.5, 28.5], [39.5, 28.5]].forEach(([x, y]) => p.ell(x, y, 1.5, 1.5, '#d04060'));
      mirror(p, () => { eye(p, 26, 36, 5, 4.2, { iris: '#c0306a', lid: .45, skin: '#3a3040', dx: 1, lidTilt: -1 }); p.line([20, 34, 18, 32], 1, '#1a1418'); });
      p.ell(29, 48, 2.8, 3.6, '#5a2a3a'); p.ell(35, 48, 2.8, 3.6, '#5a2a3a'); p.poly([28, 51, 30, 51, 29, 54], '#f4f0e8'); p.poly([34, 51, 36, 51, 35, 54], '#f4f0e8');
    },
    jin(p) { // アシナガバチのはぐれ針
      mirror(p, () => p.ell(8, 46, 13, 4, '#d8c890', -.6));
      p.ell(32, 62, 22, 10, '#24201c'); p.ell(19, 58, 5, 2, '#e8b828'); p.ell(45, 58, 5, 2, '#e8b828');
      p.line([26, 22, 20, 8, 14, 4], 1.5, '#24201c'); p.line([38, 22, 44, 8, 50, 4], 1.5, '#24201c');
      p.ell(32, 37, 15, 15, '#e8b828'); p.ell(32, 25, 12, 6, '#2a2018');
      mirror(p, () => { p.ell(19, 35, 6.5, 10, '#3a2618'); eye(p, 20, 36, 3.8, 4.6, { iris: '#e09020', dx: 1, lid: .3, skin: '#3a2618', lidTilt: 1.5 }); p.line([11, 23, 26, 30], 2.6, '#1a120c'); });
      p.poly([24, 48, 30, 46, 31, 53], '#8a5a20'); p.poly([40, 48, 34, 46, 33, 53], '#8a5a20');
      p.line([37, 20, 45, 31], 1.3, '#f8e0a0');
    },
    kurogane(p) { // ミイデラゴミムシの爆砲兵
      p.ell(9, 14, 4, 4, '#c8c8c0'); p.ell(13, 8, 3, 3, '#c8c8c0'); p.ell(56, 12, 3, 3, '#c8c8c0');
      p.ell(32, 62, 24, 10, '#1e1e24'); p.ell(18, 58, 5, 3, '#e8c040'); p.ell(46, 58, 5, 3, '#e8c040');
      p.line([26, 26, 16, 6], 1.4, '#2a1a10'); p.line([38, 26, 50, 8], 1.4, '#2a1a10');
      p.ell(32, 38, 16, 14, '#e06a20'); p.ell(26, 30, 6, 3, '#f8a050');
      eye(p, 23, 35, 5, 5.2, { iris: '#2a2a2a', dx: -.5 }); eye(p, 41, 35, 5.6, 5.8, { iris: '#2a2a2a', dx: .8 });
      p.line([16, 27, 28, 25], 2.6, '#2a1a10'); p.line([48, 25, 36, 27], 2.6, '#2a1a10');
      p.ell(32, 47, 9, 5, '#3a1010'); p.rect(23, 43.5, 18, 2.6, '#fafaf0');
    },
    oozuchi(p) { // トビズムカデ
      mirror(p, () => { for (let i = 0; i < 4; i++) p.line([12 + i * 2, 54 + i * 3, 1, 50 + i * 4], 1.6, '#e8b030'); });
      p.ell(32, 62, 22, 8, '#2a1a14'); p.line([14, 60, 50, 60], 1.2, '#c8481c');
      p.line([24, 26, 16, 12, 8, 2], 1.6, '#3a2010'); p.line([40, 26, 48, 12, 56, 2], 1.6, '#3a2010');
      p.ell(32, 36, 17, 13, '#c8481c'); p.ell(32, 44, 14, 5, '#a03814'); p.ell(26, 28, 6, 2.5, '#e8703c');
      mirror(p, () => { eye(p, 22, 33, 5, 3.4, { iris: '#f0e040', lid: .48, skin: '#c8481c', lidTilt: 2 }); p.line([13, 24, 28, 30], 3, '#3a1408'); p.poly([18, 44, 11, 51, 19, 59, 25, 55, 19, 52], '#e8b030'); p.poly([19, 59, 23, 61, 25, 55], '#1a1010'); });
      p.line([23, 46, 32, 50, 41, 46], 1.5, '#3a1408');
    },
    garan(p) { // ミヤマクワガタの将
      p.ell(32, 61, 27, 11, '#3a2216'); p.ell(22, 55, 9, 2.5, '#6a4430');
      mirror(p, () => { p.poly([16, 38, 6, 25, 8, 6, 14, 3, 12, 20, 21, 33], '#5a3420'); p.poly([9, 18, 3, 15, 10, 13], '#5a3420'); p.line([9, 10, 11, 24], 1, '#8a5a3a'); });
      p.ell(32, 40, 19, 12, '#4e2c1c'); p.ell(26, 34, 7, 2.6, '#7a4a30');
      mirror(p, () => { eye(p, 20, 41, 4, 3.2, { iris: '#c09040', lid: .35, skin: '#4e2c1c', dx: .8 }); p.line([13, 35, 26, 36], 2.6, '#1e100a'); });
      p.line([27, 49, 37, 49], 1.5, '#1e100a'); p.line([30, 30, 34, 36], 1.2, '#c0a080');
    },
    zanba(p) { // オオスズメバチの将軍
      p.poly([2, 64, 9, 49, 55, 49, 62, 64], '#8a1c24'); p.line([6, 62, 10, 56], 1.2, '#5a1018'); p.line([58, 62, 54, 56], 1.2, '#5a1018');
      mirror(p, () => p.ell(6, 38, 15, 5, '#d0a860', -.7));
      p.ell(32, 61, 25, 10, '#3a2412'); p.ell(32, 56, 14, 2, '#f0a020');
      p.line([26, 15, 18, 2], 1.6, '#24140a'); p.line([38, 15, 46, 2], 1.6, '#24140a');
      p.ell(32, 34, 19, 17, '#f0a020'); p.ell(32, 20, 14, 6, '#4a2a10');
      [[28, 18], [32, 16], [36, 18]].forEach(([x, y]) => p.ell(x, y, 1.3, 1.3, '#f0e080'));
      mirror(p, () => { p.ell(16, 32, 7.5, 12, '#3a1a10'); eye(p, 17, 33, 4.2, 5, { iris: '#e02020', dx: 1.4, lid: .35, skin: '#3a1a10', lidTilt: 2 }); p.line([5, 19, 25, 28], 3.2, '#140a04'); p.poly([20, 45, 30, 47, 30, 57, 24, 54], '#2a1a0a'); p.poly([30, 52, 27, 53, 30, 55], '#f0e8d0'); });
      p.line([40, 40, 48, 48], 1.2, '#c07010');
    },
    ant(p) { // アリ兵
      p.ell(32, 62, 20, 9, '#24222a');
      p.line([25, 26, 20, 14, 28, 4], 1.5, '#24222a'); p.line([39, 26, 44, 14, 36, 4], 1.5, '#24222a');
      p.ell(32, 37, 15, 13, '#2c2a32'); p.ell(26, 30, 6, 3, '#5a5866');
      p.poly([16, 28, 32, 18, 48, 28, 40, 26, 24, 26], '#5a8a30');
      mirror(p, () => { eye(p, 22, 36, 3.6, 3, { iris: '#c03030', lid: .3, skin: '#2c2a32' }); p.poly([24, 47, 31, 47, 30, 54, 26, 51], '#5a4a3a'); });
    },
    pill(p) { // 丸甲兵（ダンゴムシ）
      p.ell(32, 62, 22, 8, '#5a5a64');
      p.line([24, 46, 14, 36], 1.4, '#3a3a44'); p.line([40, 46, 50, 36], 1.4, '#3a3a44');
      p.ell(32, 32, 25, 20, '#7a7a84');
      [18, 25, 32].forEach(y => p.curve([9, y + 6, 32, y - 6, 55, y + 6], 1.4, '#5a5a64')); p.ell(24, 20, 8, 3, '#a8a8b4');
      p.ell(32, 48, 12, 8, '#5a5a64');
      mirror(p, () => eye(p, 27, 47, 3, 2.6, { iris: '#303040', lid: .35, skin: '#5a5a64' }));
      p.line([29, 53, 35, 53], 1.2, '#2a2a30');
    },
    bee(p) { // 蜂兵（キイロスズメバチ）
      mirror(p, () => p.ell(8, 44, 12, 4, '#e0d4a0', -.6));
      p.ell(32, 62, 22, 9, '#2a2018'); p.ell(32, 60, 14, 2, '#f0c030');
      p.line([26, 22, 20, 8], 1.4, '#2a2018'); p.line([38, 22, 44, 8], 1.4, '#2a2018');
      p.ell(32, 37, 15, 14, '#f0c030'); p.ell(32, 25, 11, 5, '#3a2a18');
      mirror(p, () => { p.ell(20, 35, 6, 9, '#3a2618'); eye(p, 21, 36, 3.4, 4, { iris: '#a06020', lid: .3, skin: '#3a2618' }); });
      p.poly([25, 48, 31, 47, 31, 53], '#7a4a18'); p.poly([39, 48, 33, 47, 33, 53], '#7a4a18');
    },
    acid(p) { // 酸兵（ゴミムシ）
      p.ell(32, 62, 22, 9, '#1e1e24'); p.ell(20, 58, 4, 2, '#a08030'); p.ell(44, 58, 4, 2, '#a08030');
      p.line([26, 26, 18, 8], 1.4, '#2a1a10'); p.line([38, 26, 46, 8], 1.4, '#2a1a10');
      p.ell(32, 38, 15, 13, '#a03a20'); p.ell(27, 31, 5, 2.5, '#c8603a');
      mirror(p, () => eye(p, 24, 36, 4, 3.6, { iris: '#303030', lid: .4, skin: '#a03a20' }));
      p.line([27, 46, 37, 46], 1.5, '#3a1010');
    },
    spider(p) { // 狩り蜘蛛（コモリグモ）
      mirror(p, () => { p.line([20, 40, 8, 18, 2, 40], 3.4, '#6a4a2a'); p.line([22, 44, 12, 30, 4, 60], 3.4, '#6a4a2a'); p.line([9, 22, 6, 30], 3.4, '#3a2614'); });
      p.ell(32, 63, 20, 9, '#5a3a20'); p.line([32, 56, 32, 64], 2, '#8a6a40');
      p.ell(32, 37, 14, 14, '#7a5430'); p.poly([28, 24, 32, 22, 36, 24, 34, 40, 30, 40], '#a07a48');
      [[27, 28], [37, 28], [24, 33], [40, 33]].forEach(([x, y]) => p.ell(x, y, 1.6, 1.6, '#101010'));
      mirror(p, () => { p.ell(28, 38, 4, 4.4, '#101014'); p.ell(27, 36.5, 1.4, 1.4, '#ffffff'); });
      p.ell(29, 49, 3, 3.6, '#4a2e18'); p.ell(35, 49, 3, 3.6, '#4a2e18');
    },
  };

  const faceCache = {};
  function face(key) {
    if (faceCache[key]) return faceCache[key];
    const p = new P(64, 64); (FACES[key] || FACES.ant)(p); return faceCache[key] = p.done();
  }

  // ---------- 戦闘スプライト（横向き・右向き、64x48） ----------
  // pose: {leg:0/1, wing:0/1, atk:0..1, team:'p'|'e'}
  function legs(p, anchors, col, ph, w = 1.6, spread = 6, knee = 6, ground = 44) {
    anchors.forEach(([ax, ay], i) => { const o = ((i + ph) % 2 ? 1.5 : -1.5); const fx = ax + (i - (anchors.length - 1) / 2) * spread * .6 + o; p.line([ax, ay, ax + (fx - ax) * .5 + o, ay - knee * .3, fx, ground], w, col); });
  }
  const SPR = {
    mantis(p, s) {
      const g = '#8fd14f', gd = '#5e9e34';
      legs(p, [[22, 33], [27, 32]], gd, s.leg, 1.6, 10, 8);
      p.ell(16, 31, 13, 6, g, -.12); p.ell(18, 28, 12, 3.5, '#b6e36a', -.12); p.line([8, 32, 22, 30], 1, gd);
      p.line([26, 31, 37, 16], 5, g);
      const sw = s.leg ? 1 : -1; p.poly([36, 17, 26, 12 + sw, 24, 16 + sw, 33, 19], '#c8303a');
      const a = s.atk;
      const ex = 44 + a * 10, ey = 25 - a * 12, tx = 40 + a * 22, ty = 16 - a * 2;
      p.line([37, 19, ex, ey], 3.2, gd); p.line([ex, ey, tx, ty], 2.2, g); p.poly([tx, ty, tx + 1, ty + 3, tx - 3, ty + 1], '#d8f0a8');
      p.poly([36, 10, 49, 8, 44, 18], g); p.ell(46, 10, 3.2, 3.2, '#eaf6c8'); p.ell(47, 10, 1.3, 1.3, '#1a2a0a');
      p.line([44, 8, 51, 1, 55, 0], 1, gd); p.poly([40, 9, 41, 6, 43, 8], '#f2c94c');
    },
    rhino(p, s, c = { b: '#5a3420', h: '#9a6238', d: '#3a2214' }) {
      legs(p, [[22, 38], [32, 39], [42, 38]], c.d, s.leg, 2, 6, 5);
      p.ell(24, 30, 17, 11, c.b); p.ell(20, 24, 9, 3, c.h); p.line([24, 20, 26, 40], 1, c.d);
      p.ell(40, 29, 8, 8, c.b); p.ell(38, 25, 4, 2, c.h);
      p.poly([44, 22, 52, 15, 50, 21], c.d);
      const a = s.atk * .5; p.tr(48, 32, -a, () => { p.ell(0, 0, 5, 4, c.b); p.poly([0, -3, 6, -8, 10, -18, 13, -22, 12, -15, 8, -6, 4, 1], c.d); p.ell(3, -1, 1.2, 1.2, '#e8c070'); });
    },
    stag(p, s) {
      const c = { b: '#4e2c1c', h: '#7a4a30', d: '#2e1a10' };
      legs(p, [[20, 38], [30, 39], [40, 38]], c.d, s.leg, 2, 6, 5);
      p.ell(22, 30, 16, 10, c.b); p.ell(18, 24, 8, 3, c.h); p.line([22, 21, 24, 39], 1, c.d);
      p.ell(38, 30, 7, 7, c.b);
      const o = (1 - s.atk) * .35 + .05;
      p.ell(47, 30, 6, 5, c.b); p.ell(49, 29, 1.2, 1.2, '#e0b060');
      p.tr(51, 28, -o, () => { p.line([0, 0, 8, -4, 13, 0], 2.6, c.b); p.poly([7, -4, 8, -8, 9, -4], c.b); });
      p.tr(51, 32, o, () => { p.line([0, 0, 8, 4, 13, 0], 2.6, c.b); p.poly([7, 4, 8, 8, 9, 4], c.b); });
    },
    dragonfly(p, s) {
      const wa = s.wing ? -.55 : -.15;
      p.ell(28, 16, 15, 3, '#cfeef8', wa); p.ell(30, 19, 14, 3, '#b8e2f0', wa * .4 - .05);
      p.line([3, 23, 31, 26], 3.2, '#3a8ac0'); for (let x = 7; x < 30; x += 5) p.line([x, 23.5, x, 26], 1, '#e8d060');
      legs(p, [[34, 29], [37, 29]], '#2a2a2a', s.leg, 1, 3, 2, 34);
      p.ell(36, 24, 6, 6, '#2f7fb0'); p.line([33, 20, 35, 29], 1, '#e8d060');
      p.ell(44, 22, 6, 6, '#e2cf5a'); p.ell(46, 19, 5, 5, '#43b7d6'); p.ell(47, 19, 2, 2, '#ffffff'); p.ell(47.5, 19.3, 1, 1, '#1a4a8a');
      p.rect(40, 14, 8, 2, '#3c9a4a'); p.poly([40, 15, 34 - (s.leg ? 2 : 0), 12, 35, 17], '#2c7a3a');
      if (s.atk > .3) { p.line([48, 25, 52 + s.atk * 3, 27], 1.6, '#7a5a20'); }
    },
    ladybug(p, s) {
      if (s.wing) { p.ell(22, 18, 12, 4, '#e8e0c8', -.5); p.ell(34, 17, 10, 3.5, '#e8e0c8', .3); }
      legs(p, [[24, 38], [30, 39], [36, 38]], '#1c1c22', s.leg, 1.4, 4, 3, 42);
      p.ell(28, 31, 15, 11, '#d8322f'); p.ell(28, 39, 13, 3, '#1c1c22');
      [[20, 27, 2.5], [28, 24, 2], [33, 30, 2.6], [22, 34, 2], [36, 24, 1.6]].forEach(([x, y, r]) => p.ell(x, y, r, r, '#1c1c22'));
      p.ell(24, 25, 5, 2, '#f06858');
      p.ell(42, 33, 5, 5, '#2e2630'); p.ell(43, 31, 2.2, 2.4, '#f4f0e2'); p.ell(43.6, 31.4, 1, 1.2, '#c83050'); p.ell(40, 35, 1.6, 1, '#f08aa0');
      p.line([44, 29, 48, 24], 1, '#1c1c22');
      if (s.atk > .3) { p.ell(50, 30 - s.atk * 4, 2.5, 3, '#f0b830'); p.ell(49.5, 29 - s.atk * 4, .9, .9, '#fff8c0'); }
    },
    jorou(p, s) {
      const L = '#e2b830', D = '#1a1418';
      for (let i = 0; i < 4; i++) { const ax = 34 + i, f = 18 + i * 12 + (s.leg && i % 2 ? 2 : 0); const kx = 26 + i * 8, ky = 16 + i * 2 - (i === 3 ? s.atk * 8 : 0); p.line([ax, 30, kx, ky, f + (i === 3 ? s.atk * 8 : 0), 44 - (i === 3 ? s.atk * 10 : 0)], 1.6, i % 2 ? L : '#c89820'); p.line([kx - 1, ky + 1, kx + 1, ky - 1], 2, D); }
      p.ell(18, 24, 13, 8, L, -.2); for (let x = 10; x < 28; x += 5) p.line([x, 18, x - 1, 31], 1.2, D); p.ell(7, 27, 4, 4, '#c03050');
      p.ell(36, 29, 7, 5, '#3a3040'); p.ell(42, 29, 4, 4, '#3a3040'); p.ell(44, 27.5, 1.4, 1.4, '#d04060'); p.ell(42.5, 26.5, 1, 1, '#d04060');
      p.line([45, 31, 46, 34], 1.4, '#f4f0e8');
    },
    wasp(p, s, c = { y: '#e8b828', d: '#24201c', w: '#d8c890', e: '#3a2618', hb: '#e8b828' }) {
      const wa = s.wing ? -.6 : -.15;
      p.ell(28, 14, 14, 3.5, c.w, wa); p.ell(30, 17, 12, 3, c.w, wa * .3);
      for (let i = 0; i < 3; i++) p.line([30 + i * 2, 27, 24 + i * 10 + (s.leg ? 2 : 0), 40], 1, c.d);
      const ar = .35 - s.atk * .9;
      p.tr(28, 22, ar, () => { p.ell(-10, 4, 11, 6, c.y); for (let x = -16; x < -2; x += 5) p.line([x, -1, x, 9], 2, c.d); p.poly([-20, 4, -25, 6, -20, 7], c.d); });
      p.ell(32, 21, 6, 5, c.d); p.ell(31, 19, 2.5, 1.5, c.y);
      p.ell(41, 21, 5.5, 5.5, c.hb); p.ell(42.5, 19.5, 2.6, 4, c.e); p.ell(43, 19, 1, 1.2, '#f0a030');
      p.line([42, 16, 48, 8], 1.2, c.d); p.poly([45, 24, 49, 25, 45, 27], '#8a5a20');
    },
    hornet(p, s) {
      SPR.wasp(p, s, { y: '#f0a020', d: '#3a2412', w: '#d0a860', e: '#3a1a10', hb: '#f0a020' });
      p.poly([30, 17, 20 - (s.leg ? 2 : 0), 30, 30, 28, 34, 22], '#8a1c24');
      p.ell(42, 19, 1.2, 1.2, '#e02020');
    },
    bee(p, s) { SPR.wasp(p, s, { y: '#f0c030', d: '#2a2018', w: '#e0d4a0', e: '#3a2618', hb: '#f0c030' }); },
    bombardier(p, s, c = { b: '#1e1e24', y: '#e8c040', o: '#e06a20', h: '#f8a050' }) {
      legs(p, [[22, 37], [30, 38], [38, 37]], c.o, s.leg, 1.6, 6, 4);
      p.ell(24, 31, 14, 8, c.b); p.ell(18, 28, 4, 2.5, c.y); p.ell(28, 33, 4, 2.5, c.y); p.ell(22, 26, 6, 1.5, '#4a4a56');
      p.ell(39, 31, 5.5, 5, c.o); p.ell(46, 32, 4, 3.6, c.o); p.ell(45, 30, 1.8, 1.4, c.h); p.ell(47.5, 31, 1, 1, '#141414');
      p.line([48, 30, 55, 22], 1.2, '#2a1a10');
      if (s.atk > .2) { p.ell(10, 28, 3 + s.atk * 3, 3 + s.atk * 3, '#d8d8c8'); }
    },
    acid(p, s) { SPR.bombardier(p, s, { b: '#1e1e24', y: '#a08030', o: '#a03a20', h: '#c8603a' }); },
    ant(p, s) {
      const B = '#2c2a32', H = '#5a5866';
      legs(p, [[26, 33], [29, 33], [32, 33]], B, s.leg, 1.3, 9, 8);
      p.ell(15, 31, 8, 6.5, B); p.ell(13, 28, 3.5, 2, H); p.ell(23, 33, 2, 2, B);
      p.ell(29, 31, 6, 3.4, B); p.ell(40, 29, 6, 5, B); p.ell(38, 26.5, 3, 1.5, H); p.ell(42, 28, 1.3, 1.3, '#c03030');
      p.poly([35, 25, 40, 20, 45, 25], '#5a8a30');
      const o = (1 - s.atk) * .4; p.tr(45, 31, o, () => p.line([0, 0, 5, -1, 7, 2], 1.8, '#5a4a3a')); p.tr(45, 32, -o * .3, () => p.line([0, 0, 5, 1, 7, -1], 1.8, '#5a4a3a'));
      p.line([42, 25, 46, 18, 52, 16], 1, B);
    },
    pill(p, s) {
      for (let i = 0; i < 6; i++) p.line([16 + i * 5, 40, 14 + i * 5 + (s.leg && i % 2 ? 2 : 0), 44], 1.2, '#3a3a44');
      p.ell(30, 34, 19, 10, '#7a7a84'); for (let x = 16; x < 46; x += 5) p.curve([x, 26, x + 2, 34, x, 43], 1, '#5a5a64'); p.ell(26, 28, 9, 2.6, '#a8a8b4');
      p.ell(49 + s.atk * 2, 39, 4, 3.4, '#5a5a64'); p.ell(51 + s.atk * 2, 38, 1, 1, '#141414'); p.line([52, 37, 58, 33], 1, '#3a3a44');
    },
    spider(p, s) {
      const L = '#6a4a2a', D = '#3a2614';
      for (let i = 0; i < 4; i++) { const ax = 33 + i, kx = 24 + i * 8, ky = 20 + i - (i === 3 ? s.atk * 6 : 0); p.line([ax, 32, kx, ky, 16 + i * 11 + (s.leg && i % 2 ? 2 : 0) + (i === 3 ? s.atk * 6 : 0), 44 - (i === 3 ? s.atk * 8 : 0)], 2.4, i % 2 ? L : D); }
      p.ell(20, 30, 11, 8, '#5a3a20'); p.line([12, 28, 28, 28], 2, '#8a6a40');
      p.ell(35, 31, 7, 5.5, '#7a5430'); p.ell(41, 30, 4, 4, '#7a5430'); p.ell(43, 28.5, 1.6, 1.6, '#101014'); p.ell(43.3, 28, .6, .6, '#ffffff');
      p.ell(44, 33, 1.6, 2, D);
    },
    centipede(p, s) {
      const n = 10, lift = s.atk * 14;
      for (let i = 0; i < n; i++) {
        const x = 4 + i * 4.8, y = 38 + Math.sin(i * .9 + s.leg * 1.6) * 1.5 - (i > 6 ? (i - 6) * lift / 3 : 0);
        p.line([x, y + 1, x - 2 + (i % 2 ^ s.leg) * 3, 44], 1.2, '#e8b030');
        p.ell(x, y, 3.4, 3, i % 2 ? '#2a1a14' : '#3a2418'); p.ell(x, y - 1.5, 2.5, .9, '#c8481c');
      }
      const hx = 54, hy = 36 - lift;
      p.ell(hx, hy, 5.5, 4.5, '#c8481c'); p.ell(hx + 1, hy - 2, 1.2, 1, '#f0e040');
      const o = (1 - s.atk) * .5 + .1; p.tr(hx + 4, hy + 2, o, () => p.line([0, 0, 5, 1, 7, -2], 2, '#e8b030')); p.tr(hx + 4, hy + 3, -o * .3, () => p.line([0, 0, 5, 2, 6, 4], 2, '#e8b030'));
      p.line([hx + 2, hy - 3, hx + 8, hy - 9], 1.2, '#3a2010');
    },
  };
  const sprCache = {};
  // 戦闘用 or マップ用スプライト（scale指定）
  function sprite(key, pose, scale = 1) {
    const k = key + JSON.stringify(pose) + scale;
    if (sprCache[k]) return sprCache[k];
    const p = new P(Math.ceil(64 * scale), Math.ceil(48 * scale), scale);
    (SPR[key] || SPR.ant)(p, Object.assign({ leg: 0, wing: 0, atk: 0 }, pose));
    return sprCache[k] = p.done(scale < .8 ? '#0c0810' : '#140c10');
  }
  // 白・赤フラッシュ版
  function tinted(img, color) {
    const k = '_t' + color; if (img[k]) return img[k];
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d');
    x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
    return img[k] = c;
  }

  // ---------- 地形タイル（16x16 → 2倍でマップへ） ----------
  function rnd(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
  function tile(ch, v, frame = 0) {
    const c = document.createElement('canvas'); c.width = 16; c.height = 16; const x = c.getContext('2d');
    const r = rnd(v * 7919 + ch.charCodeAt(0) * 31 + 1);
    const px = (a, b, col) => { x.fillStyle = col; x.fillRect(a | 0, b | 0, 1, 1); };
    const fill = col => { x.fillStyle = col; x.fillRect(0, 0, 16, 16); };
    const dirt = () => { fill('#8a6a44'); for (let i = 0; i < 26; i++) px(r() * 16, r() * 16, r() < .5 ? '#7a5c3a' : '#9a7a52'); for (let i = 0; i < 2; i++) { const a = r() * 14, b = r() * 14; px(a, b, '#b09a78'); px(a + 1, b, '#6a5034'); } };
    switch (ch) {
      case '.': dirt(); break;
      case 'g': fill('#4e8a34'); for (let i = 0; i < 30; i++) { const a = r() * 16, b = r() * 16; px(a, b, '#6aaa44'); px(a, b + 1, '#3a6a28'); } for (let i = 0; i < 5; i++) { const a = r() * 15, b = 3 + r() * 12; x.fillStyle = '#8acc5a'; x.fillRect(a | 0, (b - 3) | 0, 1, 3); x.fillStyle = '#2e5a20'; x.fillRect((a | 0) + 1, (b - 2) | 0, 1, 2); } break;
      case 'r': dirt(); [[4, 5, 4], [10, 9, 5], [5, 12, 3]].forEach(([a, b, s]) => { x.fillStyle = '#5a5a60'; x.beginPath(); x.ellipse(a, b + 1, s, s * .75, 0, 0, 7); x.fill(); x.fillStyle = '#9a9aa4'; x.beginPath(); x.ellipse(a, b, s, s * .7, 0, 0, 7); x.fill(); x.fillStyle = '#c8c8d0'; x.fillRect(a - s * .5, b - s * .4, 2, 1); }); break;
      case 'h': fill('#8c8a86'); x.fillStyle = '#6a6864'; x.fillRect(0, 7, 16, 1); x.fillRect(0, 15, 16, 1); x.fillRect(v % 2 ? 5 : 10, 0, 1, 7); x.fillRect(v % 2 ? 11 : 3, 8, 1, 7); x.fillStyle = '#b0aea8'; x.fillRect(0, 0, 16, 1); x.fillRect(0, 8, 16, 1); for (let i = 0; i < 6; i++) px(r() * 16, r() * 16, '#7a7874'); break;
      case 'w': fill('#3a6a9a'); for (let i = 0; i < 10; i++) px(r() * 16, r() * 16, '#2e5a88'); x.fillStyle = '#7ab0d8'; { const o = frame ? 3 : 0; x.fillRect((3 + o + v) % 12, 4, 4, 1); x.fillRect((9 + o + v * 3) % 12, 11, 3, 1); } x.fillStyle = '#b8daf0'; x.fillRect((5 + (frame ? 2 : 0) + v * 5) % 14, 7, 1, 1); break;
      case '#': fill('#a8503a'); x.fillStyle = '#7a3424'; for (let y = 3; y < 16; y += 4) x.fillRect(0, y, 16, 1); for (let y = 0; y < 16; y += 4) { const o = (y / 4) % 2 ? 4 : 0; x.fillRect(o, y, 1, 3); x.fillRect(o + 8, y, 1, 3); } x.fillStyle = '#c8705a'; for (let y = 0; y < 16; y += 4) x.fillRect(1, y, 6, 1); break;
      case 'J': fill('#5a7a78'); x.fillStyle = '#7a9a98'; x.fillRect(0, 2, 16, 2); x.fillRect(0, 10, 16, 1); x.fillStyle = '#3e5654'; x.fillRect(0, 7, 16, 1); for (let i = 0; i < 5; i++) px(r() * 16, r() * 16, '#8a6a3a'); x.fillStyle = '#9ab8b4'; x.fillRect(2 + v % 8, 3, 3, 1); break;
      case 'f': fill('#4e8a34'); for (let i = 0; i < 18; i++) px(r() * 16, r() * 16, '#6aaa44'); { const cl = ['#f0f0f0', '#f0d040', '#e870a0'][v % 3]; [[4, 4], [11, 6], [6, 11], [12, 12]].forEach(([a, b]) => { x.fillStyle = cl; x.fillRect(a - 1, b, 3, 1); x.fillRect(a, b - 1, 1, 3); px(a, b, '#f8b020'); }); } break;
      case 'm': fill('#5a4430'); for (let i = 0; i < 24; i++) px(r() * 16, r() * 16, r() < .5 ? '#4a3624' : '#6a5238'); x.fillStyle = '#6a7a8a'; x.fillRect(3 + v % 5, 6, 3, 1); x.fillRect(9, 12, 2, 1); break;
      case '=': fill('#3a6a9a'); x.fillStyle = '#7a5a34'; x.fillRect(0, 2, 16, 12); x.fillStyle = '#5a4024'; for (let y = 2; y < 14; y += 3) x.fillRect(0, y, 16, 1); x.fillStyle = '#9a7a4c'; x.fillRect(0, 3, 16, 1); x.fillRect(0, 9, 16, 1); break;
      case 'S': dirt(); x.fillStyle = '#c89a4a'; for (let yy = 0; yy < 3; yy++) for (let xx = 0; xx < 3; xx++) { const a = 2 + xx * 4 + (yy % 2) * 2, b = 2 + yy * 4; x.fillRect(a, b, 4, 3); } x.fillStyle = '#7a5a2a'; for (let yy = 0; yy < 3; yy++) for (let xx = 0; xx < 3; xx++) { const a = 3 + xx * 4 + (yy % 2) * 2, b = 3 + yy * 4; x.fillRect(a, b, 2, 1); } break;
      default: dirt();
    }
    return c;
  }

  return { P, eye, face, sprite, tinted, tile, FACES: Object.keys(FACES), SPR: Object.keys(SPR) };
})();
