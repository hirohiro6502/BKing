// 蟲籠戦記 — 音（キャラ別の声、効果音、BGM）をWebAudioでその場で合成
const Snd = (() => {
  let ac = null, master = null, bgmGain = null, sfxGain = null, noiseBuf = null;
  let muted = false, bgmTimer = null, bgmName = null;
  try { muted = localStorage.getItem('mushikago_mute') === '1'; } catch (e) { }

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ac.destination);
      bgmGain = ac.createGain(); bgmGain.gain.value = .32; bgmGain.connect(master);
      sfxGain = ac.createGain(); sfxGain.gain.value = .9; sfxGain.connect(master);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
  }
  function setMute(m) { muted = m; try { localStorage.setItem('mushikago_mute', m ? '1' : '0'); } catch (e) { } if (master) master.gain.value = m ? 0 : 1; }

  function tone({ type = 'square', f = 440, f2 = null, t = 0, dur = .1, vol = .1, out = sfxGain, vib = 0, buzz = 0, attack = .005 }) {
    if (!ac) return; const now = ac.currentTime + t;
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, now);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
    if (vib || buzz) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = buzz || vib; lg.gain.value = buzz ? f * .25 : f * .03; l.connect(lg); lg.connect(o.frequency); l.start(now); l.stop(now + dur + .05); }
    g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(vol, now + attack); g.gain.exponentialRampToValueAtTime(.0008, now + dur);
    o.connect(g); g.connect(out); o.start(now); o.stop(now + dur + .05);
  }
  function noise({ t = 0, dur = .2, vol = .2, f = 1200, f2 = null, q = 1, type = 'bandpass' }) {
    if (!ac) return; const now = ac.currentTime + t;
    const s = ac.createBufferSource(); s.buffer = noiseBuf; const bf = ac.createBiquadFilter(); bf.type = type; bf.frequency.setValueAtTime(f, now); bf.Q.value = q;
    if (f2) bf.frequency.exponentialRampToValueAtTime(f2, now + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(.0008, now + dur);
    s.connect(bf); bf.connect(g); g.connect(sfxGain); s.start(now); s.stop(now + dur + .05);
  }

  // ---- キャラクターごとの声 ----
  const VOICES = {
    kagura: { type: 'square', f: 620, v: .08, dur: .045, vol: .05, rate: 34 },
    gotetsu: { type: 'sawtooth', f: 125, v: .05, dur: .09, vol: .07, rate: 62 },
    hayate: { type: 'triangle', f: 880, v: .3, dur: .035, vol: .13, rate: 24 },
    beni: { type: 'sine', f: 1080, v: .1, dur: .06, vol: .12, rate: 40, vib: 9 },
    tsumugi: { type: 'triangle', f: 400, v: .04, dur: .08, vol: .13, rate: 46, vib: 6 },
    jin: { type: 'square', f: 290, v: .06, dur: .055, vol: .04, rate: 38, buzz: 70 },
    kurogane: { type: 'sawtooth', f: 210, v: .25, dur: .05, vol: .06, rate: 28 },
    oozuchi: { type: 'sawtooth', f: 82, v: .12, dur: .1, vol: .08, rate: 50, buzz: 28 },
    garan: { type: 'square', f: 105, v: .03, dur: .09, vol: .05, rate: 56 },
    zanba: { type: 'sawtooth', f: 160, v: .05, dur: .08, vol: .07, rate: 50, buzz: 95 },
    soldier: { type: 'square', f: 360, v: .15, dur: .04, vol: .04, rate: 34 },
    nar: { type: 'sine', f: 520, v: .02, dur: .03, vol: .05, rate: 38 },
  };
  function blip(key) {
    const v = VOICES[key] || VOICES.soldier;
    tone({ type: v.type, f: v.f * (1 + (Math.random() * 2 - 1) * v.v), dur: v.dur, vol: v.vol, vib: v.vib, buzz: v.buzz });
  }
  const voiceRate = key => (VOICES[key] || VOICES.soldier).rate;

  // ---- 効果音 ----
  const SFX = {
    cursor: () => tone({ type: 'square', f: 1400, dur: .025, vol: .025 }),
    select: () => { tone({ type: 'square', f: 880, dur: .05, vol: .05 }); tone({ type: 'square', f: 1320, t: .05, dur: .06, vol: .05 }); },
    cancel: () => tone({ type: 'square', f: 600, f2: 300, dur: .08, vol: .05 }),
    step: () => noise({ dur: .03, vol: .05, f: 2500, q: 2 }),
    swing: () => noise({ dur: .14, vol: .18, f: 900, f2: 3500, q: .8 }),
    hit: () => { noise({ dur: .16, vol: .45, f: 700, q: .7 }); tone({ type: 'square', f: 160, f2: 60, dur: .12, vol: .14 }); },
    crit: () => { noise({ dur: .35, vol: .6, f: 400, f2: 3000, q: .5 }); tone({ type: 'sawtooth', f: 220, f2: 40, dur: .3, vol: .18 }); tone({ type: 'square', f: 1760, dur: .1, vol: .05, t: .02 }); },
    critCharge: () => { for (let i = 0; i < 4; i++) tone({ type: 'square', f: 600 + i * 300, t: i * .05, dur: .05, vol: .05 }); },
    miss: () => noise({ dur: .22, vol: .18, f: 2400, f2: 600, q: 2 }),
    nodmg: () => tone({ type: 'triangle', f: 1800, f2: 1600, dur: .12, vol: .1 }),
    silk: () => tone({ type: 'sine', f: 1600, f2: 400, dur: .25, vol: .08 }),
    acid: () => { noise({ dur: .3, vol: .3, f: 1600, q: .6 }); tone({ type: 'sawtooth', f: 90, dur: .2, vol: .08 }); },
    death: () => { tone({ type: 'square', f: 440, f2: 55, dur: .7, vol: .09 }); noise({ dur: .5, vol: .15, f: 500, f2: 100, q: .5, t: .1 }); },
    heal: () => [0, 4, 7, 12, 16].forEach((n, i) => tone({ type: 'sine', f: 660 * 2 ** (n / 12), t: i * .06, dur: .25, vol: .08 })),
    levelup: () => [0, 4, 7, 12, 7, 12, 16, 19].forEach((n, i) => tone({ type: 'square', f: 523 * 2 ** (n / 12), t: i * .07, dur: .12, vol: .05 })),
    stat: () => tone({ type: 'square', f: 1046, dur: .06, vol: .05 }),
    phaseP: () => [0, 7, 12].forEach((n, i) => tone({ type: 'square', f: 392 * 2 ** (n / 12), t: i * .09, dur: .18, vol: .06 })),
    phaseE: () => [0, 1, 0, -6].forEach((n, i) => tone({ type: 'sawtooth', f: 220 * 2 ** (n / 12), t: i * .1, dur: .2, vol: .06 })),
    recruit: () => [0, 4, 7, 11, 12].forEach((n, i) => tone({ type: 'triangle', f: 523 * 2 ** (n / 12), t: i * .09, dur: .3, vol: .12 })),
    win: () => [0, 4, 7, 12, 12, 16, 19, 24].forEach((n, i) => tone({ type: 'square', f: 392 * 2 ** (n / 12), t: i * .11, dur: .2, vol: .06 })),
    lose: () => [0, -2, -3, -7].forEach((n, i) => tone({ type: 'triangle', f: 330 * 2 ** (n / 12), t: i * .3, dur: .5, vol: .12 })),
  };
  function sfx(n) { if (SFX[n]) SFX[n](); }

  // ---- BGM：ちいさな音楽シーケンサ ----
  // 文字列の各トークン：音名(例 D4) / '-' 伸ばし / '.' 休符
  const N = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  const midi = s => { const m = s.match(/^([A-G]#?)(\d)$/); return m ? 12 * (+m[2] + 1) + N[m[1]] : null; };
  const SONGS = {
    title: { bpm: 84, tracks: [
      { type: 'triangle', vol: .22, seq: 'D3 - - - A2 - - - A#2 - - - F2 - - - G2 - - - D3 - - - A2 - - - A2 - - -' },
      { type: 'square', vol: .045, seq: 'D5 - - E5 F5 - A5 - G5 - F5 - E5 - - - D5 - - F5 E5 - D5 - C#5 - - - A4 - - -' },
      { type: 'sine', vol: .06, seq: 'D4 F4 A4 F4 D4 F4 A4 F4 D4 F4 A#4 F4 D4 F4 A#4 F4 D4 G4 A#4 G4 D4 F4 A4 F4 C#4 E4 A4 E4 C#4 E4 A4 E4' },
    ] },
    map: { bpm: 112, tracks: [
      { type: 'triangle', vol: .24, seq: 'D3 . D3 . A2 . D3 . C3 . C3 . G2 . C3 . A#2 . A#2 . F2 . A#2 . A2 . A2 . C#3 . E3 .' },
      { type: 'square', vol: .04, seq: 'D5 - - A4 D5 E5 F5 - E5 - - C5 D5 - G4 - F4 - G4 A4 A#4 - D5 - C#5 - - - - - . .' },
      { type: 'square', vol: .02, seq: 'A4 . F4 . A4 . F4 . G4 . E4 . G4 . E4 . F4 . D4 . F4 . D4 . E4 . C#4 . E4 . A4 .' },
    ] },
    enemy: { bpm: 120, tracks: [
      { type: 'sawtooth', vol: .1, seq: 'E2 E2 . E2 F2 . E2 . E2 E2 . E2 G2 . F#2 . E2 E2 . E2 F2 . E2 . C3 B2 . A2 G2 . F2 .' },
      { type: 'square', vol: .035, seq: 'E4 - - - F4 - E4 - B4 - - - A4 - G4 - E4 - - - F4 - G4 - A4 - G4 - F4 - - -' },
    ] },
    battle: { bpm: 150, tracks: [
      { type: 'triangle', vol: .26, seq: 'A2 A2 A3 A2 A2 A3 A2 A3 F2 F2 F3 F2 G2 G2 G3 G2' },
      { type: 'square', vol: .04, seq: 'A4 . C5 . E5 - D5 C5 . . . . B4 . G4 .' },
    ] },
    boss: { bpm: 140, tracks: [
      { type: 'sawtooth', vol: .1, seq: 'D2 D2 D3 D2 D#2 D#2 D#3 D#2 D2 D2 D3 D2 C#2 C#2 C#3 A1' },
      { type: 'square', vol: .045, seq: 'D5 - A4 - D#5 - D5 - C5 - A#4 - A4 - - -' },
      { type: 'noise', vol: .05, seq: 'x . . . x . x . x . . . x . x x' },
    ] },
    clear: { bpm: 100, loop: false, tracks: [
      { type: 'square', vol: .05, seq: 'G4 C5 E5 G5 - - E5 G5 C6 - - - - - - -' },
      { type: 'triangle', vol: .2, seq: 'C3 - - - - - - - C3 - - - - - - -' },
    ] },
  };
  function playBgm(name) {
    if (bgmName === name) return; stopBgm(); if (!ac || !SONGS[name]) return; bgmName = name;
    const song = SONGS[name]; const tracks = song.tracks.map(t => ({ ...t, notes: t.seq.split(/\s+/) }));
    const len = Math.max(...tracks.map(t => t.notes.length)); const step = 60 / song.bpm / 2;
    let i = 0, next = ac.currentTime + .1;
    const sched = () => {
      while (next < ac.currentTime + .25) {
        if (song.loop === false && i >= len) { clearInterval(bgmTimer); bgmTimer = null; return; }
        tracks.forEach(t => {
          const tok = t.notes[i % t.notes.length]; if (!tok || tok === '.' || tok === '-') return;
          let n = 1; while (t.notes[(i + n) % t.notes.length] === '-' && n < 16) n++;
          const t0 = next - ac.currentTime;
          if (t.type === 'noise') { noiseBgm(t0, t.vol); return; }
          const m = midi(tok); if (m == null) return;
          tone({ type: t.type, f: 440 * 2 ** ((m - 69) / 12), t: t0, dur: step * n * .95, vol: t.vol, out: bgmGain, attack: .01 });
        });
        i++; next += step;
      }
    };
    sched(); bgmTimer = setInterval(sched, 60);
  }
  function noiseBgm(t, vol) { if (!ac) return; const now = ac.currentTime + t; const s = ac.createBufferSource(); s.buffer = noiseBuf; const g = ac.createGain(); const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 5000; g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(.0008, now + .06); s.connect(f); f.connect(g); g.connect(bgmGain); s.start(now); s.stop(now + .08); }
  function stopBgm() { if (bgmTimer) clearInterval(bgmTimer); bgmTimer = null; bgmName = null; }

  return { init, blip, voiceRate, sfx, playBgm, stopBgm, setMute, get muted() { return muted; } };
})();
