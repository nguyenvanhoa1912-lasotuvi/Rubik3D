import { CubeModel, moveSpec, invertSpec, invertAlg, specLabel, randomScramble, tokenize, simplifySpecs, FACES, DEFAULT_SCHEME } from './cube-model.js';
import { CubeView } from './cube-view.js';
import { LEVELS, OLL_LIST, PLL_LIST, F2L_LIST, OLL2_LIST, PLL2_LIST } from './lessons.js';
import { caseSVG, HEX } from './thumbs.js';
import { solveBeginner } from './beginner-solver.js';
import { SCAN_ORDER, rgb2lab, guess, classifyFaces, sampleGrid } from './scanner.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// ---------- Lưu trữ ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem('rubik3d.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('rubik3d.' + k, JSON.stringify(v)); } catch { /* bỏ qua */ } },
};

const settings = Object.assign({ speed: 190, sound: true, vibrate: true, inspect: false }, store.get('settings', {}));
const stats = Object.assign({ 2: [], 3: [], 4: [] }, store.get('stats', {}));

// ---------- Trạng thái ----------
const S = {
  tab: 'play',
  size: 3,
  play: {},
  learn: { model: new CubeModel(3), lesson: null, item: null, practice: false },
  solve: { model: new CubeModel(3), editing: false, paint: 'Y', source: 'random', history: null },
};
for (const n of [2, 3, 4]) S.play[n] = { model: new CubeModel(n), history: [], scramble: '', scrambled: false, running: false, t0: 0, elapsed: 0, moves: 0, scrambling: false };

const view = new CubeView($('#view3d'));
view.duration = settings.speed;

// ---------- Âm thanh / rung ----------
let actx = null;
function click() {
  if (!settings.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const len = 0.03, buf = actx.createBuffer(1, actx.sampleRate * len, actx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4) * 0.35;
    const src = actx.createBufferSource(); src.buffer = buf;
    const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800;
    src.connect(f); f.connect(actx.destination); src.start();
  } catch { /* bỏ qua */ }
}
const buzz = (ms) => { if (settings.vibrate && navigator.vibrate) try { navigator.vibrate(ms); } catch { /* */ } };

// ---------- Toast & pháo giấy ----------
let toastT;
function toast(msg, type = '') {
  const t = $('#toast');
  t.textContent = msg; t.className = 'show ' + type;
  clearTimeout(toastT); toastT = setTimeout(() => (t.className = ''), 2600);
}
function confetti() {
  const cv = $('#confetti'), ctx = cv.getContext('2d');
  const W = (cv.width = cv.clientWidth), H = (cv.height = cv.clientHeight);
  const cols = Object.values(HEX).slice(0, 6);
  const P = Array.from({ length: 90 }, () => ({ x: W / 2, y: H / 2.2, vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 9 - 3, s: 4 + Math.random() * 5, c: cols[(Math.random() * 6) | 0], r: Math.random() * 6 }));
  let f = 0;
  (function tick() {
    ctx.clearRect(0, 0, W, H);
    for (const p of P) { p.x += p.vx; p.y += p.vy; p.vy += 0.28; p.r += 0.2; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6); ctx.restore(); }
    if (++f < 110) requestAnimationFrame(tick); else ctx.clearRect(0, 0, W, H);
  })();
}

// ---------- Thời gian ----------
const fmt = (ms) => {
  if (ms == null || !isFinite(ms)) return '—';
  const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000), c = Math.floor((ms % 1000) / 10);
  return (m ? String(m).padStart(2, '0') + ':' : '00:') + String(s).padStart(2, '0') + '.' + String(c).padStart(2, '0');
};
// Bản ghi: {t: ms thô, p: 0 | 2 (+2 giây) | -1 (DNF), m: số nước, d: ngày, s: chuỗi xáo}
const effT = (r) => (r.p === -1 ? Infinity : r.t + (r.p === 2 ? 2000 : 0));
const fmtR = (r) => (r.p === -1 ? 'DNF' : fmt(effT(r)) + (r.p === 2 ? '+' : ''));
const fmtAvg = (v) => (v === null ? '—' : v === Infinity ? 'DNF' : fmt(v));

function beep(freq = 880, dur = 0.12) {
  if (!settings.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.frequency.value = freq; g.gain.value = 0.12;
    o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + dur);
  } catch { /* bỏ qua */ }
}

function updateHud() {
  const tm = $('#timer');
  if (S.tab === 'play') {
    const p = S.play[S.size];
    if (p.inspecting) {
      const el = (Date.now() - p.insp0) / 1000;
      const left = 15 - el;
      if (el >= 8 && !p.warn8) { p.warn8 = true; beep(660); buzz(40); }
      if (el >= 12 && !p.warn12) { p.warn12 = true; beep(990); buzz(80); }
      if (el >= 17) { inspectionTimeout(p); return; }
      tm.textContent = left > 0 ? Math.ceil(left) + ' giây' : '+2';
      tm.className = 'insp' + (left <= 7 ? ' warn' : '');
      $('#hudMode').textContent = 'Quan sát 15 giây · WCA';
    } else {
      const ms = p.running ? Date.now() - p.t0 : p.elapsed;
      tm.textContent = fmt(ms) + (!p.running && p.lastPen === 2 && p.elapsed ? '+' : '');
      tm.className = p.running ? 'run' : p.elapsed && !p.scrambled ? 'done' : '';
      $('#hudMode').textContent = p.running ? 'Đang tính giờ' : p.scrambled ? 'Sẵn sàng — xoay để bắt đầu' : 'Chơi tự do';
    }
    $('#moveCount').textContent = p.moves;
  } else if (S.tab === 'learn' && TR.active) {
    const ms = TR.running ? Date.now() - TR.t0 : TR.last;
    tm.textContent = fmt(ms || 0);
    tm.className = TR.running ? 'run' : TR.last ? 'done' : '';
    $('#hudMode').textContent = 'Luyện ' + TRAIN_SETS[TR.set].name;
    $('#moveCount').textContent = TR.moves;
  }
}
(function hudLoop() { updateHud(); requestAnimationFrame(hudLoop); })();

// ---------- Tab ----------
function setTab(tab) {
  if (S.tab === tab) return;
  view.finishAll();
  playerStop();
  S.tab = tab;
  $('#app').dataset.tab = tab;
  $$('#bottomNav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  $$('.tab').forEach((t) => t.classList.toggle('on', t.id === 'tab-' + tab));
  enterTab();
}

function enterTab() {
  hidePlayer();
  const tab = S.tab;
  $('#hud').style.visibility = tab === 'play' || (tab === 'learn' && TR.active) ? 'visible' : 'hidden';
  if (tab === 'play') {
    view.setModel(S.play[S.size].model, null);
    view.interactive = true;
    renderScrambleText();
  } else if (tab === 'learn') {
    if (TR.active) view.setModel(TR.model, TRAIN_SETS[TR.set].mask);
    else view.setModel(S.learn.model, S.learn.item ? S.learn.item.mask : null);
    view.interactive = true;
    if (!S.learn.lesson && !TR.active) renderLearnHome();
  } else if (tab === 'solve') {
    view.setModel(S.solve.model, null);
    view.interactive = true;
    warmSolver().catch(() => {});
    renderSolveState();
  } else if (tab === 'stats') {
    view.setModel(S.play[S.size].model, null);
    view.interactive = false;
    renderStats();
  }
}

$$('#bottomNav button').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
$('#btnResetView').addEventListener('click', () => view.resetView());

// ---------- Kích thước ----------
function selectSize(n) {
  S.size = n;
  $$('#sizeSel button').forEach((x) => x.classList.toggle('on', +x.dataset.n === n));
  buildPad();
}
$$('#sizeSel button').forEach((b) =>
  b.addEventListener('click', () => {
    selectSize(+b.dataset.n);
    if (S.tab === 'learn' || S.tab === 'solve') setTab('play');
    else enterTab();
    savePlay();
  })
);

// ---------- Xoay của người dùng ----------
view.onUserTurn = (spec) => {
  spec.label = specLabel(spec, view.model.n);
  if (S.tab === 'play') playMove(spec);
  else if (S.tab === 'learn') {
    playerStop();
    if (TR.active) return trainerMove(spec);
    view.enqueue(spec, { user: true }).then(() => {
      if (S.learn.practice && view.model.isSolvedUpToAUF()) {
        toast('Chính xác! Bạn đã thực hiện đúng công thức 🎉'); confetti(); buzz(60);
      }
    });
    click();
  } else if (S.tab === 'solve') {
    hidePlayer();
    $('#solveResult').innerHTML = '';
    S.solve.source = 'manual';
    view.enqueue(spec, { user: true }).then(() => S.solve.editing && syncEditorFromModel());
    click();
  }
};

const isRotation = (spec, n) => spec.layers.length === n;

function playMove(spec, fromPad) {
  const p = S.play[S.size];
  if (p.scrambling) return;
  // Trong lúc quan sát chỉ được xoay cả khối (x, y, z) — theo luật WCA
  if (p.inspecting && isRotation(spec, S.size)) {
    view.enqueue(spec, { user: true }); click(); return;
  }
  if (p.scrambled && !p.running) {
    if (p.inspecting) {
      const el = (Date.now() - p.insp0) / 1000;
      p.pen = el > 15 ? 2 : 0;
      p.inspecting = false;
      if (p.pen) toast('Quan sát quá 15 giây: +2 giây', 'err');
    } else p.pen = 0;
    p.running = true; p.t0 = Date.now(); p.elapsed = 0;
  }
  p.history.push(spec);
  p.moves++;
  click(); if (fromPad) buzz(8);
  view.enqueue(spec, { user: true }).then(() => checkSolved(p));
}

function addRecord(n, rec) {
  stats[n].unshift(rec);
  stats[n] = stats[n].slice(0, 1000);
  store.set('stats', stats);
}

function inspectionTimeout(p) {
  p.inspecting = false; p.scrambled = false; p.elapsed = 0; p.lastPen = -1;
  addRecord(S.size, { t: 0, p: -1, m: 0, d: Date.now(), s: p.scramble });
  $('#timer').textContent = 'DNF';
  toast('Quá 17 giây quan sát — DNF', 'err'); buzz(200);
  savePlay();
}

function checkSolved(p) {
  if (!p.scrambled || !p.running || !p.model.isSolved() || view.busy) return;
  p.running = false;
  p.elapsed = Date.now() - p.t0;
  p.scrambled = false;
  p.lastPen = p.pen || 0;
  const rec = { t: Math.round(p.elapsed), p: p.pen || 0, m: p.moves, d: Date.now(), s: p.scramble };
  addRecord(S.size, rec);
  const valid = stats[S.size].filter((r) => r.p !== -1);
  const best = valid.length ? Math.min(...valid.map(effT)) : Infinity;
  const isPB = effT(rec) === best && valid.length > 1;
  toast((isPB ? '🏆 KỶ LỤC MỚI! ' : '🎉 Hoàn thành! ') + fmtR(rec) + ' · ' + rec.m + ' nước');
  confetti(); buzz([60, 40, 120]);
  savePlay();
  prefetchScramble();
}

// ---------- Xáo trộn chuẩn ----------
let nextScr = null; // mã xáo random-state chuẩn bị sẵn
function prefetchScramble() {
  if (nextScr) return;
  nextScr = workerCall({ type: 'scramble' }).then((r) => (r && r.scramble ? r.scramble : null)).catch(() => null);
}
async function getScramble(n) {
  if (n === 4) return { scr: randomScramble(4), kind: '40 nước ngẫu nhiên' };
  try {
    const pr = nextScr || workerCall({ type: 'scramble' }).then((r) => r && r.scramble);
    nextScr = null;
    const scr = await Promise.race([pr, new Promise((r) => setTimeout(() => r(null), 12000))]);
    prefetchScramble();
    if (scr) return { scr, kind: n === 3 ? 'WCA · trạng thái ngẫu nhiên' : 'Trạng thái ngẫu nhiên (góc)' };
  } catch { /* dùng dự phòng */ }
  return { scr: randomScramble(n), kind: 'Ngẫu nhiên (dự phòng)' };
}

function renderScrambleText() {
  const p = S.play[S.size];
  $('#scrambleText').textContent = p.scramble || '— Bấm “Xáo trộn” để bắt đầu một lượt tính giờ —';
  $('#scrambleKind').textContent = p.scrKind ? '· ' + p.scrKind : '';
  $('#btnInspect').classList.toggle('on', settings.inspect);
  $('#btnInspect').textContent = '⏱ Quan sát 15s: ' + (settings.inspect ? 'Bật' : 'Tắt');
}

// ---------- Tab Chơi ----------
$('#btnScramble').addEventListener('click', async () => {
  const n = S.size;
  const p = S.play[n];
  if (p.scrambling) return;
  view.finishAll();
  p.scrambling = true;
  Object.assign(p, { history: [], moves: 0, running: false, elapsed: 0, inspecting: false, scrambled: false, lastPen: 0 });
  $('#scrambleText').textContent = 'Đang tạo mã xáo…';
  const { scr, kind } = await getScramble(n);
  p.model.reset(); if (view.model === p.model) view.sync();
  p.scramble = scr; p.scrKind = kind;
  renderScrambleText();
  const specs = tokenize(p.scramble).map((t) => moveSpec(t, n));
  if (view.model === p.model) await view.enqueueAll(specs, { duration: n === 4 ? 45 : 60 });
  else specs.forEach((s) => p.model.applySpec(s));
  p.scrambling = false;
  p.scrambled = true;
  if (settings.inspect) {
    Object.assign(p, { inspecting: true, insp0: Date.now(), warn8: false, warn12: false });
    toast('Quan sát 15 giây — được xoay cả khối, xoay tầng là bắt đầu tính giờ', 'info');
  } else toast('Đã xáo! Đồng hồ chạy khi bạn xoay nước đầu tiên', 'info');
  savePlay();
});
$('#btnUndo').addEventListener('click', () => {
  const p = S.play[S.size];
  if (p.scrambling || !p.history.length) return;
  const s = p.history.pop();
  p.moves = Math.max(0, p.moves - 1);
  view.enqueue(invertSpec(s), { user: true }).then(() => checkSolved(p));
  click();
});
$('#btnResetCube').addEventListener('click', () => {
  const p = S.play[S.size];
  if (p.scrambling) return;
  view.finishAll();
  p.model.reset(); view.sync();
  Object.assign(p, { history: [], moves: 0, running: false, elapsed: 0, scrambled: false, inspecting: false, scramble: '', scrKind: '' });
  renderScrambleText();
  savePlay();
});
$('#btnPad').addEventListener('click', (e) => {
  const on = e.currentTarget.classList.toggle('on');
  $('#pad').classList.toggle('hidden', !on);
  $('#tab-play').classList.toggle('pad-on', on);
  $('#app').classList.toggle('pad-on', on);
  view.resize();
});
$('#btnInspect').addEventListener('click', () => {
  settings.inspect = !settings.inspect;
  store.set('settings', settings);
  renderScrambleText();
});

function padKeys(n) {
  let keys = ['U', "U'", 'U2', 'D', "D'", 'D2', 'R', "R'", 'R2', 'L', "L'", 'L2', 'F', "F'", 'F2', 'B', "B'", 'B2'];
  if (n === 3) keys = keys.concat(['M', "M'", 'E', "E'", 'S', "S'"]);
  if (n === 4) keys = keys.concat(['Rw', "Rw'", 'Uw', "Uw'", 'Fw', "Fw'"]);
  return keys.concat(['x', "x'", 'y', "y'", 'z', "z'"]);
}
function renderPad(el, keys, onKey) {
  el.innerHTML = keys.map((k) => `<button class="padkey ${/^[xyz]/.test(k) ? 'r' : ''}" data-k="${k}">${k}</button>`).join('');
  $$('.padkey', el).forEach((b) => b.addEventListener('click', () => onKey(b.dataset.k)));
}
function buildPad() {
  const n = S.size;
  renderPad($('#pad'), padKeys(n), (k) => { if (S.tab === 'play') playMove(moveSpec(k, n), true); });
}
buildPad();

// ---------- Lưu / khôi phục trạng thái (khi thoát app) ----------
function savePlay() {
  try {
    const cubes = {};
    for (const n of [2, 3, 4]) {
      const p = S.play[n];
      cubes[n] = {
        colors: p.model.colors(),
        hist: p.history.slice(-400).map((s) => s.label || specLabel(s, n)),
        scramble: p.scramble, scrKind: p.scrKind, scrambled: p.scrambled && !p.scrambling,
        running: p.running, runFor: p.running ? Date.now() - p.t0 : 0,
        elapsed: p.elapsed, moves: p.moves, pen: p.pen || 0, lastPen: p.lastPen || 0,
      };
    }
    store.set('play', { size: S.size, cubes });
  } catch { /* bỏ qua */ }
}
function restorePlay() {
  const saved = store.get('play', null);
  if (!saved || !saved.cubes) return;
  for (const n of [2, 3, 4]) {
    const c = saved.cubes[n];
    if (!c) continue;
    const p = S.play[n];
    try {
      p.model.setColors(c.colors);
      p.history = (c.hist || []).map((l) => { try { return moveSpec(l, n); } catch { return null; } }).filter(Boolean);
      Object.assign(p, { scramble: c.scramble || '', scrKind: c.scrKind || '', scrambled: !!c.scrambled, moves: c.moves || 0, elapsed: c.elapsed || 0, pen: c.pen || 0, lastPen: c.lastPen || 0 });
      // Đang giải dở: tiếp tục tính giờ, không tính khoảng thời gian app bị đóng
      if (c.running) { p.running = true; p.t0 = Date.now() - c.runFor; }
    } catch { p.model.reset(); }
  }
  if ([2, 3, 4].includes(saved.size)) selectSize(saved.size);
}
let hiddenAt = 0;
function appPaused() { if (!hiddenAt) hiddenAt = Date.now(); savePlay(); }
function appResumed() {
  if (hiddenAt) {
    // Tạm dừng đồng hồ khi app ở nền
    const gap = Date.now() - hiddenAt;
    for (const n of [2, 3, 4]) {
      const p = S.play[n];
      if (p.running) p.t0 += gap;
      if (p.inspecting) p.insp0 += gap;
    }
    if (TR.running) TR.t0 += gap;
    hiddenAt = 0;
  }
}
document.addEventListener('visibilitychange', () => (document.hidden ? appPaused() : appResumed()));
window.__onPause = appPaused;
window.__onResume = appResumed;
window.addEventListener('pagehide', savePlay);
window.__save = savePlay;

// ---------- Trình phát công thức (dùng cho Học & Giải) ----------
const PL = { specs: [], labels: [], idx: 0, playing: false, start: null, title: '', rate: store.get('plRate', 1) };
const RATES = [0.5, 1, 1.5, 2];
function renderRate() { $('[data-p=rate]').textContent = PL.rate + '×'; }

function showPlayer(title, start, specs, labels, auto) {
  view.finishAll();
  PL.start = start.clone();
  PL.specs = specs; PL.labels = labels; PL.idx = 0; PL.playing = false; PL.title = title; PL.stages = null;
  view.model.copyFrom(PL.start); view.sync();
  $('#playerTitle').textContent = title;
  $('#tokens').innerHTML = labels.map((l, i) => `<span data-i="${i}">${l}</span>`).join('');
  $$('#tokens span').forEach((sp) => sp.addEventListener('click', () => playerSeek(+sp.dataset.i + 1)));
  $('#player').classList.remove('hidden');
  $('#stage').classList.add('has-player');
  renderTokens(); renderRate();
  if (auto) setTimeout(() => playerPlay(), 450);
}
function hidePlayer() {
  playerStop();
  $('#player').classList.add('hidden');
  $('#stage').classList.remove('has-player');
}
function renderTokens() {
  $$('#tokens span').forEach((sp, i) => {
    sp.className = i < PL.idx - 1 ? 'done' : i === PL.idx - 1 ? 'cur' : '';
  });
  const cur = $('#tokens span.cur');
  if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  $('[data-p=play]').textContent = PL.playing ? '⏸' : PL.idx >= PL.specs.length ? '↻' : '▶';
  if (PL.stages) {
    const i = Math.min(PL.idx, PL.specs.length - 1);
    const st = PL.stages.find((s) => i >= s.start && i < s.end) || PL.stages[PL.stages.length - 1];
    $('#playerTitle').textContent = `${st.title} · ${PL.idx}/${PL.specs.length}`;
    $$('.stage-row').forEach((r) => r.classList.toggle('on', +r.dataset.st === PL.stages.indexOf(st)));
  }
}
function playerStop() { PL.playing = false; if ($('[data-p=play]')) renderTokens(); }
async function playerStep() {
  if (PL.idx >= PL.specs.length) return false;
  const s = PL.specs[PL.idx++];
  renderTokens(); click();
  await view.enqueue(s, { duration: settings.speed / PL.rate });
  return true;
}
async function playerBack() {
  if (PL.idx <= 0) return;
  const s = PL.specs[--PL.idx];
  renderTokens(); click();
  await view.enqueue(invertSpec(s), { duration: settings.speed / PL.rate });
}
async function playerPlay() {
  if (PL.playing) return playerStop();
  if (PL.idx >= PL.specs.length) playerReset();
  PL.playing = true; renderTokens();
  while (PL.playing && PL.idx < PL.specs.length) {
    await playerStep();
    await new Promise((r) => setTimeout(r, 70 / PL.rate));
  }
  const finished = PL.idx >= PL.specs.length;
  PL.playing = false; renderTokens();
  if (finished && view.model.isSolvedUpToAUF()) toast('Hoàn tất ✔');
}
function playerReset() {
  playerStop(); view.clearQueue(); view.finishAll();
  PL.idx = 0; view.model.copyFrom(PL.start); view.sync(); renderTokens();
}
function playerSeek(i) {
  playerStop(); view.clearQueue(); view.finishAll();
  view.model.copyFrom(PL.start);
  for (let k = 0; k < i; k++) view.model.applySpec(PL.specs[k]);
  PL.idx = i; view.sync(); renderTokens();
}
$$('.pctl button').forEach((b) =>
  b.addEventListener('click', () => {
    const a = b.dataset.p;
    if (a === 'play') playerPlay();
    else if (a === 'step') { playerStop(); playerStep(); }
    else if (a === 'back') { playerStop(); playerBack(); }
    else if (a === 'reset') playerReset();
    else if (a === 'close') hidePlayer();
    else if (a === 'rate') { PL.rate = RATES[(RATES.indexOf(PL.rate) + 1) % RATES.length]; store.set('plRate', PL.rate); renderRate(); }
  })
);

// ---------- Tab Học ----------
function renderLearnHome() {
  $('#lessonView').classList.add('hidden');
  const home = $('#learnHome');
  home.classList.remove('hidden');
  if (home.dataset.built) return;
  home.dataset.built = '1';
  home.innerHTML = `<button class="trainer-cta" id="btnTrainer"><span>🎯</span><div><b>Luyện công thức (Algorithm Trainer)</b><small>Ca OLL/PLL/F2L ngẫu nhiên · bấm giờ từng ca · ưu tiên ca chậm</small></div><em>›</em></button><div class="card subtle help">Giáo trình 5 cấp độ — từ người chưa biết gì đến phương pháp CFOP của tuyển thủ. Mọi công thức đều có minh họa 3D từng nước.</div>` +
    LEVELS.map((lv, i) => `
    <div class="level ${i === 0 ? 'open' : ''}">
      <div class="level-h"><span class="badge">${lv.badge}</span><div><b>${lv.title}</b><small>${lv.desc}</small></div><span class="chev">›</span></div>
      <ul>${lv.lessons.map((ls) => `<li data-l="${ls.id}">${ls.title}<span>${countAlgs(ls)}</span></li>`).join('')}</ul>
    </div>`).join('');
  $$('.level-h', home).forEach((h) => h.addEventListener('click', () => h.parentElement.classList.toggle('open')));
  $$('li[data-l]', home).forEach((li) => li.addEventListener('click', () => openLesson(li.dataset.l)));
  $('#btnTrainer').addEventListener('click', openTrainer);
}
function countAlgs(ls) {
  const c = ls.sections.reduce((a, s) => a + (s.algs ? s.algs.length : 0), 0);
  return c ? c + ' công thức ›' : '›';
}
function findLesson(id) {
  for (const lv of LEVELS) for (const ls of lv.lessons) if (ls.id === id) return { lv, ls };
  return null;
}
function openLesson(id) {
  const { lv, ls } = findLesson(id);
  TR.active = false; $('#hud').style.visibility = 'hidden';
  S.learn.lesson = ls; S.learn.item = null; S.learn.practice = false;
  const n = ls.n || 3;
  S.learn.model = new CubeModel(n);
  view.setModel(S.learn.model, null);
  hidePlayer();
  const algItems = [];
  const body = ls.sections.map((sec) => {
    let h = '';
    if (sec.p) h += `<p>${sec.p}</p>`;
    if (sec.tip) h += `<div class="tip">💡 ${sec.tip}</div>`;
    if (sec.moves) h += `<div class="chips">${sec.moves.map((m) => `<button class="chip" data-m="${m}">${m}</button>`).join('')}</div>`;
    if (sec.algs) h += sec.algs.map((a) => {
      const i = algItems.push({ ...a, n: a.n || n }) - 1;
      return `<div class="alg" data-i="${i}"><div class="th" data-th="${i}"></div><div class="bd">
        <div class="nm">${a.name}</div><div class="ag">${a.alg}</div>${a.note ? `<div class="nt">${a.note}</div>` : ''}
        <div class="ac"><button class="btn sm primary" data-a="view">▶ Xem</button><button class="btn sm" data-a="try">✋ Tự làm</button></div></div></div>`;
    }).join('');
    return h;
  }).join('');
  const v = $('#lessonView');
  v.innerHTML = `<div class="lesson-h"><button class="icon-btn" id="lsBack">‹</button><div><small style="color:var(--mut)">${lv.title}</small><br><b>${ls.title}</b></div></div><div class="lesson">${body}</div>`;
  v.classList.remove('hidden');
  $('#learnHome').classList.add('hidden');
  $('#panel').scrollTop = 0;
  $('#lsBack').addEventListener('click', closeLesson);
  $$('.chip', v).forEach((c) => c.addEventListener('click', () => {
    hidePlayer();
    S.learn.practice = false;
    if (S.learn.item) { S.learn.item = null; view.setMask(null); }
    view.enqueue(moveSpec(c.dataset.m, S.learn.model.n)); click();
  }));
  // Vẽ hình minh họa dần để không chặn giao diện
  const ths = $$('[data-th]', v);
  let k = 0;
  (function drawSome() {
    const end = Math.min(ths.length, k + 6);
    for (; k < end; k++) {
      try { ths[k].innerHTML = caseSVG(algItems[+ths[k].dataset.th], 74); } catch (e) { ths[k].textContent = '!'; }
    }
    if (k < ths.length) setTimeout(drawSome, 16);
  })();
  $$('.alg', v).forEach((el) => {
    const item = algItems[+el.dataset.i];
    el.querySelector('[data-a=view]').addEventListener('click', () => loadAlg(item, false, el));
    el.querySelector('[data-a=try]').addEventListener('click', () => loadAlg(item, true, el));
  });
}
function closeLesson() {
  S.learn.lesson = null; S.learn.item = null; S.learn.practice = false;
  hidePlayer();
  view.setMask(null);
  renderLearnHome();
}
function loadAlg(item, practice, el) {
  $$('.alg.active').forEach((x) => x.classList.remove('active'));
  el && el.classList.add('active');
  S.learn.item = item; S.learn.practice = practice;
  const n = item.n || 3;
  if (S.learn.model.n !== n) S.learn.model = new CubeModel(n);
  const start = new CubeModel(n);
  if (item.setup != null) start.apply(item.setup);
  else start.apply(tokenize(item.alg).reverse().map((t) => invertTok(t)).join(' '));
  view.setModel(S.learn.model, item.mask);
  const specs = tokenize(item.alg).map((t) => moveSpec(t, n));
  if (practice) {
    hidePlayer();
    view.model.copyFrom(start); view.sync();
    view.interactive = true;
    toast('Tự thực hiện: ' + item.alg, 'info');
  } else {
    showPlayer(item.name, start, specs, tokenize(item.alg), true);
  }
}
function invertTok(t) { return t.endsWith("'") ? t.slice(0, -1) : /2$/.test(t) ? t : t + "'"; }

// ---------- Tab Giải ----------
let worker = null, solverReady = false, reqId = 0;
const pending = new Map();
async function makeWorker() {
  // Ghép thư viện + mã worker thành Blob: chạy ổn định trong WebView (không phụ thuộc importScripts)
  const [a, b, c] = await Promise.all(['js/lib/cube.js', 'js/lib/solve.js', 'js/solver-worker.js'].map((u) => fetch(u).then((r) => r.text())));
  const code = a + '\n' + b + '\n' + c.replace(/importScripts\([^)]*\);?/, '');
  return new Worker(URL.createObjectURL(new Blob([code], { type: 'application/javascript' })));
}
let workerP = null;
function warmSolver() {
  if (workerP) return workerP;
  setSolveStatus('Đang khởi tạo bộ giải (lần đầu mất vài giây)…');
  workerP = makeWorker().then((w) => {
    worker = w;
    worker.onmessage = (e) => {
      const { id, type } = e.data;
      if (type === 'ready' && !solverReady) { solverReady = true; setSolveStatus('Bộ giải đã sẵn sàng ✔', 'ok'); }
      const cb = pending.get(id);
      if (cb) { pending.delete(id); cb(e.data); }
    };
    worker.onerror = (e) => setSolveStatus('Lỗi bộ giải: ' + (e.message || e), 'bad');
    worker.postMessage({ id: ++reqId, type: 'init' });
    return w;
  }).catch((e) => { setSolveStatus('Không khởi tạo được bộ giải: ' + e.message, 'bad'); workerP = null; throw e; });
  return workerP;
}
function setSolveStatus(msg, cls = '') { const el = $('#solveStatus'); if (!el) return; el.innerHTML = `<span class="${cls}">${msg}</span>`; }
async function workerCall(msg) {
  try { await warmSolver(); } catch (e) { return { error: e.message }; }
  return new Promise((res) => { const id = ++reqId; pending.set(id, res); worker.postMessage({ ...msg, id }); });
}
function solveCall(facelets) {
  return workerCall({ type: 'solve', facelets });
}

function renderSolveState() {
  if (S.solve.editing) renderEditor();
}
$('#btnFromPlay').addEventListener('click', () => {
  const p = S.play[S.size];
  view.finishAll();
  if (S.size !== 3) {
    S.solve.model = p.model.clone();
    S.solve.history = p.history.slice();
    S.solve.source = 'play' + S.size;
  } else {
    S.solve.model = p.model.clone();
    S.solve.source = 'play';
  }
  S.solve.scramble = p.scramble;
  view.setModel(S.solve.model, null);
  hidePlayer(); $('#solveResult').innerHTML = '';
  toast('Đã lấy trạng thái từ màn Chơi (' + S.size + '×' + S.size + ')', 'info');
  if (S.solve.editing) renderEditor();
});
$('#btnSolveRandom').addEventListener('click', () => {
  S.solve.model = new CubeModel(3).apply(randomScramble(3));
  S.solve.source = 'random';
  view.setModel(S.solve.model, null);
  hidePlayer(); $('#solveResult').innerHTML = '';
  if (S.solve.editing) renderEditor();
});
$('#btnInput').addEventListener('click', (e) => {
  S.solve.editing = !S.solve.editing;
  e.currentTarget.classList.toggle('on', S.solve.editing);
  $('#colorEditor').classList.toggle('hidden', !S.solve.editing);
  if (S.solve.editing) {
    if (S.solve.model.n !== 3) { S.solve.model = new CubeModel(3); view.setModel(S.solve.model, null); }
    renderEditor();
  }
});

const NET_POS = { U: [0, 3], L: [3, 0], F: [3, 3], R: [3, 6], B: [3, 9], D: [6, 3] };
const COLOR_NAMES = { Y: 'Vàng', W: 'Trắng', G: 'Xanh lá', B: 'Xanh dương', O: 'Cam', R: 'Đỏ' };
function renderEditor() {
  const col = S.solve.model.colors();
  const grid = [];
  for (let r = 0; r < 9; r++) for (let c = 0; c < 12; c++) grid.push(null);
  for (const f of FACES) {
    const [r0, c0] = NET_POS[f];
    for (let i = 0; i < 9; i++) grid[(r0 + ((i / 3) | 0)) * 12 + c0 + (i % 3)] = { f, i, c: col[f][i] };
  }
  const counts = {};
  for (const f of FACES) for (const c of col[f]) counts[c] = (counts[c] || 0) + 1;
  const okCount = Object.keys(COLOR_NAMES).every((k) => counts[k] === 9);
  $('#colorEditor').innerHTML = `
    <div class="help" style="margin-bottom:8px">Chọn màu ở bảng, rồi chạm vào ô để tô theo đúng khối thật. Giữ <b>mặt vàng ở trên, mặt xanh lá hướng về bạn</b> (ô giữa mỗi mặt là tâm, cố định).</div>
    <div class="net">${grid.map((g) => g ? `<div class="c ${g.i === 4 ? 'ctr' : 'e'}" data-f="${g.f}" data-i="${g.i}" style="background:${HEX[g.c]}"></div>` : '<div class="gap"></div>').join('')}</div>
    <div class="palette">${Object.keys(COLOR_NAMES).map((k) => `<button data-c="${k}" class="${S.solve.paint === k ? 'on' : ''}" style="background:${HEX[k]}"><small>${counts[k] || 0}/9</small></button>`).join('')}</div>
    <div class="counts ${okCount ? 'ok' : 'bad'}">${okCount ? '✔ Đủ 9 ô cho mỗi màu' : 'Mỗi màu phải có đúng 9 ô'}</div>
    <div class="row btns" style="margin-top:8px"><button class="btn sm" id="edClear">Đặt về khối đã giải</button><button class="btn sm" id="edGray">Xóa trắng (tô lại từ đầu)</button></div>`;
  $$('#colorEditor .palette button').forEach((b) => b.addEventListener('click', () => { S.solve.paint = b.dataset.c; renderEditor(); }));
  $$('#colorEditor .c.e').forEach((cell) => cell.addEventListener('click', () => {
    const cc = S.solve.model.colors();
    cc[cell.dataset.f][+cell.dataset.i] = S.solve.paint;
    S.solve.model.setColors(cc); view.sync();
    S.solve.source = 'input';
    hidePlayer(); $('#solveResult').innerHTML = '';
    renderEditor();
  }));
  $('#edClear').addEventListener('click', () => { S.solve.model.reset(); view.sync(); renderEditor(); });
  $('#edGray').addEventListener('click', () => {
    const cc = S.solve.model.colors();
    for (const f of FACES) cc[f] = cc[f].map((c, i) => (i === 4 ? DEFAULT_SCHEME[f] : 'X'));
    S.solve.model.setColors(cc); view.sync(); renderEditor();
  });
}
function syncEditorFromModel() { if (S.solve.editing) renderEditor(); }

$('#btnSolve').addEventListener('click', async () => {
  view.finishAll();
  const model = S.solve.model;
  if (model.isSolved()) return toast('Khối đã được giải sẵn!', 'info');
  if (model.n !== 3) {
    // 2×2 / 4×4: đảo ngược lịch sử nước đi
    const hist = S.solve.history || [];
    const scr = tokenize(S.solve.scramble || '').map((t) => moveSpec(t, model.n));
    const all = simplifySpecs(scr.concat(hist).reverse().map(invertSpec));
    if (!all.length) return toast('Không có lịch sử để đảo ngược', 'err');
    const labels = all.map((s) => specLabel(s, model.n));
    showSolution(model, all, labels, `Đảo ngược lịch sử · ${all.length} nước`, 'Với 2×2/4×4, app đảo ngược chuỗi xáo + các nước bạn đã xoay. Bộ giải tối ưu hiện hỗ trợ 3×3.');
    return;
  }
  const col = model.colors();
  const counts = {};
  for (const f of FACES) for (const c of col[f]) counts[c] = (counts[c] || 0) + 1;
  if (counts.X || !Object.keys(COLOR_NAMES).every((k) => counts[k] === 9)) return toast('Mỗi màu phải có đúng 9 ô', 'err');
  if (S.solve.mode === 'easy') {
    setSolveStatus('Đang kiểm tra trạng thái…');
    const v = await workerCall({ type: 'validate', facelets: model.toFaceletString() });
    if (v.error) { setSolveStatus('⚠ ' + v.error, 'bad'); toast('Trạng thái khối không hợp lệ', 'err'); return; }
    await new Promise((r) => setTimeout(r, 30));
    let res;
    try { res = solveBeginner(model); } catch (e) { setSolveStatus('⚠ ' + e.message, 'bad'); return; }
    setSolveStatus(`Lời giải theo phương pháp tầng: ${res.total} nước, 7 bước ✔`, 'ok');
    showStagedSolution(model, res);
    return;
  }
  setSolveStatus(solverReady ? 'Đang tìm lời giải…' : 'Đang khởi tạo bộ giải và tìm lời giải…');
  const t0 = performance.now();
  const res = await solveCall(model.toFaceletString());
  if (res.error) { setSolveStatus('⚠ ' + res.error, 'bad'); toast('Không giải được trạng thái này', 'err'); return; }
  const toks = tokenize(res.solution);
  const specs = toks.map((t) => moveSpec(t, 3));
  setSolveStatus(`Tìm thấy lời giải ${toks.length} nước trong ${((performance.now() - t0) / 1000).toFixed(1)} giây ✔`, 'ok');
  showSolution(model, specs, toks, `Lời giải · ${toks.length} nước`, 'Cầm khối: vàng trên, xanh lá trước. Làm từng nước theo trình phát phía trên.');
});

function showStagedSolution(model, res) {
  const specs = [], labels = [], stages = [];
  for (const st of res.stages) {
    const start = specs.length;
    for (const t of st.moves) { specs.push(moveSpec(t, 3)); labels.push(t); }
    stages.push({ title: st.title, start, end: specs.length });
  }
  $('#solveResult').innerHTML = `<div class="card"><div class="lbl">Giải từng bước · ${res.total} nước</div>
    ${res.stages.map((st, i) => `<div class="stage-row" data-st="${i}">
      <div class="sr-h"><b>${st.title}</b><span>${st.moves.length ? st.moves.length + ' nước' : 'đã xong sẵn'}</span>${st.moves.length ? `<button class="btn sm" data-go="${i}">▶ Xem</button>` : ''}</div>
      <div class="help">${st.desc}</div>
      ${st.notes ? `<div class="help">${st.notes.map((n) => '• ' + n).join('<br>')}</div>` : ''}
      ${st.moves.length ? `<div class="mono sr-m">${st.moves.join(' ')}</div>` : ''}
    </div>`).join('')}
    <div class="help" style="margin-top:6px">Ký hiệu x, y, z là xoay cả khối trên tay (không phải xoay tầng). Bấm "▶ Xem" để phát riêng từng bước.</div></div>`;
  showPlayer('Giải từng bước', model, specs, labels, false);
  PL.stages = stages;
  renderTokens();
  setTimeout(() => $('#solveResult').scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
  $$('[data-go]').forEach((b) => b.addEventListener('click', () => {
    const st = stages[+b.dataset.go];
    playerSeek(st.start);
    $('#panel').scrollTop = 0;
    const stopAt = st.end;
    (async () => {
      PL.playing = true; renderTokens();
      while (PL.playing && PL.idx < stopAt) { await playerStep(); await new Promise((r) => setTimeout(r, 70 / PL.rate)); }
      PL.playing = false; renderTokens();
    })();
  }));
}

function showSolution(model, specs, labels, title, note) {
  $('#solveResult').innerHTML = `<div class="card"><div class="lbl">${title}</div><div class="mono" style="color:var(--acc)">${labels.join(' ')}</div><div class="help" style="margin-top:6px">${note}</div></div>`;
  showPlayer(title, model, specs, labels, false);
}

// ---------- Chế độ giải ----------
S.solve.mode = store.get('solveMode', 'easy');
function renderSolveMode() {
  $$('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === S.solve.mode));
  $('#btnSolve').textContent = S.solve.mode === 'easy' ? '🧑‍🎓 Giải từng bước (dễ hiểu)' : '⚡ Tìm lời giải ngắn nhất';
}
$$('[data-mode]').forEach((b) => b.addEventListener('click', () => {
  S.solve.mode = b.dataset.mode; store.set('solveMode', S.solve.mode); renderSolveMode();
  hidePlayer(); $('#solveResult').innerHTML = '';
}));
renderSolveMode();

// ---------- Quét camera ----------
const SC = { step: 0, faces: {}, rgb: {}, stream: null, timer: 0 };
function scannerEl(id) { return document.getElementById(id); }
async function openScanner() {
  SC.step = 0; SC.faces = {}; SC.rgb = {};
  $('#scanner').classList.remove('hidden');
  renderScanStep();
  const msg = $('#scanMsg');
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Thiết bị không hỗ trợ camera trong app');
    SC.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    const v = $('#scanVideo'); v.srcObject = SC.stream; await v.play();
    msg.textContent = '';
    liveLoop();
  } catch (e) {
    msg.innerHTML = 'Không mở được camera (' + (e.message || e.name) + '). Bạn có thể chọn ảnh chụp từng mặt bằng nút 🖼.';
  }
}
function closeScanner() {
  cancelAnimationFrame(SC.timer);
  if (SC.stream) SC.stream.getTracks().forEach((t) => t.stop());
  SC.stream = null;
  $('#scanner').classList.add('hidden');
}
function grabFrom(src, w, h) {
  const cv = scannerEl('scanCanvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(src, 0, 0, w, h);
  return sampleGrid(ctx, w, h);
}
function liveLoop() {
  let last = 0;
  const tick = (t) => {
    SC.timer = requestAnimationFrame(tick);
    if (t - last < 160) return;
    last = t;
    const v = $('#scanVideo');
    if (!v.videoWidth) return;
    const s = grabFrom(v, 320, Math.round(320 * v.videoHeight / v.videoWidth));
    SC.live = s;
    $$('#scanGrid i').forEach((el, i) => { el.style.setProperty('--c', `rgb(${s[i].join(',')})`); el.dataset.g = guess(rgb2lab(s[i])); });
  };
  SC.timer = requestAnimationFrame(tick);
}
function renderScanStep() {
  const st = SCAN_ORDER[SC.step];
  $('#scanTitle').textContent = st ? `Mặt ${SC.step + 1}/6 · tâm ${st.name}` : 'Đã quét đủ 6 mặt';
  $('#scanHold').textContent = st ? st.hold : '';
  $('#scanDots').innerHTML = SCAN_ORDER.map((s, i) => `<span class="${i < SC.step ? 'ok' : i === SC.step ? 'cur' : ''}" style="background:${HEX[s.color]}"></span>`).join('');
  $('#scanBack').disabled = SC.step === 0;
}
function captureFace(samples) {
  const st = SCAN_ORDER[SC.step];
  if (!st || !samples) return;
  SC.rgb[st.face] = samples;
  SC.faces[st.face] = samples.map(rgb2lab);
  click(); buzz(30);
  SC.step++;
  if (SC.step < 6) { renderScanStep(); return; }
  const out = classifyFaces(SC.faces);
  closeScanner();
  S.solve.model = new CubeModel(3);
  S.solve.model.setColors(out);
  S.solve.source = 'scan';
  view.setModel(S.solve.model, null);
  hidePlayer(); $('#solveResult').innerHTML = '';
  if (!S.solve.editing) $('#btnInput').click(); else renderEditor();
  toast('Đã quét xong! Kiểm tra lại màu từng ô rồi bấm Giải', 'info');
}
$('#btnScan').addEventListener('click', openScanner);
$('#scanClose').addEventListener('click', closeScanner);
$('#scanShot').addEventListener('click', () => captureFace(SC.live));
$('#scanBack').addEventListener('click', () => { if (SC.step > 0) { SC.step--; renderScanStep(); } });
$('#scanFile').addEventListener('change', (e) => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  const img = new Image();
  img.onload = () => {
    const w = 480, h = Math.round(480 * img.height / img.width);
    captureFace(grabFrom(img, w, h));
    URL.revokeObjectURL(img.src);
  };
  img.src = URL.createObjectURL(f);
  e.target.value = '';
});

// ---------- Thống kê ----------
// Trung bình kiểu WCA/csTimer: bỏ 1 cao + 1 thấp (ao5, ao12), bỏ 5% mỗi đầu (ao50, ao100). >1 DNF trong ao5 → DNF.
function aoN(list, n) {
  if (list.length < n) return null;
  const a = list.slice(0, n).map(effT).sort((x, y) => x - y);
  const trim = n <= 12 ? 1 : Math.ceil(n * 0.05);
  const kept = a.slice(trim, n - trim);
  if (kept.some((v) => v === Infinity)) return Infinity;
  return kept.reduce((s, v) => s + v, 0) / kept.length;
}
function bestAo(list, n) {
  if (list.length < n) return null;
  let best = Infinity;
  for (let i = 0; i + n <= list.length && i < 400; i++) best = Math.min(best, aoN(list.slice(i), n));
  return best;
}
function chartSVG(L) {
  const pts = L.slice(0, 100).reverse();
  if (pts.length < 2) return '<div class="help" style="padding:10px 0">Cần ít nhất 2 lượt giải để vẽ biểu đồ.</div>';
  const vals = pts.map(effT);
  const ok = vals.filter(isFinite);
  if (!ok.length) return '';
  const max = Math.max(...ok) * 1.08, min = Math.min(...ok) * 0.9;
  const W = 320, H = 130, px = (i) => 26 + (i / (pts.length - 1)) * (W - 32), py = (v) => H - 16 - ((v - min) / (max - min || 1)) * (H - 26);
  const line = (arr) => {
    let d = '', pen = false;
    arr.forEach((v, i) => { if (v == null || !isFinite(v)) { pen = false; return; } d += (pen ? 'L' : 'M') + px(i).toFixed(1) + ',' + py(v).toFixed(1); pen = true; });
    return d;
  };
  const ao5 = vals.map((_, i) => { if (i < 4) return null; const w = vals.slice(i - 4, i + 1).sort((a, b) => a - b).slice(1, 4); return w.some((v) => !isFinite(v)) ? null : (w[0] + w[1] + w[2]) / 3; });
  const grid = [0, 0.5, 1].map((f) => { const v = min + (max - min) * f; return `<line x1="26" x2="${W - 6}" y1="${py(v)}" y2="${py(v)}" stroke="#26324f" stroke-width="0.6"/><text x="2" y="${py(v) + 3}" font-size="8" fill="#93a0c4">${(v / 1000).toFixed(0)}s</text>`; }).join('');
  const dnf = vals.map((v, i) => (isFinite(v) ? '' : `<text x="${px(i) - 6}" y="${H - 4}" font-size="7" fill="#ff5a6a">DNF</text>`)).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="chart">${grid}<path d="${line(vals)}" fill="none" stroke="#30d5ff" stroke-width="1.4" opacity=".75"/>
    <path d="${line(ao5)}" fill="none" stroke="#ffc531" stroke-width="2"/>${dnf}</svg>
    <div class="legend"><span style="color:#30d5ff">● Từng lượt</span><span style="color:#ffc531">● ao5</span><span>${pts.length} lượt gần nhất</span></div>`;
}
let statN = 3;
function renderStats() {
  const box = $('#statsBox');
  const n = statN;
  const L = stats[n] || [];
  const valid = L.filter((r) => r.p !== -1);
  const best = valid.length ? Math.min(...valid.map(effT)) : null;
  const mean = valid.length ? valid.reduce((s, r) => s + effT(r), 0) / valid.length : null;
  const cell = (k, v) => `<div class="stat"><small>${k}</small><b>${v}</b></div>`;
  box.innerHTML = `
    <div class="seg stat-seg">${[2, 3, 4].map((k) => `<button data-sn="${k}" class="${k === n ? 'on' : ''}">${k}×${k} (${(stats[k] || []).length})</button>`).join('')}</div>
    <div class="card"><div class="lbl">Hiện tại</div><div class="stat-grid g3">
      ${cell('Lượt cuối', L[0] ? fmtR(L[0]) : '—')}${cell('ao5', fmtAvg(aoN(L, 5)))}${cell('ao12', fmtAvg(aoN(L, 12)))}
      ${cell('ao50', fmtAvg(aoN(L, 50)))}${cell('ao100', fmtAvg(aoN(L, 100)))}${cell('Trung bình', fmt(mean))}</div></div>
    <div class="card"><div class="lbl">Kỷ lục cá nhân (PB)</div><div class="stat-grid g3">
      ${cell('Đơn', fmt(best))}${cell('ao5', fmtAvg(bestAo(L, 5)))}${cell('ao12', fmtAvg(bestAo(L, 12)))}
      ${cell('ao50', fmtAvg(bestAo(L, 50)))}${cell('ao100', fmtAvg(bestAo(L, 100)))}${cell('Lượt giải', L.length + (L.length - valid.length ? ' (' + (L.length - valid.length) + ' DNF)' : ''))}</div></div>
    <div class="card"><div class="lbl">Biểu đồ tiến bộ</div>${chartSVG(L)}</div>
    <div class="card"><div class="lbl">Lịch sử · chạm để sửa +2 / DNF / xóa</div>
      <div class="solves">${L.slice(0, 60).map((r, i) => `<span data-ri="${i}" class="${effT(r) === best ? 'best' : ''} ${r.p === -1 ? 'dnf' : ''}">${fmtR(r)}</span>`).join('') || '<span>Chưa có lượt giải</span>'}</div></div>
    <button class="btn wide" id="btnClearStats">🗑 Xóa thống kê ${n}×${n}</button>
    <div class="card subtle help">ao5/ao12: bỏ lượt nhanh nhất và chậm nhất rồi lấy trung bình — chuẩn WCA. ao50/ao100: bỏ 5% mỗi đầu. Có hơn 1 DNF trong ao5 thì kết quả là DNF.</div>`;
  $$('[data-sn]', box).forEach((b) => b.addEventListener('click', () => { statN = +b.dataset.sn; renderStats(); }));
  $$('[data-ri]', box).forEach((sp) => sp.addEventListener('click', () => editRecord(n, +sp.dataset.ri)));
  $('#btnClearStats').addEventListener('click', () => {
    openModal('Xóa thống kê ' + n + '×' + n + '?', `<p class="help">Toàn bộ ${L.length} lượt giải của khối ${n}×${n} sẽ bị xóa vĩnh viễn.</p><div class="row btns"><button class="btn" id="cfNo">Hủy</button><button class="btn primary" id="cfYes">Xóa</button></div>`);
    $('#cfNo').onclick = closeModal;
    $('#cfYes').onclick = () => { stats[n] = []; store.set('stats', stats); closeModal(); renderStats(); };
  });
}
function editRecord(n, i) {
  const r = stats[n][i];
  if (!r) return;
  openModal('Lượt giải ' + fmtR(r), `
    <div class="help">${new Date(r.d).toLocaleString('vi-VN')} · ${r.m || 0} nước · thời gian gốc ${fmt(r.t)}</div>
    <div class="mono" style="margin:8px 0;color:var(--acc)">${r.s || ''}</div>
    <div class="row btns"><button class="btn ${!r.p ? 'primary' : ''}" data-pen="0">OK</button><button class="btn ${r.p === 2 ? 'primary' : ''}" data-pen="2">+2</button><button class="btn ${r.p === -1 ? 'primary' : ''}" data-pen="-1">DNF</button><button class="btn" data-pen="del">🗑 Xóa</button></div>`);
  $$('[data-pen]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.pen === 'del') stats[n].splice(i, 1);
    else r.p = +b.dataset.pen;
    store.set('stats', stats); closeModal(); renderStats();
  }));
}

// ---------- Luyện công thức (Algorithm Trainer) ----------
const TRAIN_SETS = {
  pll: { name: 'PLL (21)', list: () => PLL_LIST, mask: null, goal: 'solved' },
  oll: { name: 'OLL (57)', list: () => OLL_LIST, mask: 'oll', goal: 'oll' },
  oll2: { name: '2-look OLL (10)', list: () => OLL2_LIST, mask: 'oll', goal: 'oll' },
  pll2: { name: '2-look PLL (6)', list: () => PLL2_LIST, mask: null, goal: 'solved' },
  f2l: { name: 'F2L (24)', list: () => F2L_LIST, mask: 'f2l', goal: 'f2l' },
};
const trStats = store.get('trainer', {}); // {key: {n, best, sum}}
const TR = { active: false, set: store.get('trainerSet', 'pll'), model: new CubeModel(3), cur: null, running: false, t0: 0, last: 0, moves: 0, revealed: false, done: false, auto: store.get('trainerAuto', true) };

function trKey(c) { return TR.set + ':' + c[0]; }
function pickCase() {
  const list = TRAIN_SETS[TR.set].list();
  // ưu tiên ca chưa luyện và ca chậm
  const w = list.map((c) => {
    const s = trStats[trKey(c)];
    if (!s) return 3;
    return 1 + Math.min(3, (s.sum / s.n) / 4000);
  });
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) { r -= w[i]; if (r <= 0) return list[i]; }
  return list[list.length - 1];
}
function goalReached(m, goal) {
  const c = m.colors();
  const ctr = (f) => c[f][4];
  const lower = ['F', 'R', 'B', 'L'].every((f) => c[f].slice(3).every((x) => x === ctr(f))) && c.D.every((x) => x === ctr('D'));
  if (goal === 'f2l') return lower;
  if (goal === 'oll') return lower && c.U.every((x) => x === ctr('U'));
  return m.isSolvedUpToAUF();
}
function trainerNext() {
  playerStop(); hidePlayer(); view.clearQueue(); view.finishAll();
  if (TR.cur && TR.running) TR.running = false;
  const c = pickCase();
  TR.cur = c;
  TR.model = new CubeModel(3).apply(invertAlg(c[1])).apply(['', 'U', 'U2', "U'"][(Math.random() * 4) | 0]);
  TR.start = TR.model.clone();
  Object.assign(TR, { running: false, moves: 0, last: 0, revealed: false, done: false });
  view.setModel(TR.model, TRAIN_SETS[TR.set].mask);
  view.interactive = true;
  renderTrainer();
}
function trainerMove(spec) {
  if (TR.done) return;
  if (!TR.running && !isRotation(spec, 3)) { TR.running = true; TR.t0 = Date.now(); }
  TR.moves++;
  click();
  view.enqueue(spec, { user: true }).then(() => {
    if (TR.done || view.busy || !goalReached(TR.model, TRAIN_SETS[TR.set].goal)) return;
    TR.done = true; TR.running = false; TR.last = Date.now() - TR.t0;
    if (!TR.revealed) {
      const k = trKey(TR.cur);
      const s = trStats[k] || { n: 0, best: Infinity, sum: 0 };
      s.n++; s.sum += TR.last; s.best = Math.min(s.best, TR.last);
      trStats[k] = s; store.set('trainer', trStats);
    }
    toast('✔ ' + TR.cur[0] + ' · ' + fmt(TR.last) + (TR.revealed ? ' (đã xem đáp án)' : ''));
    buzz(50);
    renderTrainer();
    if (TR.auto) setTimeout(() => { if (TR.active && TR.done && S.tab === 'learn') trainerNext(); }, 1600);
  });
}
function openTrainer() {
  TR.active = true;
  S.learn.lesson = null; S.learn.item = null; S.learn.practice = false;
  $('#learnHome').classList.add('hidden');
  $('#lessonView').classList.remove('hidden');
  $('#hud').style.visibility = 'visible';
  trainerNext();
}
function closeTrainer() {
  TR.active = false; TR.running = false;
  hidePlayer();
  $('#hud').style.visibility = 'hidden';
  view.setModel(S.learn.model, null);
  renderLearnHome();
}
function renderTrainer() {
  const set = TRAIN_SETS[TR.set];
  const list = set.list();
  const rows = list.map((c) => ({ c, s: trStats[TR.set + ':' + c[0]] }))
    .filter((x) => x.s).sort((a, b) => b.s.sum / b.s.n - a.s.sum / a.s.n).slice(0, 6);
  const learned = list.filter((c) => trStats[TR.set + ':' + c[0]]).length;
  const v = $('#lessonView');
  v.innerHTML = `
    <div class="lesson-h"><button class="icon-btn" id="trBack">‹</button><div><small style="color:var(--mut)">Học · luyện phản xạ</small><br><b>🎯 Luyện công thức</b></div></div>
    <div class="chips">${Object.entries(TRAIN_SETS).map(([k, s]) => `<button class="chip set ${k === TR.set ? 'on' : ''}" data-set="${k}">${s.name}</button>`).join('')}</div>
    <div class="card trcase">
      <div class="lbl">Ca hiện tại · đã luyện ${learned}/${list.length} ca</div>
      ${TR.revealed || TR.done ? `<div class="nm">${TR.cur[0]}</div><div class="mono" style="color:var(--acc)">${TR.cur[1]}</div>` : `<div class="help">Nhận diện ca trên khối 3D (có thể cần xoay U trước — AUF) rồi thực hiện công thức. Đồng hồ chạy từ nước đầu tiên.</div>`}
      <div class="row btns" style="margin-top:8px">
        <button class="btn sm" id="trReveal">${TR.revealed || TR.done ? '▶ Xem minh họa' : '👁 Hiện đáp án'}</button>
        <button class="btn sm" id="trRetry">↺ Làm lại</button>
        <button class="btn sm primary" id="trNext">Ca tiếp ›</button>
      </div>
      <div class="row" style="margin-top:8px;align-items:center;gap:8px"><button class="switch ${TR.auto ? 'on' : ''}" id="trAuto"></button><span class="help">Tự chuyển ca khi làm đúng</span>
        <button class="btn sm toggle" id="trPadBtn" style="margin-left:auto">⌨ Bàn phím</button></div>
      <div id="trPad" class="pad ${TR.pad ? '' : 'hidden'}"></div>
    </div>
    <div class="card"><div class="lbl">Ca chậm nhất cần luyện thêm</div>
      ${rows.length ? rows.map((x) => `<div class="trrow"><span>${x.c[0]}</span><span>${x.s.n} lần</span><span>TB ${fmt(x.s.sum / x.s.n)}</span><span class="ok">PB ${fmt(x.s.best)}</span></div>`).join('') : '<div class="help">Chưa có dữ liệu — hãy luyện vài ca.</div>'}
      <button class="btn sm" id="trReset" style="margin-top:8px">Xóa dữ liệu luyện ${set.name}</button>
    </div>`;
  $('#trBack').onclick = closeTrainer;
  $$('[data-set]', v).forEach((b) => b.addEventListener('click', () => { TR.set = b.dataset.set; store.set('trainerSet', TR.set); trainerNext(); }));
  $('#trNext').onclick = trainerNext;
  $('#trRetry').onclick = () => {
    hidePlayer(); view.clearQueue(); view.finishAll();
    TR.model.copyFrom(TR.start); view.setModel(TR.model, set.mask);
    Object.assign(TR, { running: false, moves: 0, last: 0, done: false }); renderTrainer();
  };
  $('#trReveal').onclick = () => {
    if (!TR.revealed && !TR.done) { TR.revealed = true; return renderTrainer(); }
    TR.running = false; TR.done = true;
    showPlayer(TR.cur[0], TR.start, tokenize(TR.cur[1]).map((t) => moveSpec(t, 3)), tokenize(TR.cur[1]), true);
  };
  $('#trAuto').onclick = () => { TR.auto = !TR.auto; store.set('trainerAuto', TR.auto); renderTrainer(); };
  $('#trPadBtn').classList.toggle('on', !!TR.pad);
  $('#trPadBtn').onclick = () => { TR.pad = !TR.pad; renderTrainer(); };
  renderPad($('#trPad'), ['U', "U'", 'U2', 'R', "R'", 'R2', 'F', "F'", 'F2', 'L', "L'", 'L2', 'D', "D'", 'D2', 'B', "B'", 'B2', 'M', "M'", 'M2', 'r', "r'", 'f', "f'", 'x', "x'", 'y', "y'"],
    (k) => { if (S.tab === 'learn' && TR.active) { if (!$('#player').classList.contains('hidden')) return; trainerMove(moveSpec(k, 3)); } });
  $('#trReset').onclick = () => {
    for (const k of Object.keys(trStats)) if (k.startsWith(TR.set + ':')) delete trStats[k];
    store.set('trainer', trStats); renderTrainer();
  };
}

// ---------- Modal / Cài đặt ----------
function openModal(title, html) { $('#modalTitle').textContent = title; $('#modalBody').innerHTML = html; $('#modal').classList.remove('hidden'); }
function closeModal() { $('#modal').classList.add('hidden'); }
$('#modalClose').addEventListener('click', closeModal);
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });

$('#btnSettings').addEventListener('click', () => {
  openModal('Cài đặt', `
    <div class="set-row"><span>Tốc độ xoay</span><input type="range" id="stSpeed" min="70" max="420" step="10" value="${490 - settings.speed}"></div>
    <div class="set-row"><span>Âm thanh</span><button class="switch ${settings.sound ? 'on' : ''}" id="stSound"></button></div>
    <div class="set-row"><span>Rung khi giải xong</span><button class="switch ${settings.vibrate ? 'on' : ''}" id="stVib"></button></div>
    <div class="set-row"><span>Góc nhìn mặc định</span><button class="btn sm" id="stView">Đặt lại</button></div>
    <div class="about"><b>Rubik 3D Master</b> — học & chơi Rubik 2×2, 3×3, 4×4.<br>
    Quy ước màu: Vàng trên · Trắng dưới · Xanh lá trước · Cam phải.<br>
    Mã nguồn mở sử dụng: three.js (MIT), cubejs — bộ giải Kociemba hai pha (MIT).</div>`);
  $('#stSpeed').addEventListener('input', (e) => { settings.speed = 490 - +e.target.value; view.duration = settings.speed; store.set('settings', settings); });
  $('#stSound').addEventListener('click', (e) => { settings.sound = !settings.sound; e.target.classList.toggle('on', settings.sound); store.set('settings', settings); });
  $('#stVib').addEventListener('click', (e) => { settings.vibrate = !settings.vibrate; e.target.classList.toggle('on', settings.vibrate); store.set('settings', settings); });
  $('#stView').addEventListener('click', () => { view.resetView(); closeModal(); });
});

// ---------- Nút Back của Android ----------
window.onAndroidBack = () => {
  if (!$('#scanner').classList.contains('hidden')) { closeScanner(); return true; }
  if (!$('#modal').classList.contains('hidden')) { closeModal(); return true; }
  if (!$('#player').classList.contains('hidden')) { hidePlayer(); return true; }
  if (S.tab === 'learn' && TR.active) { closeTrainer(); return true; }
  if (S.tab === 'learn' && S.learn.lesson) { closeLesson(); return true; }
  if (S.tab !== 'play') { setTab('play'); return true; }
  return false;
};

// ---------- Khởi động ----------
S.tab = 'play';
$('#app').dataset.tab = 'play';
restorePlay();
enterTab();
setTimeout(prefetchScramble, 1500);
window.__rubik = { S, view, CubeModel, LEVELS, TR, stats };
