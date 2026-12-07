// Bộ giải "Dễ hiểu nhất": phương pháp tầng (LBL) 7 bước giống giáo trình Cấp 2.
// Đầu vào: CubeModel 3×3 bất kỳ (kể cả đang bị xoay cả khối). Đầu ra: danh sách bước có nhãn + nước đi.
import { CubeModel, rot, tokenize, moveSpec } from './cube-model.js';

const M = 2; // toạ độ nhân đôi của 3×3
const UP = [0, 1, 0];
const eq = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const key = (v) => v.join(',');

export const ALG = {
  cornerRight: "R U R' U'",
  popCorner: "R U R'",
  edgeRight: "U R U' R' U' F' U F",
  edgeLeft: "U' L' U L U F U' F'",
  crossLine: "F R U R' U' F'",
  crossL: "F U R U' R' F'",
  sune: "R U R' U R U2 R'",
  antisune: "R U2 R' U' R U' R'",
  aPerm: "R' F R' B2 R F' R' B2 R2",
  ua: "R U' R U R U R U' R' U' R2",
  ub: "R2 U R U R' U' R' U' R' U R'",
};

// ---------- tiện ích trên mô hình ----------
function centerColor(m, n) {
  const p = n.map((v) => v * M);
  const c = m.cubies.find((q) => eq(q.p, p));
  return c.s[0].c;
}
function centerNormalOf(m, color) {
  for (const c of m.cubies) if (c.s.length === 1 && c.s[0].c === color) return c.s[0].n;
  return null;
}
function findPiece(m, colors) {
  const want = colors.slice().sort().join('');
  return m.cubies.find((c) => c.s.length === colors.length && c.s.map((s) => s.c).sort().join('') === want);
}
function pieceSolved(m, c) {
  return c.s.every((st) => centerColor(m, st.n) === st.c);
}
function f2lSolved(m) {
  return m.cubies.every((c) => c.p[1] === M || pieceSolved(m, c));
}
function uColor(m) { return centerColor(m, UP); }
function edgesOriented(m) {
  const u = uColor(m);
  return m.cubies.filter((c) => c.s.length === 2 && c.p[1] === M).every((c) => c.s.find((s) => eq(s.n, UP)).c === u);
}
function topOriented(m) {
  const u = uColor(m);
  return m.cubies.filter((c) => c.p[1] === M && c.s.length > 1).every((c) => c.s.find((s) => eq(s.n, UP)).c === u);
}
function solvedUpToU(m) {
  for (const a of ['', 'U', 'U2', "U'"]) if (m.clone().apply(a).isSolved()) return a || true;
  return false;
}
// góc tầng trên đúng vị trí tương đối (cho phép xoay U)
function cornersPermuted(m) {
  for (const a of ['', 'U', 'U2', "U'"]) {
    const t = m.clone().apply(a);
    const ok = t.cubies.filter((c) => c.s.length === 3 && c.p[1] === M).every((c) => pieceSolved(t, c));
    if (ok) return true;
  }
  return false;
}

// ---------- Bước 1: thập tự bằng BFS trên các cạnh trắng ----------
const FACE_MOVES = [];
for (const f of 'URFDLB') for (const s of ['', "'", '2']) FACE_MOVES.push(f + s);
let EDGE = null;
function edgeTables() {
  if (EDGE) return EDGE;
  const states = [];
  for (const p of [[0, M, M], [0, M, -M], [M, M, 0], [-M, M, 0], [0, -M, M], [0, -M, -M], [M, -M, 0], [-M, -M, 0], [M, 0, M], [M, 0, -M], [-M, 0, M], [-M, 0, -M]]) {
    for (let a = 0; a < 3; a++) if (p[a]) { const n = [0, 0, 0]; n[a] = Math.sign(p[a]); states.push({ p, n }); }
  }
  const id = new Map(states.map((s, i) => [key(s.p) + '|' + key(s.n), i]));
  const specs = FACE_MOVES.map((t) => moveSpec(t, 3));
  const tab = new Int16Array(24 * 18);
  states.forEach((s, i) => specs.forEach((sp, j) => {
    let { p, n } = s;
    if (sp.layers.includes(p[sp.axis])) { p = rot(p, sp.axis, sp.quarters); n = rot(n, sp.axis, sp.quarters); }
    tab[i * 18 + j] = id.get(key(p) + '|' + key(n));
  }));
  EDGE = { id, tab };
  return EDGE;
}
function bfsDist(goal) {
  const { tab } = edgeTables();
  const k = goal.length;
  const size = 24 ** k;
  const enc = (a) => a.reduce((s, v) => s * 24 + v, 0);
  const dec = (c) => { const a = new Array(k); for (let i = k - 1; i >= 0; i--) { a[i] = c % 24; c = (c / 24) | 0; } return a; };
  const dist = new Int8Array(size).fill(-1);
  const q = new Int32Array(size);
  let h = 0, t = 0;
  const g = enc(goal); dist[g] = 0; q[t++] = g;
  while (h < t) {
    const c = q[h++], a = dec(c), d = dist[c];
    for (let j = 0; j < 18; j++) {
      const nc = enc(a.map((s) => tab[s * 18 + j]));
      if (dist[nc] < 0) { dist[nc] = d + 1; q[t++] = nc; }
    }
  }
  return { dist, enc };
}
function whiteEdgeState(m, color) {
  const W = centerColor(m, [0, -1, 0]);
  const c = findPiece(m, [W, color]);
  const st = c.s.find((s) => s.c === W);
  return EDGE.id.get(key(c.p) + '|' + key(st.n));
}
function crossGoal(m, color) {
  const n = centerNormalOf(m, color);
  return EDGE.id.get(key([n[0] * M, -M, n[2] * M]) + '|0,-1,0');
}

// ---------- bộ ghi nước đi ----------
function recorder(m) {
  const stages = [];
  let cur = null;
  return {
    stages,
    begin(title, desc) { cur = { title, desc, moves: [] }; stages.push(cur); },
    note(text) { cur.notes = (cur.notes || []).concat(text); },
    alg(str) {
      for (const t of tokenize(str)) { m.applySpec(moveSpec(t, 3)); cur.moves.push(t); }
    },
  };
}
// xoay cả khối y^k sao cho mặt trước/phải mang 2 màu tâm cho trước
function faceTo(m, R, front, right) {
  for (const a of ['', 'y', 'y2', "y'"]) {
    const t = m.clone().apply(a);
    if (centerColor(t, [0, 0, 1]) === front && (!right || centerColor(t, [1, 0, 0]) === right)) { if (a) R.alg(a); return; }
  }
  throw new Error('không định hướng được khối');
}
function uUntil(m, R, test) {
  for (const a of ['', 'U', 'U2', "U'"]) if (test(m.clone().apply(a))) { if (a) R.alg(a); return true; }
  return false;
}
// tìm tổ hợp (AUF + công thức) ngắn nhất đạt mục tiêu
function searchAlgs(m, algs, goal, depth) {
  const AUF = ['', 'U', 'U2', "U'"];
  let frontier = [[]];
  for (let d = 1; d <= depth; d++) {
    const next = [];
    for (const seq of frontier) for (const a of AUF) for (const g of algs) {
      const s = seq.concat([a, g].filter(Boolean));
      if (goal(m.clone().apply(s.join(' ')))) return s;
      next.push(s);
    }
    frontier = next;
  }
  return null;
}

// ---------- Bộ giải chính ----------
export function solveBeginner(input) {
  const m = input.clone();
  const R = recorder(m);
  edgeTables();

  // Bước 0: cầm khối trắng dưới
  R.begin('Bước 0 · Cầm khối', 'Đưa tâm TRẮNG xuống dưới (xoay cả khối).');
  const W = 'W';
  const wn = centerNormalOf(m, W);
  if (!wn) throw new Error('Không tìm thấy tâm trắng');
  const toDown = { '0,1,0': 'x2', '1,0,0': "z'", '-1,0,0': 'z', '0,0,1': "x'", '0,0,-1': 'x', '0,-1,0': '' }[key(wn)];
  if (toDown) R.alg(toDown);
  // ưu tiên xanh lá phía trước nếu tiện
  const gn = centerNormalOf(m, 'G');
  if (gn && gn[1] === 0) faceTo(m, R, 'G');
  const sides = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]].map((n) => centerColor(m, n)); // F, R, B, L
  const slotPairs = [[sides[0], sides[1]], [sides[1], sides[2]], [sides[2], sides[3]], [sides[3], sides[0]]];

  // Bước 1: thập tự trắng — đặt lần lượt từng cạnh (lời giải tối ưu cho từng cạnh, giữ các cạnh đã đặt)
  R.begin('Bước 1 · Thập tự trắng', 'Đưa 4 cạnh trắng xuống mặt dưới, màu bên khớp với tâm.');
  let placed = [];
  let remaining = sides.slice();
  while (remaining.length) {
    let best = null;
    for (const col of remaining) {
      const cols = placed.concat([col]);
      const { dist, enc } = bfsDist(cols.map((c) => crossGoal(m, c)));
      const code = enc(cols.map((c) => whiteEdgeState(m, c)));
      if (!best || dist[code] < best.d) best = { col, dist, enc, d: dist[code], cols };
    }
    const { dist, enc, cols } = best;
    let code = enc(cols.map((c) => whiteEdgeState(m, c)));
    const moves = [];
    while (dist[code] > 0) {
      for (let j = 0; j < 18; j++) {
        const nc = enc(cols.map((c) => EDGE.tab[whiteEdgeState(m, c) * 18 + j]));
        if (dist[nc] === dist[code] - 1) { R.alg(FACE_MOVES[j]); moves.push(FACE_MOVES[j]); code = nc; break; }
      }
    }
    R.note(`Cạnh trắng–${COLOR_NAME[best.col]}: ${moves.length ? moves.join(' ') : 'đã đúng sẵn'}`);
    placed.push(best.col);
    remaining = remaining.filter((c) => c !== best.col);
  }

  // Bước 2: góc trắng
  R.begin('Bước 2 · Góc trắng (hoàn thành tầng 1)', 'Đưa góc lên ngay trên ô cần chèn rồi lặp R U R\' U\'.');
  for (const [a, b] of slotPairs) {
    faceTo(m, R, a, b);
    let guard = 0;
    const piece = () => findPiece(m, [W, a, b]);
    while (!pieceSolved(m, piece()) && guard++ < 8) {
      const c = piece();
      if (c.p[1] === -M) {
        // góc nằm sai ở tầng dưới: đưa ra trước-phải, đẩy lên tầng trên, rồi quay lại
        const before = centerColor(m, [0, 0, 1]);
        const spots = { [key([M, -M, M])]: '', [key([-M, -M, M])]: 'y\'', [key([-M, -M, -M])]: 'y2', [key([M, -M, -M])]: 'y' };
        const r = spots[key(c.p)];
        if (r) R.alg(r);
        R.alg(ALG.popCorner);
        faceTo(m, R, before, b);
        continue;
      }
      uUntil(m, R, (t) => eq(findPiece(t, [W, a, b]).p, [M, M, M]));
      // 3 ca chèn trực tiếp (bài Bước 2); nếu không khớp thì lặp R U R' U'
      const direct = ["R U R'", "F' U' F", "R U2 R' U' R U R'"].find((g) => pieceSolved(m.clone().apply(g), findPiece(m.clone().apply(g), [W, a, b])));
      if (direct) { R.alg(direct); continue; }
      let n = 0;
      while (!pieceSolved(m, piece()) && n++ < 6) R.alg(ALG.cornerRight);
    }
    if (!pieceSolved(m, piece())) throw new Error('Lỗi bước góc trắng');
  }

  // Bước 3: cạnh tầng 2
  R.begin('Bước 3 · Cạnh tầng 2', 'Tạo chữ T ngược rồi chèn cạnh sang phải hoặc sang trái.');
  const Y = uColor(m);
  for (let guard = 0; guard < 24; guard++) {
    const todo = slotPairs.map(([a, b]) => findPiece(m, [a, b])).filter((c) => !pieceSolved(m, c));
    if (!todo.length) break;
    const top = todo.find((c) => c.p[1] === M);
    if (top) {
      const side = top.s.find((s) => !eq(s.n, UP)).c;
      const up = top.s.find((s) => eq(s.n, UP)).c;
      faceTo(m, R, side);
      uUntil(m, R, (t) => eq(findPiece(t, [side, up]).p, [0, M, M]));
      R.alg(up === centerColor(m, [1, 0, 0]) ? ALG.edgeRight : ALG.edgeLeft);
    } else {
      const c = todo[0];
      const cols = c.s.map((s) => s.c);
      // đưa ô chứa cạnh sai ra trước-phải rồi đẩy cạnh lên
      for (const a of ['', 'y', 'y2', "y'"]) {
        const t = m.clone().apply(a);
        if (eq(findPiece(t, cols).p, [M, 0, M])) { if (a) R.alg(a); break; }
      }
      R.alg(ALG.edgeRight);
    }
  }
  if (!f2lSolved(m)) throw new Error('Lỗi bước tầng 2');

  // Bước 4: thập tự vàng
  R.begin('Bước 4 · Thập tự vàng', 'Đặt hình (đường thẳng / chữ L / chấm) đúng hướng rồi làm công thức.');
  if (!edgesOriented(m)) {
    const seq = searchAlgs(m, [ALG.crossLine, ALG.crossL], edgesOriented, 2);
    if (!seq) throw new Error('Lỗi thập tự vàng');
    R.alg(seq.join(' '));
  }
  void Y;

  // Bước 5: mặt vàng
  R.begin('Bước 5 · Mặt vàng (Sune)', 'Dùng Sune / Antisune, xoay U để đặt góc đúng chỗ.');
  if (!topOriented(m)) {
    const seq = searchAlgs(m, [ALG.sune, ALG.antisune], topOriented, 3);
    if (!seq) throw new Error('Lỗi mặt vàng');
    R.alg(seq.join(' '));
  }

  // Bước 6: hoán vị góc vàng
  R.begin('Bước 6 · Hoán vị góc vàng', 'Đặt "đèn pha" ra phía sau rồi làm công thức hoán vị góc.');
  if (!cornersPermuted(m)) {
    const seq = searchAlgs(m, [ALG.aPerm], cornersPermuted, 2);
    if (!seq) throw new Error('Lỗi hoán vị góc');
    R.alg(seq.join(' '));
  }

  // Bước 7: hoán vị cạnh vàng
  R.begin('Bước 7 · Hoán vị cạnh vàng', 'Đặt mặt đã xong ra sau, dùng Ua hoặc Ub; cuối cùng xoay U cho khớp.');
  if (!solvedUpToU(m)) {
    const seq = searchAlgs(m, [ALG.ua, ALG.ub], (t) => !!solvedUpToU(t), 2);
    if (!seq) throw new Error('Lỗi hoán vị cạnh');
    R.alg(seq.join(' '));
  }
  const auf = solvedUpToU(m);
  if (typeof auf === 'string') R.alg(auf);
  if (!m.isSolved()) throw new Error('Lời giải không hoàn tất');

  const stages = R.stages.map((s) => ({ ...s, moves: mergeTokens(s.moves) }));
  return { stages, total: stages.reduce((n, s) => n + s.moves.length, 0) };
}

export const COLOR_NAME = { W: 'trắng', Y: 'vàng', G: 'xanh lá', B: 'xanh dương', R: 'đỏ', O: 'cam' };

// Gộp các nước liên tiếp cùng ký hiệu (U U → U2, y y' → bỏ)
export function mergeTokens(tokens) {
  const out = [];
  const amt = (t) => (t.endsWith("'") ? 3 : t.endsWith('2') ? 2 : 1);
  const base = (t) => t.replace(/['2]+$/, '');
  for (const t of tokens) {
    const last = out[out.length - 1];
    if (last && base(last) === base(t)) {
      const q = (amt(last) + amt(t)) % 4;
      out.pop();
      if (q) out.push(base(t) + (q === 1 ? '' : q === 2 ? '2' : "'"));
    } else out.push(t);
  }
  return out;
}
void CubeModel;
