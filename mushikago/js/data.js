// 蟲籠戦記 — ゲームデータ（地形・職種・キャラクター・ステージ・会話）
const COLS = 12, ROWS = 15;

// 地形：移動コスト(歩行/重甲/飛行)・回避・防御。飛行ユニットは地形の回避/防御を受けない
const TERRAIN = {
  '.': { name: '土', cost: [1, 1, 1], avo: 0, def: 0 },
  'g': { name: '草むら', cost: [2, 3, 1], avo: 20, def: 1 },
  'r': { name: '小石', cost: [2, 3, 1], avo: 10, def: 2 },
  'h': { name: '石段', cost: [2, 2, 1], avo: 5, def: 1, high: true },
  'w': { name: '水たまり', cost: [99, 99, 1], avo: 0, def: 0 },
  '#': { name: 'レンガ', cost: [99, 99, 99], avo: 0, def: 0 },
  'J': { name: 'ジョウロ', cost: [99, 99, 99], avo: 0, def: 0 },
  'f': { name: '花', cost: [1, 1, 1], avo: 10, def: 0, heal: .2 },
  'm': { name: 'ぬかるみ', cost: [3, 4, 1], avo: -10, def: 0 },
  '=': { name: '小枝の橋', cost: [1, 1, 1], avo: 0, def: 0 },
  'S': { name: '蜂の詰所', cost: [1, 1, 1], avo: 20, def: 3, heal: .2, seize: true },
};
const MT_INDEX = { foot: 0, heavy: 1, fly: 2 };

// 武器系統：三すくみ 顎＞甲＞針＞顎 / 糸は飛行に特効 / 酸は重甲に特効 / 蜜は回復
const WTYPE = {
  jaw: { name: '顎', color: '#e8c050' },
  shell: { name: '甲', color: '#c08050' },
  sting: { name: '針', color: '#e05050' },
  silk: { name: '糸', color: '#e0e0f0' },
  acid: { name: '酸', color: '#a0e050' },
  honey: { name: '蜜', color: '#f0b030' },
};
const BEATS = { jaw: 'shell', shell: 'sting', sting: 'jaw' };
const triangle = (a, b) => BEATS[a] === b ? 1 : BEATS[b] === a ? -1 : 0;

// 職種
const CLASSES = {
  princess: { name: '鎌姫', mt: 'foot', mov: 5, w: 'jaw', rng: [1, 1], arm: { name: '双鎌', mt: 5, hit: 85, crit: 10 }, desc: '顎系統。甲に強く、針に弱い。倒れると敗北。' },
  heavy: { name: '重甲兵', mt: 'heavy', mov: 4, w: 'shell', rng: [1, 1], arm: { name: '大角', mt: 7, hit: 75, crit: 0 }, desc: '甲系統。硬いが鈍足。草むらが苦手。酸に弱い。' },
  flier: { name: '翔兵', mt: 'fly', mov: 7, w: 'jaw', rng: [1, 1], arm: { name: '噛み顎', mt: 4, hit: 90, crit: 5 }, desc: '飛行。地形を無視して飛ぶが、地形効果を得られず糸に弱い。' },
  healer: { name: '蜜術士', mt: 'fly', mov: 5, w: 'honey', rng: [1, 1], arm: { name: '甘露', mt: 10, hit: 100, crit: 0 }, desc: '隣の仲間を蜜で癒す。戦えない。飛行。' },
  weaver: { name: '糸繰り', mt: 'foot', mov: 5, w: 'silk', rng: [1, 2], arm: { name: '絡め糸', mt: 4, hit: 80, crit: 0 }, desc: '射程1-2。飛行に特効。当てた敵を縛り動きを封じる。' },
  wasp: { name: '針兵', mt: 'fly', mov: 6, w: 'sting', rng: [1, 1], arm: { name: '毒針', mt: 5, hit: 80, crit: 10 }, desc: '針系統・飛行。顎に強く、甲に弱い。' },
  bomber: { name: '爆砲兵', mt: 'foot', mov: 4, w: 'acid', rng: [1, 2], arm: { name: '噴射酸', mt: 5, hit: 70, crit: 0 }, desc: '射程1-2。重甲に特効。命中はやや低い。' },
  // 敵専用
  ant: { name: 'アリ兵', mt: 'foot', mov: 5, w: 'jaw', rng: [1, 1], arm: { name: '大顎', mt: 4, hit: 80, crit: 0 } },
  pill: { name: '丸甲兵', mt: 'heavy', mov: 3, w: 'shell', rng: [1, 1], arm: { name: '体当たり', mt: 6, hit: 70, crit: 0 } },
  bee: { name: '蜂兵', mt: 'fly', mov: 6, w: 'sting', rng: [1, 1], arm: { name: '針', mt: 4, hit: 80, crit: 5 } },
  acidS: { name: '酸兵', mt: 'foot', mov: 4, w: 'acid', rng: [1, 2], arm: { name: '酸', mt: 4, hit: 70, crit: 0 } },
  spiderS: { name: '狩り蜘蛛', mt: 'foot', mov: 5, w: 'silk', rng: [1, 2], arm: { name: '投げ糸', mt: 4, hit: 75, crit: 0 } },
  centi: { name: '大百足', mt: 'foot', mov: 4, w: 'sting', rng: [1, 1], arm: { name: '毒牙', mt: 7, hit: 80, crit: 10 } },
  stag: { name: '鍬形将', mt: 'heavy', mov: 4, w: 'jaw', rng: [1, 1], arm: { name: '大鋏', mt: 8, hit: 80, crit: 5 } },
  hornet: { name: '蜂将軍', mt: 'fly', mov: 6, w: 'sting', rng: [1, 1], arm: { name: '大毒針', mt: 9, hit: 85, crit: 15 } },
};

// キャラクター（名前・種族・顔・声・スプライト・初期能力・成長率）
const CHARS = {
  kagura: { name: 'カグラ', sp: 'オオカマキリ', cls: 'princess', face: 'kagura', voice: 'kagura', spr: 'mantis', lord: true, lv: 1, s: [20, 6, 8, 9, 7, 4], g: [70, 50, 55, 55, 45, 30] },
  gotetsu: { name: 'ゴウテツ', sp: 'カブトムシ', cls: 'heavy', face: 'gotetsu', voice: 'gotetsu', spr: 'rhino', lv: 3, s: [26, 8, 4, 2, 3, 9], g: [80, 45, 30, 20, 25, 45] },
  hayate: { name: 'ハヤテ', sp: 'シオカラトンボ', cls: 'flier', face: 'hayate', voice: 'hayate', spr: 'dragonfly', lv: 2, s: [17, 5, 7, 11, 5, 3], g: [60, 40, 50, 65, 40, 20] },
  beni: { name: 'ベニ', sp: 'ナナホシテントウ', cls: 'healer', face: 'beni', voice: 'beni', spr: 'ladybug', lv: 1, s: [17, 1, 5, 7, 9, 3], g: [55, 35, 40, 45, 60, 25] },
  tsumugi: { name: 'ツムギ', sp: 'ジョロウグモ', cls: 'weaver', face: 'tsumugi', voice: 'tsumugi', spr: 'jorou', lv: 4, s: [19, 6, 9, 8, 4, 3], g: [55, 45, 55, 45, 30, 25] },
  jin: { name: 'ジン', sp: 'アシナガバチ', cls: 'wasp', face: 'jin', voice: 'jin', spr: 'wasp', lv: 5, s: [21, 8, 8, 11, 3, 4], g: [60, 50, 45, 50, 25, 25] },
  kurogane: { name: 'クロガネ', sp: 'ミイデラゴミムシ', cls: 'bomber', face: 'kurogane', voice: 'kurogane', spr: 'bombardier', lv: 5, s: [21, 7, 6, 5, 2, 6], g: [70, 55, 40, 30, 20, 35] },
  // ボス
  oozuchi: { name: 'オオズチ', sp: 'トビズムカデ', cls: 'centi', face: 'oozuchi', voice: 'oozuchi', spr: 'centipede', boss: true, lv: 5, s: [28, 8, 6, 6, 3, 5] },
  garan: { name: 'ガラン', sp: 'ミヤマクワガタ', cls: 'stag', face: 'garan', voice: 'garan', spr: 'stag', boss: true, lv: 8, s: [32, 10, 7, 5, 4, 9] },
  zanba: { name: 'ザンバ', sp: 'オオスズメバチ', cls: 'hornet', face: 'zanba', voice: 'zanba', spr: 'hornet', boss: true, lv: 12, s: [42, 13, 11, 12, 7, 8] },
};
// 雑兵テンプレート（Lv1基準）
const GENERIC = {
  ant: { name: 'アリ兵', sp: 'クロアリ', cls: 'ant', face: 'ant', voice: 'soldier', spr: 'ant', s: [15, 5, 3, 5, 0, 3] },
  pill: { name: '丸甲兵', sp: 'ダンゴムシ', cls: 'pill', face: 'pill', voice: 'soldier', spr: 'pill', s: [19, 6, 2, 1, 0, 8] },
  bee: { name: '蜂兵', sp: 'キイロスズメバチ', cls: 'bee', face: 'bee', voice: 'soldier', spr: 'bee', s: [14, 5, 6, 9, 2, 2] },
  acid: { name: '酸兵', sp: 'ゴミムシ', cls: 'acidS', face: 'acid', voice: 'soldier', spr: 'acid', s: [15, 5, 5, 4, 0, 3] },
  spider: { name: '狩り蜘蛛', sp: 'コモリグモ', cls: 'spiderS', face: 'spider', voice: 'soldier', spr: 'spider', s: [16, 5, 6, 7, 1, 3] },
};
const STAT_KEYS = ['mhp', 'str', 'skl', 'spd', 'lck', 'def'];
const STAT_NAMES = { mhp: 'HP', str: '力', skl: '技', spd: '速', lck: '運', def: '守' };

// 支援（隣にいると命中が上がる絆）
const BONDS = [['kagura', 'gotetsu'], ['hayate', 'beni'], ['tsumugi', 'jin'], ['kagura', 'hayate'], ['gotetsu', 'kurogane']];

// 名のある仲間の最期の言葉
const DEATH_LINES = {
  kagura: 'ごめんなさい、父上……みんな……。庭を……守れ、なかった……',
  gotetsu: '姫様……ワシは、先に王のもとへ……。どうか、振り返らずに……',
  hayate: 'へへ……ドジっちまった……。姫さん……空は、あんたに……',
  beni: 'ごめんね……もう、治してあげられない……。みんな、生きて……',
  tsumugi: 'あら……糸が、切れちゃった……。借りは……返せた、かしら……',
  jin: '群れを離れて……最後に、帰る場所を……見つけた、のにな……',
  kurogane: 'ちくしょう……最後は、ドカンと……いきたかったぜ……',
  oozuchi: 'ば、馬鹿な……強い方に、ついたはず……なのにィ……',
  garan: '……見事。だが、ザンバ様は……もっと遠くを、見ておられる……',
  zanba: '……見事だ、小さき鎌よ。……これが、王の……器、か……',
};

// ステージ
const STAGES = [
  {
    title: '第一章 草むらの夜明け', goal: 'rout', goalText: '敵を全滅させよ', bgm: 'map',
    map: [
      'gg..rhhhr.gg',
      'g...ghhhg..g',
      '..r..g.g..r.',
      '.g..g...g.g.',
      'gg.www..gg..',
      'g..wwwg...f.',
      '..g.ww..r.gg',
      '.r..g...g...',
      'gg....ggg.r.',
      '..g.r....g..',
      '.f..gg.r..g.',
      'g...g....gg.',
      'gg.r...g...g',
      '..g..f...r..',
      '.g..g..g..g.',
    ],
    start: [[5, 13], [6, 13], [4, 14], [6, 14], [5, 14], [7, 13], [4, 13]],
    enemies: [
      { c: 'oozuchi', x: 6, y: 1, ai: 'hold' },
      { g: 'ant', lv: 1, x: 3, y: 7, ai: 'charge' },
      { g: 'ant', lv: 1, x: 8, y: 7, ai: 'charge' },
      { g: 'ant', lv: 2, x: 1, y: 3, ai: 'range' },
      { g: 'ant', lv: 2, x: 10, y: 3, ai: 'range' },
      { g: 'ant', lv: 2, x: 7, y: 2, ai: 'range' },
      { g: 'pill', lv: 2, x: 5, y: 3, ai: 'range' },
      { g: 'bee', lv: 1, x: 9, y: 5, ai: 'range' },
    ],
    reinf: [
      { turn: 4, units: [{ g: 'ant', lv: 1, x: 11, y: 9, ai: 'charge' }], line: ['soldier', '援軍だ！ 回り込め！'] },
      { turn: 6, units: [{ g: 'bee', lv: 2, x: 11, y: 0, ai: 'charge' }] },
    ],
    intro: [
      ['nar', '人間たちが去って、三度目の夏。'],
      ['nar', '主を失った廃屋の庭は、いつしか蟲たちの国となっていた。'],
      ['nar', '庭のすべての命をうるおす「ジョウロの泉」。その泉を守ってきたカマキリの王は――'],
      ['nar', '昨夜、オオスズメバチの将軍ザンバの裏切りによって、討たれた。'],
      ['gotetsu', '姫様、ここまで来れば一息つけましょう。……傷は、痛みますか。'],
      ['kagura', '平気よ、ゴウテツ。痛いのは……父上を置いて逃げた、この胸のほう。'],
      ['hayate', 'へへっ、湿っぽいのはナシだぜ姫さん！ 生きてりゃ取り返せる。オレの翅に誓ってな！'],
      ['beni', 'ハ、ハヤテくん、声が大きいよ……！ 追っ手に聞こえちゃう……'],
      ['oozuchi', '……もう聞こえているぞォ。カマキリの小娘ェ。'],
      ['oozuchi', '将軍ザンバ様のご命令だ。王の血は一滴残らず、この草むらで絶やせとなァ。'],
      ['kagura', '大百足のオオズチ……！ 父上の門番だったお前まで、ザンバに！'],
      ['oozuchi', '強い方につく。それが庭の掟よォ。……喰らえ、者ども！'],
      ['gotetsu', '姫様、お下がりを。ムカデの毒針ごとき、ワシの甲殻は通しませぬ。'],
      ['kagura', 'いいえ、一緒に戦う。――みんな、生きてこの夜を越えるわよ！'],
      ['nar', '【心得】顎は甲に、甲は針に、針は顎に強い。有利なら命中+15・威力+2。'],
      ['nar', '【心得】カグラが倒れれば全てが終わる。倒れた仲間は、二度と戻らない。'],
    ],
    outro: [
      ['kagura', '……終わった、の？'],
      ['gotetsu', 'ええ。ですが休む暇はありませぬ。ザンバの手勢は、庭の至るところに。'],
      ['hayate', 'なあ姫さん。水たまりの向こうに「糸の魔女」って呼ばれてるクモがいるらしいぜ。'],
      ['beni', 'ジョロウグモのツムギさん……。昔、王様に命を救われたって、聞いたことがあります。'],
      ['kagura', '行きましょう。仲間が要る。父上が守ったこの庭を、取り戻すために。'],
    ],
    bossLines: { oozuchi: ['oozuchi', '小娘ェ……王とおんなじ目で睨みやがってェ！'] },
  },
  {
    title: '第二章 小枝の橋', goal: 'seize', goalText: 'カグラで蜂の詰所を制圧せよ', bgm: 'map', join: ['tsumugi'],
    map: [
      '#r.g.hSh.g.#',
      '#..g.hhh.r.#',
      'g.r..g.g..gg',
      '..g.r...g...',
      '.g...gg..r.g',
      'wwwww==wwwww',
      'wwwww==wwwww',
      'g..r....g..f',
      '.g...g.r..g.',
      '..rg...g..r.',
      'g...f....g..',
      '.gg..r.g...g',
      '...g.....r..',
      '.r...gg.g...',
      'g..f.....g.g',
    ],
    start: [[5, 12], [6, 12], [4, 13], [6, 13], [7, 13], [5, 13], [4, 12]],
    enemies: [
      { c: 'garan', x: 6, y: 0, ai: 'hold' },
      { c: 'jin', x: 9, y: 9, ai: 'range', talk: 'jin', team: 'e', spare: 'kagura' },
      { g: 'ant', lv: 3, x: 5, y: 4, ai: 'range' },
      { g: 'ant', lv: 3, x: 6, y: 4, ai: 'range' },
      { g: 'pill', lv: 3, x: 6, y: 3, ai: 'range' },
      { g: 'acid', lv: 3, x: 3, y: 2, ai: 'range' },
      { g: 'acid', lv: 3, x: 8, y: 2, ai: 'range' },
      { g: 'bee', lv: 3, x: 1, y: 8, ai: 'charge' },
      { g: 'bee', lv: 3, x: 10, y: 4, ai: 'range' },
      { g: 'ant', lv: 3, x: 2, y: 3, ai: 'range' },
      { g: 'ant', lv: 2, x: 9, y: 3, ai: 'range' },
    ],
    reinf: [
      { turn: 3, units: [{ g: 'bee', lv: 3, x: 0, y: 7, ai: 'charge' }, { g: 'bee', lv: 3, x: 11, y: 7, ai: 'charge' }], line: ['soldier', '空から回り込め！ 姫を逃がすな！'] },
      { turn: 6, units: [{ g: 'ant', lv: 3, x: 0, y: 2, ai: 'charge' }, { g: 'ant', lv: 3, x: 11, y: 2, ai: 'charge' }] },
    ],
    intro: [
      ['nar', '庭の真ん中に広がる大きな水たまり。その上に一本だけ、小枝の橋がかかっている。'],
      ['tsumugi', 'ふふ……ずいぶん可愛らしいお姫様が来たこと。'],
      ['kagura', 'あなたがツムギね。お願い、力を貸して。'],
      ['tsumugi', '先代には、巣ごと救ってもらった借りがあるの。……いいわ、返してあげる。'],
      ['tsumugi', '空を飛ぶ子たちは、わたしの糸によく絡むのよ。敵も、味方もね。覚えておいて？'],
      ['garan', '橋の向こうから声がすると思えば……カマキリの残党か。'],
      ['garan', '我はミヤマクワガタのガラン。ザンバ様の命により、この詰所は通さぬ。'],
      ['gotetsu', 'ガラン……！ 姫様、奴の大鋏はワシの甲殻をも砕きます。正面からはなりませぬ。'],
      ['jin', '（……あれが、王の娘か）'],
      ['nar', '【心得】ガランを倒し、カグラを詰所に立たせて「制圧」すれば勝利。'],
      ['nar', '【心得】敵の中に、迷いを抱えた者がいる。カグラで隣に立ち「話す」を選べば……。'],
    ],
    outro: [
      ['kagura', 'ガランの最後の言葉……ザンバは、何を見ているの？'],
      ['tsumugi', '泉よ。ジョウロの泉をせき止めて、水を握る。庭じゅうの命を、自分のものにする気ね。'],
      ['jin', '急いだほうがいい。雨が来る前に、奴は泉を塞ぐつもりだ。'],
      ['hayate', '上等だ！ ぶっ飛ばしに行こうぜ、姫さん！'],
      ['gotetsu', '……王よ。姫様は、立派に戦っておられますぞ。'],
    ],
    bossLines: { garan: ['garan', 'その鎌で我が大鋏を越えられるか。来い！'] },
  },
  {
    title: '終章 ジョウロの泉', goal: 'boss', goalText: '将軍ザンバを倒せ', bgm: 'boss', join: ['kurogane'], rain: true,
    map: [
      'Jww.ghhhg.ww',
      'Jw..ghhhg..w',
      'JJ.r..g..r.#',
      'w..g.ff.g..w',
      '.g..r..r..g.',
      '..gg.mm.gg..',
      '.r..mmmm..r.',
      'g...g..g...g',
      '.g.r....r.g.',
      '..g..ww..g..',
      'g...www...g.',
      '.r...ww..r..',
      '..g.....g...',
      'g...r..r...g',
      '.g..g..g..g.',
    ],
    start: [[5, 13], [6, 13], [4, 14], [6, 14], [7, 14], [3, 13], [8, 13]],
    enemies: [
      { c: 'zanba', x: 6, y: 1, ai: 'range', wake: 6 },
      { g: 'bee', lv: 5, x: 4, y: 1, ai: 'range' },
      { g: 'bee', lv: 5, x: 8, y: 1, ai: 'range' },
      { g: 'spider', lv: 4, x: 2, y: 4, ai: 'range' },
      { g: 'spider', lv: 4, x: 9, y: 4, ai: 'range' },
      { g: 'acid', lv: 4, x: 5, y: 4, ai: 'range' },
      { g: 'acid', lv: 4, x: 6, y: 4, ai: 'range' },
      { g: 'pill', lv: 5, x: 3, y: 6, ai: 'range' },
      { g: 'pill', lv: 5, x: 8, y: 6, ai: 'range' },
      { g: 'ant', lv: 5, x: 2, y: 8, ai: 'charge' },
      { g: 'ant', lv: 5, x: 9, y: 8, ai: 'charge' },
      { g: 'ant', lv: 4, x: 5, y: 7, ai: 'charge' },
    ],
    reinf: [
      { turn: 3, units: [{ g: 'bee', lv: 4, x: 0, y: 7, ai: 'charge' }, { g: 'bee', lv: 4, x: 11, y: 7, ai: 'charge' }], line: ['zanba', '翼ある者どもよ、雨を裂いて飛べ。'] },
      { turn: 5, units: [{ g: 'spider', lv: 4, x: 0, y: 4, ai: 'charge' }, { g: 'spider', lv: 4, x: 11, y: 4, ai: 'charge' }] },
      { turn: 7, units: [{ g: 'bee', lv: 5, x: 0, y: 10, ai: 'charge' }, { g: 'bee', lv: 5, x: 11, y: 10, ai: 'charge' }], line: ['zanba', 'まだ立つか。……面白い。'] },
    ],
    intro: [
      ['nar', '雨が降り始めた。ジョウロの泉は、もう目の前だ。'],
      ['kurogane', 'おうおうおう！ アンタらが王の姫さん一行か！'],
      ['kagura', 'あなたは……？'],
      ['kurogane', 'ミイデラゴミムシのクロガネ！ 泉のそばで暮らしてたが、ザンバの野郎に住処を潰されてな。'],
      ['kurogane', '尻から出る熱い酸で、硬ェ甲羅だろうが溶かしてやらァ！ 仲間に入れてくれ！'],
      ['kagura', '……歓迎するわ、クロガネ。'],
      ['zanba', '来たか、王の遺児よ。'],
      ['zanba', '雨は良い。翅が重くなるのは、お前たちの飛ぶ仲間も同じこと。'],
      ['kagura', 'ザンバ……！ どうして父上を裏切ったの！'],
      ['zanba', '裏切りではない。庭は強き者が治める。それだけのことだ。'],
      ['zanba', 'さあ、泉の前で決めようではないか。この庭の、次の王を。'],
      ['nar', '【心得】雨：飛行する者は移動-1・命中-10。将軍ザンバを倒せば勝利。'],
      ['nar', '【心得】狩り蜘蛛の糸は、飛ぶ者にとって命取りだ。'],
    ],
    outro: [
      ['kagura', '父上……泉を、取り戻しました。'],
      ['gotetsu', '王も、きっと誇りに思っておられます。'],
      ['beni', '雨……止んだね。'],
      ['hayate', 'へへっ、見ろよ！ 虹だぜ、姫さん！'],
      ['tsumugi', '借りは返したわ。……でも、もう少し付き合ってあげる。'],
      ['jin', '帰る巣か。……悪くない。'],
      ['kurogane', 'よっしゃあ！ 祝いの一発、ドカンといくかァ！'],
      ['nar', '雨上がりの庭に、虹がかかった。'],
      ['nar', 'だが、カマキリの姫の戦いは、まだ始まったばかりである――'],
      ['nar', '『蟲籠戦記』試作版 ―完― 遊んでくれて、ありがとう！'],
    ],
    bossLines: { zanba: ['zanba', '王の遺児よ。お前の鎌では、この庭は守れぬ。'] },
    special: { 'kagura:zanba': [['kagura', 'ザンバ！ 父上の仇――ここで討つ！'], ['zanba', '来い、小さき鎌。'] ] },
  },
];

const TALKS = {
  jin: [
    ['kagura', 'あなた、ザンバの兵じゃないわね。目が違う。'],
    ['jin', '……オレはアシナガバチのジン。群れを追われた、ただの雇われ針だ。'],
    ['jin', 'ザンバは言った。王を倒せば、はぐれ者にも巣をくれるとな。'],
    ['kagura', 'そんな約束、ザンバは守らない。あれは誰も信じていない目よ。'],
    ['kagura', '巣が欲しいなら、私が作る。はぐれ者も、弱い者も、みんなが帰れる庭を。'],
    ['jin', '……甘い姫だ。だが――悪くない。この針、預けよう。'],
  ],
};
